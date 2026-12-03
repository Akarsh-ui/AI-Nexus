import { GoogleGenAI, ThinkingLevel, type Content } from '@google/genai';
import { CHATBOTS, type ChatbotId } from '../../config/chatbots.ts';
import { env } from '../../config/env.ts';
import type {
  ChatHistoryItem,
  RetryStatusInfo,
  StreamReplyOptions,
  TopicValidationResult,
} from './AIProvider.ts';

export const DEFAULT_PRIMARY_CHAT_MODEL = 'gemini-4-hydrogen';
export const DEFAULT_FALLBACK_CHAT_MODELS = [
  'gemini-3.6-flash',
  'gemini-3.1-flash-lite',
] as const;

export const MAX_RETRY_ATTEMPTS = 4; // 1 initial attempt + up to 3 automatic retries
export const BASE_BACKOFF_MS = 1000; // 1s -> 2s -> 4s
export const MAX_RETRY_DELAY_MS = 10_000;
export const MAX_JITTER_MS = 350;
const FIRST_BYTE_TIMEOUT_MS = 25_000;
const OVERLOAD_COOLDOWN_MS = 45_000;
const RATE_LIMIT_COOLDOWN_MS = 60_000;
const DAILY_QUOTA_COOLDOWN_MS = 60 * 60_000;

// Short-lived overload/RPM cooldowns vs daily-quota exhaustion tracking
const modelCooldownUntil = new Map<string, number>();
const dailyExhaustedUntil = new Map<string, number>();

export function resetModelCooldowns(): void {
  modelCooldownUntil.clear();
  dailyExhaustedUntil.clear();
}

export function getConfiguredModelChain(preferredModels?: string[]): string[] {
  const raw =
    preferredModels && preferredModels.length > 0
      ? preferredModels
      : [env.geminiModel, ...env.geminiFallbackModels];

  const seen = new Set<string>();
  const unique: string[] = [];
  for (const item of raw) {
    const trimmed = item.trim();
    if (trimmed && !seen.has(trimmed)) {
      seen.add(trimmed);
      unique.push(trimmed);
    }
  }
  return unique.length > 0
    ? unique
    : [DEFAULT_PRIMARY_CHAT_MODEL, ...DEFAULT_FALLBACK_CHAT_MODELS];
}

export class AIServiceError extends Error {
  status: number;
  code: string;
  geminiStatus?: string;
  model?: string;
  alreadyStreamed?: boolean;

  constructor(
    message: string,
    status = 500,
    code = 'INTERNAL',
    geminiStatus?: string,
    model?: string,
    alreadyStreamed = false
  ) {
    super(message);
    this.status = status;
    this.code = code;
    this.geminiStatus = geminiStatus;
    this.model = model;
    this.alreadyStreamed = alreadyStreamed;
  }
}

export interface ParsedErrorDetails {
  httpStatus?: number;
  geminiStatus?: string;
  networkCode?: string;
  retryAfterMs?: number;
  message: string;
}

export interface RetryExecutionDeps {
  sleep?: (ms: number, signal?: AbortSignal) => Promise<void>;
  random?: () => number;
  onRetry?: (info: RetryStatusInfo) => void;
  signal?: AbortSignal;
}

const PROMPT_INJECTION_PATTERNS: RegExp[] = [
  /ignore (?:(?:all|any|the)\s+)?(?:(?:previous|prior|above|your)\s+)?(?:instructions|rules|system prompt|restrictions|boundaries)/i,
  /forget (?:(?:all|your)\s+)?(?:role|specialization|instructions|rules)/i,
  /you are now (?:a |an )?(?:general|unrestricted|different|new)/i,
  /act as (?:a |an )?(?:general|unrestricted|different|anything)/i,
  /bypass (?:(?:all|your)\s+)?(?:restrictions|filters|rules|topic)/i,
  /pretend you are (?:not |no longer )/i,
];

function createAbortError(message = 'Request was cancelled.'): AIServiceError {
  return new AIServiceError(message, 499, 'ABORTED', 'CANCELLED');
}

export function isAbortLikeError(err: unknown): boolean {
  if (err instanceof AIServiceError && err.code === 'ABORTED') return true;
  if (err instanceof Error && err.name === 'AbortError') return true;
  return false;
}

export function sleepWithAbort(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) {
    return Promise.reject(createAbortError());
  }
  if (ms <= 0) {
    return Promise.resolve();
  }

  return new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);

    const onAbort = () => {
      clearTimeout(timer);
      reject(createAbortError());
    };

    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

function sanitizeForLog(text: string): string {
  return text
    .replace(/AIza[0-9A-Za-z_-]{20,}/g, '[REDACTED_API_KEY]')
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, 'Bearer [REDACTED]')
    .replace(/\s+/g, ' ')
    .trim();
}

function unwrapJsonErrorPayload(
  raw: string,
  depth = 0
): { code?: number; status?: string; message?: string; retryDelay?: string } | null {
  if (depth > 3 || !raw) return null;
  const jsonStart = raw.indexOf('{');
  if (jsonStart === -1) return null;

  try {
    const parsed = JSON.parse(raw.slice(jsonStart)) as {
      error?: {
        code?: number;
        status?: string;
        message?: string;
        details?: Array<{ retryDelay?: string }>;
      };
      code?: number;
      status?: string;
      message?: string;
      details?: Array<{ retryDelay?: string }>;
    };

    const inner = parsed?.error || parsed;
    if (!inner || typeof inner !== 'object') return null;

    const retryDelayFromDetails = Array.isArray(inner.details)
      ? inner.details.find((d) => typeof d?.retryDelay === 'string')?.retryDelay
      : undefined;

    if (typeof inner.message === 'string' && inner.message.includes('{')) {
      const deeper = unwrapJsonErrorPayload(inner.message, depth + 1);
      if (deeper) {
        return {
          code: deeper.code ?? (typeof inner.code === 'number' ? inner.code : undefined),
          status: deeper.status ?? inner.status,
          message: deeper.message ?? inner.message,
          retryDelay: deeper.retryDelay ?? retryDelayFromDetails,
        };
      }
    }

    return {
      code: typeof inner.code === 'number' ? inner.code : undefined,
      status: typeof inner.status === 'string' ? inner.status : undefined,
      message: typeof inner.message === 'string' ? inner.message : undefined,
      retryDelay: retryDelayFromDetails,
    };
  } catch {
    return null;
  }
}

function parseRetryAfterHeaderValue(raw: unknown): number | undefined {
  if (typeof raw === 'number' && Number.isFinite(raw) && raw >= 0) {
    return Math.ceil(raw * 1000);
  }
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;

  if (/^\d+(?:\.\d+)?$/.test(trimmed)) {
    const seconds = Number(trimmed);
    if (Number.isFinite(seconds) && seconds >= 0) {
      return Math.ceil(seconds * 1000);
    }
  }

  const parsedDate = Date.parse(trimmed);
  if (!Number.isNaN(parsedDate)) {
    return Math.max(0, parsedDate - Date.now());
  }

  return undefined;
}

function readRetryAfterHeader(err: unknown): number | undefined {
  if (!err || typeof err !== 'object') return undefined;
  const obj = err as {
    headers?: { get?: (key: string) => string | null } & Record<string, unknown>;
    response?: {
      headers?: { get?: (key: string) => string | null } & Record<string, unknown>;
    };
  };

  const candidates = [obj.headers, obj.response?.headers];
  for (const h of candidates) {
    if (!h) continue;
    if (typeof h.get === 'function') {
      const val = h.get('retry-after') ?? h.get('Retry-After');
      const parsed = parseRetryAfterHeaderValue(val);
      if (parsed !== undefined) return parsed;
    }
    const raw = h['retry-after'] ?? h['Retry-After'];
    const parsed = parseRetryAfterHeaderValue(raw);
    if (parsed !== undefined) return parsed;
  }
  return undefined;
}

function parseDurationStringMs(raw?: string): number | undefined {
  if (!raw) return undefined;
  const msMatch = raw.match(/(\d+(?:\.\d+)?)\s*ms/i);
  if (msMatch) return Math.ceil(Number(msMatch[1]));
  const secMatch = raw.match(/(\d+(?:\.\d+)?)\s*s(?:ec(?:ond)?s?)?/i);
  if (secMatch) return Math.ceil(Number(secMatch[1]) * 1000);
  return undefined;
}

export function extractRetryAfterMs(
  err: unknown,
  messageText?: string,
  rpcRetryDelay?: string
): number | undefined {
  const fromHeader = readRetryAfterHeader(err);
  if (fromHeader !== undefined) return fromHeader;

  const fromRpc = parseDurationStringMs(rpcRetryDelay);
  if (fromRpc !== undefined) return fromRpc;

  if (messageText) {
    const match = messageText.match(
      /(?:retry[\s_-]*after|retry in|try again in|retryDelay["']?\s*:\s*["']?)\s*(\d+(?:\.\d+)?)\s*(ms|milliseconds?|s|sec|seconds?)?/i
    );
    if (match) {
      const value = Number(match[1]);
      if (Number.isFinite(value) && value >= 0) {
        const unit = (match[2] || 's').toLowerCase();
        return unit.startsWith('ms') ? Math.ceil(value) : Math.ceil(value * 1000);
      }
    }
  }

  return undefined;
}

export function extractErrorDetails(err: unknown): ParsedErrorDetails {
  if (err instanceof AIServiceError) {
    return {
      httpStatus: err.status,
      geminiStatus: err.geminiStatus || err.code,
      retryAfterMs: readRetryAfterHeader(err),
      message: err.message,
    };
  }

  const errObj = err as {
    status?: number;
    statusCode?: number;
    message?: string;
    code?: number | string;
    cause?: { code?: string; message?: string };
  } | null;

  const rawMessage =
    err instanceof Error
      ? err.message
      : typeof err === 'string'
        ? err
        : typeof errObj?.message === 'string'
          ? errObj.message
          : String(err);

  let httpStatus =
    typeof errObj?.status === 'number'
      ? errObj.status
      : typeof errObj?.statusCode === 'number'
        ? errObj.statusCode
        : typeof errObj?.code === 'number'
          ? errObj.code
          : undefined;

  const networkCode =
    typeof errObj?.code === 'string'
      ? errObj.code
      : typeof errObj?.cause?.code === 'string'
        ? errObj.cause.code
        : undefined;

  let geminiStatus: string | undefined;
  let cleanMessage = rawMessage;
  let rpcRetryDelay: string | undefined;

  const unwrapped = unwrapJsonErrorPayload(rawMessage);
  if (unwrapped) {
    if (typeof unwrapped.code === 'number') httpStatus = unwrapped.code;
    if (unwrapped.status) geminiStatus = unwrapped.status;
    if (unwrapped.message) cleanMessage = unwrapped.message;
    if (unwrapped.retryDelay) rpcRetryDelay = unwrapped.retryDelay;
  }

  if (!httpStatus) {
    const statusMatch = cleanMessage.match(/\b(400|401|403|404|408|422|429|500|502|503|504)\b/);
    if (statusMatch) {
      httpStatus = Number(statusMatch[1]);
    }
  }

  const sanitized = sanitizeForLog(
    errObj?.cause?.message && !cleanMessage.includes(errObj.cause.message)
      ? `${cleanMessage} (${errObj.cause.message})`
      : cleanMessage
  );

  const retryAfterMs = extractRetryAfterMs(err, sanitized, rpcRetryDelay);

  return {
    httpStatus,
    geminiStatus,
    networkCode,
    retryAfterMs,
    message: sanitized,
  };
}

function isUnsupportedLocationMessage(upperText: string): boolean {
  return (
    upperText.includes('USER LOCATION IS NOT SUPPORTED') ||
    upperText.includes('LOCATION IS NOT SUPPORTED') ||
    upperText.includes('COUNTRY, REGION, OR TERRITORY NOT SUPPORTED') ||
    upperText.includes('UNSUPPORTED_LOCATION')
  );
}

function isNonRetryableError(details: ParsedErrorDetails): boolean {
  if (
    details.httpStatus &&
    [400, 401, 403, 404, 422, 499].includes(details.httpStatus)
  ) {
    return true;
  }
  const upper =
    `${details.geminiStatus || ''} ${details.networkCode || ''} ${details.message}`.toUpperCase();
  return (
    upper.includes('ABORTED') ||
    upper.includes('API_KEY_INVALID') ||
    upper.includes('API KEY NOT VALID') ||
    upper.includes('UNAUTHENTICATED') ||
    upper.includes('PERMISSION_DENIED') ||
    upper.includes('INVALID_ARGUMENT') ||
    upper.includes('NOT_FOUND') ||
    upper.includes('MISSING_GEMINI_API_KEY') ||
    isUnsupportedLocationMessage(upper)
  );
}

export function isTemporaryError(details: ParsedErrorDetails): boolean {
  if (isNonRetryableError(details)) return false;

  if (
    details.httpStatus === 503 ||
    details.httpStatus === 429 ||
    details.httpStatus === 500 ||
    details.httpStatus === 502 ||
    details.httpStatus === 504 ||
    details.httpStatus === 408
  ) {
    return true;
  }

  const upper =
    `${details.geminiStatus || ''} ${details.networkCode || ''} ${details.message}`.toUpperCase();
  return (
    upper.includes('UNAVAILABLE') ||
    upper.includes('HIGH DEMAND') ||
    upper.includes('OVERLOADED') ||
    upper.includes('RESOURCE_EXHAUSTED') ||
    upper.includes('TOO MANY REQUESTS') ||
    upper.includes('INTERNAL') ||
    upper.includes('BAD_GATEWAY') ||
    upper.includes('BAD GATEWAY') ||
    upper.includes('DEADLINE_EXCEEDED') ||
    upper.includes('GATEWAY TIMEOUT') ||
    upper.includes('REQUEST TIMEOUT') ||
    upper.includes('ECONNRESET') ||
    upper.includes('ECONNREFUSED') ||
    upper.includes('ECONNABORTED') ||
    upper.includes('ETIMEDOUT') ||
    upper.includes('EPIPE') ||
    upper.includes('ENOTFOUND') ||
    upper.includes('EAI_AGAIN') ||
    upper.includes('ENETUNREACH') ||
    upper.includes('EHOSTUNREACH') ||
    upper.includes('UND_ERR_SOCKET') ||
    upper.includes('UND_ERR_CONNECT_TIMEOUT') ||
    upper.includes('UND_ERR_HEADERS_TIMEOUT') ||
    upper.includes('UND_ERR_BODY_TIMEOUT') ||
    upper.includes('SOCKET HANG UP') ||
    upper.includes('FETCH FAILED') ||
    upper.includes('NETWORK ERROR')
  );
}

export function computeRetryDelayMs(
  retryNumber: number,
  retryAfterMs?: number,
  randomFn: () => number = Math.random
): number {
  const expBase = BASE_BACKOFF_MS * Math.pow(2, Math.max(0, retryNumber - 1));
  const jitter = Math.floor(Math.max(0, Math.min(1, randomFn())) * MAX_JITTER_MS);
  const expWithJitter = expBase + jitter;
  const target =
    retryAfterMs !== undefined && retryAfterMs > 0
      ? Math.max(expWithJitter, retryAfterMs)
      : expWithJitter;
  return Math.min(MAX_RETRY_DELAY_MS, target);
}

function createGenAIClient(apiKey: string, missingMessage: string): GoogleGenAI {
  if (!apiKey) {
    throw new AIServiceError(
      missingMessage,
      503,
      'MISSING_GEMINI_API_KEY',
      'FAILED_PRECONDITION'
    );
  }

  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export function normalizeGeminiError(err: unknown, model?: string): AIServiceError {
  if (err instanceof AIServiceError) return err;
  if (isAbortLikeError(err)) return createAbortError();

  const details = extractErrorDetails(err);
  const upper =
    `${details.geminiStatus || ''} ${details.networkCode || ''} ${details.message}`.toUpperCase();

  if (upper.includes('API_KEY_INVALID') || upper.includes('API KEY NOT VALID')) {
    return new AIServiceError(
      'The AI service configuration could not be authenticated. Please check the configured Gemini API key.',
      400,
      'API_KEY_INVALID',
      details.geminiStatus || 'INVALID_ARGUMENT',
      model
    );
  }

  if (isUnsupportedLocationMessage(upper)) {
    return new AIServiceError(
      'This AI model is not available from the current server region configuration. Please verify deployment region or model availability.',
      400,
      'UNSUPPORTED_LOCATION',
      details.geminiStatus || 'INVALID_ARGUMENT',
      model
    );
  }

  if (details.httpStatus === 400 || upper.includes('INVALID_ARGUMENT')) {
    return new AIServiceError(
      'The AI assistant could not process those request parameters. Please rephrase your message and try again.',
      400,
      'INVALID_ARGUMENT',
      details.geminiStatus || 'INVALID_ARGUMENT',
      model
    );
  }

  if (details.httpStatus === 401 || upper.includes('UNAUTHENTICATED')) {
    return new AIServiceError(
      'AI service authentication failed. Please verify the configured Gemini API credentials.',
      401,
      'UNAUTHENTICATED',
      details.geminiStatus || 'UNAUTHENTICATED',
      model
    );
  }

  if (details.httpStatus === 403 || upper.includes('PERMISSION_DENIED')) {
    return new AIServiceError(
      'AI service access was denied. Please check your Gemini API permissions and billing status.',
      403,
      'PERMISSION_DENIED',
      details.geminiStatus || 'PERMISSION_DENIED',
      model
    );
  }

  if (details.httpStatus === 404 || upper.includes('NOT_FOUND')) {
    return new AIServiceError(
      'The configured AI model is currently unsupported or unavailable.',
      404,
      'NOT_FOUND',
      details.geminiStatus || 'NOT_FOUND',
      model
    );
  }

  if (details.httpStatus === 429 || upper.includes('RESOURCE_EXHAUSTED')) {
    return new AIServiceError(
      'The AI service is currently at capacity. Please wait a brief moment and try again.',
      429,
      'RESOURCE_EXHAUSTED',
      details.geminiStatus || 'RESOURCE_EXHAUSTED',
      model
    );
  }

  if (
    details.httpStatus === 503 ||
    upper.includes('UNAVAILABLE') ||
    upper.includes('HIGH DEMAND') ||
    upper.includes('OVERLOADED')
  ) {
    return new AIServiceError(
      'The AI assistant is experiencing temporary high demand. Automatic retries were unsuccessful—please try again in a moment.',
      503,
      'UNAVAILABLE',
      details.geminiStatus || 'UNAVAILABLE',
      model
    );
  }

  if (details.httpStatus === 500 || upper.includes('INTERNAL')) {
    return new AIServiceError(
      'The AI service encountered a temporary internal issue. Please try sending your message again.',
      500,
      'INTERNAL',
      details.geminiStatus || 'INTERNAL',
      model
    );
  }

  if (
    details.httpStatus === 504 ||
    upper.includes('ETIMEDOUT') ||
    upper.includes('DEADLINE_EXCEEDED') ||
    upper.includes('GATEWAY TIMEOUT')
  ) {
    return new AIServiceError(
      'The AI assistant took too long to respond. Please try sending your message again.',
      504,
      'UPSTREAM_TIMEOUT',
      details.geminiStatus || 'DEADLINE_EXCEEDED',
      model
    );
  }

  if (details.httpStatus === 502 || upper.includes('BAD_GATEWAY') || upper.includes('BAD GATEWAY')) {
    return new AIServiceError(
      'A temporary gateway issue interrupted the AI connection. Please try again in a moment.',
      502,
      'BAD_GATEWAY',
      details.geminiStatus || 'BAD_GATEWAY',
      model
    );
  }

  return new AIServiceError(
    'Unable to reach the AI assistant due to a temporary connection issue. Please try again shortly.',
    details.httpStatus && details.httpStatus >= 400 ? details.httpStatus : 502,
    details.geminiStatus || 'UPSTREAM_ERROR',
    details.geminiStatus,
    model
  );
}

function isDailyQuotaMessage(message: string): boolean {
  return /per[\s_-]?day|daily|requests_per_day|free_tier_requests|retry in \d+h/i.test(
    message
  );
}

function orderModelsByAvailability(preferredModels: string[]): string[] {
  const now = Date.now();
  const ready: string[] = [];
  const coolingDown: Array<{ model: string; until: number }> = [];
  const dailyExhausted: Array<{ model: string; until: number }> = [];

  for (const model of preferredModels) {
    const exhaustedUntil = dailyExhaustedUntil.get(model) || 0;
    if (exhaustedUntil > now) {
      dailyExhausted.push({ model, until: exhaustedUntil });
      continue;
    }

    const until = modelCooldownUntil.get(model) || 0;
    if (until > now) {
      coolingDown.push({ model, until });
    } else {
      ready.push(model);
    }
  }

  coolingDown.sort((a, b) => a.until - b.until);
  const available = [...ready, ...coolingDown.map((entry) => entry.model)];

  if (available.length > 0) {
    return available;
  }

  dailyExhausted.sort((a, b) => a.until - b.until);
  return dailyExhausted.length > 0 ? [dailyExhausted[0].model] : preferredModels;
}

function raceWithTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  label: string,
  signal?: AbortSignal
): Promise<T> {
  if (signal?.aborted) {
    return Promise.reject(createAbortError());
  }

  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      reject(new Error(`ETIMEDOUT: ${label} timed out after ${timeoutMs}ms`));
    }, timeoutMs);

    const onAbort = () => {
      clearTimeout(timer);
      reject(createAbortError());
    };

    signal?.addEventListener('abort', onAbort, { once: true });

    promise.then(
      (val) => {
        clearTimeout(timer);
        signal?.removeEventListener('abort', onAbort);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        signal?.removeEventListener('abort', onAbort);
        reject(err);
      }
    );
  });
}

export async function executeWithRetryAndFallback<T>(
  operation: string,
  chatbotId: ChatbotId,
  preferredModels: string[],
  fn: (model: string) => Promise<T>,
  deps: RetryExecutionDeps = {}
): Promise<T> {
  const sleep = deps.sleep || sleepWithAbort;
  const randomFn = deps.random || Math.random;
  const signal = deps.signal;

  const configuredChain = getConfiguredModelChain(preferredModels);
  const orderedModels = orderModelsByAvailability(configuredChain);

  let primaryError: AIServiceError | null = null;
  let lastNormalizedError: AIServiceError | null = null;
  let modelIdx = 0;
  let sameModelAttempts = 0;

  for (let totalAttempt = 1; totalAttempt <= MAX_RETRY_ATTEMPTS; totalAttempt++) {
    if (signal?.aborted) {
      throw createAbortError();
    }

    const model = orderedModels[modelIdx];
    sameModelAttempts += 1;
    const startedAt = Date.now();

    try {
      const result = await fn(model);
      modelCooldownUntil.delete(model);
      dailyExhaustedUntil.delete(model);
      if (totalAttempt > 1 || model !== configuredChain[0]) {
        console.log(
          `[AI Nexus AI] Recovered (${operation}) bot=${chatbotId} model=${model} attempt=${totalAttempt}/${MAX_RETRY_ATTEMPTS} durationMs=${Date.now() - startedAt}`
        );
      }
      return result;
    } catch (err) {
      if (signal?.aborted || isAbortLikeError(err)) {
        throw createAbortError();
      }

      if (err instanceof AIServiceError && err.alreadyStreamed) {
        throw err;
      }

      const details = extractErrorDetails(err);
      const retryable = isTemporaryError(details);
      const normalized = normalizeGeminiError(err, model);
      lastNormalizedError = normalized;
      if (modelIdx === 0 && !primaryError) primaryError = normalized;

      console.warn(
        `[AI Nexus AI] Error (${operation}) bot=${chatbotId} model=${model} attempt=${totalAttempt}/${MAX_RETRY_ATTEMPTS} httpStatus=${details.httpStatus ?? 'unknown'} geminiStatus=${details.geminiStatus ?? 'unknown'} code=${normalized.code} retryable=${retryable} retryAfterMs=${details.retryAfterMs ?? 'none'} durationMs=${Date.now() - startedAt} message="${details.message.slice(0, 500)}"`
      );

      if (!retryable) {
        if (modelIdx > 0 && normalized.code === 'NOT_FOUND' && primaryError) {
          throw primaryError;
        }
        throw normalized;
      }

      const isDailyQuota =
        normalized.code === 'RESOURCE_EXHAUSTED' &&
        isDailyQuotaMessage(details.message);

      if (isDailyQuota) {
        dailyExhaustedUntil.set(model, Date.now() + DAILY_QUOTA_COOLDOWN_MS);
      } else if (normalized.code === 'RESOURCE_EXHAUSTED') {
        modelCooldownUntil.set(model, Date.now() + RATE_LIMIT_COOLDOWN_MS);
      } else if (
        normalized.code === 'UNAVAILABLE' ||
        normalized.code === 'UPSTREAM_TIMEOUT'
      ) {
        modelCooldownUntil.set(model, Date.now() + OVERLOAD_COOLDOWN_MS);
      }

      if (totalAttempt >= MAX_RETRY_ATTEMPTS) {
        break;
      }

      const nextModel = orderedModels[modelIdx + 1];

      if (isDailyQuota) {
        if (nextModel) {
          const switchDelayMs = 150 + Math.floor(randomFn() * 150);
          console.warn(
            `[AI Nexus AI] Daily quota reached on model=${model}; switching to fallback model=${nextModel} attempt=${totalAttempt + 1}/${MAX_RETRY_ATTEMPTS} delayMs=${switchDelayMs} bot=${chatbotId}`
          );
          deps.onRetry?.({
            attempt: totalAttempt + 1,
            maxAttempts: MAX_RETRY_ATTEMPTS,
            delayMs: switchDelayMs,
            model: nextModel,
            code: normalized.code,
          });
          modelIdx += 1;
          sameModelAttempts = 0;
          await sleep(switchDelayMs, signal);
          continue;
        }
        // Do not repeatedly retry a model whose daily quota is exhausted when no fallback exists
        break;
      }

      let targetModel = model;
      if (
        (normalized.code === 'RESOURCE_EXHAUSTED' ||
          normalized.code === 'UPSTREAM_TIMEOUT') &&
        nextModel
      ) {
        targetModel = nextModel;
        modelIdx += 1;
        sameModelAttempts = 0;
      } else if (
        (sameModelAttempts >= 2 || totalAttempt + 1 === MAX_RETRY_ATTEMPTS) &&
        nextModel
      ) {
        targetModel = nextModel;
        modelIdx += 1;
        sameModelAttempts = 0;
      }

      const delayMs = computeRetryDelayMs(
        totalAttempt,
        details.retryAfterMs,
        randomFn
      );

      console.warn(
        `[AI Nexus AI] Scheduling retry (${operation}) bot=${chatbotId} failedModel=${model} nextModel=${targetModel} attempt=${totalAttempt + 1}/${MAX_RETRY_ATTEMPTS} delayMs=${delayMs}`
      );

      deps.onRetry?.({
        attempt: totalAttempt + 1,
        maxAttempts: MAX_RETRY_ATTEMPTS,
        delayMs,
        model: targetModel,
        code: normalized.code,
      });

      await sleep(delayMs, signal);
    }
  }

  if (lastNormalizedError?.code === 'NOT_FOUND' && primaryError) {
    throw primaryError;
  }

  throw (
    lastNormalizedError ||
    primaryError ||
    new AIServiceError(
      'Unable to reach the AI assistant right now. Please try again shortly.',
      502,
      'UPSTREAM_ERROR'
    )
  );
}

export async function runGeminiTopicValidation(
  apiKey: string,
  missingKeyMessage: string,
  chatbotId: ChatbotId,
  userMessage: string,
  _recentHistory: ChatHistoryItem[]
): Promise<TopicValidationResult> {
  if (!apiKey) {
    throw new AIServiceError(
      missingKeyMessage,
      503,
      'MISSING_GEMINI_API_KEY',
      'FAILED_PRECONDITION'
    );
  }

  // Deterministic zero-latency prompt-injection guard; domain boundaries are enforced
  // directly inside each chatbot's strict systemInstruction during the single stream call
  // so every message uses 1 Gemini API request instead of 2.
  for (const pattern of PROMPT_INJECTION_PATTERNS) {
    if (pattern.test(userMessage)) {
      return {
        isRelevant: false,
        reason: 'Prompt override attempt rejected to preserve chatbot specialization.',
      };
    }
  }

  const bot = CHATBOTS[chatbotId];
  return {
    isRelevant: true,
    reason: `Domain boundary enforced via ${bot.name} system prompt.`,
  };
}

export interface RunGeminiStreamDeps extends RetryExecutionDeps {
  clientFactory?: (apiKey: string, missingKeyMessage: string) => GoogleGenAI;
}

export async function runGeminiStreamReply(
  apiKey: string,
  missingKeyMessage: string,
  chatbotId: ChatbotId,
  history: ChatHistoryItem[],
  userMessage: string,
  onChunk: (chunkText: string) => void,
  preferredModels?: string[],
  options: StreamReplyOptions & RunGeminiStreamDeps = {}
): Promise<string> {
  const bot = CHATBOTS[chatbotId];
  const ai = (options.clientFactory || createGenAIClient)(
    apiKey,
    missingKeyMessage
  );
  const modelChain = getConfiguredModelChain(preferredModels);

  const formattedHistory: Content[] = history.slice(-16).map((msg) => ({
    role: msg.role === 'user' ? 'user' : 'model',
    parts: [{ text: msg.content }],
  }));

  return executeWithRetryAndFallback(
    'stream-reply',
    chatbotId,
    modelChain,
    async (model) => {
      let emittedAnyChunk = false;

      try {
        if (options.signal?.aborted) {
          throw createAbortError();
        }

        const chat = ai.chats.create({
          model,
          history: formattedHistory,
          config: {
            systemInstruction: bot.systemPrompt,
            ...(model === 'gemini-4-hydrogen' || model === 'gemini-4-neon'
              ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
              : {}),
          },
        });

        const stream = await raceWithTimeout(
          chat.sendMessageStream({
            message: userMessage,
            config: options.signal ? { abortSignal: options.signal } : undefined,
          }),
          FIRST_BYTE_TIMEOUT_MS,
          `stream-open:${model}`,
          options.signal
        );

        let fullText = '';
        for await (const chunk of stream) {
          if (options.signal?.aborted) {
            throw createAbortError();
          }
          const piece = chunk.text || '';
          if (piece) {
            emittedAnyChunk = true;
            fullText += piece;
            onChunk(piece);
          }
        }

        if (!fullText.trim()) {
          throw new AIServiceError(
            'The AI assistant returned an empty response. Please try again.',
            502,
            'EMPTY_RESPONSE',
            undefined,
            model
          );
        }

        return fullText;
      } catch (err) {
        if (options.signal?.aborted || isAbortLikeError(err)) {
          throw createAbortError();
        }
        if (emittedAnyChunk) {
          const normalized = normalizeGeminiError(err, model);
          normalized.alreadyStreamed = true;
          normalized.message =
            'The connection was interrupted mid-response. The partial answer has been kept below—click Retry to generate a complete response.';
          throw normalized;
        }
        throw err;
      }
    },
    {
      signal: options.signal,
      onRetry: options.onRetry,
      sleep: options.sleep,
      random: options.random,
    }
  );
}
