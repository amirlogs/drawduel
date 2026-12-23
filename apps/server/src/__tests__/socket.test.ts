import http from 'node:http';
import { randomBytes, randomUUID } from 'node:crypto';
import { io as createClient, type Socket } from 'socket.io-client';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  SOCKET_EVENTS,
  type MatchStatus,
  type PlayerSlot,
  type UserRole,
  type VotingStatus,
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
const mockSessions = new Map<string, string>(); // token -> userId
const mockMatches = new Map<string, MockMatch>();
const mockParticipants: Array<{
  id: string;
  matchId: string;
  userId: string;
  playerSlot: PlayerSlot;
  joinedAt: Date;
}> = [];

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

vi.mock('../users/userRepository.js', () => ({
  toPublicUser: (user: MockUser) => ({
    id: user.id,
    username: user.username,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
  }),
}));

vi.mock('../sessions/sessionRepository.js', () => ({
  findSessionWithUser: async (rawToken: string) => {
    const userId = mockSessions.get(rawToken);
    if (!userId) return null;
    const user = mockUsers.get(userId);
    if (!user) return null;
    return {
      sessionId: rawToken,
      expiresAt: new Date(Date.now() + 3_600_000),
      user,
    };
  },
}));

vi.mock('../rooms/roomRepository.js', () => ({
  findMatchByCode: async (roomCode: string) => {
    for (const match of mockMatches.values()) {
      if (match.roomCode === roomCode.toUpperCase()) {
        return { match, hostUsername: mockUsers.get(match.hostId)!.username };
      }
    }
    return null;
  },
  getMatchParticipants: async (matchId: string) =>
    mockParticipants
      .filter((p) => p.matchId === matchId)
      .map((p) => ({
        ...p,
        username: mockUsers.get(p.userId)!.username,
      })),
}));

import { createApp } from '../app.js';
import { createSocketServer } from '../socket/index.js';
import { matchManager } from '../rooms/matchManager.js';

function seedUser(username: string, role: UserRole) {
  const user: MockUser = {
    id: randomUUID(),
    username,
    email: `${username}@example.com`,
    passwordHash: 'hash',
    role,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  mockUsers.set(user.id, user);
  const token = randomBytes(16).toString('hex');
  mockSessions.set(token, user.id);
  return { user, token };
}

function seedRoom(roomCode: string, hostId: string, status: MatchStatus) {
  const match: MockMatch = {
    id: randomUUID(),
    roomCode,
    hostId,
    status,
    votingStatus: 'CLOSED',
    referenceImage: '/api/uploads/references/ref.png',
    duration: 90,
    startedAt: null,
    endedAt: null,
    createdAt: new Date(),
  };
  mockMatches.set(match.id, match);
  return match;
}

describe('Socket.IO real-time drawing synchronization and isolation', () => {
  let server: http.Server;
  let port: number;
  const openSockets: Socket[] = [];

  beforeAll(async () => {
    const app = createApp();
    server = http.createServer(app);
    createSocketServer(server);
    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', () => {
        const addr = server.address();
        port = typeof addr === 'object' && addr ? addr.port : 0;
        resolve();
      });
    });
  });

  afterAll(async () => {
    for (const s of openSockets) s.disconnect();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  beforeEach(() => {
    for (const s of openSockets) s.disconnect();
    openSockets.length = 0;
    mockUsers.clear();
    mockSessions.clear();
    mockMatches.clear();
    mockParticipants.length = 0;
  });

  function connectSocket(token?: string): Socket {
    const socket = createClient(`http://127.0.0.1:${port}`, {
      transports: ['websocket'],
      extraHeaders: token ? { Cookie: `drawduel_session=${token}` } : {},
    });
    openSockets.push(socket);
    return socket;
  }

  it('rejects unauthenticated Socket.IO connections', async () => {
    const socket = connectSocket();
    const error = await new Promise<Error>((resolve) => {
      socket.on('connect_error', resolve);
    });
    expect(error.message).toContain('Authentication required');
  });

  it('synchronizes strokes from Player A to Player B and Host, and isolates rooms', async () => {
    const host1 = seedUser('host1', 'HOST');
    const pa1 = seedUser('pa1', 'PLAYER');
    const pb1 = seedUser('pb1', 'PLAYER');
    const room1 = seedRoom('ROOM01', host1.user.id, 'RUNNING');
    mockParticipants.push(
      {
        id: randomUUID(),
        matchId: room1.id,
        userId: pa1.user.id,
        playerSlot: 'PLAYER_A',
        joinedAt: new Date(),
      },
      {
        id: randomUUID(),
        matchId: room1.id,
        userId: pb1.user.id,
        playerSlot: 'PLAYER_B',
        joinedAt: new Date(),
      },
    );

    const host2 = seedUser('host2', 'HOST');
    seedRoom('ROOM02', host2.user.id, 'RUNNING');

    const sHost1 = connectSocket(host1.token);
    const sPa1 = connectSocket(pa1.token);
    const sPb1 = connectSocket(pb1.token);
    const sHost2 = connectSocket(host2.token);

    await Promise.all([
      new Promise<void>((r) => sHost1.on('connect', () => r())),
      new Promise<void>((r) => sPa1.on('connect', () => r())),
      new Promise<void>((r) => sPb1.on('connect', () => r())),
      new Promise<void>((r) => sHost2.on('connect', () => r())),
    ]);

    sHost1.emit(SOCKET_EVENTS.ROOM_JOIN, { roomCode: 'ROOM01' });
    sPa1.emit(SOCKET_EVENTS.ROOM_JOIN, { roomCode: 'ROOM01' });
    sPb1.emit(SOCKET_EVENTS.ROOM_JOIN, { roomCode: 'ROOM01' });
    sHost2.emit(SOCKET_EVENTS.ROOM_JOIN, { roomCode: 'ROOM02' });

    await new Promise((r) => setTimeout(r, 80));

    let room2ReceivedStroke = false;
    sHost2.on(SOCKET_EVENTS.DRAW_STROKE, () => {
      room2ReceivedStroke = true;
    });

    const hostStrokePromise = new Promise<{ playerSlot: PlayerSlot; strokeId: string }>(
      (resolve) => {
        sHost1.on(SOCKET_EVENTS.DRAW_STROKE, (payload) => resolve(payload));
      },
    );
    const pbStrokePromise = new Promise<{ playerSlot: PlayerSlot; strokeId: string }>((resolve) => {
      sPb1.on(SOCKET_EVENTS.DRAW_STROKE, (payload) => resolve(payload));
    });

    sPa1.emit(SOCKET_EVENTS.DRAW_STROKE, {
      roomCode: 'ROOM01',
      strokeId: 'stroke-1',
      tool: 'pen',
      color: '#111827',
      brushSize: 8,
      opacity: 1,
      points: [
        { x: 0.1, y: 0.1 },
        { x: 0.4, y: 0.4 },
      ],
    });

    const [hostGot, pbGot] = await Promise.all([hostStrokePromise, pbStrokePromise]);
    expect(hostGot.playerSlot).toBe('PLAYER_A');
    expect(hostGot.strokeId).toBe('stroke-1');
    expect(pbGot.playerSlot).toBe('PLAYER_A');
    expect(room2ReceivedStroke).toBe(false);

    // Reconnection sync: disconnect Player B and reconnect
    sPb1.disconnect();
    await new Promise((r) => setTimeout(r, 50));

    const sPb1Reconnect = connectSocket(pb1.token);
    await new Promise<void>((r) => sPb1Reconnect.on('connect', () => r()));

    const syncPromise = new Promise<{ playerAStrokes: unknown[] }>((resolve) => {
      sPb1Reconnect.on(SOCKET_EVENTS.DRAW_SYNC, (payload) => resolve(payload));
    });
    sPb1Reconnect.emit(SOCKET_EVENTS.ROOM_JOIN, { roomCode: 'ROOM01' });
    const synced = await syncPromise;
    expect(synced.playerAStrokes).toHaveLength(1);

    matchManager.cleanupRoom('ROOM01');
    matchManager.cleanupRoom('ROOM02');
  });
});
