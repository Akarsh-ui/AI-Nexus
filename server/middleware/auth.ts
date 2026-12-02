import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.ts';
import { getDatabaseProvider, type UserRecord } from '../providers/db/index.ts';

export const AUTH_COOKIE_NAME = 'ai_nexus_token';

export interface AuthTokenPayload {
  userId: string;
  role: 'user' | 'admin';
}

export type SafeUserRecord = Omit<UserRecord, 'passwordHash'>;

export interface AuthenticatedRequest extends Request {
  user?: SafeUserRecord;
  authPayload?: AuthTokenPayload;
}

export function signAuthToken(payload: AuthTokenPayload, rememberMe = false): string {
  const expiresIn = rememberMe ? '7d' : env.jwtExpiresIn;
  return jwt.sign(payload, env.jwtSecret, {
    expiresIn: expiresIn as jwt.SignOptions['expiresIn'],
  });
}

export function setAuthCookie(res: Response, token: string, rememberMe = false): void {
  const maxAgeMs = rememberMe ? 7 * 24 * 60 * 60 * 1000 : 24 * 60 * 60 * 1000;
  const cookieParts = [
    `${AUTH_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${Math.floor(maxAgeMs / 1000)}`,
    'SameSite=None',
    'Secure',
    'Partitioned',
  ];
  res.setHeader('Set-Cookie', cookieParts.join('; '));
}

export function clearAuthCookie(res: Response): void {
  const cookieParts = [
    `${AUTH_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'Max-Age=0',
    'SameSite=None',
    'Secure',
    'Partitioned',
  ];
  res.setHeader('Set-Cookie', cookieParts.join('; '));
}

export function extractTokenFromRequest(req: Request): {
  token: string | null;
  source: 'header' | 'cookie' | null;
} {
  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    if (token) return { token, source: 'header' };
  }

  const cookieToken = req.cookies?.[AUTH_COOKIE_NAME];
  if (typeof cookieToken === 'string' && cookieToken.trim()) {
    return { token: cookieToken.trim(), source: 'cookie' };
  }

  return { token: null, source: null };
}

function verifySameOriginForCookieMutation(req: Request): boolean {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    return true;
  }

  if (req.headers['x-requested-with'] === 'AINexusClient') {
    return true;
  }

  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] || req.headers.host) as string | undefined;
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost === host) return true;
    } catch {
      return false;
    }
  }

  return false;
}

export async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { token, source } = extractTokenFromRequest(req);
    if (!token) {
      res.status(401).json({ error: 'Authentication required. Please log in.' });
      return;
    }

    if (source === 'cookie' && !verifySameOriginForCookieMutation(req)) {
      res.status(403).json({ error: 'Cross-site request validation failed.' });
      return;
    }

    const decoded = jwt.verify(token, env.jwtSecret) as AuthTokenPayload;
    const user = await getDatabaseProvider().findUserById(decoded.userId);
    if (!user) {
      res.status(401).json({ error: 'Session expired or user no longer exists.' });
      return;
    }

    const { passwordHash: _omitted, ...safeUser } = user;
    req.user = safeUser;
    req.authPayload = { userId: user.id, role: user.role };
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired authentication token.' });
  }
}

export function requireAdmin(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  if (!req.user || req.user.role !== 'admin') {
    res.status(403).json({ error: 'Administrator privileges are required to access this resource.' });
    return;
  }
  next();
}
