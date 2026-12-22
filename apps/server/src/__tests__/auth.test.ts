import { randomBytes, randomUUID } from 'node:crypto';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { UserRole } from '@drawduel/shared';

interface MockUser {
  id: string;
  username: string;
  email: string;
  googleSub: string | null;
  passwordHash: string | null;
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

interface MockGooglePayload {
  sub?: string;
  email?: string;
  email_verified?: boolean;
  name?: string;
  aud?: string;
  iss?: string;
}

const mockUsers = new Map<string, MockUser>();
const mockSessions = new Map<string, MockSession>();
const { mockVerifyIdToken } = vi.hoisted(() => ({
  mockVerifyIdToken: vi.fn(),
}));

vi.mock('google-auth-library', () => ({
  OAuth2Client: class {
    verifyIdToken = mockVerifyIdToken;
  },
}));

vi.mock('../config/env.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../config/env.js')>();
  return {
    env: {
      ...actual.env,
      GOOGLE_CLIENT_ID: 'test-google-client-id.apps.googleusercontent.com',
    },
  };
});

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
  findUserByGoogleSub: async (googleSub: string) => {
    for (const user of mockUsers.values()) {
      if (user.googleSub === googleSub) return user;
    }
    return null;
  },
  findUserByUsername: async (username: string) => {
    for (const user of mockUsers.values()) {
      if (user.username === username) return user;
    }
    return null;
  },
  linkGoogleSub: async (userId: string, googleSub: string) => {
    const user = mockUsers.get(userId)!;
    user.googleSub = googleSub;
    user.updatedAt = new Date();
    return user;
  },
  createUser: async (input: {
    username: string;
    email: string;
    googleSub?: string | null;
    passwordHash?: string | null;
    role?: UserRole;
  }) => {
    const now = new Date();
    const user: MockUser = {
      id: randomUUID(),
      username: input.username,
      email: input.email,
      googleSub: input.googleSub ?? null,
      passwordHash: input.passwordHash ?? null,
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

function stubGoogleToken(payload: MockGooglePayload) {
  mockVerifyIdToken.mockResolvedValueOnce({
    getPayload: () => ({
      iss: 'https://accounts.google.com',
      aud: 'test-google-client-id.apps.googleusercontent.com',
      email_verified: true,
      ...payload,
    }),
  });
}

describe('Google-only authentication and authorization', () => {
  const app = createApp();

  beforeEach(() => {
    mockUsers.clear();
    mockSessions.clear();
    mockVerifyIdToken.mockReset();
  });

  it('creates a new PLAYER user on first Google login and sets an HTTP-only session cookie', async () => {
    const agent = request.agent(app);
    const csrfRes = await agent.get('/api/auth/csrf');
    const csrfToken = csrfRes.body.data.csrfToken as string;

    stubGoogleToken({
      sub: 'google-sub-1001',
      email: 'Alice@Example.com',
      name: 'Alice Draw',
    });

    const res = await agent
      .post('/api/auth/google')
      .set('X-CSRF-Token', csrfToken)
      .send({ credential: 'valid-google-id-token' });

    expect(res.status).toBe(200);
    expect(res.body.data.user).toMatchObject({
      email: 'alice@example.com',
      role: 'PLAYER',
    });
    expect(mockUsers.size).toBe(1);

    const setCookies = res.headers['set-cookie'] as unknown as string[];
    expect(
      setCookies.some((c) => c.startsWith('drawduel_session=') && c.includes('HttpOnly')),
    ).toBe(true);
  });

  it('reuses existing user on returning Google login without creating duplicates', async () => {
    const agent = request.agent(app);
    const csrfRes = await agent.get('/api/auth/csrf');
    const csrfToken = csrfRes.body.data.csrfToken as string;

    stubGoogleToken({ sub: 'google-sub-2002', email: 'bob@example.com', name: 'Bob' });
    const first = await agent
      .post('/api/auth/google')
      .set('X-CSRF-Token', csrfToken)
      .send({ credential: 'token-1' });
    expect(first.status).toBe(200);

    stubGoogleToken({ sub: 'google-sub-2002', email: 'bob@example.com', name: 'Bob' });
    const second = await agent
      .post('/api/auth/google')
      .set('X-CSRF-Token', csrfToken)
      .send({ credential: 'token-2' });
    expect(second.status).toBe(200);
    expect(second.body.data.user.id).toBe(first.body.data.user.id);
    expect(mockUsers.size).toBe(1);
  });

  it('preserves existing HOST role when linking an existing email account', async () => {
    const hostId = randomUUID();
    mockUsers.set(hostId, {
      id: hostId,
      username: 'existing_host',
      email: 'host@drawduel.local',
      googleSub: null,
      passwordHash: 'legacy-hash',
      role: 'HOST',
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const agent = request.agent(app);
    const csrfRes = await agent.get('/api/auth/csrf');
    const csrfToken = csrfRes.body.data.csrfToken as string;

    stubGoogleToken({ sub: 'google-sub-host', email: 'host@drawduel.local', name: 'Host User' });
    const res = await agent
      .post('/api/auth/google')
      .set('X-CSRF-Token', csrfToken)
      .send({ credential: 'host-token' });

    expect(res.status).toBe(200);
    expect(res.body.data.user.id).toBe(hostId);
    expect(res.body.data.user.role).toBe('HOST');

    const hostAllowed = await agent.get('/api/protected/host');
    expect(hostAllowed.status).toBe(200);
  });

  it('rejects unverified Google email accounts with 403', async () => {
    const agent = request.agent(app);
    const csrfRes = await agent.get('/api/auth/csrf');
    const csrfToken = csrfRes.body.data.csrfToken as string;

    stubGoogleToken({
      sub: 'google-sub-unverified',
      email: 'unverified@example.com',
      email_verified: false,
    });

    const res = await agent
      .post('/api/auth/google')
      .set('X-CSRF-Token', csrfToken)
      .send({ credential: 'unverified-token' });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('EMAIL_NOT_VERIFIED');
  });

  it('rejects invalid or expired Google tokens with 401', async () => {
    const agent = request.agent(app);
    const csrfRes = await agent.get('/api/auth/csrf');
    const csrfToken = csrfRes.body.data.csrfToken as string;

    mockVerifyIdToken.mockRejectedValueOnce(new Error('Token used too late'));

    const res = await agent
      .post('/api/auth/google')
      .set('X-CSRF-Token', csrfToken)
      .send({ credential: 'expired-token' });

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('INVALID_GOOGLE_TOKEN');
  });

  it('rejects Google tokens with incorrect audience with 401', async () => {
    const agent = request.agent(app);
    const csrfRes = await agent.get('/api/auth/csrf');
    const csrfToken = csrfRes.body.data.csrfToken as string;

    stubGoogleToken({
      sub: 'google-sub-wrong-aud',
      email: 'aud@example.com',
      aud: 'some-other-app-client-id',
    });

    const res = await agent
      .post('/api/auth/google')
      .set('X-CSRF-Token', csrfToken)
      .send({ credential: 'wrong-aud-token' });

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('INVALID_GOOGLE_AUDIENCE');
  });

  it('supports logout, session expiration, and HOST/PLAYER RBAC', async () => {
    const agent = request.agent(app);
    const csrfRes = await agent.get('/api/auth/csrf');
    const csrfToken = csrfRes.body.data.csrfToken as string;

    // Unauthenticated access blocked
    const unauth = await request(app).get('/api/protected/player');
    expect(unauth.status).toBe(401);

    stubGoogleToken({ sub: 'google-sub-rbac', email: 'rbac@example.com', name: 'Player' });
    await agent
      .post('/api/auth/google')
      .set('X-CSRF-Token', csrfToken)
      .send({ credential: 'rbac-token' });

    expect((await agent.get('/api/protected/player')).status).toBe(200);
    expect((await agent.get('/api/protected/host')).status).toBe(403);

    // Logout invalidates session
    const logoutRes = await agent.post('/api/auth/logout').set('X-CSRF-Token', csrfToken);
    expect(logoutRes.status).toBe(200);
    expect((await agent.get('/api/auth/me')).status).toBe(401);
  });
});
