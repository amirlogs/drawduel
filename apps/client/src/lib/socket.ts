import { io, type Socket } from 'socket.io-client';
import type { ClientToServerEvents, ServerToClientEvents } from '@drawduel/shared';
import { clientEnv } from '../config/env';

export type TypedSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

export function createSocketClient(): TypedSocket {
  return io(clientEnv.socketUrl, {
    autoConnect: false,
    withCredentials: true,
  });
}
