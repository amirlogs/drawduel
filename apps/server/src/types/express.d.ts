import type { PublicUser } from '@drawduel/shared';

declare module 'express-serve-static-core' {
  interface Request {
    user?: PublicUser;
    sessionId?: string;
  }
}

export {};
