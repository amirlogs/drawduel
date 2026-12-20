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
  COMPLETED: 'COMPLETED',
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
  MATCH_JOIN: 'match:join',
  MATCH_STATE: 'match:state',
  MATCH_ERROR: 'match:error',
  DRAW_STROKE: 'draw:stroke',
  PING: 'system:ping',
  PONG: 'system:pong',
} as const;
