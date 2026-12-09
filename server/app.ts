import express from 'express';
import cors from 'cors';
import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs';
import { loadConfig } from './config/env.js';
import { createApiRateLimiter, createSecurityHeaders } from './middleware/security.js';
import { createSystemRouter } from './routes/system.js';
import { createReportsRouter } from './routes/reports.js';
import { createMatchesRouter } from './routes/matches.js';
import { createClaimsRouter } from './routes/claims.js';
import { createRecoveriesRouter } from './routes/recoveries.js';
import { createNotificationsRouter } from './routes/notifications.js';

/**
 * Creates the Express application with security middleware, domain routers, and SPA serving.
 */
export function createApp() {
  const app = express();
  const config = loadConfig();

  app.set('trust proxy', 1);
  app.use(createSecurityHeaders());
  app.use(
    cors({
      origin: config.nodeEnv === 'production' ? true : [config.appOrigin, 'http://localhost:5173'],
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));
  app.use('/api', createApiRateLimiter(150));

  app.use('/api', createSystemRouter());
  app.use('/api/reports', createReportsRouter());
  app.use('/api/matches', createMatchesRouter());
  app.use('/api/claims', createClaimsRouter());
  app.use('/api/recoveries', createRecoveriesRouter());
  app.use('/api/notifications', createNotificationsRouter());

  // Serve built React frontend when dist/client exists (production & local built server)
  const clientDir = path.resolve(process.cwd(), 'dist/client');
  const clientIndex = path.join(clientDir, 'index.html');
  if (!config.isTest && fs.existsSync(clientIndex)) {
    app.use(express.static(clientDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api')) return next();
      return res.sendFile(clientIndex);
    });
  }

  // Centralized error handler so Multer size/MIME errors and unexpected exceptions return sanitized JSON
  app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    if (err instanceof multer.MulterError) {
      return res.status(400).json({
        success: false,
        error: err.code === 'LIMIT_FILE_SIZE' ? 'Uploaded image exceeds the 4 MB limit.' : 'Invalid file upload.',
      });
    }
    return res.status(500).json({
      success: false,
      error: 'Internal server error.',
    });
  });

  return app;
}
