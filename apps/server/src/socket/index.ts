import type { Server as HttpServer } from 'node:http';
import { Server } from 'socket.io';
import {
  JoinMatchPayloadSchema,
  SOCKET_EVENTS,
  type ClientToServerEvents,
  type ServerToClientEvents,
} from '@drawduel/shared';
import { env } from '../config/env.js';

export type TypedSocketServer = Server<ClientToServerEvents, ServerToClientEvents>;

export function createSocketServer(httpServer: HttpServer): TypedSocketServer {
  const io: TypedSocketServer = new Server(httpServer, {
    cors: {
      origin: env.corsOrigins,
      methods: ['GET', 'POST'],
      credentials: true,
    },
  });

  io.on('connection', (socket) => {
    socket.on(SOCKET_EVENTS.PING, () => {
      socket.emit(SOCKET_EVENTS.PONG, {
        serverTime: new Date().toISOString(),
      });
    });

    socket.on(SOCKET_EVENTS.MATCH_JOIN, (rawPayload) => {
      const parsed = JoinMatchPayloadSchema.safeParse(rawPayload);
      if (!parsed.success) {
        socket.emit(SOCKET_EVENTS.MATCH_ERROR, {
          code: 'INVALID_PAYLOAD',
          message: 'Invalid match join payload',
        });
        return;
      }

      const { matchCode } = parsed.data;
      const roomName = `match:${matchCode}`;
      void socket.join(roomName);
    });
  });

  return io;
}
