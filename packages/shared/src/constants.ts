export const USER_ROLES = {
  HOST: 'HOST',
  PLAYER: 'PLAYER',
} as const;

export const PARTICIPANT_ROLES = {
  HOST: 'host',
  PLAYER_A: 'player_a',
  PLAYER_B: 'player_b',
} as const;

export const MATCH_STATUSES = {
  WAITING: 'WAITING',
  READY: 'READY',
  RUNNING: 'RUNNING',
  PAUSED: 'PAUSED',
  COMPLETED: 'COMPLETED',
} as const;

export const VOTING_STATUSES = {
  CLOSED: 'CLOSED',
  OPEN: 'OPEN',
  FINALIZED: 'FINALIZED',
} as const;

export const PLAYER_SLOTS = {
  PLAYER_A: 'PLAYER_A',
  PLAYER_B: 'PLAYER_B',
} as const;

export const VOTE_TYPES = {
  UPVOTE: 'UPVOTE',
  DOWNVOTE: 'DOWNVOTE',
} as const;

export const MATCH_PHASES = {
  LOBBY: 'lobby',
  COUNTDOWN: 'countdown',
  DRAWING: 'drawing',
  JUDGING: 'judging',
  COMPLETED: 'completed',
} as const;

export const MATCH_TIMING = {
  DEFAULT_DURATION_SECONDS: 90,
  MIN_DURATION_SECONDS: 15,
  MAX_DURATION_SECONDS: 600,
} as const;

export const SOCKET_EVENTS = {
  ROOM_JOIN: 'room:join',
  ROOM_STATE: 'room:state',
  ROOM_ERROR: 'room:error',
  ROOM_PLAYER_REMOVED: 'room:player_removed',
  ROOM_CLOSED: 'room:closed',
  MATCH_TIMER: 'match:timer',
  MATCH_STATUS: 'match:status',
  DRAW_STROKE: 'draw:stroke',
  DRAW_UNDO: 'draw:undo',
  DRAW_REDO: 'draw:redo',
  DRAW_CLEAR: 'draw:clear',
  DRAW_SYNC: 'draw:sync',
  VOTING_UPDATED: 'voting:updated',
  AI_UPDATED: 'ai:updated',
  PING: 'system:ping',
  PONG: 'system:pong',
} as const;
