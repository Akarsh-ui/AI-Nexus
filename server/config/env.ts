import crypto from 'crypto';
import dotenv from 'dotenv';

dotenv.config();

export type AppEnvironment = 'development' | 'local';
export type AIProviderType = 'aistudio-dev' | 'local-gemini';
export type DatabaseProviderType = 'dev-sqlite' | 'mongodb';

// Ephemeral in-memory fallback when JWT_SECRET is unset in development preview.
// Never hardcoded as a static literal; local deployments should set JWT_SECRET in .env.
const ephemeralJwtSecret = crypto.randomBytes(32).toString('hex');

function resolveAppEnvironment(): AppEnvironment {
  const raw = (process.env.APP_ENV || '').trim().toLowerCase();
  if (raw === 'local') return 'local';
  if (raw === 'development' || raw === 'dev') return 'development';

  // Automatic detection when APP_ENV is omitted:
  // If running inside Google AI Studio / Cloud Run preview without MONGODB_URI, use 'development'.
  // If MONGODB_URI is explicitly provided, prefer 'local' MongoDB setup.
  if ((process.env.MONGODB_URI || '').trim()) {
    return 'local';
  }
  return 'development';
}

const DEFAULT_PRIMARY_GEMINI_MODEL = 'gemini-4-hydrogen';
const DEFAULT_FALLBACK_GEMINI_MODELS = [
  'gemini-3.6-flash',
  'gemini-3.1-flash-lite',
];

function parseFallbackModels(raw?: string): string[] {
  if (!raw || !raw.trim()) {
    return [...DEFAULT_FALLBACK_GEMINI_MODELS];
  }
  const parsed = raw
    .split(',')
    .map((m) => m.trim())
    .filter(Boolean);
  return parsed.length > 0 ? parsed : [...DEFAULT_FALLBACK_GEMINI_MODELS];
}

const appEnv = resolveAppEnvironment();
const mongodbUri = (process.env.MONGODB_URI || '').trim();
const geminiApiKey = (process.env.GEMINI_API_KEY || '').trim();
const geminiModel =
  (process.env.GEMINI_MODEL || '').trim() || DEFAULT_PRIMARY_GEMINI_MODEL;
const geminiFallbackModels = parseFallbackModels(
  process.env.GEMINI_FALLBACK_MODELS
);

const aiProvider: AIProviderType =
  appEnv === 'local' ? 'local-gemini' : 'aistudio-dev';

const dbProvider: DatabaseProviderType =
  appEnv === 'local' || Boolean(mongodbUri) ? 'mongodb' : 'dev-sqlite';

const nodeEnv = process.env.NODE_ENV || 'development';
const rawJwtSecret = (process.env.JWT_SECRET || '').trim();

if (nodeEnv === 'production' && rawJwtSecret.length < 32) {
  console.warn(
    '[AI Nexus] JWT_SECRET is not configured (or under 32 chars). Using an auto-generated runtime secret; set JWT_SECRET in production environment variables for persistent sessions across restarts.'
  );
}

export const env = {
  appEnv,
  aiProvider,
  dbProvider,
  port: Number(process.env.PORT) || 3000,
  nodeEnv,
  geminiApiKey,
  geminiModel,
  geminiFallbackModels,
  mongodbUri,
  jwtSecret: rawJwtSecret.length >= 16 ? rawJwtSecret : ephemeralJwtSecret,
  jwtExpiresIn: (process.env.JWT_EXPIRES_IN || '1d').trim(),
  clientUrl: (process.env.CLIENT_URL || 'http://localhost:3000').trim(),
  appUrl: (process.env.APP_URL || '').trim(),
  adminSetupPasscode: (process.env.ADMIN_SETUP_PASSCODE || '').trim(),
};

const configuredOrigins = new Set(
  [env.clientUrl, env.appUrl]
    .map((u) => u.replace(/\/+$/, ''))
    .filter(Boolean)
);

const devPreviewOrigins = new Set([
  `http://localhost:${env.port}`,
  `http://127.0.0.1:${env.port}`,
  'http://localhost:3000',
  'http://127.0.0.1:3000',
]);

export function isAllowedOrigin(origin?: string): boolean {
  if (!origin) return true;
  const normalized = origin.replace(/\/+$/, '');
  if (configuredOrigins.has(normalized)) {
    return true;
  }
  if (env.nodeEnv !== 'production' || env.appEnv === 'development') {
    if (devPreviewOrigins.has(normalized)) return true;
    try {
      const parsed = new URL(normalized);
      if (parsed.hostname.endsWith('.run.app')) {
        return true;
      }
    } catch {
      return false;
    }
  }
  return false;
}

export function getServiceStatus() {
  return {
    appEnv: env.appEnv,
    aiProvider: env.aiProvider,
    dbProvider: env.dbProvider,
    mongoConfigured: Boolean(env.mongodbUri),
    geminiConfigured: Boolean(env.geminiApiKey),
  };
}
