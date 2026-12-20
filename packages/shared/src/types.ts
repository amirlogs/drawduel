import type { z } from 'zod';
import type {
  DrawStrokePayloadSchema,
  JoinMatchPayloadSchema,
  LoginSchema,
  MatchPhaseSchema,
  MatchStateSchema,
  MatchStatusSchema,
  ParticipantRoleSchema,
  PlayerSlotSchema,
  PublicUserSchema,
  RegisterSchema,
  StrokePointSchema,
  UserRoleSchema,
  VoteTypeSchema,
} from './schemas.js';
import type { SOCKET_EVENTS } from './constants.js';

export type UserRole = z.infer<typeof UserRoleSchema>;
export type MatchStatus = z.infer<typeof MatchStatusSchema>;
export type PlayerSlot = z.infer<typeof PlayerSlotSchema>;
export type VoteType = z.infer<typeof VoteTypeSchema>;
export type RegisterInput = z.infer<typeof RegisterSchema>;
export type LoginInput = z.infer<typeof LoginSchema>;
export type PublicUser = z.infer<typeof PublicUserSchema>;

export type ParticipantRole = z.infer<typeof ParticipantRoleSchema>;
export type MatchPhase = z.infer<typeof MatchPhaseSchema>;
export type JoinMatchPayload = z.infer<typeof JoinMatchPayloadSchema>;
export type StrokePoint = z.infer<typeof StrokePointSchema>;
export type DrawStrokePayload = z.infer<typeof DrawStrokePayloadSchema>;
export type MatchState = z.infer<typeof MatchStateSchema>;

export interface ServerToClientEvents {
  [SOCKET_EVENTS.MATCH_STATE]: (state: MatchState) => void;
  [SOCKET_EVENTS.MATCH_ERROR]: (error: { code: string; message: string }) => void;
  [SOCKET_EVENTS.DRAW_STROKE]: (payload: DrawStrokePayload & { role: ParticipantRole }) => void;
  [SOCKET_EVENTS.PONG]: (payload: { serverTime: string }) => void;
}

export interface ClientToServerEvents {
  [SOCKET_EVENTS.MATCH_JOIN]: (payload: JoinMatchPayload) => void;
  [SOCKET_EVENTS.DRAW_STROKE]: (payload: DrawStrokePayload) => void;
  [SOCKET_EVENTS.PING]: () => void;
}
