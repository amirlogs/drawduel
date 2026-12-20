import type { NextFunction, Request, Response } from 'express';
import { redis } from '../cache/redis.js';
import { env } from '../config/env.js';
import { AppError } from '../utils/errors.js';

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

export function createLoginRateLimiter(options?: { windowMs?: number; maxAttempts?: number }) {
  const windowMs = options?.windowMs ?? env.RATE_LIMIT_WINDOW_MS;
  const maxAttempts = options?.maxAttempts ?? env.RATE_LIMIT_MAX_ATTEMPTS;
  const memoryStore = new Map<string, RateLimitEntry>();

  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    const key = `drawduel:ratelimit:login:${clientIp}`;

    try {
      if (redis.status === 'ready') {
        const count = await redis.incr(key);
        if (count === 1) {
          await redis.pexpire(key, windowMs);
        }
        if (count > maxAttempts) {
          res.setHeader('Retry-After', String(Math.ceil(windowMs / 1000)));
          next(
            new AppError(
              429,
              'RATE_LIMIT_EXCEEDED',
              'Too many login attempts. Please try again later.',
            ),
          );
          return;
        }
        next();
        return;
      }
    } catch {
      // Fall back to in-memory limiter if Redis errors
    }

    const now = Date.now();
    const existing = memoryStore.get(key);
    if (!existing || existing.resetAt <= now) {
      memoryStore.set(key, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }

    existing.count += 1;
    if (existing.count > maxAttempts) {
      res.setHeader('Retry-After', String(Math.ceil((existing.resetAt - now) / 1000)));
      next(
        new AppError(
          429,
          'RATE_LIMIT_EXCEEDED',
          'Too many login attempts. Please try again later.',
        ),
      );
      return;
    }

    next();
  };
}
