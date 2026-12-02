import type { Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth.ts';
import { getDatabaseProvider } from '../providers/db/index.ts';
import { updateSettingsSchema } from '../validators/schemas.ts';
import { serializeUser } from './authController.ts';

export async function getSettings(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  res.status(200).json({ user: serializeUser(req.user!) });
}

export async function updateSettings(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const parsed = updateSettingsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Invalid settings payload.',
    });
    return;
  }

  const updated = await getDatabaseProvider().updateUserSettings(
    req.user!.id,
    parsed.data
  );

  if (!updated) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }

  res.status(200).json({ user: serializeUser(updated) });
}

export async function getProfileActivity(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const activity = await getDatabaseProvider().getUserActivity(req.user!.id);
  res.status(200).json({ activity });
}
