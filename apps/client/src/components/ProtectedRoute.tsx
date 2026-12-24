import { useState, type FormEvent, type ReactNode } from 'react';
import { GuestPlaySchema, type UserRole } from '@drawduel/shared';
import { useAuth } from '../context/AuthContext';
import { ApiError } from '../lib/api';
import { FloatingDoodles } from './DoodleArt';
import { ThemeToggleButton } from './ThemeToggleButton';

interface ProtectedRouteProps {
  children: ReactNode;
  requiredRole?: UserRole;
  allowGuest?: boolean;
  initialRoomCode?: string;
  onUnauthenticated: () => void;
  onGuestJoined?: (roomCode: string) => void;
}

export function ProtectedRoute({
  children,
  requiredRole,
  allowGuest = false,
  initialRoomCode = '',
  onUnauthenticated,
  onGuestJoined,
}: ProtectedRouteProps) {
  const { user, isLoading, guestPlay } = useAuth();
  const [guestName, setGuestName] = useState('');
  const [roomCode, setRoomCode] = useState(initialRoomCode);
  const [error, setError] = useState<string | null>(null);
  const [joining, setJoining] = useState(false);

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAF8F5] text-sm font-medium text-slate-600 dark:bg-[#141318] dark:text-slate-300">
        Verifying session...
      </div>
    );
  }

  const isGuest =
    user !== null && (user.isGuest === true || user.email.endsWith('@guest.drawduel.local'));

  if (!user || (isGuest && !allowGuest)) {
    async function handleGuestJoin(event: FormEvent) {
      event.preventDefault();
      setError(null);

      const parsed = GuestPlaySchema.safeParse({
        displayName: guestName,
        roomCode: roomCode.trim() ? roomCode : undefined,
      });
      if (!parsed.success || !parsed.data.roomCode) {
        setError(
          parsed.success
            ? 'Please enter the host’s room code to join a game'
            : (parsed.error.issues[0]?.message ?? 'Enter a valid name and room code'),
        );
        return;
      }

      setJoining(true);
      try {
        const data = await guestPlay(parsed.data);
        if (data.room && onGuestJoined) {
          onGuestJoined(data.room.roomCode);
        }
      } catch (err) {
        setError(err instanceof ApiError ? err.message : 'Unable to join room');
      } finally {
        setJoining(false);
      }
    }

    return (
      <div className="relative flex min-h-screen items-center justify-center bg-[#FAF8F5] px-4 py-10 text-slate-900 dark:bg-[#141318] dark:text-slate-100">
        <FloatingDoodles />

        <div className="fixed right-4 top-4 z-20">
          <ThemeToggleButton />
        </div>

        <main className="relative z-10 w-full max-w-lg rounded-3xl border-2 border-slate-900 bg-white p-8 shadow-[6px_6px_0px_#111827] dark:border-slate-600 dark:bg-[#1E1D24] dark:shadow-[6px_6px_0px_#000000]">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl border-2 border-slate-900 bg-white p-1 shadow-[3px_3px_0px_#8b5cf6] dark:border-slate-600">
                <img
                  src="/logo.png"
                  alt="QelemPlay logo"
                  className="h-full w-full object-contain"
                />
              </div>
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                  QelemPlay
                </h1>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  1v1 Real-Time Drawing Competition
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onUnauthenticated}
              className="rounded-xl border-2 border-slate-900 bg-[#FF6B4A] px-4 py-2 text-xs font-bold text-slate-950 shadow-[2px_2px_0px_#111827] transition hover:bg-[#f65a38]"
            >
              Sign in with Google
            </button>
          </div>

          {error && (
            <div
              role="alert"
              className="mt-5 rounded-xl border-2 border-rose-500 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800 dark:bg-rose-950/60 dark:text-rose-200"
            >
              {error}
            </div>
          )}

          <div className="mt-6 rounded-2xl border border-slate-200 bg-[#FAF7F2] p-5 dark:border-slate-700 dark:bg-[#26242E]">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Join a Game as Guest
            </h2>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
              No login needed to play. Enter your name and the host&apos;s room code to join.
            </p>
            <form onSubmit={handleGuestJoin} className="mt-4 space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  type="text"
                  required
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  placeholder="Your Name"
                  maxLength={24}
                  className="w-full rounded-xl border-2 border-slate-900 bg-white px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:outline-none dark:border-slate-600 dark:bg-[#141318] dark:text-white"
                />
                <input
                  type="text"
                  required
                  value={roomCode}
                  onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                  placeholder="Room Code (e.g. DD8492)"
                  maxLength={12}
                  className="w-full rounded-xl border-2 border-slate-900 bg-white px-3 py-2 font-mono text-sm uppercase text-slate-900 placeholder-slate-400 focus:outline-none dark:border-slate-600 dark:bg-[#141318] dark:text-white"
                />
              </div>
              <button
                type="submit"
                disabled={joining}
                className="w-full rounded-xl border-2 border-slate-900 bg-lime-300 px-4 py-2.5 text-sm font-bold text-slate-900 shadow-[2px_2px_0px_#111827] transition hover:bg-lime-200 disabled:opacity-50"
              >
                {joining ? 'Joining...' : 'Join Game'}
              </button>
            </form>
          </div>

          <p className="mt-4 text-center text-xs text-slate-500 dark:text-slate-400">
            Want to create and host a match?{' '}
            <button
              type="button"
              onClick={onUnauthenticated}
              className="font-semibold text-violet-700 hover:underline dark:text-violet-300"
            >
              Sign in with Google
            </button>
          </p>
        </main>
      </div>
    );
  }

  if (requiredRole && user.role !== requiredRole) {
    return (
      <div className="relative flex min-h-screen items-center justify-center bg-[#FAF8F5] px-6 py-12 text-slate-900 dark:bg-[#141318] dark:text-slate-100">
        <FloatingDoodles />
        <main className="relative z-10 w-full max-w-md rounded-3xl border-2 border-rose-600 bg-white p-8 text-center shadow-[6px_6px_0px_#111827] dark:bg-[#1E1D24] dark:shadow-[6px_6px_0px_#000000]">
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">Access Denied</h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
            This route requires{' '}
            <span className="font-semibold text-violet-700 dark:text-violet-300">
              {requiredRole}
            </span>{' '}
            permissions.
          </p>
        </main>
      </div>
    );
  }

  return <>{children}</>;
}
