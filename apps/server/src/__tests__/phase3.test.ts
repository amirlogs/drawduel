import { randomBytes, randomUUID } from 'node:crypto';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { MatchStatus, UserRole, VotingStatus } from '@drawduel/shared';
import { renderStrokesToPngBuffer } from '../ai/strokeRenderer.js';

const redisMemory = new Map<string, string>();

interface MockUser {
  id: string;
  username: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  createdAt: Date;
  updatedAt: Date;
}

interface MockMatch {
  id: string;
  roomCode: string;
  hostId: string;
  status: MatchStatus;
  votingStatus: VotingStatus;
  referenceImage: string | null;
  duration: number;
  startedAt: Date | null;
  endedAt: Date | null;
  createdAt: Date;
}

const mockUsers = new Map<string, MockUser>();
const mockSessions = new Map<string, string>();
const mockMatches = new Map<string, MockMatch>();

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
    status: 'ready',
    connect: vi.fn(),
    get: vi.fn(async (key: string) => redisMemory.get(key) ?? null),
    set: vi.fn(async (key: string, val: string) => {
      redisMemory.set(key, val);
      return 'OK';
    }),
    del: vi.fn(async (key: string) => (redisMemory.delete(key) ? 1 : 0)),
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
  findUserByGoogleSub: async () => null,
  linkGoogleSub: async (userId: string) => mockUsers.get(userId)!,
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
  createSession: async (userId: string) => {
    const rawToken = randomBytes(32).toString('hex');
    const expiresAt = new Date(Date.now() + 3_600_000);
    mockSessions.set(rawToken, userId);
    return { rawToken, sessionId: rawToken, expiresAt };
  },
  findSessionWithUser: async (rawToken: string) => {
    const userId = mockSessions.get(rawToken);
    if (!userId) return null;
    const user = mockUsers.get(userId);
    if (!user) return null;
    return { sessionId: rawToken, expiresAt: new Date(Date.now() + 3_600_000), user };
  },
  deleteSessionByToken: async (rawToken: string) => {
    mockSessions.delete(rawToken);
  },
  deleteSessionById: async (id: string) => {
    mockSessions.delete(id);
  },
}));

vi.mock('../rooms/roomRepository.js', () => ({
  findMatchByCode: async (roomCode: string) => {
    for (const match of mockMatches.values()) {
      if (match.roomCode === roomCode.toUpperCase()) {
        return { match, hostUsername: mockUsers.get(match.hostId)?.username ?? 'other_host' };
      }
    }
    return null;
  },
  getMatchParticipants: async () => [],
  getVotesByMatchId: async () => [],
  getDrawingsByMatchId: async () => [],
  getAiEvaluationsByMatchId: async () => [],
  upsertAiEvaluation: vi.fn(),
  getCompletedMatchesHistory: async () => {
    const rows = [];
    for (const match of mockMatches.values()) {
      if (match.status === 'COMPLETED') {
        rows.push({ match, hostUsername: mockUsers.get(match.hostId)!.username });
      }
    }
    return rows;
  },
}));

import { createApp } from '../app.js';
import { cacheService } from '../cache/cacheService.js';

describe('Phase 3: Redis caching and AI Judge', () => {
  const app = createApp();

  beforeEach(() => {
    redisMemory.clear();
    mockUsers.clear();
    mockSessions.clear();
    mockMatches.clear();
  });

  it('renders strokes to a valid PNG buffer', () => {
    const png = renderStrokesToPngBuffer([
      {
        strokeId: 's1',
        tool: 'pen',
        color: '#111827',
        brushSize: 8,
        opacity: 0.9,
        points: [
          { x: 0.1, y: 0.1 },
          { x: 0.8, y: 0.8 },
        ],
      },
    ]);

    expect(png.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))).toBe(true);
    expect(png.length).toBeGreaterThan(100);
  });

  it('demonstrates Redis CACHE MISS -> CACHE HIT -> invalidation on /api/matches/history', async () => {
    const agent = request.agent(app);
    const csrfRes = await agent.get('/api/auth/csrf');
    const csrfToken = csrfRes.body.data.csrfToken as string;

    mockVerifyIdToken.mockResolvedValueOnce({
      getPayload: () => ({
        sub: 'sub-hist',
        email: 'hist@example.com',
        email_verified: true,
        name: 'history_viewer',
        aud: 'test-google-client-id.apps.googleusercontent.com',
        iss: 'https://accounts.google.com',
      }),
    });

    const regRes = await agent
      .post('/api/auth/google')
      .set('X-CSRF-Token', csrfToken)
      .send({ credential: 'hist-token' });
    const hostId = regRes.body.data.user.id as string;

    mockMatches.set('m1', {
      id: randomUUID(),
      roomCode: 'DD9901',
      hostId,
      status: 'COMPLETED',
      votingStatus: 'CLOSED',
      referenceImage: null,
      duration: 60,
      startedAt: new Date(),
      endedAt: new Date(),
      createdAt: new Date(),
    });

    // First request -> MISS
    const first = await agent.get('/api/matches/history?ttl=30');
    expect(first.status).toBe(200);
    expect(first.headers['x-cache']).toBe('MISS');
    expect(first.body.data.cache.status).toBe('MISS');
    expect(first.body.data.matches).toHaveLength(1);

    // Second request -> HIT
    const second = await agent.get('/api/matches/history?ttl=30');
    expect(second.status).toBe(200);
    expect(second.headers['x-cache']).toBe('HIT');
    expect(second.body.data.cache.status).toBe('HIT');

    // Invalidate -> MISS again
    await cacheService.invalidate('match-history');
    const third = await agent.get('/api/matches/history?ttl=30');
    expect(third.status).toBe(200);
    expect(third.headers['x-cache']).toBe('MISS');
  });

  it('enforces room-host authorization on /api/rooms/:roomCode/ai-judge and handles unavailable AI gracefully', async () => {
    const agent = request.agent(app);
    const csrfRes = await agent.get('/api/auth/csrf');
    const csrfToken = csrfRes.body.data.csrfToken as string;

    mockVerifyIdToken.mockResolvedValueOnce({
      getPayload: () => ({
        sub: 'sub-aihost',
        email: 'aihost@example.com',
        email_verified: true,
        name: 'ai_host',
        aud: 'test-google-client-id.apps.googleusercontent.com',
        iss: 'https://accounts.google.com',
      }),
    });

    const regRes = await agent
      .post('/api/auth/google')
      .set('X-CSRF-Token', csrfToken)
      .send({ credential: 'aihost-token' });
    const userId = regRes.body.data.user.id as string;

    mockMatches.set('m2', {
      id: randomUUID(),
      roomCode: 'AI1001',
      hostId: randomUUID(), // owned by a different user
      status: 'COMPLETED',
      votingStatus: 'CLOSED',
      referenceImage: null,
      duration: 60,
      startedAt: new Date(),
      endedAt: new Date(),
      createdAt: new Date(),
    });

    // Non-host user is rejected
    const forbiddenRes = await agent
      .post('/api/rooms/AI1001/ai-judge')
      .set('X-CSRF-Token', csrfToken);
    expect(forbiddenRes.status).toBe(403);

    // Room creator (hostId === userId) is authorized
    mockMatches.get('m2')!.hostId = userId;
    const acceptedRes = await agent
      .post('/api/rooms/AI1001/ai-judge')
      .set('X-CSRF-Token', csrfToken);
    expect(acceptedRes.status).toBe(202);
    expect(acceptedRes.body.data.aiJob.status).toBe('RUNNING');
  });
});
