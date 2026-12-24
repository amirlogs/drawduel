import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../App';

describe('App Google authentication and lobby flow', () => {
  afterEach(() => {
    cleanup();
  });

  beforeEach(() => {
    window.history.pushState(null, '', '/');
    window.localStorage.clear();
    document.documentElement.classList.remove('dark');
    vi.restoreAllMocks();
  });

  it('shows authentication required when unauthenticated and navigates to Google Sign-In', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 401,
        json: async () => ({
          error: { code: 'UNAUTHORIZED', message: 'Authentication required' },
        }),
      }),
    );

    render(<App />);

    await waitFor(() => {
      expect(screen.getByText('Join a Game as Guest')).toBeInTheDocument();
    });

    fireEvent.click(screen.getAllByRole('button', { name: 'Sign in with Google' })[0]!);
    expect(screen.getByRole('heading', { name: 'Sign in to QelemPlay' })).toBeInTheDocument();
  });

  it('renders player lobby with theme toggle and supports logout', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/api/auth/me')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            data: {
              user: {
                id: '11111111-1111-1111-1111-111111111111',
                username: 'alice_draw',
                email: 'alice@example.com',
                role: 'PLAYER',
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
              },
            },
          }),
        };
      }
      if (url.endsWith('/api/auth/csrf')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({ data: { csrfToken: 'test-csrf-token' } }),
        };
      }
      if (url.endsWith('/api/auth/logout')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({ data: { message: 'Logged out successfully' } }),
        };
      }
      return { ok: false, status: 404, json: async () => ({}) };
    });

    vi.stubGlobal('fetch', fetchMock);

    render(<App />);

    await waitFor(() => {
      expect(screen.getByText('alice_draw')).toBeInTheDocument();
    });
    expect(screen.getByRole('button', { name: 'Join Room' })).toBeInTheDocument();

    // Light mode by default, toggle to dark mode
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'Switch to dark mode' }));
    expect(document.documentElement.classList.contains('dark')).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));

    await waitFor(() => {
      expect(screen.getByText('Join a Game as Guest')).toBeInTheDocument();
    });
  });

  it('never treats a guest user as logged in on Home or /login (including Back to Home)', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.endsWith('/api/auth/me')) {
          return {
            ok: true,
            status: 200,
            json: async () => ({
              data: {
                user: {
                  id: '22222222-2222-2222-2222-222222222222',
                  username: 'Guest_abc123',
                  email: 'guest_abc123@guest.drawduel.local',
                  role: 'PLAYER',
                  isGuest: true,
                  createdAt: new Date().toISOString(),
                  updatedAt: new Date().toISOString(),
                },
              },
            }),
          };
        }
        return { ok: false, status: 404, json: async () => ({}) };
      }),
    );

    render(<App />);

    await waitFor(() => {
      expect(screen.getByText('Join a Game as Guest')).toBeInTheDocument();
    });
    expect(screen.queryByText('Start a New Doodle Duel')).not.toBeInTheDocument();

    fireEvent.click(screen.getAllByRole('button', { name: 'Sign in with Google' })[0]!);
    expect(screen.getByRole('heading', { name: 'Sign in to QelemPlay' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '← Back to Home' }));
    expect(screen.getByText('Join a Game as Guest')).toBeInTheDocument();
    expect(screen.queryByText('Start a New Doodle Duel')).not.toBeInTheDocument();
  });
});
