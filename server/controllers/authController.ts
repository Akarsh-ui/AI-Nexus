import bcrypt from 'bcryptjs';
import type { Response } from 'express';
import {
  setAuthCookie,
  clearAuthCookie,
  signAuthToken,
  type AuthenticatedRequest,
  type SafeUserRecord,
} from '../middleware/auth.ts';
import { getDatabaseProvider, type UserRecord } from '../providers/db/index.ts';
import { loginSchema, registerSchema } from '../validators/schemas.ts';

function serializeUser(user: UserRecord | SafeUserRecord) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    profileImage: user.profileImage,
    role: user.role,
    favorites: user.favorites || [],
    preferences: {
      theme: user.preferences?.theme || 'dark',
      preferredChatbot: user.preferences?.preferredChatbot || 'studysphere',
      customBotNames: user.preferences?.customBotNames || {},
      fontSize: user.preferences?.fontSize || 'medium',
      showFeedbackButtons: user.preferences?.showFeedbackButtons ?? true,
    },
    createdAt: user.createdAt,
  };
}

export async function register(req: AuthenticatedRequest, res: Response): Promise<void> {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Invalid registration input.',
    });
    return;
  }

  const { name, email, password } = parsed.data;
  const db = getDatabaseProvider();

  const existing = await db.findUserByEmail(email);
  if (existing) {
    res.status(409).json({
      error: 'An account with this email address already exists.',
    });
    return;
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const user = await db.createUser({
    name,
    email,
    passwordHash,
    role: 'user',
  });

  const token = signAuthToken({ userId: user.id, role: user.role }, false);
  setAuthCookie(res, token, false);

  res.status(201).json({
    user: serializeUser(user),
    token,
  });
}

export async function login(req: AuthenticatedRequest, res: Response): Promise<void> {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Invalid login credentials.',
    });
    return;
  }

  const { email, password, rememberMe } = parsed.data;
  const db = getDatabaseProvider();

  const user = await db.findUserByEmail(email);
  if (!user) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }

  const isValid = await bcrypt.compare(password, user.passwordHash);
  if (!isValid) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }

  const token = signAuthToken({ userId: user.id, role: user.role }, rememberMe);
  setAuthCookie(res, token, rememberMe);

  res.status(200).json({
    user: serializeUser(user),
    token,
  });
}

export async function logout(_req: AuthenticatedRequest, res: Response): Promise<void> {
  clearAuthCookie(res);
  res.status(200).json({ message: 'Logged out successfully.' });
}

export async function me(req: AuthenticatedRequest, res: Response): Promise<void> {
  if (!req.user) {
    res.status(401).json({ error: 'Not authenticated.' });
    return;
  }
  res.status(200).json({ user: serializeUser(req.user) });
}

export { serializeUser };
