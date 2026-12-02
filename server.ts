import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { connectDatabase } from './server/config/db.ts';
import { env, isAllowedOrigin } from './server/config/env.ts';
import apiRoutes from './server/routes/apiRoutes.ts';
import { initSocketServer } from './server/services/socketService.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function bootstrap() {
  const app = express();
  const httpServer = http.createServer(app);

  // Trust proxy headers in cloud/iframe preview environments
  app.set('trust proxy', 1);

  app.use(
    cors({
      origin(origin, callback) {
        callback(null, isAllowedOrigin(origin));
      },
      credentials: true,
    })
  );

  app.use(cookieParser());
  app.use(express.json({ limit: '1mb' }));

  // Mount API routes
  app.use('/api', apiRoutes);

  // Initialize Socket.io real-time channel
  initSocketServer(httpServer);

  // Connect MongoDB if configured
  await connectDatabase();

  // Mount Vite middleware in dev or serve built SPA in production
  if (env.nodeEnv !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  // Centralized error handler (no secret or stack trace leakage)
  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    console.error('[AI Nexus Server Error]', err.message);
    if (!res.headersSent) {
      res.status(500).json({ error: 'An unexpected server error occurred.' });
    }
  });

  httpServer.listen(env.port, '0.0.0.0', () => {
    console.log(`[AI Nexus] Server running at http://localhost:${env.port}`);
  });
}

bootstrap().catch((err) => {
  console.error('[AI Nexus] Fatal startup error:', err);
  process.exit(1);
});
