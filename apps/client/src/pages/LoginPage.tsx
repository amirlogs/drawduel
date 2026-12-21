import { useState, type FormEvent } from 'react';
import { GuestPlaySchema, LoginSchema } from '@drawduel/shared';
import { DoodleMascot, FloatingDoodles } from '../components/DoodleArt';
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
    <div className="relative flex min-h-screen items-center justify-center bg-[#FAF8F5] px-4 py-10 text-slate-900">
      <FloatingDoodles />

      <main className="relative z-10 w-full max-w-md space-y-4">
        <div className="rounded-3xl border-2 border-slate-900 bg-white p-8 shadow-[6px_6px_0px_#111827]">
          <div className="mb-6">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border-2 border-slate-900 bg-white shadow-[2px_2px_0px_#8b5cf6]">
                <DoodleMascot className="h-7 w-7" />
              </div>
              <span className="rounded-full border border-slate-900 bg-amber-300 px-3 py-0.5 text-xs font-bold text-slate-900">
                DrawDuel
              </span>
            </div>
            <h1 className="mt-4 text-2xl font-bold text-slate-900">Sign in</h1>
            <p className="mt-1 text-sm text-slate-600">
              Access your DrawDuel account on the local network.
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="mb-4 rounded-xl border-2 border-rose-500 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="login-email" className="block text-sm font-semibold text-slate-800">
                Email
              </label>
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1.5 w-full rounded-xl border-2 border-slate-900 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:outline-none"
                placeholder="player@drawduel.local"
              />
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="block text-sm font-semibold text-slate-800"
              >
                Password
              </label>
              <input
                id="login-password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1.5 w-full rounded-xl border-2 border-slate-900 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:outline-none"
                placeholder="••••••••"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl border-2 border-slate-900 bg-[#FF6B4A] px-4 py-2.5 text-sm font-bold text-slate-950 shadow-[3px_3px_0px_#111827] transition hover:bg-[#f65a38] disabled:opacity-50"
            >
              {submitting ? 'Signing in...' : 'Sign in'}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-600">
            Need an account?{' '}
            <button
              type="button"
              onClick={onNavigateRegister}
              className="font-semibold text-violet-700 hover:underline"
            >
              Create one
            </button>
          </p>
        </div>

        {/* Quick Play as Guest (No Login Required for Players) */}
        <div className="rounded-3xl border-2 border-slate-900 bg-[#FAF7F2] p-6 shadow-[4px_4px_0px_#111827]">
          <h2 className="text-base font-bold text-slate-900">Quick Play as Player (No Login)</h2>
          <p className="mt-1 text-xs text-slate-600">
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
                className="w-full rounded-xl border-2 border-slate-900 bg-white px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:outline-none"
              />
              <input
                type="text"
                value={guestRoomCode}
                onChange={(e) => setGuestRoomCode(e.target.value.toUpperCase())}
                placeholder="Room Code (optional)"
                maxLength={12}
                className="w-full rounded-xl border-2 border-slate-900 bg-white px-3 py-2 font-mono text-sm uppercase text-slate-900 placeholder-slate-400 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl border-2 border-slate-900 bg-lime-300 px-4 py-2 text-sm font-bold text-slate-900 shadow-[2px_2px_0px_#111827] transition hover:bg-lime-200 disabled:opacity-50"
            >
              {submitting ? 'Joining...' : 'Play Now'}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
