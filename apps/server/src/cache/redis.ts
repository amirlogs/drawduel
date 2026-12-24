import { Redis } from 'ioredis';
import { env } from '../config/env.js';

const useTls = env.REDIS_URL.startsWith('rediss://');

export const redis = new Redis(env.REDIS_URL, {
  lazyConnect: true,
  maxRetriesPerRequest: 1,
  ...(useTls ? { tls: {} } : {}),
  retryStrategy(times) {
    if (times > 3) {
      return null;
    }
    return Math.min(times * 200, 1000);
  },
});

redis.on('error', (error: Error) => {
  if (env.NODE_ENV !== 'test') {
    console.warn(`[Redis] connection warning: ${error.message}`);
  }
});

export async function checkRedisHealth(): Promise<'connected' | 'disconnected'> {
  try {
    if (redis.status === 'wait') {
      await redis.connect();
    }
    const response = await redis.ping();
    return response === 'PONG' ? 'connected' : 'disconnected';
  } catch {
    return 'disconnected';
  }
}

export async function closeRedis(): Promise<void> {
  if (redis.status !== 'end') {
    await redis.quit().catch(() => {
      redis.disconnect();
    });
  }
}
