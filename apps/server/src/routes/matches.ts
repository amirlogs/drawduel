import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.js';
import { getCachedMatchHistory, MATCH_HISTORY_CACHE_KEY } from '../rooms/roomService.js';
import { AppError } from '../utils/errors.js';

export const matchesRouter = Router();

const HistoryQuerySchema = z.object({
  ttl: z.coerce.number().int().min(1).max(3600).optional(),
});

matchesRouter.get('/history', requireAuth, async (req, res, next) => {
  try {
    const parsed = HistoryQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      throw new AppError(
        400,
        'VALIDATION_ERROR',
        'Invalid query parameters',
        parsed.error.flatten().fieldErrors,
      );
    }

    const result = await getCachedMatchHistory(parsed.data.ttl);
    res.setHeader('X-Cache', result.cacheStatus);
    res.json({
      data: {
        matches: result.value,
        cache: {
          key: MATCH_HISTORY_CACHE_KEY,
          status: result.cacheStatus,
          ttlSeconds: result.ttlSeconds,
        },
      },
    });
  } catch (error) {
    next(error);
  }
});
