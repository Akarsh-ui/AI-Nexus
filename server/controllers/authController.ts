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
import {
  changePasswordSchema,
  deleteAccountSchema,
  loginSchema,
  registerSchema,
} from '../validators/schemas.ts';

function serializeUser(user: UserRecord | SafeUserRecord) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    profileImage: user.profileImage,
    bio: user.bio || '',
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

export async function changePassword(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  const parsed = changePasswordSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Invalid password change input.',
    });
    return;
  }

  const db = getDatabaseProvider();
  const userRecord = await db.findUserById(req.user.id);
  if (!userRecord) {
    res.status(404).json({ error: 'User account not found.' });
    return;
  }

  const isCurrentValid = await bcrypt.compare(
    parsed.data.currentPassword,
    userRecord.passwordHash
  );
  if (!isCurrentValid) {
    res.status(401).json({ error: 'Current password is incorrect.' });
    return;
  }

  const nextHash = await bcrypt.hash(parsed.data.newPassword, 12);
  const updated = await db.updateUserPassword(req.user.id, nextHash);
  if (!updated) {
    res.status(500).json({ error: 'Unable to update password right now.' });
    return;
  }

  res.status(200).json({ message: 'Your password has been updated.' });
}

export async function deleteAccount(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  const parsed = deleteAccountSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error:
        parsed.error.issues[0]?.message ||
        'Invalid account deletion confirmation.',
    });
    return;
  }

  const db = getDatabaseProvider();
  const userRecord = await db.findUserById(req.user.id);
  if (!userRecord) {
    res.status(404).json({ error: 'User account not found.' });
    return;
  }

  const isPasswordValid = await bcrypt.compare(
    parsed.data.password,
    userRecord.passwordHash
  );
  if (!isPasswordValid) {
    res.status(401).json({ error: 'Incorrect password. Account was not deleted.' });
    return;
  }

  const deleted = await db.deleteUser(req.user.id);
  if (!deleted) {
    res.status(500).json({ error: 'Unable to delete account right now.' });
    return;
  }

  clearAuthCookie(res);
  res.status(200).json({ message: 'Your account and all data have been deleted.' });
}

export { serializeUser };
