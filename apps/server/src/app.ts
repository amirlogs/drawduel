import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import { authRouter } from './auth/authRoutes.js';
import { env } from './config/env.js';
import { protectedRouter } from './routes/protected.js';
import { systemRouter } from './routes/system.js';
import { errorHandler } from './utils/errors.js';

export function createApp(): Express {
  const app = express();

  app.disable('x-powered-by');
  app.use(helmet());

  app.use(
    cors({
      origin(origin, callback) {
        // Allow non-browser requests (e.g., curl, healthchecks, supertest)
        if (!origin) {
          callback(null, true);
          return;
        }
        if (env.corsOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(new Error(`Origin ${origin} is not allowed by CORS`));
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'X-CSRF-Token'],
    }),
  );

  app.use(express.json({ limit: '100kb' }));

  app.use('/api', systemRouter);
  app.use('/api/auth', authRouter);
  app.use('/api/protected', protectedRouter);

  app.use(errorHandler);

  return app;
}
