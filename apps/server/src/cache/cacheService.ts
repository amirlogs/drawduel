import type { Redis } from 'ioredis';
import { env } from '../config/env.js';
import { redis } from './redis.js';

export interface CacheResult<T> {
  value: T;
  cacheStatus: 'HIT' | 'MISS' | 'BYPASS';
  ttlSeconds: number;
}

export class CacheService {
  constructor(private readonly client: Redis = redis) {}

  private async ensureConnected(): Promise<void> {
    if (this.client.status === 'wait') {
      await this.client.connect();
    }
  }

  async get<T>(key: string): Promise<T | null> {
    try {
      await this.ensureConnected();
      const raw = await this.client.get(key);
      if (raw === null) {
        return null;
      }
      return JSON.parse(raw) as T;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown Redis error';
      console.warn(`[Redis] get failed for key="${key}": ${message}`);
      return null;
    }
  }

  async set<T>(
    key: string,
    value: T,
    ttlSeconds: number = env.CACHE_DEFAULT_TTL_SECONDS,
  ): Promise<boolean> {
    try {
      await this.ensureConnected();
      await this.client.set(key, JSON.stringify(value), 'EX', ttlSeconds);
      return true;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown Redis error';
      console.warn(`[Redis] set failed for key="${key}": ${message}`);
      return false;
    }
  }

  async del(key: string): Promise<boolean> {
    try {
      await this.ensureConnected();
      await this.client.del(key);
      return true;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown Redis error';
      console.warn(`[Redis] del failed for key="${key}": ${message}`);
      return false;
    }
  }

  async getOrSet<T>(
    key: string,
    fetcher: () => Promise<T>,
    ttlSeconds: number = env.CACHE_DEFAULT_TTL_SECONDS,
  ): Promise<CacheResult<T>> {
    try {
      await this.ensureConnected();

      const cached = await this.client.get(key);
      if (cached !== null) {
        console.info(`CACHE HIT: ${key}`);
        return {
          value: JSON.parse(cached) as T,
          cacheStatus: 'HIT',
          ttlSeconds,
        };
      }

      console.info(`CACHE MISS: ${key} (ttl=${ttlSeconds}s)`);
      const freshValue = await fetcher();
      await this.client.set(key, JSON.stringify(freshValue), 'EX', ttlSeconds);

      return {
        value: freshValue,
        cacheStatus: 'MISS',
        ttlSeconds,
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown Redis error';
      console.warn(`[CACHE BYPASS] key="${key}" reason="${message}"`);
      const freshValue = await fetcher();
      return {
        value: freshValue,
        cacheStatus: 'BYPASS',
        ttlSeconds,
      };
    }
  }

  async invalidate(key: string): Promise<void> {
    console.info(`CACHE INVALIDATE: ${key}`);
    await this.del(key);
  }
}

export const cacheService = new CacheService();
