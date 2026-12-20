import { Router } from 'express';
import { z } from 'zod';
import { MATCH_TIMING } from '@drawduel/shared';
import { cacheService } from '../cache/cacheService.js';
import { checkRedisHealth } from '../cache/redis.js';
import { env } from '../config/env.js';
import { checkDatabaseHealth } from '../db/index.js';

export const systemRouter = Router();

const SystemInfoQuerySchema = z.object({
  ttl: z.coerce.number().int().min(1).max(3600).optional(),
});

systemRouter.get('/health', async (_req, res) => {
  const [postgres, redisStatus] = await Promise.all([checkDatabaseHealth(), checkRedisHealth()]);

  const healthy = postgres === 'connected' && redisStatus === 'connected';

  res.status(healthy ? 200 : 503).json({
    status: healthy ? 'ok' : 'degraded',
    timestamp: new Date().toISOString(),
    services: {
      postgres,
      redis: redisStatus,
    },
  });
});

systemRouter.get('/system/info', async (req, res) => {
  const parsedQuery = SystemInfoQuerySchema.safeParse(req.query);
  if (!parsedQuery.success) {
    res.status(400).json({
      error: 'Invalid query parameters',
      details: parsedQuery.error.flatten().fieldErrors,
    });
    return;
  }

  const ttlSeconds = parsedQuery.data.ttl ?? env.CACHE_DEFAULT_TTL_SECONDS;
  const cacheKey = 'drawduel:system:info';

  const result = await cacheService.getOrSet(
    cacheKey,
    async () => ({
      name: 'DrawDuel',
      environment: env.NODE_ENV,
      matchDefaults: MATCH_TIMING,
      generatedAt: new Date().toISOString(),
    }),
    ttlSeconds,
  );

  res.setHeader('X-Cache', result.cacheStatus);
  res.json({
    ...result.value,
    cache: {
      key: cacheKey,
      status: result.cacheStatus,
      ttlSeconds: result.ttlSeconds,
    },
  });
});
