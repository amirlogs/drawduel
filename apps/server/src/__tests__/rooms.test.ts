import { randomBytes, randomUUID } from 'node:crypto';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  MatchStatus,
  PlayerSlot,
  StoredStroke,
  UserRole,
  VoteType,
  VotingStatus,
} from '@drawduel/shared';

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

interface MockParticipant {
  id: string;
  matchId: string;
  userId: string;
  playerSlot: PlayerSlot;
  joinedAt: Date;
}

interface MockVote {
  id: string;
  matchId: string;
  voterId: string;
  votedForId: string;
  voteType: VoteType;
  createdAt: Date;
}

const mockUsers = new Map<string, MockUser>();
const mockSessions = new Map<string, MockSession>();
const mockMatches = new Map<string, MockMatch>();
const mockParticipants: MockParticipant[] = [];
const mockDrawings = new Map<string, StoredStroke[]>();
const mockVotes: MockVote[] = [];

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

vi.mock('../middleware/rateLimit.js', () => ({
  createLoginRateLimiter: () => (_req: unknown, _res: unknown, next: () => void) => next(),
}));

vi.mock('../cache/redis.js', () => ({
  redis: { status: 'end', connect: vi.fn(), get: vi.fn(), set: vi.fn(), del: vi.fn() },
  checkRedisHealth: vi.fn().mockResolvedValue('connected'),
  closeRedis: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('../db/index.js', () => ({
  db: {},
  checkDatabaseHealth: vi.fn().mockResolvedValue('connected'),
  closeDatabase: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('../rooms/imageStorage.js', () => ({
  UPLOAD_REFERENCES_DIR: '/tmp/drawduel-test-uploads',
  saveReferenceImage: vi.fn(async (dataUrl: string) => {
    if (!dataUrl.startsWith('data:image/png;base64,')) {
      throw new Error('Invalid image');
    }
    return '/api/uploads/references/mock-ref.png';
  }),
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
      if ((user as MockUser & { googleSub?: string }).googleSub === googleSub) return user;
    }
    return null;
  },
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
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    mockSessions.set(rawToken, { id: rawToken, userId, expiresAt, createdAt: new Date() });
    return { rawToken, sessionId: rawToken, expiresAt };
  },
  findSessionWithUser: async (rawToken: string) => {
    const session = mockSessions.get(rawToken);
    if (!session) return null;
    const user = mockUsers.get(session.userId);
    if (!user) return null;
    return { sessionId: session.id, expiresAt: session.expiresAt, user };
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
        const host = mockUsers.get(match.hostId)!;
        return { match, hostUsername: host.username };
      }
    }
    return null;
  },
  createMatchRoom: async (hostId: string, duration: number) => {
    const match: MockMatch = {
      id: randomUUID(),
      roomCode: `DD${Math.floor(1000 + Math.random() * 9000)}`,
      hostId,
      status: 'WAITING',
      votingStatus: 'CLOSED',
      referenceImage: null,
      duration,
      startedAt: null,
      endedAt: null,
      createdAt: new Date(),
    };
    mockMatches.set(match.id, match);
    return match;
  },
  getMatchParticipants: async (matchId: string) =>
    mockParticipants
      .filter((p) => p.matchId === matchId)
      .map((p) => ({
        ...p,
        username: mockUsers.get(p.userId)!.username,
      })),
  addMatchParticipant: async (matchId: string, userId: string, playerSlot: PlayerSlot) => {
    const rec: MockParticipant = {
      id: randomUUID(),
      matchId,
      userId,
      playerSlot,
      joinedAt: new Date(),
    };
    mockParticipants.push(rec);
    return rec;
  },
  removeMatchParticipant: async (matchId: string, userId: string) => {
    const idx = mockParticipants.findIndex((p) => p.matchId === matchId && p.userId === userId);
    if (idx === -1) return false;
    mockParticipants.splice(idx, 1);
    return true;
  },
  deleteMatchById: async (matchId: string) => {
    mockMatches.delete(matchId);
  },
  updateMatchFields: async (matchId: string, patch: Partial<MockMatch>) => {
    const match = mockMatches.get(matchId)!;
    Object.assign(match, patch);
    return match;
  },
  upsertDrawing: async (matchId: string, userId: string, strokes: StoredStroke[]) => {
    mockDrawings.set(`${matchId}:${userId}`, strokes);
  },
  getDrawingsByMatchId: async (matchId: string) => {
    const out: Array<{ userId: string; strokes: StoredStroke[] }> = [];
    for (const [key, strokes] of mockDrawings.entries()) {
      const [mId, uId] = key.split(':');
      if (mId === matchId && uId) out.push({ userId: uId, strokes });
    }
    return out;
  },
  findVoteByVoter: async (matchId: string, voterId: string) =>
    mockVotes.find((v) => v.matchId === matchId && v.voterId === voterId) ?? null,
  insertVote: async (matchId: string, voterId: string, votedForId: string, voteType: VoteType) => {
    const vote: MockVote = {
      id: randomUUID(),
      matchId,
      voterId,
      votedForId,
      voteType,
      createdAt: new Date(),
    };
    mockVotes.push(vote);
    return vote;
  },
  getVotesByMatchId: async (matchId: string) => mockVotes.filter((v) => v.matchId === matchId),
  getAiEvaluationsByMatchId: async () => [],
}));

import { createApp } from '../app.js';
import { matchManager } from '../rooms/matchManager.js';

async function createAgentWithUser(
  app: ReturnType<typeof createApp>,
  username: string,
  email: string,
  role: UserRole = 'PLAYER',
) {
  const agent = request.agent(app);
  const csrfRes = await agent.get('/api/auth/csrf');
  const csrfToken = csrfRes.body.data.csrfToken as string;

  mockVerifyIdToken.mockResolvedValueOnce({
    getPayload: () => ({
      sub: `sub-${email}`,
      email,
      email_verified: true,
      name: username,
      aud: 'test-google-client-id.apps.googleusercontent.com',
      iss: 'https://accounts.google.com',
    }),
  });

  const regRes = await agent
    .post('/api/auth/google')
    .set('X-CSRF-Token', csrfToken)
    .send({ credential: `token-${email}` });

  const userId = regRes.body.data.user.id as string;
  if (role === 'HOST') {
    mockUsers.get(userId)!.role = 'HOST';
  }
  return { agent, csrfToken, userId };
}

describe('Phase 2 room management, match lifecycle, and voting', () => {
  const app = createApp();

  beforeEach(() => {
    mockUsers.clear();
    mockSessions.clear();
    mockMatches.clear();
    mockParticipants.length = 0;
    mockDrawings.clear();
    mockVotes.length = 0;
  });

  it('allows any logged-in user to create a room as its host, players to join A/B, and rejects 3rd player', async () => {
    const host = await createAgentWithUser(app, 'host_user', 'host@example.com');
    const p1 = await createAgentWithUser(app, 'player_a', 'pa@example.com');
    const p2 = await createAgentWithUser(app, 'player_b', 'pb@example.com');
    const p3 = await createAgentWithUser(app, 'player_c', 'pc@example.com');

    // Creator becomes room host/admin
    const createRes = await host.agent
      .post('/api/rooms')
      .set('X-CSRF-Token', host.csrfToken)
      .send({ duration: 60 });
    expect(createRes.status).toBe(201);
    expect(createRes.body.data.room.hostId).toBe(host.userId);
    const roomCode = createRes.body.data.room.roomCode as string;

    // Player A joins
    const join1 = await p1.agent
      .post(`/api/rooms/${roomCode}/join`)
      .set('X-CSRF-Token', p1.csrfToken);
    expect(join1.status).toBe(200);
    expect(join1.body.data.room.playerA.userId).toBe(p1.userId);
    expect(join1.body.data.room.status).toBe('WAITING');

    // Duplicate join by Player A is idempotent (does not occupy Player B)
    const rejoin1 = await p1.agent
      .post(`/api/rooms/${roomCode}/join`)
      .set('X-CSRF-Token', p1.csrfToken);
    expect(rejoin1.status).toBe(200);
    expect(rejoin1.body.data.room.playerB).toBeNull();

    // Player B joins -> transitions to READY
    const join2 = await p2.agent
      .post(`/api/rooms/${roomCode}/join`)
      .set('X-CSRF-Token', p2.csrfToken);
    expect(join2.status).toBe(200);
    expect(join2.body.data.room.playerB.userId).toBe(p2.userId);
    expect(join2.body.data.room.status).toBe('READY');

    // 3rd player is rejected
    const join3 = await p3.agent
      .post(`/api/rooms/${roomCode}/join`)
      .set('X-CSRF-Token', p3.csrfToken);
    expect(join3.status).toBe(409);

    matchManager.cleanupRoom(roomCode);
  });

  it('allows guest players to join a room by name without Google login, but blocks guests from creating rooms', async () => {
    const host = await createAgentWithUser(app, 'google_host', 'ghost@example.com');
    const createRes = await host.agent
      .post('/api/rooms')
      .set('X-CSRF-Token', host.csrfToken)
      .send({ duration: 60 });
    const roomCode = createRes.body.data.room.roomCode as string;

    const guestAgent = request.agent(app);
    const csrfRes = await guestAgent.get('/api/auth/csrf');
    const guestCsrf = csrfRes.body.data.csrfToken as string;

    const guestJoinRes = await guestAgent
      .post('/api/auth/guest')
      .set('X-CSRF-Token', guestCsrf)
      .send({ displayName: 'Sketchy Guest', roomCode });
    expect(guestJoinRes.status).toBe(201);
    expect(guestJoinRes.body.data.room.playerA).not.toBeNull();

    const guestCreateRes = await guestAgent
      .post('/api/rooms')
      .set('X-CSRF-Token', guestCsrf)
      .send({ duration: 60 });
    expect(guestCreateRes.status).toBe(403);
    expect(guestCreateRes.body.error.code).toBe('GOOGLE_SIGNIN_REQUIRED');

    matchManager.cleanupRoom(roomCode);
  });

  it('validates match lifecycle (start, pause, resume, end) and host-only permissions', async () => {
    const host = await createAgentWithUser(app, 'host_life', 'hl@example.com', 'HOST');
    const p1 = await createAgentWithUser(app, 'pa_life', 'pal@example.com');
    const p2 = await createAgentWithUser(app, 'pb_life', 'pbl@example.com');

    const createRes = await host.agent
      .post('/api/rooms')
      .set('X-CSRF-Token', host.csrfToken)
      .send({ duration: 45 });
    const roomCode = createRes.body.data.room.roomCode as string;

    await p1.agent.post(`/api/rooms/${roomCode}/join`).set('X-CSRF-Token', p1.csrfToken);
    await p2.agent.post(`/api/rooms/${roomCode}/join`).set('X-CSRF-Token', p2.csrfToken);

    // Cannot start without reference image
    const startNoRef = await host.agent
      .post(`/api/rooms/${roomCode}/start`)
      .set('X-CSRF-Token', host.csrfToken);
    expect(startNoRef.status).toBe(409);

    // Upload reference image
    const refRes = await host.agent
      .post(`/api/rooms/${roomCode}/reference-image`)
      .set('X-CSRF-Token', host.csrfToken)
      .send({ dataUrl: 'data:image/png;base64,iVBORw0KGgo=' });
    expect(refRes.status).toBe(200);

    // Player cannot start match
    const playerStart = await p1.agent
      .post(`/api/rooms/${roomCode}/start`)
      .set('X-CSRF-Token', p1.csrfToken);
    expect(playerStart.status).toBe(403);

    // Host starts, pauses, resumes, ends
    const startRes = await host.agent
      .post(`/api/rooms/${roomCode}/start`)
      .set('X-CSRF-Token', host.csrfToken);
    expect(startRes.status).toBe(200);
    expect(startRes.body.data.room.status).toBe('RUNNING');

    const pauseRes = await host.agent
      .post(`/api/rooms/${roomCode}/pause`)
      .set('X-CSRF-Token', host.csrfToken);
    expect(pauseRes.status).toBe(200);
    expect(pauseRes.body.data.room.status).toBe('PAUSED');

    const resumeRes = await host.agent
      .post(`/api/rooms/${roomCode}/resume`)
      .set('X-CSRF-Token', host.csrfToken);
    expect(resumeRes.status).toBe(200);
    expect(resumeRes.body.data.room.status).toBe('RUNNING');

    const endRes = await host.agent
      .post(`/api/rooms/${roomCode}/end`)
      .set('X-CSRF-Token', host.csrfToken);
    expect(endRes.status).toBe(200);
    expect(endRes.body.data.room.status).toBe('COMPLETED');

    matchManager.cleanupRoom(roomCode);
  });

  it('enforces voting rules: open/close, no self-vote, no duplicate votes, winner calculation', async () => {
    const host = await createAgentWithUser(app, 'host_vote', 'hv@example.com', 'HOST');
    const p1 = await createAgentWithUser(app, 'pa_vote', 'pav@example.com');
    const p2 = await createAgentWithUser(app, 'pb_vote', 'pbv@example.com');

    const createRes = await host.agent
      .post('/api/rooms')
      .set('X-CSRF-Token', host.csrfToken)
      .send({ duration: 30 });
    const roomCode = createRes.body.data.room.roomCode as string;

    await p1.agent.post(`/api/rooms/${roomCode}/join`).set('X-CSRF-Token', p1.csrfToken);
    await p2.agent.post(`/api/rooms/${roomCode}/join`).set('X-CSRF-Token', p2.csrfToken);
    await host.agent
      .post(`/api/rooms/${roomCode}/reference-image`)
      .set('X-CSRF-Token', host.csrfToken)
      .send({ dataUrl: 'data:image/png;base64,iVBORw0KGgo=' });
    await host.agent.post(`/api/rooms/${roomCode}/start`).set('X-CSRF-Token', host.csrfToken);
    await host.agent.post(`/api/rooms/${roomCode}/end`).set('X-CSRF-Token', host.csrfToken);

    // Voting is closed initially
    const closedVote = await host.agent
      .post(`/api/rooms/${roomCode}/votes`)
      .set('X-CSRF-Token', host.csrfToken)
      .send({ votedForId: p1.userId, voteType: 'UPVOTE' });
    expect(closedVote.status).toBe(409);

    // Host opens voting
    await host.agent.post(`/api/rooms/${roomCode}/voting/open`).set('X-CSRF-Token', host.csrfToken);

    // Self-voting is rejected
    const selfVote = await p1.agent
      .post(`/api/rooms/${roomCode}/votes`)
      .set('X-CSRF-Token', p1.csrfToken)
      .send({ votedForId: p1.userId, voteType: 'UPVOTE' });
    expect(selfVote.status).toBe(400);

    // Host upvotes Player A
    const hostVote = await host.agent
      .post(`/api/rooms/${roomCode}/votes`)
      .set('X-CSRF-Token', host.csrfToken)
      .send({ votedForId: p1.userId, voteType: 'UPVOTE' });
    expect(hostVote.status).toBe(201);
    expect(hostVote.body.data.results.winnerSlot).toBe('PLAYER_A');

    // Duplicate vote by Host is rejected
    const dupVote = await host.agent
      .post(`/api/rooms/${roomCode}/votes`)
      .set('X-CSRF-Token', host.csrfToken)
      .send({ votedForId: p2.userId, voteType: 'UPVOTE' });
    expect(dupVote.status).toBe(409);

    // Host closes voting; further votes are rejected
    await host.agent
      .post(`/api/rooms/${roomCode}/voting/close`)
      .set('X-CSRF-Token', host.csrfToken);

    const afterClose = await p2.agent
      .post(`/api/rooms/${roomCode}/votes`)
      .set('X-CSRF-Token', p2.csrfToken)
      .send({ votedForId: p1.userId, voteType: 'DOWNVOTE' });
    expect(afterClose.status).toBe(409);

    matchManager.cleanupRoom(roomCode);
  });
});
