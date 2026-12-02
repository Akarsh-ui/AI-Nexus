import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.ts';
import { getDatabaseProvider } from '../providers/db/index.ts';

export function requireDatabase(_req: Request, res: Response, next: NextFunction): void {
  const db = getDatabaseProvider();

  if (env.dbProvider === 'mongodb' && !db.isConfigured()) {
    res.status(503).json({
      error:
        'MongoDB is not configured for local mode. Please set MONGODB_URI in your .env file.',
      code: 'MISSING_MONGODB_URI',
    });
    return;
  }

  if (!db.isConnected()) {
    const errDetail = db.getError();
    res.status(503).json({
      error: `Database connection is currently unavailable${errDetail ? `: ${errDetail}` : '.'}`,
      code: 'DB_UNAVAILABLE',
    });
    return;
  }

  next();
}
