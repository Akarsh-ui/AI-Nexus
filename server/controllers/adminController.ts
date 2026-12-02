import crypto from 'crypto';
import type { Response } from 'express';
import { env } from '../config/env.ts';
import {
  setAuthCookie,
  signAuthToken,
  type AuthenticatedRequest,
} from '../middleware/auth.ts';
import { getDatabaseProvider } from '../providers/db/index.ts';
import { claimAdminSchema } from '../validators/schemas.ts';
import { serializeUser } from './authController.ts';

function timingSafeMatch(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export async function getAdminSetupStatus(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const adminCount = await getDatabaseProvider().countAdmins();
  res.status(200).json({
    isAdmin: req.user?.role === 'admin',
    hasAnyAdmin: adminCount > 0,
    passcodeConfigured: Boolean(env.adminSetupPasscode),
  });
}

export async function claimAdminRole(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const parsed = claimAdminSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid passcode format.' });
    return;
  }

  const db = getDatabaseProvider();
  const user = await db.findUserById(req.user!.id);
  if (!user) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }

  if (user.role === 'admin') {
    res.status(200).json({ user: serializeUser(user) });
    return;
  }

  if (env.adminSetupPasscode) {
    if (
      !parsed.data.passcode ||
      !timingSafeMatch(parsed.data.passcode, env.adminSetupPasscode)
    ) {
      res.status(403).json({ error: 'Invalid admin setup passcode.' });
      return;
    }
  } else {
    const existingAdminCount = await db.countAdmins();
    if (existingAdminCount > 0) {
      res.status(403).json({
        error:
          'An administrator account already exists. Ask an administrator or configure ADMIN_SETUP_PASSCODE.',
      });
      return;
    }
  }

  const updated = await db.setUserRole(user.id, 'admin');
  if (!updated) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }

  const token = signAuthToken({ userId: updated.id, role: 'admin' }, true);
  setAuthCookie(res, token, true);

  res.status(200).json({ user: serializeUser(updated), token });
}

export async function getAdminAnalytics(
  _req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const analytics = await getDatabaseProvider().getAnalytics();
  res.status(200).json(analytics);
}
