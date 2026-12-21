import { useState, type FormEvent } from 'react';
import { GuestPlaySchema, LoginSchema } from '@drawduel/shared';
import { useAuth } from '../context/AuthContext';
import { ApiError } from '../lib/api';

interface LoginPageProps {
  onNavigateRegister: () => void;
  onSuccess: () => void;
  onGuestJoinRoom?: (roomCode: string) => void;
}

export function LoginPage({ onNavigateRegister, onSuccess, onGuestJoinRoom }: LoginPageProps) {
  const { login, guestPlay } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [guestName, setGuestName] = useState('');
  const [guestRoomCode, setGuestRoomCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    const parsed = LoginSchema.safeParse({ email, password });
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      setError(firstIssue?.message ?? 'Invalid login input');
      return;
    }

    setSubmitting(true);
    try {
      await login(parsed.data);
      onSuccess();
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Unable to reach server. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleGuestPlay(event: FormEvent) {
    event.preventDefault();
    setError(null);

    const parsed = GuestPlaySchema.safeParse({
      displayName: guestName,
      roomCode: guestRoomCode.trim() ? guestRoomCode : undefined,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Enter a valid name and room code');
      return;
    }

    setSubmitting(true);
    try {
      const data = await guestPlay(parsed.data);
      if (data.room && onGuestJoinRoom) {
        onGuestJoinRoom(data.room.roomCode);
      } else {
        onSuccess();
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to join as guest');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6 py-12">
      <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-8 shadow-xl">
        <div className="mb-6">
          <span className="inline-block rounded-full border border-indigo-500/40 bg-indigo-500/10 px-3 py-1 text-xs font-medium text-indigo-300">
            DrawDuel
          </span>
          <h1 className="mt-4 text-2xl font-bold text-white">Sign in</h1>
          <p className="mt-1 text-sm text-slate-400">
            Access your DrawDuel account on the local network.
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-4 rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="login-email" className="block text-sm font-medium text-slate-300">
              Email
            </label>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
              placeholder="player@drawduel.local"
            />
          </div>

          <div>
            <label htmlFor="login-password" className="block text-sm font-medium text-slate-300">
              Password
            </label>
            <input
              id="login-password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
              placeholder="••••••••"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:from-indigo-500 hover:to-violet-500 disabled:opacity-50"
          >
            {submitting ? 'Signing in...' : 'Sign in'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-400">
          Need an account?{' '}
          <button
            type="button"
            onClick={onNavigateRegister}
            className="font-medium text-indigo-400 hover:text-indigo-300"
          >
            Create one
          </button>
        </p>
      </div>

      {/* Quick Play as Guest (No Login Required for Players) */}
      <div className="mt-4 rounded-2xl border border-slate-800 bg-slate-900/80 p-6 shadow-xl">
        <h2 className="text-base font-semibold text-white">Quick Play as Player (No Login)</h2>
        <p className="mt-1 text-xs text-slate-400">
          Just enter your name and room code to start drawing right away.
        </p>
        <form onSubmit={handleGuestPlay} className="mt-4 space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <input
              type="text"
              required
              value={guestName}
              onChange={(e) => setGuestName(e.target.value)}
              placeholder="Your Name"
              maxLength={24}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-lime-400 focus:outline-none"
            />
            <input
              type="text"
              value={guestRoomCode}
              onChange={(e) => setGuestRoomCode(e.target.value.toUpperCase())}
              placeholder="Room Code (optional)"
              maxLength={12}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-sm uppercase text-white placeholder-slate-500 focus:border-lime-400 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-lg border border-lime-400/50 bg-lime-400/15 px-4 py-2 text-sm font-semibold text-lime-300 transition hover:bg-lime-400/25 disabled:opacity-50"
          >
            {submitting ? 'Joining...' : 'Play Now'}
          </button>
        </form>
      </div>
    </main>
  );
}
