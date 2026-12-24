import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import { authRouter } from './auth/authRoutes.js';
import { env } from './config/env.js';
import { UPLOAD_REFERENCES_DIR } from './rooms/imageStorage.js';
import { roomRouter } from './rooms/roomRoutes.js';
import { matchesRouter } from './routes/matches.js';
import { protectedRouter } from './routes/protected.js';
import { systemRouter } from './routes/system.js';
import { errorHandler } from './utils/errors.js';

export function createApp(): Express {
  const app = express();

  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );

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

  const defaultJsonParser = express.json({ limit: '100kb' });
  const referenceUploadParser = express.json({ limit: '4mb' });
  app.use((req, res, next) => {
    if (req.path.endsWith('/reference-image')) {
      referenceUploadParser(req, res, next);
      return;
    }
    defaultJsonParser(req, res, next);
  });

  app.use(
    '/api/uploads/references',
    express.static(UPLOAD_REFERENCES_DIR, {
      fallthrough: false,
      index: false,
    }),
  );

  app.use('/api', systemRouter);
  app.use('/api/auth', authRouter);
  app.use('/api/protected', protectedRouter);
  app.use('/api/rooms', roomRouter);
  app.use('/api/matches', matchesRouter);

  app.use(errorHandler);

  return app;
}
