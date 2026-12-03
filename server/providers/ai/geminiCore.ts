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

export const MAX_RETRY_ATTEMPTS = 4; // Upper cap across configured models
export const BASE_BACKOFF_MS = 1000; // 1s -> 2s -> 4s
export const MAX_RETRY_DELAY_MS = 10_000;
export const MAX_JITTER_MS = 350;
export const FIRST_BYTE_TIMEOUT_MS = 25_000;
export const STREAM_IDLE_TIMEOUT_MS = 45_000;

const OVERLOAD_COOLDOWN_MS = 30_000;
const TIMEOUT_COOLDOWN_MS = 30_000;
const RATE_LIMIT_COOLDOWN_MS = 60_000;
const DAILY_QUOTA_COOLDOWN_MS = 60 * 60_000;
const INVALID_MODEL_COOLDOWN_MS = 60 * 60_000;

export type CooldownReason =
  | 'overload'
  | 'timeout'
  | 'rate_limit'
  | 'daily_quota'
  | 'invalid_model';

export type ErrorCategory =
  | 'OVERLOAD'
  | 'RATE_LIMIT'
  | 'DAILY_QUOTA'
  | 'UPSTREAM_TIMEOUT'
  | 'INVALID_MODEL'
  | 'BAD_GATEWAY'
  | 'INTERNAL'
  | 'NETWORK_ERROR'
  | 'AUTH_ERROR'
  | 'UNSUPPORTED_LOCATION'
  | 'INVALID_ARGUMENT'
  | 'ABORTED'
  | 'EMPTY_RESPONSE'
  | 'UPSTREAM_ERROR';

interface ModelCooldownEntry {
  until: number;
  reason: CooldownReason;
}

// Tracks per-model cooldowns, rate limits, daily quota exhaustion, and invalid models
const modelCooldowns = new Map<string, ModelCooldownEntry>();

export function resetModelCooldowns(): void {
  modelCooldowns.clear();
}

export function getModelCooldownSnapshot(): Record<string, ModelCooldownEntry> {
  const now = Date.now();
  const snapshot: Record<string, ModelCooldownEntry> = {};
  for (const [model, entry] of modelCooldowns.entries()) {
    if (entry.until > now) {
      snapshot[model] = { ...entry };
    } else {
      modelCooldowns.delete(model);
    }
  }
  return snapshot;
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
    .replace(/mongodb(?:\+srv)?:\/\/[^\s"']+/gi, 'mongodb://[REDACTED]')
    .replace(/eyJ[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]{5,}/g, '[REDACTED_JWT]')
    .replace(/(?:api[_-]?key|token|secret|password)=([^\s&"']+)/gi, (match, _val) => `${match.split('=')[0]}=[REDACTED]`)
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
      message: sanitizeForLog(err.message),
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

function isDailyQuotaMessage(message: string): boolean {
  return /per[\s_-]?day|daily|requests_per_day|free_tier_requests|retry in \d+h/i.test(
    message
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
    upper.includes('INVALID_MODEL_CONFIG') ||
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
    upper.includes('UPSTREAM_TIMEOUT') ||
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

function classifyErrorCategory(
  details: ParsedErrorDetails,
  normalized: AIServiceError
): ErrorCategory {
  if (normalized.code === 'ABORTED') return 'ABORTED';
  if (normalized.code === 'MISSING_GEMINI_API_KEY' || normalized.code === 'API_KEY_INVALID' || normalized.code === 'UNAUTHENTICATED' || normalized.code === 'PERMISSION_DENIED') {
    return 'AUTH_ERROR';
  }
  if (normalized.code === 'UNSUPPORTED_LOCATION') return 'UNSUPPORTED_LOCATION';
  if (normalized.code === 'INVALID_ARGUMENT') return 'INVALID_ARGUMENT';
  if (normalized.code === 'NOT_FOUND' || normalized.code === 'INVALID_MODEL_CONFIG') return 'INVALID_MODEL';
  if (normalized.code === 'UPSTREAM_TIMEOUT') return 'UPSTREAM_TIMEOUT';
  if (normalized.code === 'RESOURCE_EXHAUSTED') {
    return isDailyQuotaMessage(details.message) ? 'DAILY_QUOTA' : 'RATE_LIMIT';
  }
  if (normalized.code === 'UNAVAILABLE') return 'OVERLOAD';
  if (normalized.code === 'BAD_GATEWAY') return 'BAD_GATEWAY';
  if (normalized.code === 'INTERNAL') return 'INTERNAL';
  if (normalized.code === 'EMPTY_RESPONSE') return 'EMPTY_RESPONSE';
  if (details.networkCode) return 'NETWORK_ERROR';
  return 'UPSTREAM_ERROR';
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
      'The configured AI model is invalid or unsupported for this API project. Please verify GEMINI_MODEL and GEMINI_FALLBACK_MODELS.',
      404,
      'NOT_FOUND',
      details.geminiStatus || 'NOT_FOUND',
      model
    );
  }

  if (details.httpStatus === 429 || upper.includes('RESOURCE_EXHAUSTED')) {
    return new AIServiceError(
      isDailyQuotaMessage(details.message)
        ? 'The AI service has reached its daily usage quota. Please try again after the quota resets or update your API tier.'
        : 'The AI service is currently rate-limited due to high request volume. Please wait a brief moment and try again.',
      429,
      'RESOURCE_EXHAUSTED',
      details.geminiStatus || 'RESOURCE_EXHAUSTED',
      model
    );
  }

  if (
    details.httpStatus === 504 ||
    upper.includes('ETIMEDOUT') ||
    upper.includes('DEADLINE_EXCEEDED') ||
    upper.includes('UPSTREAM_TIMEOUT') ||
    upper.includes('GATEWAY TIMEOUT')
  ) {
    return new AIServiceError(
      'The AI assistant took too long to respond (upstream timeout). Please try sending your message again.',
      504,
      'UPSTREAM_TIMEOUT',
      details.geminiStatus || 'DEADLINE_EXCEEDED',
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
      'The AI assistant is temporarily overloaded due to high demand. Please try sending your message again in a few moments.',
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

interface CandidatePlan {
  candidates: string[];
  skippedDailyQuota: string[];
  skippedInvalidModel: string[];
}

function buildCandidatePlan(
  preferredModels: string[],
  chatbotId: ChatbotId,
  operation: string
): CandidatePlan {
  const now = Date.now();
  const ready: string[] = [];
  const coolingDown: Array<{ model: string; until: number; reason: CooldownReason }> = [];
  const skippedDailyQuota: string[] = [];
  const skippedInvalidModel: string[] = [];

  for (const model of preferredModels) {
    const entry = modelCooldowns.get(model);
    if (!entry || entry.until <= now) {
      if (entry) modelCooldowns.delete(model);
      ready.push(model);
      continue;
    }

    const remainingMs = entry.until - now;
    if (entry.reason === 'daily_quota') {
      skippedDailyQuota.push(model);
      console.warn(
        `[AI Nexus AI] Skipping model (${operation}) bot=${chatbotId} model=${model} reason=daily_quota_exhausted remainingMs=${remainingMs}`
      );
      continue;
    }
    if (entry.reason === 'invalid_model') {
      skippedInvalidModel.push(model);
      console.warn(
        `[AI Nexus AI] Skipping model (${operation}) bot=${chatbotId} model=${model} reason=invalid_model remainingMs=${remainingMs}`
      );
      continue;
    }

    console.warn(
      `[AI Nexus AI] Deferring model (${operation}) bot=${chatbotId} model=${model} reason=${entry.reason}_cooldown remainingMs=${remainingMs}`
    );
    coolingDown.push({ model, until: entry.until, reason: entry.reason });
  }

  coolingDown.sort((a, b) => a.until - b.until);
  return {
    candidates: [...ready, ...coolingDown.map((c) => c.model)],
    skippedDailyQuota,
    skippedInvalidModel,
  };
}

function setModelCooldown(
  model: string,
  reason: CooldownReason,
  durationMs: number
): void {
  const existing = modelCooldowns.get(model);
  const nextUntil = Date.now() + durationMs;
  if (!existing || nextUntil > existing.until || reason === 'daily_quota' || reason === 'invalid_model') {
    modelCooldowns.set(model, { until: nextUntil, reason });
  }
}

export async function executeWithRetryAndFallback<T>(
  operation: string,
  chatbotId: ChatbotId,
  preferredModels: string[],
  fn: (model: string, signal?: AbortSignal) => Promise<T>,
  deps: RetryExecutionDeps = {}
): Promise<T> {
  const sleep = deps.sleep || sleepWithAbort;
  const randomFn = deps.random || Math.random;
  const signal = deps.signal;

  const configuredChain = getConfiguredModelChain(preferredModels);
  const plan = buildCandidatePlan(configuredChain, chatbotId, operation);

  if (plan.candidates.length === 0) {
    if (plan.skippedInvalidModel.length > 0 && plan.skippedDailyQuota.length === 0) {
      throw new AIServiceError(
        'All configured AI models are invalid or unsupported for this API project. Please verify GEMINI_MODEL and GEMINI_FALLBACK_MODELS.',
        404,
        'INVALID_MODEL_CONFIG',
        'NOT_FOUND'
      );
    }
    throw new AIServiceError(
      'All configured AI models have reached their daily usage quota. Please try again after the quota resets.',
      429,
      'RESOURCE_EXHAUSTED',
      'RESOURCE_EXHAUSTED'
    );
  }

  const candidates = plan.candidates;
  // Never duplicate model attempts across a multi-model chain; allow 1 retry if only a single model is configured/active.
  const effectiveMaxAttempts =
    candidates.length > 1
      ? Math.min(MAX_RETRY_ATTEMPTS, candidates.length)
      : 2;

  const attemptedModels = new Set<string>();
  const attemptErrors: Array<{ model: string; error: AIServiceError; category: ErrorCategory }> = [];

  let currentModelIdx = 0;

  for (let totalAttempt = 1; totalAttempt <= effectiveMaxAttempts; totalAttempt++) {
    if (signal?.aborted) {
      throw createAbortError();
    }

    const model = candidates[currentModelIdx];
    attemptedModels.add(model);
    const startedAt = Date.now();

    try {
      const result = await fn(model, signal);
      modelCooldowns.delete(model);
      if (totalAttempt > 1 || model !== configuredChain[0]) {
        console.log(
          `[AI Nexus AI] Recovered (${operation}) bot=${chatbotId} model=${model} attempt=${totalAttempt}/${effectiveMaxAttempts} durationMs=${Date.now() - startedAt}`
        );
      }
      return result;
    } catch (err) {
      if (signal?.aborted) {
        throw createAbortError();
      }
      if (isAbortLikeError(err) && signal?.aborted) {
        throw createAbortError();
      }

      if (err instanceof AIServiceError && err.alreadyStreamed) {
        throw err;
      }

      const details = extractErrorDetails(err);
      const normalized = normalizeGeminiError(err, model);
      const category = classifyErrorCategory(details, normalized);
      const isModelNotFound = category === 'INVALID_MODEL';
      const retryable = isTemporaryError(details);
      const canSwitchOrRetry = retryable || (isModelNotFound && candidates.length > attemptedModels.size);

      attemptErrors.push({ model, error: normalized, category });

      console.warn(
        `[AI Nexus AI] Error (${operation}) bot=${chatbotId} failedModel=${model} category=${category} httpStatus=${details.httpStatus ?? normalized.status ?? 'unknown'} geminiStatus=${details.geminiStatus ?? 'unknown'} code=${normalized.code} retryable=${retryable} attempt=${totalAttempt}/${effectiveMaxAttempts} retryAfterMs=${details.retryAfterMs ?? 'none'} durationMs=${Date.now() - startedAt} message="${details.message.slice(0, 500)}"`
      );

      if (category === 'DAILY_QUOTA') {
        setModelCooldown(model, 'daily_quota', DAILY_QUOTA_COOLDOWN_MS);
      } else if (category === 'INVALID_MODEL') {
        setModelCooldown(model, 'invalid_model', INVALID_MODEL_COOLDOWN_MS);
      } else if (category === 'RATE_LIMIT') {
        const cooldownMs = Math.max(RATE_LIMIT_COOLDOWN_MS, details.retryAfterMs || 0);
        setModelCooldown(model, 'rate_limit', cooldownMs);
      } else if (category === 'UPSTREAM_TIMEOUT') {
        setModelCooldown(model, 'timeout', TIMEOUT_COOLDOWN_MS);
      } else if (category === 'OVERLOAD' || category === 'BAD_GATEWAY' || category === 'INTERNAL' || category === 'NETWORK_ERROR') {
        setModelCooldown(model, 'overload', OVERLOAD_COOLDOWN_MS);
      }

      if (!canSwitchOrRetry) {
        if (isModelNotFound) {
          break;
        }
        throw normalized;
      }

      if (totalAttempt >= effectiveMaxAttempts) {
        break;
      }

      // Find the next untried model in the candidate chain (never equals `model`)
      const nextIdx = candidates.findIndex(
        (candidate) => candidate !== model && !attemptedModels.has(candidate)
      );

      if (nextIdx !== -1) {
        const nextModel = candidates[nextIdx];
        const isImmediateSwitch =
          category === 'DAILY_QUOTA' || category === 'INVALID_MODEL';
        const delayMs = isImmediateSwitch
          ? 150 + Math.floor(randomFn() * 150)
          : computeRetryDelayMs(totalAttempt, undefined, randomFn);

        console.warn(
          `[AI Nexus AI] Switching fallback (${operation}) bot=${chatbotId} failedModel=${model} nextModel=${nextModel} category=${category} retry=${totalAttempt + 1}/${effectiveMaxAttempts} delayMs=${delayMs}`
        );

        deps.onRetry?.({
          attempt: totalAttempt + 1,
          maxAttempts: effectiveMaxAttempts,
          delayMs,
          model: nextModel,
          code: normalized.code,
        });

        currentModelIdx = nextIdx;
        await sleep(delayMs, signal);
        continue;
      }

      // Sole remaining candidate: never retry exhausted daily quota or invalid model,
      // and never log a misleading `nextModel=<sameModel>`.
      if (
        candidates.length === 1 &&
        category !== 'DAILY_QUOTA' &&
        category !== 'INVALID_MODEL'
      ) {
        const delayMs = computeRetryDelayMs(
          totalAttempt,
          details.retryAfterMs,
          randomFn
        );

        console.warn(
          `[AI Nexus AI] Retrying sole model (${operation}) bot=${chatbotId} model=${model} category=${category} retry=${totalAttempt + 1}/${effectiveMaxAttempts} delayMs=${delayMs}`
        );

        deps.onRetry?.({
          attempt: totalAttempt + 1,
          maxAttempts: effectiveMaxAttempts,
          delayMs,
          model,
          code: normalized.code,
        });

        await sleep(delayMs, signal);
        continue;
      }

      break;
    }
  }

  // Build clear final error when all attempted/configured models failed
  const totalModelsTriedOrSkipped =
    attemptedModels.size +
    plan.skippedDailyQuota.length +
    plan.skippedInvalidModel.length;

  const allInvalid =
    attemptErrors.length > 0 &&
    attemptErrors.every((entry) => entry.category === 'INVALID_MODEL') &&
    plan.skippedDailyQuota.length === 0;

  if (allInvalid) {
    throw new AIServiceError(
      'All configured AI models are invalid or unsupported for this API project. Please verify GEMINI_MODEL and GEMINI_FALLBACK_MODELS.',
      404,
      'INVALID_MODEL_CONFIG',
      'NOT_FOUND',
      attemptErrors[attemptErrors.length - 1]?.model
    );
  }

  const allQuotaExhausted =
    attemptErrors.length > 0 &&
    attemptErrors.every(
      (entry) =>
        entry.category === 'DAILY_QUOTA' || entry.category === 'RATE_LIMIT'
    );

  if (allQuotaExhausted) {
    const anyDaily = attemptErrors.some((entry) => entry.category === 'DAILY_QUOTA');
    throw new AIServiceError(
      anyDaily
        ? 'All configured AI models have reached their daily usage quota. Please try again after quota resets or configure an upgraded API key.'
        : 'All configured AI models are temporarily rate-limited. Please wait a brief moment and try again.',
      429,
      'RESOURCE_EXHAUSTED',
      'RESOURCE_EXHAUSTED',
      attemptErrors[attemptErrors.length - 1]?.model
    );
  }

  if (totalModelsTriedOrSkipped > 1 && attemptErrors.length > 1) {
    const allTimeouts = attemptErrors.every(
      (entry) => entry.category === 'UPSTREAM_TIMEOUT'
    );
    if (allTimeouts) {
      throw new AIServiceError(
        'All configured AI models timed out before responding. Please try sending your message again.',
        504,
        'UPSTREAM_TIMEOUT',
        'DEADLINE_EXCEEDED',
        attemptErrors[attemptErrors.length - 1]?.model
      );
    }

    throw new AIServiceError(
      'All configured AI models are currently busy or temporarily unavailable. Please try sending your message again in a few moments.',
      503,
      'ALL_MODELS_UNAVAILABLE',
      'UNAVAILABLE',
      attemptErrors[attemptErrors.length - 1]?.model
    );
  }

  throw (
    attemptErrors[attemptErrors.length - 1]?.error ||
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
  firstByteTimeoutMs?: number;
  streamIdleTimeoutMs?: number;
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
  const firstByteTimeoutMs =
    options.firstByteTimeoutMs ?? FIRST_BYTE_TIMEOUT_MS;
  const streamIdleTimeoutMs =
    options.streamIdleTimeoutMs ?? STREAM_IDLE_TIMEOUT_MS;

  const formattedHistory: Content[] = history.slice(-16).map((msg) => ({
    role: msg.role === 'user' ? 'user' : 'model',
    parts: [{ text: msg.content }],
  }));

  return executeWithRetryAndFallback(
    'stream-reply',
    chatbotId,
    modelChain,
    async (model, parentSignal) => {
      const attemptController = new AbortController();
      let emittedAnyChunk = false;
      let timedOutKind: 'first_byte' | 'idle' | null = null;
      let firstByteTimer: ReturnType<typeof setTimeout> | null = null;
      let idleTimer: ReturnType<typeof setTimeout> | null = null;
      let activeIterator: AsyncIterator<{ text?: string }> | null = null;

      const onParentAbort = () => {
        attemptController.abort(createAbortError());
      };

      if (parentSignal?.aborted) {
        throw createAbortError();
      }
      parentSignal?.addEventListener('abort', onParentAbort, { once: true });

      const clearTimers = () => {
        if (firstByteTimer) {
          clearTimeout(firstByteTimer);
          firstByteTimer = null;
        }
        if (idleTimer) {
          clearTimeout(idleTimer);
          idleTimer = null;
        }
      };

      const armIdleTimer = () => {
        if (idleTimer) clearTimeout(idleTimer);
        idleTimer = setTimeout(() => {
          timedOutKind = 'idle';
          attemptController.abort(
            new Error(`ETIMEDOUT: stream-idle:${model} timed out after ${streamIdleTimeoutMs}ms`)
          );
        }, streamIdleTimeoutMs);
      };

      firstByteTimer = setTimeout(() => {
        timedOutKind = 'first_byte';
        attemptController.abort(
          new Error(`ETIMEDOUT: stream-open:${model} timed out after ${firstByteTimeoutMs}ms`)
        );
      }, firstByteTimeoutMs);

      const timeoutRacePromise = new Promise<never>((_, reject) => {
        attemptController.signal.addEventListener(
          'abort',
          () => {
            if (parentSignal?.aborted) {
              reject(createAbortError());
              return;
            }
            if (timedOutKind) {
              const ms = timedOutKind === 'first_byte' ? firstByteTimeoutMs : streamIdleTimeoutMs;
              reject(new Error(`ETIMEDOUT: stream-${timedOutKind}:${model} timed out after ${ms}ms`));
              return;
            }
            reject(createAbortError());
          },
          { once: true }
        );
      });
      // Prevent unhandled rejection if the stream completes or errors normally first
      timeoutRacePromise.catch(() => {});

      try {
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

        const streamPromise = chat.sendMessageStream({
          message: userMessage,
          config: { abortSignal: attemptController.signal },
        });
        streamPromise.catch(() => {});

        const stream = await Promise.race([
          streamPromise,
          timeoutRacePromise,
        ]);

        const iterator = stream[Symbol.asyncIterator]();
        activeIterator = iterator;
        let fullText = '';

        while (true) {
          const nextPromise = iterator.next();
          nextPromise.catch(() => {});
          const step = await Promise.race([nextPromise, timeoutRacePromise]);
          if (step.done) break;

          if (attemptController.signal.aborted) {
            if (parentSignal?.aborted) throw createAbortError();
            if (timedOutKind) {
              throw new Error(`ETIMEDOUT: stream-${timedOutKind}:${model} timed out`);
            }
            throw createAbortError();
          }

          const piece = step.value?.text || '';
          if (piece) {
            if (!emittedAnyChunk && firstByteTimer) {
              clearTimeout(firstByteTimer);
              firstByteTimer = null;
            }
            emittedAnyChunk = true;
            fullText += piece;
            onChunk(piece);
            armIdleTimer();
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
        if (parentSignal?.aborted) {
          throw createAbortError();
        }
        if (timedOutKind && !emittedAnyChunk) {
          const ms = timedOutKind === 'first_byte' ? firstByteTimeoutMs : streamIdleTimeoutMs;
          throw new Error(`ETIMEDOUT: stream-${timedOutKind}:${model} timed out after ${ms}ms`);
        }
        if (emittedAnyChunk) {
          const effectiveErr = timedOutKind
            ? new Error(`ETIMEDOUT: stream-${timedOutKind}:${model} timed out`)
            : err;
          const normalized = normalizeGeminiError(effectiveErr, model);
          normalized.alreadyStreamed = true;
          normalized.message =
            'The connection was interrupted mid-response. The partial answer has been kept below—click Retry to generate a complete response.';
          throw normalized;
        }
        throw err;
      } finally {
        clearTimers();
        parentSignal?.removeEventListener('abort', onParentAbort);
        if (attemptController.signal.aborted && activeIterator && typeof activeIterator.return === 'function') {
          await activeIterator.return().catch(() => {});
        }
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
