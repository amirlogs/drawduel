import { randomBytes, randomUUID } from 'node:crypto';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { UserRole } from '@drawduel/shared';

interface MockUser {
  id: string;
  username: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  createdAt: Date;
  updatedAt: Date;
}

interface MockSession {
  id: string;
  userId: string;
  expiresAt: Date;
  createdAt: Date;
}

const mockUsers = new Map<string, MockUser>();
const mockSessions = new Map<string, MockSession>();

vi.mock('../cache/redis.js', () => ({
  redis: {
    status: 'end',
    connect: vi.fn(),
    get: vi.fn(),
    set: vi.fn(),
    del: vi.fn(),
    incr: vi.fn(),
    pexpire: vi.fn(),
  },
  checkRedisHealth: vi.fn().mockResolvedValue('connected'),
  closeRedis: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('../db/index.js', () => ({
  db: {},
  checkDatabaseHealth: vi.fn().mockResolvedValue('connected'),
  closeDatabase: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('../users/userRepository.js', () => ({
  toPublicUser: (user: MockUser) => ({
    id: user.id,
    username: user.username,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
  }),
  findUserById: async (id: string) => mockUsers.get(id) ?? null,
  findUserByEmail: async (email: string) => {
    for (const user of mockUsers.values()) {
      if (user.email === email) return user;
    }
    return null;
  },
  findUserByUsername: async (username: string) => {
    for (const user of mockUsers.values()) {
      if (user.username === username) return user;
    }
    return null;
  },
  createUser: async (input: {
    username: string;
    email: string;
    passwordHash: string;
    role?: UserRole;
  }) => {
    const now = new Date();
    const user: MockUser = {
      id: randomUUID(),
      username: input.username,
      email: input.email,
      passwordHash: input.passwordHash,
      role: input.role ?? 'PLAYER',
      createdAt: now,
      updatedAt: now,
    };
    mockUsers.set(user.id, user);
    return user;
  },
}));

vi.mock('../sessions/sessionRepository.js', () => ({
  createSession: async (userId: string, ttlHours = 24) => {
    const rawToken = randomBytes(32).toString('hex');
    const expiresAt = new Date(Date.now() + ttlHours * 60 * 60 * 1000);
    mockSessions.set(rawToken, {
      id: rawToken,
      userId,
      expiresAt,
      createdAt: new Date(),
    });
    return { rawToken, sessionId: rawToken, expiresAt };
  },
  findSessionWithUser: async (rawToken: string) => {
    const session = mockSessions.get(rawToken);
    if (!session) return null;
    if (session.expiresAt.getTime() <= Date.now()) {
      mockSessions.delete(rawToken);
      return null;
    }
    const user = mockUsers.get(session.userId);
    if (!user) return null;
    return {
      sessionId: session.id,
      expiresAt: session.expiresAt,
      user,
    };
  },
  deleteSessionByToken: async (rawToken: string) => {
    mockSessions.delete(rawToken);
  },
  deleteSessionById: async (sessionId: string) => {
    mockSessions.delete(sessionId);
  },
}));

import { createApp } from '../app.js';

async function getCsrfContext(app: ReturnType<typeof createApp>) {
  const res = await request(app).get('/api/auth/csrf');
  const csrfToken = res.body.data.csrfToken as string;
  const cookies = res.headers['set-cookie'] as unknown as string[];
  return { csrfToken, cookies };
}

describe('authentication and authorization', () => {
  const app = createApp();

  beforeEach(() => {
    mockUsers.clear();
    mockSessions.clear();
  });

  it('registers a new player successfully and sets an HTTP-only session cookie', async () => {
    const { csrfToken, cookies } = await getCsrfContext(app);

    const res = await request(app)
      .post('/api/auth/register')
      .set('Cookie', cookies)
      .set('X-CSRF-Token', csrfToken)
      .send({
        username: 'alice_draw',
        email: 'alice@example.com',
        password: 'Password123!',
        confirmPassword: 'Password123!',
      });

    expect(res.status).toBe(201);
    expect(res.body.data.user).toMatchObject({
      username: 'alice_draw',
      email: 'alice@example.com',
      role: 'PLAYER',
    });
    expect(res.body.data.user.passwordHash).toBeUndefined();

    const setCookies = res.headers['set-cookie'] as unknown as string[];
    expect(
      setCookies.some((c) => c.startsWith('drawduel_session=') && c.includes('HttpOnly')),
    ).toBe(true);
  });

  it('rejects duplicate email registration with 409', async () => {
    const { csrfToken, cookies } = await getCsrfContext(app);

    await request(app)
      .post('/api/auth/register')
      .set('Cookie', cookies)
      .set('X-CSRF-Token', csrfToken)
      .send({
        username: 'alice_one',
        email: 'duplicate@example.com',
        password: 'Password123!',
        confirmPassword: 'Password123!',
      });

    const res = await request(app)
      .post('/api/auth/register')
      .set('Cookie', cookies)
      .set('X-CSRF-Token', csrfToken)
      .send({
        username: 'alice_two',
        email: 'duplicate@example.com',
        password: 'Password123!',
        confirmPassword: 'Password123!',
      });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EMAIL_EXISTS');
  });

  it('rejects invalid registration data with 400', async () => {
    const { csrfToken, cookies } = await getCsrfContext(app);

    const res = await request(app)
      .post('/api/auth/register')
      .set('Cookie', cookies)
      .set('X-CSRF-Token', csrfToken)
      .send({
        username: 'ab',
        email: 'not-an-email',
        password: 'short',
        confirmPassword: 'mismatch',
      });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects state-changing requests without a valid CSRF token', async () => {
    const res = await request(app).post('/api/auth/register').send({
      username: 'nocsrf',
      email: 'nocsrf@example.com',
      password: 'Password123!',
      confirmPassword: 'Password123!',
    });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('CSRF_INVALID');
  });

  it('logs in with valid credentials and rejects invalid credentials', async () => {
    const { csrfToken, cookies } = await getCsrfContext(app);

    await request(app)
      .post('/api/auth/register')
      .set('Cookie', cookies)
      .set('X-CSRF-Token', csrfToken)
      .send({
        username: 'bob_draw',
        email: 'bob@example.com',
        password: 'Password123!',
        confirmPassword: 'Password123!',
      });

    const badLogin = await request(app)
      .post('/api/auth/login')
      .set('Cookie', cookies)
      .set('X-CSRF-Token', csrfToken)
      .send({
        email: 'bob@example.com',
        password: 'WrongPassword!',
      });

    expect(badLogin.status).toBe(401);
    expect(badLogin.body.error.code).toBe('INVALID_CREDENTIALS');

    const goodLogin = await request(app)
      .post('/api/auth/login')
      .set('Cookie', cookies)
      .set('X-CSRF-Token', csrfToken)
      .send({
        email: 'bob@example.com',
        password: 'Password123!',
      });

    expect(goodLogin.status).toBe(200);
    expect(goodLogin.body.data.user.email).toBe('bob@example.com');
  });

  it('supports logout and invalidates the session', async () => {
    const agent = request.agent(app);
    const csrfRes = await agent.get('/api/auth/csrf');
    const csrfToken = csrfRes.body.data.csrfToken as string;

    await agent.post('/api/auth/register').set('X-CSRF-Token', csrfToken).send({
      username: 'logout_user',
      email: 'logout@example.com',
      password: 'Password123!',
      confirmPassword: 'Password123!',
    });

    const meBefore = await agent.get('/api/auth/me');
    expect(meBefore.status).toBe(200);

    const logoutRes = await agent.post('/api/auth/logout').set('X-CSRF-Token', csrfToken);
    expect(logoutRes.status).toBe(200);

    const meAfter = await agent.get('/api/auth/me');
    expect(meAfter.status).toBe(401);
  });

  it('rejects expired sessions with 401', async () => {
    const agent = request.agent(app);
    const csrfRes = await agent.get('/api/auth/csrf');
    const csrfToken = csrfRes.body.data.csrfToken as string;

    await agent.post('/api/auth/register').set('X-CSRF-Token', csrfToken).send({
      username: 'expired_user',
      email: 'expired@example.com',
      password: 'Password123!',
      confirmPassword: 'Password123!',
    });

    // Force all sessions to expire in the past
    for (const session of mockSessions.values()) {
      session.expiresAt = new Date(Date.now() - 60_000);
    }

    const meRes = await agent.get('/api/auth/me');
    expect(meRes.status).toBe(401);
    expect(meRes.body.error.code).toBe('SESSION_INVALID');
  });

  it('enforces HOST and PLAYER role authorization on protected endpoints', async () => {
    const agent = request.agent(app);
    const csrfRes = await agent.get('/api/auth/csrf');
    const csrfToken = csrfRes.body.data.csrfToken as string;

    // Unauthenticated access is blocked
    const unauthRes = await request(app).get('/api/protected/player');
    expect(unauthRes.status).toBe(401);

    // Register as PLAYER
    const regRes = await agent.post('/api/auth/register').set('X-CSRF-Token', csrfToken).send({
      username: 'player_one',
      email: 'player@example.com',
      password: 'Password123!',
      confirmPassword: 'Password123!',
    });
    const userId = regRes.body.data.user.id as string;

    const playerAllowed = await agent.get('/api/protected/player');
    expect(playerAllowed.status).toBe(200);

    const hostDenied = await agent.get('/api/protected/host');
    expect(hostDenied.status).toBe(403);
    expect(hostDenied.body.error.code).toBe('FORBIDDEN');

    // Promote user to HOST server-side
    const storedUser = mockUsers.get(userId)!;
    storedUser.role = 'HOST';

    const hostAllowed = await agent.get('/api/protected/host');
    expect(hostAllowed.status).toBe(200);

    const playerDeniedForHost = await agent.get('/api/protected/player');
    expect(playerDeniedForHost.status).toBe(403);
  });
});
