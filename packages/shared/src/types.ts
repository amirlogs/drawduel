import type { z } from 'zod';
import type {
  CastVoteSchema,
  CreateRoomSchema,
  DrawActionPayloadSchema,
  DrawStrokePayloadSchema,
  GoogleAuthSchema,
  GuestPlaySchema,
  JoinRoomSocketSchema,
  LoginSchema,
  MatchStatusSchema,
  PlayerSlotSchema,
  PublicUserSchema,
  RegisterSchema,
  StrokePointSchema,
  StrokeToolSchema,
  UpdateDurationSchema,
  UploadReferenceImageSchema,
  UserRoleSchema,
  VoteTypeSchema,
  VotingStatusSchema,
} from './schemas.js';
import type { SOCKET_EVENTS } from './constants.js';

export type UserRole = z.infer<typeof UserRoleSchema>;
export type MatchStatus = z.infer<typeof MatchStatusSchema>;
export type VotingStatus = z.infer<typeof VotingStatusSchema>;
export type PlayerSlot = z.infer<typeof PlayerSlotSchema>;
export type VoteType = z.infer<typeof VoteTypeSchema>;
export type StrokeTool = z.infer<typeof StrokeToolSchema>;
export type RegisterInput = z.infer<typeof RegisterSchema>;
export type LoginInput = z.infer<typeof LoginSchema>;
export type GoogleAuthInput = z.infer<typeof GoogleAuthSchema>;
export type GuestPlayInput = z.infer<typeof GuestPlaySchema>;
export type PublicUser = z.infer<typeof PublicUserSchema>;
export type CreateRoomInput = z.infer<typeof CreateRoomSchema>;
export type UpdateDurationInput = z.infer<typeof UpdateDurationSchema>;
export type UploadReferenceImageInput = z.infer<typeof UploadReferenceImageSchema>;
export type JoinRoomSocketPayload = z.infer<typeof JoinRoomSocketSchema>;
export type StrokePoint = z.infer<typeof StrokePointSchema>;
export type DrawStrokePayload = z.infer<typeof DrawStrokePayloadSchema>;
export type DrawActionPayload = z.infer<typeof DrawActionPayloadSchema>;
export type CastVoteInput = z.infer<typeof CastVoteSchema>;

export interface StoredStroke {
  strokeId: string;
  tool: StrokeTool;
  color: string;
  brushSize: number;
  opacity?: number;
  points: StrokePoint[];
}

export interface RoomPlayerInfo {
  userId: string;
  username: string;
  playerSlot: PlayerSlot;
  connected: boolean;
  joinedAt: string;
}

export interface RoomState {
  id: string;
  roomCode: string;
  hostId: string;
  hostUsername: string;
  hostConnected: boolean;
  status: MatchStatus;
  votingStatus: VotingStatus;
  referenceImage: string | null;
  duration: number;
  remainingSeconds: number;
  startedAt: string | null;
  endedAt: string | null;
  playerA: RoomPlayerInfo | null;
  playerB: RoomPlayerInfo | null;
}

export interface PlayerVoteTally {
  userId: string;
  username: string;
  playerSlot: PlayerSlot;
  upvotes: number;
  downvotes: number;
  score: number;
}

export interface AiEvaluationResult {
  playerSlot: PlayerSlot;
  similarityScore: number;
  completenessScore: number;
  creativityScore: number;
  overallScore: number;
  explanation: string;
  modelName: string;
  evaluatedAt: string;
}

export interface MatchHistoryEntry {
  roomCode: string;
  hostUsername: string;
  duration: number;
  endedAt: string | null;
  playerAUsername: string | null;
  playerBUsername: string | null;
  winnerSlot: PlayerSlot | 'TIE' | null;
}

export interface MatchResultsSummary {
  roomCode: string;
  status: MatchStatus;
  votingStatus: VotingStatus;
  playerA: (PlayerVoteTally & { strokes: StoredStroke[] }) | null;
  playerB: (PlayerVoteTally & { strokes: StoredStroke[] }) | null;
  winnerSlot: PlayerSlot | 'TIE' | null;
  aiJudge: {
    status: 'IDLE' | 'RUNNING' | 'COMPLETED' | 'UNAVAILABLE';
    modelName: string | null;
    error: string | null;
    playerA: AiEvaluationResult | null;
    playerB: AiEvaluationResult | null;
  };
}

export interface ServerToClientEvents {
  [SOCKET_EVENTS.ROOM_STATE]: (state: RoomState) => void;
  [SOCKET_EVENTS.ROOM_ERROR]: (error: { code: string; message: string }) => void;
  [SOCKET_EVENTS.ROOM_PLAYER_REMOVED]: (payload: { roomCode: string; userId: string }) => void;
  [SOCKET_EVENTS.ROOM_CLOSED]: (payload: { roomCode: string }) => void;
  [SOCKET_EVENTS.MATCH_TIMER]: (payload: { roomCode: string; remainingSeconds: number }) => void;
  [SOCKET_EVENTS.MATCH_STATUS]: (payload: { roomCode: string; status: MatchStatus }) => void;
  [SOCKET_EVENTS.DRAW_STROKE]: (payload: DrawStrokePayload & { playerSlot: PlayerSlot }) => void;
  [SOCKET_EVENTS.DRAW_UNDO]: (payload: { roomCode: string; playerSlot: PlayerSlot }) => void;
  [SOCKET_EVENTS.DRAW_REDO]: (payload: {
    roomCode: string;
    playerSlot: PlayerSlot;
    stroke: StoredStroke;
  }) => void;
  [SOCKET_EVENTS.DRAW_CLEAR]: (payload: { roomCode: string; playerSlot: PlayerSlot }) => void;
  [SOCKET_EVENTS.DRAW_SYNC]: (payload: {
    roomCode: string;
    playerAStrokes: StoredStroke[];
    playerBStrokes: StoredStroke[];
  }) => void;
  [SOCKET_EVENTS.VOTING_UPDATED]: (payload: {
    roomCode: string;
    votingStatus: VotingStatus;
  }) => void;
  [SOCKET_EVENTS.AI_UPDATED]: (payload: {
    roomCode: string;
    status: 'IDLE' | 'RUNNING' | 'COMPLETED' | 'UNAVAILABLE';
  }) => void;
  [SOCKET_EVENTS.PONG]: (payload: { serverTime: string }) => void;
}

export interface ClientToServerEvents {
  [SOCKET_EVENTS.ROOM_JOIN]: (payload: JoinRoomSocketPayload) => void;
  [SOCKET_EVENTS.DRAW_STROKE]: (payload: DrawStrokePayload) => void;
  [SOCKET_EVENTS.DRAW_UNDO]: (payload: DrawActionPayload) => void;
  [SOCKET_EVENTS.DRAW_REDO]: (payload: DrawActionPayload) => void;
  [SOCKET_EVENTS.DRAW_CLEAR]: (payload: DrawActionPayload) => void;
  [SOCKET_EVENTS.PING]: () => void;
}
