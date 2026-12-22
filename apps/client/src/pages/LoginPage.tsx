import { useCallback, useState, type FormEvent } from 'react';
import { GuestPlaySchema } from '@drawduel/shared';
import { DoodleMascot, FloatingDoodles } from '../components/DoodleArt';
import { GoogleSignInButton } from '../components/GoogleSignInButton';
import { ThemeToggleButton } from '../components/ThemeToggleButton';
import { useAuth } from '../context/AuthContext';
import { ApiError } from '../lib/api';

interface LoginPageProps {
  onSuccess: () => void;
  onGuestJoinRoom?: (roomCode: string) => void;
}

export function LoginPage({ onSuccess, onGuestJoinRoom }: LoginPageProps) {
  const { googleLogin, guestPlay } = useAuth();
  const [guestName, setGuestName] = useState('');
  const [guestRoomCode, setGuestRoomCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleCredential = useCallback(
    async (credential: string) => {
      setError(null);
      setSubmitting(true);
      try {
        await googleLogin(credential);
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
    },
    [googleLogin, onSuccess],
  );

  const handleGoogleError = useCallback((message: string) => {
    setError(message);
  }, []);

  async function handleGuestJoin(event: FormEvent) {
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
      setError(err instanceof ApiError ? err.message : 'Unable to join room as guest');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center bg-[#FAF8F5] px-4 py-10 text-slate-900 dark:bg-[#141318] dark:text-slate-100">
      <FloatingDoodles />

      <div className="fixed right-4 top-4 z-20">
        <ThemeToggleButton />
      </div>

      <main className="relative z-10 w-full max-w-md space-y-4">
        {/* Google Sign-In Card (Required to Create & Host Games) */}
        <div className="rounded-3xl border-2 border-slate-900 bg-white p-8 shadow-[6px_6px_0px_#111827] dark:border-slate-600 dark:bg-[#1E1D24] dark:shadow-[6px_6px_0px_#000000]">
          <div className="mb-6">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl border-2 border-slate-900 bg-white shadow-[3px_3px_0px_#8b5cf6] dark:border-slate-600">
                <DoodleMascot className="h-8 w-8" />
              </div>
              <span className="rounded-full border border-slate-900 bg-amber-300 px-3 py-0.5 text-xs font-bold text-slate-900">
                DrawDuel
              </span>
            </div>
            <h1 className="mt-4 text-2xl font-bold text-slate-900 dark:text-white">
              Sign in to DrawDuel
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
              Sign in with Google to create &amp; host competitions.
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="mb-4 rounded-xl border-2 border-rose-500 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800 dark:bg-rose-950/60 dark:text-rose-200"
            >
              {error}
            </div>
          )}

          <div className="rounded-2xl border border-slate-200 bg-[#FAF7F2] p-5 dark:border-slate-700 dark:bg-[#26242E]">
            {submitting ? (
              <div className="py-3 text-center text-sm font-semibold text-slate-700 dark:text-slate-200">
                Starting session...
              </div>
            ) : (
              <GoogleSignInButton
                disabled={submitting}
                onCredential={handleCredential}
                onError={handleGoogleError}
              />
            )}
          </div>
        </div>

        {/* Guest Player Card (No Login Required — Join Only) */}
        <div className="rounded-3xl border-2 border-slate-900 bg-[#FAF7F2] p-6 shadow-[4px_4px_0px_#111827] dark:border-slate-600 dark:bg-[#1E1D24] dark:shadow-[4px_4px_0px_#000000]">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Join a Game as Guest (No Login)
          </h2>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
            Enter your name and the host&apos;s room code to join and draw right away.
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
                value={guestRoomCode}
                onChange={(e) => setGuestRoomCode(e.target.value.toUpperCase())}
                placeholder="Room Code (e.g. DD8492)"
                maxLength={12}
                className="w-full rounded-xl border-2 border-slate-900 bg-white px-3 py-2 font-mono text-sm uppercase text-slate-900 placeholder-slate-400 focus:outline-none dark:border-slate-600 dark:bg-[#141318] dark:text-white"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl border-2 border-slate-900 bg-lime-300 px-4 py-2 text-sm font-bold text-slate-900 shadow-[2px_2px_0px_#111827] transition hover:bg-lime-200 disabled:opacity-50"
            >
              {submitting ? 'Joining...' : 'Join Game'}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
