function resolveBackendUrl(envValue: string | undefined): string {
  const trimmed = envValue?.trim().replace(/\/+$/, '');
  if (trimmed) {
    return trimmed;
  }
  if (typeof window !== 'undefined' && window.location.hostname) {
    const protocol = window.location.protocol === 'https:' ? 'https:' : 'http:';
    return `${protocol}//${window.location.hostname}:4000`;
  }
  return 'http://localhost:4000';
}

export const clientEnv = {
  apiUrl: resolveBackendUrl(import.meta.env.VITE_API_URL),
  socketUrl: resolveBackendUrl(import.meta.env.VITE_SOCKET_URL || import.meta.env.VITE_API_URL),
  googleClientId: import.meta.env.VITE_GOOGLE_CLIENT_ID || '',
} as const;
