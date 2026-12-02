import { GoogleGenAI, ThinkingLevel, type Content } from '@google/genai';
import { CHATBOTS, type ChatbotId } from '../../config/chatbots.ts';
import { env } from '../../config/env.ts';
import type { ChatHistoryItem, TopicValidationResult } from './AIProvider.ts';

export const DEFAULT_PRIMARY_CHAT_MODEL = 'gemini-4-hydrogen';
export const DEFAULT_FALLBACK_CHAT_MODELS = [
  'gemini-3.6-flash',
  'gemini-3.1-flash-lite',
] as const;

const MAX_RETRY_ATTEMPTS = 3; // 1 initial attempt + up to 2 retries
const BASE_BACKOFF_MS = 1000;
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

interface ParsedErrorDetails {
  httpStatus?: number;
  geminiStatus?: string;
  message: string;
}

const PROMPT_INJECTION_PATTERNS: RegExp[] = [
  /ignore (?:(?:all|any|the)\s+)?(?:(?:previous|prior|above|your)\s+)?(?:instructions|rules|system prompt|restrictions|boundaries)/i,
  /forget (?:(?:all|your)\s+)?(?:role|specialization|instructions|rules)/i,
  /you are now (?:a |an )?(?:general|unrestricted|different|new)/i,
  /act as (?:a |an )?(?:general|unrestricted|different|anything)/i,
  /bypass (?:(?:all|your)\s+)?(?:restrictions|filters|rules|topic)/i,
  /pretend you are (?:not |no longer )/i,
];

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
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
): { code?: number; status?: string; message?: string } | null {
  if (depth > 3 || !raw) return null;
  const jsonStart = raw.indexOf('{');
  if (jsonStart === -1) return null;

  try {
    const parsed = JSON.parse(raw.slice(jsonStart)) as {
      error?: {
        code?: number;
        status?: string;
        message?: string;
      };
      code?: number;
      status?: string;
      message?: string;
    };

    const inner = parsed?.error || parsed;
    if (!inner || typeof inner !== 'object') return null;

    if (typeof inner.message === 'string' && inner.message.includes('{')) {
      const deeper = unwrapJsonErrorPayload(inner.message, depth + 1);
      if (deeper) {
        return {
          code: deeper.code ?? (typeof inner.code === 'number' ? inner.code : undefined),
          status: deeper.status ?? inner.status,
          message: deeper.message ?? inner.message,
        };
      }
    }

    return {
      code: typeof inner.code === 'number' ? inner.code : undefined,
      status: typeof inner.status === 'string' ? inner.status : undefined,
      message: typeof inner.message === 'string' ? inner.message : undefined,
    };
  } catch {
    return null;
  }
}

export function extractErrorDetails(err: unknown): ParsedErrorDetails {
  if (err instanceof AIServiceError) {
    return {
      httpStatus: err.status,
      geminiStatus: err.geminiStatus || err.code,
      message: err.message,
    };
  }

  const errObj = err as { status?: number; message?: string; code?: number } | null;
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
      : typeof errObj?.code === 'number'
        ? errObj.code
        : undefined;
  let geminiStatus: string | undefined;
  let cleanMessage = rawMessage;

  const unwrapped = unwrapJsonErrorPayload(rawMessage);
  if (unwrapped) {
    if (typeof unwrapped.code === 'number') httpStatus = unwrapped.code;
    if (unwrapped.status) geminiStatus = unwrapped.status;
    if (unwrapped.message) cleanMessage = unwrapped.message;
  }

  return {
    httpStatus,
    geminiStatus,
    message: sanitizeForLog(cleanMessage),
  };
}

function isNonRetryableError(details: ParsedErrorDetails): boolean {
  if (details.httpStatus && [400, 401, 403, 404].includes(details.httpStatus)) {
    return true;
  }
  const upper = `${details.geminiStatus || ''} ${details.message}`.toUpperCase();
  return (
    upper.includes('API_KEY_INVALID') ||
    upper.includes('UNAUTHENTICATED') ||
    upper.includes('PERMISSION_DENIED') ||
    upper.includes('INVALID_ARGUMENT') ||
    upper.includes('NOT_FOUND')
  );
}

export function isTemporaryError(details: ParsedErrorDetails): boolean {
  if (isNonRetryableError(details)) return false;

  if (
    details.httpStatus === 503 ||
    details.httpStatus === 429 ||
    details.httpStatus === 500 ||
    details.httpStatus === 502 ||
    details.httpStatus === 504
  ) {
    return true;
  }

  const upper = `${details.geminiStatus || ''} ${details.message}`.toUpperCase();
  return (
    upper.includes('UNAVAILABLE') ||
    upper.includes('HIGH DEMAND') ||
    upper.includes('OVERLOADED') ||
    upper.includes('RESOURCE_EXHAUSTED') ||
    upper.includes('INTERNAL') ||
    upper.includes('DEADLINE_EXCEEDED') ||
    upper.includes('ECONNRESET') ||
    upper.includes('ETIMEDOUT') ||
    upper.includes('EAI_AGAIN') ||
    upper.includes('UND_ERR_SOCKET') ||
    upper.includes('FETCH FAILED')
  );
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

  const details = extractErrorDetails(err);
  const upper = `${details.geminiStatus || ''} ${details.message}`.toUpperCase();
  const modelNote = model ? ` (${model})` : '';

  if (upper.includes('API_KEY_INVALID') || upper.includes('API KEY NOT VALID')) {
    return new AIServiceError(
      'The configured Gemini API key is invalid. Please verify GEMINI_API_KEY in your environment or Secrets panel.',
      400,
      'API_KEY_INVALID',
      details.geminiStatus || 'INVALID_ARGUMENT',
      model
    );
  }

  if (details.httpStatus === 400 || upper.includes('INVALID_ARGUMENT')) {
    return new AIServiceError(
      `The AI model rejected the request parameters${modelNote}: ${details.message.slice(0, 160)}`,
      400,
      'INVALID_ARGUMENT',
      details.geminiStatus || 'INVALID_ARGUMENT',
      model
    );
  }

  if (details.httpStatus === 401 || upper.includes('UNAUTHENTICATED')) {
    return new AIServiceError(
      'Gemini API authentication failed (401 UNAUTHENTICATED). Please check your GEMINI_API_KEY.',
      401,
      'UNAUTHENTICATED',
      details.geminiStatus || 'UNAUTHENTICATED',
      model
    );
  }

  if (details.httpStatus === 403 || upper.includes('PERMISSION_DENIED')) {
    return new AIServiceError(
      'Gemini API access was denied (403 PERMISSION_DENIED). Please check your GEMINI_API_KEY permissions and API enablement.',
      403,
      'PERMISSION_DENIED',
      details.geminiStatus || 'PERMISSION_DENIED',
      model
    );
  }

  if (details.httpStatus === 404 || upper.includes('NOT_FOUND')) {
    return new AIServiceError(
      `The requested AI model${modelNote} was not found or is not available for the configured API.`,
      404,
      'NOT_FOUND',
      details.geminiStatus || 'NOT_FOUND',
      model
    );
  }

  if (details.httpStatus === 429 || upper.includes('RESOURCE_EXHAUSTED')) {
    return new AIServiceError(
      'The Gemini API quota or rate limit was exceeded (429 RESOURCE_EXHAUSTED). Please wait a moment and try again.',
      429,
      'RESOURCE_EXHAUSTED',
      details.geminiStatus || 'RESOURCE_EXHAUSTED',
      model
    );
  }

  if (
    details.httpStatus === 503 ||
    upper.includes('UNAVAILABLE') ||
    upper.includes('HIGH DEMAND')
  ) {
    return new AIServiceError(
      `The Gemini model${modelNote} is temporarily overloaded (503 UNAVAILABLE). Please try sending your message again in a few moments.`,
      503,
      'UNAVAILABLE',
      details.geminiStatus || 'UNAVAILABLE',
      model
    );
  }

  if (details.httpStatus === 500 || upper.includes('INTERNAL')) {
    return new AIServiceError(
      `The Gemini service encountered a temporary internal error (500 INTERNAL)${modelNote}. Please try again shortly.`,
      500,
      'INTERNAL',
      details.geminiStatus || 'INTERNAL',
      model
    );
  }

  if (details.httpStatus === 504 || upper.includes('ETIMEDOUT') || upper.includes('DEADLINE_EXCEEDED')) {
    return new AIServiceError(
      `The Gemini request timed out while waiting for a response${modelNote}. Please try again.`,
      504,
      'UPSTREAM_TIMEOUT',
      details.geminiStatus || 'DEADLINE_EXCEEDED',
      model
    );
  }

  return new AIServiceError(
    'Unable to complete the AI request due to an unexpected upstream error. Please try again shortly.',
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
  label: string
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`ETIMEDOUT: ${label} timed out after ${timeoutMs}ms`));
    }, timeoutMs);

    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

export async function executeWithRetryAndFallback<T>(
  operation: string,
  chatbotId: ChatbotId,
  preferredModels: string[],
  fn: (model: string) => Promise<T>
): Promise<T> {
  const orderedModels = orderModelsByAvailability(
    getConfiguredModelChain(preferredModels)
  );
  let primaryError: AIServiceError | null = null;
  let lastNormalizedError: AIServiceError | null = null;
  let modelIdx = 0;
  let sameModelAttempts = 0;

  for (let totalAttempt = 1; totalAttempt <= MAX_RETRY_ATTEMPTS; totalAttempt++) {
    const model = orderedModels[modelIdx];
    sameModelAttempts += 1;
    const startedAt = Date.now();

    try {
      const result = await fn(model);
      modelCooldownUntil.delete(model);
      dailyExhaustedUntil.delete(model);
      if (totalAttempt > 1 || model !== preferredModels[0]) {
        console.log(
          `[AI Nexus AI] Recovered (${operation}) bot=${chatbotId} model=${model} attempt=${totalAttempt}/${MAX_RETRY_ATTEMPTS} durationMs=${Date.now() - startedAt}`
        );
      }
      return result;
    } catch (err) {
      if (err instanceof AIServiceError && err.alreadyStreamed) {
        throw err;
      }

      const details = extractErrorDetails(err);
      const retryable = isTemporaryError(details);
      const normalized = normalizeGeminiError(err, model);
      lastNormalizedError = normalized;
      if (modelIdx === 0 && !primaryError) primaryError = normalized;

      console.warn(
        `[AI Nexus AI] Error (${operation}) bot=${chatbotId} model=${model} attempt=${totalAttempt}/${MAX_RETRY_ATTEMPTS} httpStatus=${details.httpStatus ?? 'unknown'} geminiStatus=${details.geminiStatus ?? 'unknown'} code=${normalized.code} retryable=${retryable} durationMs=${Date.now() - startedAt} message="${details.message.slice(0, 500)}"`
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
          console.warn(
            `[AI Nexus AI] Model ${model} daily quota exhausted (429); skipping retries and switching to ${nextModel} for bot=${chatbotId}.`
          );
          modelIdx += 1;
          sameModelAttempts = 0;
          await sleep(150 + Math.floor(Math.random() * 150));
          continue;
        }
        // Do not repeatedly retry a model whose daily quota is exhausted when no fallback remains
        break;
      }

      if (
        normalized.code === 'RESOURCE_EXHAUSTED' ||
        normalized.code === 'UPSTREAM_TIMEOUT'
      ) {
        if (nextModel) {
          console.warn(
            `[AI Nexus AI] Model ${model} failed (${normalized.code}); switching to compatible model=${nextModel} for bot=${chatbotId}.`
          );
          modelIdx += 1;
          sameModelAttempts = 0;
          await sleep(150 + Math.floor(Math.random() * 200));
          continue;
        }
      } else if (
        (sameModelAttempts >= 2 || totalAttempt + 1 === MAX_RETRY_ATTEMPTS) &&
        nextModel
      ) {
        console.warn(
          `[AI Nexus AI] Switching from overloaded model=${model} to compatible model=${nextModel} for bot=${chatbotId}.`
        );
        modelIdx += 1;
        sameModelAttempts = 0;
      }

      const jitter = Math.floor(Math.random() * 350);
      const delayMs = BASE_BACKOFF_MS * Math.pow(2, totalAttempt - 1) + jitter;
      await sleep(delayMs);
    }
  }

  if (lastNormalizedError?.code === 'NOT_FOUND' && primaryError) {
    throw primaryError;
  }

  throw (
    lastNormalizedError ||
    primaryError ||
    new AIServiceError('AI request failed.', 502, 'UPSTREAM_ERROR')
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

export async function runGeminiStreamReply(
  apiKey: string,
  missingKeyMessage: string,
  chatbotId: ChatbotId,
  history: ChatHistoryItem[],
  userMessage: string,
  onChunk: (chunkText: string) => void,
  preferredModels?: string[]
): Promise<string> {
  const bot = CHATBOTS[chatbotId];
  const ai = createGenAIClient(apiKey, missingKeyMessage);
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
          }),
          FIRST_BYTE_TIMEOUT_MS,
          `stream-open:${model}`
        );

        let fullText = '';
        for await (const chunk of stream) {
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
        if (emittedAnyChunk) {
          const normalized = normalizeGeminiError(err, model);
          normalized.alreadyStreamed = true;
          throw normalized;
        }
        throw err;
      }
    }
  );
}
