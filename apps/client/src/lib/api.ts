import type { LoginInput, PublicUser, RegisterInput } from '@drawduel/shared';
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
};
