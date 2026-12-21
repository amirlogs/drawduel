import type {
  CastVoteInput,
  GuestPlayInput,
  LoginInput,
  MatchHistoryEntry,
  MatchResultsSummary,
  PublicUser,
  RegisterInput,
  RoomState,
} from '@drawduel/shared';
import { clientEnv } from '../config/env';

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: Record<string, string[] | undefined>,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

let cachedCsrfToken: string | null = null;

async function ensureCsrfToken(): Promise<string> {
  if (cachedCsrfToken) {
    return cachedCsrfToken;
  }

  const response = await fetch(`${clientEnv.apiUrl}/api/auth/csrf`, {
    method: 'GET',
    credentials: 'include',
  });

  if (!response.ok) {
    throw new ApiError(response.status, 'CSRF_FETCH_FAILED', 'Failed to obtain CSRF token');
  }

  const json = (await response.json()) as { data: { csrfToken: string } };
  cachedCsrfToken = json.data.csrfToken;
  return cachedCsrfToken;
}

export function resetCsrfTokenCache(): void {
  cachedCsrfToken = null;
}

export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const method = (init.method ?? 'GET').toUpperCase();
  const headers = new Headers(init.headers);

  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
    const csrfToken = await ensureCsrfToken();
    headers.set('X-CSRF-Token', csrfToken);
  }

  const response = await fetch(`${clientEnv.apiUrl}${path}`, {
    ...init,
    method,
    headers,
    credentials: 'include',
  });

  const payload = (await response.json().catch(() => ({}))) as {
    data?: T;
    error?: {
      code?: string;
      message?: string;
      details?: Record<string, string[] | undefined>;
    };
  };

  if (!response.ok) {
    if (response.status === 403 && payload.error?.code === 'CSRF_INVALID') {
      resetCsrfTokenCache();
    }
    throw new ApiError(
      response.status,
      payload.error?.code ?? 'REQUEST_FAILED',
      payload.error?.message ?? 'Request failed',
      payload.error?.details,
    );
  }

  return payload.data as T;
}

export const authApi = {
  getMe: () => apiRequest<{ user: PublicUser }>('/api/auth/me'),
  login: (input: LoginInput) =>
    apiRequest<{ user: PublicUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  register: (input: RegisterInput) =>
    apiRequest<{ user: PublicUser }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  logout: () =>
    apiRequest<{ message: string }>('/api/auth/logout', {
      method: 'POST',
    }),
  guestPlay: (input: GuestPlayInput) =>
    apiRequest<{ user: PublicUser; room: RoomState | null }>('/api/auth/guest', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
};

export const roomApi = {
  createRoom: (duration?: number) =>
    apiRequest<{ room: RoomState }>('/api/rooms', {
      method: 'POST',
      body: JSON.stringify(duration ? { duration } : {}),
    }),
  getRoom: (roomCode: string) => apiRequest<{ room: RoomState }>(`/api/rooms/${roomCode}`),
  joinRoom: (roomCode: string) =>
    apiRequest<{ room: RoomState }>(`/api/rooms/${roomCode}/join`, {
      method: 'POST',
    }),
  removePlayer: (roomCode: string, userId: string) =>
    apiRequest<{ room: RoomState }>(`/api/rooms/${roomCode}/players/${userId}`, {
      method: 'DELETE',
    }),
  closeRoom: (roomCode: string) =>
    apiRequest<{ message: string }>(`/api/rooms/${roomCode}`, {
      method: 'DELETE',
    }),
  uploadReferenceImage: (roomCode: string, dataUrl: string) =>
    apiRequest<{ room: RoomState }>(`/api/rooms/${roomCode}/reference-image`, {
      method: 'POST',
      body: JSON.stringify({ dataUrl }),
    }),
  updateDuration: (roomCode: string, duration: number) =>
    apiRequest<{ room: RoomState }>(`/api/rooms/${roomCode}/duration`, {
      method: 'PATCH',
      body: JSON.stringify({ duration }),
    }),
  startMatch: (roomCode: string) =>
    apiRequest<{ room: RoomState }>(`/api/rooms/${roomCode}/start`, { method: 'POST' }),
  pauseMatch: (roomCode: string) =>
    apiRequest<{ room: RoomState }>(`/api/rooms/${roomCode}/pause`, { method: 'POST' }),
  resumeMatch: (roomCode: string) =>
    apiRequest<{ room: RoomState }>(`/api/rooms/${roomCode}/resume`, { method: 'POST' }),
  endMatch: (roomCode: string) =>
    apiRequest<{ room: RoomState }>(`/api/rooms/${roomCode}/end`, { method: 'POST' }),
  openVoting: (roomCode: string) =>
    apiRequest<{ room: RoomState }>(`/api/rooms/${roomCode}/voting/open`, { method: 'POST' }),
  closeVoting: (roomCode: string) =>
    apiRequest<{ room: RoomState }>(`/api/rooms/${roomCode}/voting/close`, { method: 'POST' }),
  castVote: (roomCode: string, input: CastVoteInput) =>
    apiRequest<{ results: MatchResultsSummary }>(`/api/rooms/${roomCode}/votes`, {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  getResults: (roomCode: string) =>
    apiRequest<{ results: MatchResultsSummary }>(`/api/rooms/${roomCode}/results`),
  triggerAiJudge: (roomCode: string) =>
    apiRequest<{
      aiJob: {
        status: 'IDLE' | 'RUNNING' | 'COMPLETED' | 'UNAVAILABLE';
        modelName: string;
        error: string | null;
      };
    }>(`/api/rooms/${roomCode}/ai-judge`, { method: 'POST' }),
};

export const matchesApi = {
  getHistory: () =>
    apiRequest<{
      matches: MatchHistoryEntry[];
      cache: { key: string; status: 'HIT' | 'MISS' | 'BYPASS'; ttlSeconds: number };
    }>('/api/matches/history'),
};
