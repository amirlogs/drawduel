import type { Server as HttpServer } from 'node:http';
import { Server, type Socket } from 'socket.io';
import {
  DrawActionPayloadSchema,
  DrawStrokePayloadSchema,
  JoinRoomSocketSchema,
  SOCKET_EVENTS,
  type ClientToServerEvents,
  type PlayerSlot,
  type PublicUser,
  type ServerToClientEvents,
} from '@drawduel/shared';
import { getAuthenticatedUser } from '../auth/authService.js';
import { env } from '../config/env.js';
import { matchManager } from '../rooms/matchManager.js';
import { findMatchByCode, getMatchParticipants } from '../rooms/roomRepository.js';
import { emitRoomState, getRoomChannel, setRoomSocketServer } from '../rooms/roomService.js';
import { parseCookies } from '../utils/cookies.js';

export type TypedSocketServer = Server<ClientToServerEvents, ServerToClientEvents>;

interface SocketData {
  user: PublicUser;
  roomCode?: string;
  role?: 'HOST' | PlayerSlot;
}

type TypedSocket = Socket<
  ClientToServerEvents,
  ServerToClientEvents,
  Record<string, never>,
  SocketData
>;

async function authorizeRoomMember(
  roomCode: string,
  userId: string,
): Promise<{ role: 'HOST' | PlayerSlot; status: string } | null> {
  const found = await findMatchByCode(roomCode);
  if (!found) return null;

  if (found.match.hostId === userId) {
    return { role: 'HOST', status: found.match.status };
  }

  const participants = await getMatchParticipants(found.match.id);
  const participant = participants.find((p) => p.userId === userId);
  if (!participant) return null;

  return { role: participant.playerSlot, status: found.match.status };
}

export function createSocketServer(httpServer: HttpServer): TypedSocketServer {
  const io: TypedSocketServer = new Server(httpServer, {
    cors: {
      origin: env.corsOrigins,
      methods: ['GET', 'POST'],
      credentials: true,
    },
  });

  setRoomSocketServer(io);

  io.use(async (socket, next) => {
    try {
      const cookies = parseCookies(socket.handshake.headers.cookie);
      const rawToken = cookies[env.SESSION_COOKIE_NAME];
      if (!rawToken) {
        next(new Error('Authentication required'));
        return;
      }

      const auth = await getAuthenticatedUser(rawToken);
      if (!auth) {
        next(new Error('Invalid or expired session'));
        return;
      }

      (socket as TypedSocket).data.user = auth.user;
      next();
    } catch {
      next(new Error('Socket authentication failed'));
    }
  });

  io.on('connection', (rawSocket) => {
    const socket = rawSocket as TypedSocket;
    const user = socket.data.user;
    let drawWindowStart = Date.now();
    let drawEventCount = 0;

    function allowDrawEvent(): boolean {
      const now = Date.now();
      if (now - drawWindowStart >= 1000) {
        drawWindowStart = now;
        drawEventCount = 1;
        return true;
      }
      drawEventCount += 1;
      if (drawEventCount > 60) {
        socket.emit(SOCKET_EVENTS.ROOM_ERROR, {
          code: 'RATE_LIMIT_EXCEEDED',
          message: 'Too many drawing events. Please slow down.',
        });
        return false;
      }
      return true;
    }

    socket.on(SOCKET_EVENTS.PING, () => {
      socket.emit(SOCKET_EVENTS.PONG, {
        serverTime: new Date().toISOString(),
      });
    });

    socket.on(SOCKET_EVENTS.ROOM_JOIN, async (rawPayload) => {
      const parsed = JoinRoomSocketSchema.safeParse(rawPayload);
      if (!parsed.success) {
        socket.emit(SOCKET_EVENTS.ROOM_ERROR, {
          code: 'INVALID_PAYLOAD',
          message: 'Invalid room join payload',
        });
        return;
      }

      const roomCode = parsed.data.roomCode.toUpperCase();
      const membership = await authorizeRoomMember(roomCode, user.id);
      if (!membership) {
        socket.emit(SOCKET_EVENTS.ROOM_ERROR, {
          code: 'FORBIDDEN',
          message: 'You are not authorized to join this room',
        });
        return;
      }

      // Leave any previously joined room for this socket
      if (socket.data.roomCode && socket.data.roomCode !== roomCode) {
        await socket.leave(getRoomChannel(socket.data.roomCode));
        matchManager.unregisterSocket(socket.id);
      }

      socket.data.roomCode = roomCode;
      socket.data.role = membership.role;
      await socket.join(getRoomChannel(roomCode));
      matchManager.registerSocket(roomCode, membership.role, socket.id);

      const strokes = matchManager.getAllStrokes(roomCode);
      socket.emit(SOCKET_EVENTS.DRAW_SYNC, {
        roomCode,
        playerAStrokes: strokes.playerAStrokes,
        playerBStrokes: strokes.playerBStrokes,
      });

      await emitRoomState(roomCode);
    });

    socket.on(SOCKET_EVENTS.DRAW_STROKE, async (rawPayload) => {
      if (!allowDrawEvent()) return;
      const parsed = DrawStrokePayloadSchema.safeParse(rawPayload);
      if (!parsed.success) {
        socket.emit(SOCKET_EVENTS.ROOM_ERROR, {
          code: 'INVALID_DRAW_PAYLOAD',
          message: 'Invalid drawing stroke payload',
        });
        return;
      }

      const payload = parsed.data;
      const roomCode = payload.roomCode.toUpperCase();

      if (socket.data.roomCode !== roomCode || !socket.data.role || socket.data.role === 'HOST') {
        socket.emit(SOCKET_EVENTS.ROOM_ERROR, {
          code: 'DRAW_FORBIDDEN',
          message: 'Only active players in this room can draw',
        });
        return;
      }

      const membership = await authorizeRoomMember(roomCode, user.id);
      if (!membership || membership.role === 'HOST' || membership.status !== 'RUNNING') {
        socket.emit(SOCKET_EVENTS.ROOM_ERROR, {
          code: 'DRAW_NOT_ALLOWED',
          message: 'Drawing is only allowed while the match is running',
        });
        return;
      }

      const playerSlot = membership.role;
      matchManager.addStroke(roomCode, playerSlot, {
        strokeId: payload.strokeId,
        tool: payload.tool,
        color: payload.color,
        brushSize: payload.brushSize,
        opacity: payload.opacity,
        points: payload.points,
      });

      socket.to(getRoomChannel(roomCode)).emit(SOCKET_EVENTS.DRAW_STROKE, {
        ...payload,
        roomCode,
        playerSlot,
      });
    });

    socket.on(SOCKET_EVENTS.DRAW_UNDO, async (rawPayload) => {
      const parsed = DrawActionPayloadSchema.safeParse(rawPayload);
      if (!parsed.success) return;

      const roomCode = parsed.data.roomCode.toUpperCase();
      if (socket.data.roomCode !== roomCode) return;

      const membership = await authorizeRoomMember(roomCode, user.id);
      if (!membership || membership.role === 'HOST' || membership.status !== 'RUNNING') return;

      const undone = matchManager.undoStroke(roomCode, membership.role);
      if (undone) {
        socket.to(getRoomChannel(roomCode)).emit(SOCKET_EVENTS.DRAW_UNDO, {
          roomCode,
          playerSlot: membership.role,
        });
      }
    });

    socket.on(SOCKET_EVENTS.DRAW_REDO, async (rawPayload) => {
      const parsed = DrawActionPayloadSchema.safeParse(rawPayload);
      if (!parsed.success) return;

      const roomCode = parsed.data.roomCode.toUpperCase();
      if (socket.data.roomCode !== roomCode) return;

      const membership = await authorizeRoomMember(roomCode, user.id);
      if (!membership || membership.role === 'HOST' || membership.status !== 'RUNNING') return;

      const restored = matchManager.redoStroke(roomCode, membership.role);
      if (restored) {
        socket.to(getRoomChannel(roomCode)).emit(SOCKET_EVENTS.DRAW_REDO, {
          roomCode,
          playerSlot: membership.role,
          stroke: restored,
        });
      }
    });

    socket.on(SOCKET_EVENTS.DRAW_CLEAR, async (rawPayload) => {
      const parsed = DrawActionPayloadSchema.safeParse(rawPayload);
      if (!parsed.success) return;

      const roomCode = parsed.data.roomCode.toUpperCase();
      if (socket.data.roomCode !== roomCode) return;

      const membership = await authorizeRoomMember(roomCode, user.id);
      if (!membership || membership.role === 'HOST' || membership.status !== 'RUNNING') return;

      matchManager.clearStrokes(roomCode, membership.role);
      socket.to(getRoomChannel(roomCode)).emit(SOCKET_EVENTS.DRAW_CLEAR, {
        roomCode,
        playerSlot: membership.role,
      });
    });

    socket.on('disconnect', () => {
      const reg = matchManager.unregisterSocket(socket.id);
      if (reg) {
        void emitRoomState(reg.roomCode);
      }
    });
  });

  return io;
}
