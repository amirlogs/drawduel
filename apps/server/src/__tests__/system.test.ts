import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../app.js';

vi.mock('../db/index.js', () => ({
  checkDatabaseHealth: vi.fn().mockResolvedValue('connected'),
  closeDatabase: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('../cache/redis.js', () => ({
  redis: {
    status: 'ready',
    connect: vi.fn(),
    get: vi.fn(),
    set: vi.fn(),
    del: vi.fn(),
  },
  checkRedisHealth: vi.fn().mockResolvedValue('connected'),
  closeRedis: vi.fn().mockResolvedValue(undefined),
}));

describe('system routes', () => {
  const app = createApp();

  it('returns 200 OK on GET /api/health when dependencies are connected', async () => {
    const response = await request(app).get('/api/health');

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      status: 'ok',
      services: {
        postgres: 'connected',
        redis: 'connected',
      },
    });
  });

  it('rejects disallowed CORS origins with 403', async () => {
    const response = await request(app)
      .get('/api/health')
      .set('Origin', 'http://malicious.example.com');

    expect(response.status).toBe(403);
    expect(response.body).toEqual({
      error: {
        code: 'CORS_FORBIDDEN',
        message: 'CORS origin denied',
      },
    });
  });

  it('validates ttl query parameter on GET /api/system/info', async () => {
    const response = await request(app).get('/api/system/info?ttl=-5');

    expect(response.status).toBe(400);
    expect(response.body.error).toBe('Invalid query parameters');
  });
});
