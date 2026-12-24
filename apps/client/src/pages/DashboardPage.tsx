import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { MATCH_TIMING, RoomCodeSchema, type MatchHistoryEntry } from '@drawduel/shared';
import { FloatingDoodles } from '../components/DoodleArt';
import { ThemeToggleButton } from '../components/ThemeToggleButton';
import { useAuth } from '../context/AuthContext';
import { ApiError, apiRequest, matchesApi, roomApi } from '../lib/api';

interface DashboardPageProps {
  onEnterRoom: (roomCode: string) => void;
}

const BADGE_TINTS = [
  'bg-amber-100 text-amber-900 border-amber-200',
  'bg-violet-100 text-violet-900 border-violet-200',
  'bg-rose-100 text-rose-900 border-rose-200',
] as const;

export function DashboardPage({ onEnterRoom }: DashboardPageProps) {
  const { user, logout } = useAuth();
  const [loggingOut, setLoggingOut] = useState(false);
  const [duration, setDuration] = useState<number>(MATCH_TIMING.DEFAULT_DURATION_SECONDS);
  const [roomCodeInput, setRoomCodeInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<MatchHistoryEntry[]>([]);
  const [cacheInfo, setCacheInfo] = useState<{ status: string; ttlSeconds: number } | null>(null);
  const [healthInfo, setHealthInfo] = useState<{ postgres: string; redis: string } | null>(null);

  const loadDashboardData = useCallback(async () => {
    try {
      const [historyData, healthRes] = await Promise.all([
        matchesApi.getHistory(),
        apiRequest<{ status: string; services: { postgres: string; redis: string } }>(
          '/api/health',
        ).catch(() => null),
      ]);
      setHistory(historyData.matches.slice(0, 3));
      setCacheInfo({ status: historyData.cache.status, ttlSeconds: historyData.cache.ttlSeconds });
      if (healthRes?.services) {
        setHealthInfo(healthRes.services);
      }
    } catch {
      // Non-fatal in lobby
    }
  }, []);

  useEffect(() => {
    if (user) {
      void loadDashboardData();
    }
  }, [user, loadDashboardData]);

  if (!user) {
    return null;
  }

  const isGuest = user.isGuest === true || user.email.endsWith('@guest.drawduel.local');

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await logout();
    } finally {
      setLoggingOut(false);
    }
  }

  async function handleCreateRoom(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const { room } = await roomApi.createRoom(duration);
      onEnterRoom(room.roomCode);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to create room');
    } finally {
      setBusy(false);
    }
  }

  async function handleJoinRoom(event: FormEvent) {
    event.preventDefault();
    setError(null);
    const parsed = RoomCodeSchema.safeParse(roomCodeInput);
    if (!parsed.success) {
      setError('Enter a valid 4-12 character alphanumeric room code');
      return;
    }

    setBusy(true);
    try {
      const { room } = await roomApi.joinRoom(parsed.data);
      onEnterRoom(room.roomCode);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to join room');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center bg-[#FAF8F5] px-4 py-10 text-slate-900 dark:bg-[#141318] dark:text-slate-100">
      <FloatingDoodles />

      <main className="relative z-10 w-full max-w-3xl rounded-3xl border-2 border-slate-900 bg-white p-6 shadow-[6px_6px_0px_#111827] dark:border-slate-600 dark:bg-[#1E1D24] dark:shadow-[6px_6px_0px_#000000] sm:p-8">
        {/* Card Header */}
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border-2 border-slate-900 bg-white p-1 shadow-[3px_3px_0px_#8b5cf6] dark:border-slate-600">
              <img src="/logo.png" alt="QelemPlay logo" className="h-full w-full object-contain" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                  QelemPlay
                </h1>
                <span className="rounded-full border border-slate-900 bg-lime-300 px-3 py-0.5 text-[11px] font-bold uppercase tracking-wide text-slate-900">
                  HOST &amp; PLAYER LOBBY
                </span>
              </div>
              <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-300">
                Welcome back,{' '}
                <span className="font-semibold text-slate-900 dark:text-white">
                  {user.username}
                </span>{' '}
                · {user.email}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <ThemeToggleButton />
            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 transition hover:bg-slate-50 disabled:opacity-50 dark:border-slate-600 dark:bg-[#26242E] dark:text-slate-100 dark:hover:bg-[#312E3B]"
            >
              {loggingOut ? 'Signing out...' : 'Sign out'}
            </button>
          </div>
        </header>

        {error && (
          <div
            role="alert"
            className="mt-5 rounded-xl border-2 border-rose-500 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800 dark:bg-rose-950/60 dark:text-rose-200"
          >
            {error}
          </div>
        )}

        {/* Create Competition Room (Google-signed-in users only) */}
        <section className="mt-6 rounded-2xl border border-slate-200 bg-[#FAF7F2] p-5 dark:border-slate-700 dark:bg-[#26242E] sm:p-6">
          {!isGuest ? (
            <form onSubmit={handleCreateRoom} className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                    Start a New Doodle Duel
                  </h2>
                  <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-300">
                    Create a room as its Host &amp; Admin, pick a doodle, and invite 2 players.
                  </p>
                </div>
                <span className="rounded-full border border-violet-200 bg-violet-100 px-3 py-1 text-xs font-semibold text-violet-700">
                  ⚡ {MATCH_TIMING.MIN_DURATION_SECONDS}–{MATCH_TIMING.MAX_DURATION_SECONDS}s Timer
                </span>
              </div>

              <div>
                <label
                  htmlFor="room-duration"
                  className="block text-sm font-semibold text-slate-800 dark:text-slate-200"
                >
                  Competition duration (seconds)
                </label>
                <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-center">
                  <div className="flex flex-1 items-center justify-between rounded-xl border-2 border-slate-900 bg-white px-3.5 py-2.5 dark:border-slate-600 dark:bg-[#141318]">
                    <div className="flex flex-1 items-center gap-2.5">
                      <span className="text-slate-500" aria-hidden="true">
                        ⏱
                      </span>
                      <input
                        id="room-duration"
                        type="number"
                        min={MATCH_TIMING.MIN_DURATION_SECONDS}
                        max={MATCH_TIMING.MAX_DURATION_SECONDS}
                        value={duration}
                        onChange={(e) => setDuration(Number(e.target.value))}
                        className="w-full bg-transparent font-mono text-sm font-semibold text-slate-900 focus:outline-none dark:text-white"
                      />
                    </div>
                    <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      sec
                    </span>
                  </div>

                  <button
                    type="submit"
                    disabled={busy}
                    className="rounded-xl border-2 border-slate-900 bg-[#FF6B4A] px-6 py-3 text-sm font-bold text-slate-950 shadow-[3px_3px_0px_#111827] transition hover:bg-[#f65a38] active:translate-y-0.5 disabled:opacity-50"
                  >
                    {busy ? 'Creating Room...' : '⊕ Create Competition Room'}
                  </button>
                </div>
              </div>
            </form>
          ) : (
            <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
              Playing as Guest — enter a room code below to join a match. (Sign in with Google to
              create your own game.)
            </p>
          )}

          {/* Join Existing Room as Player */}
          <form
            onSubmit={handleJoinRoom}
            className={`${!isGuest ? 'mt-5 border-t border-slate-200 pt-5 dark:border-slate-700' : 'mt-3'}`}
          >
            <label
              htmlFor="join-room-code"
              className="block text-sm font-semibold text-slate-800 dark:text-slate-200"
            >
              Or Join an Existing Room as a Player
            </label>
            <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-center">
              <input
                id="join-room-code"
                type="text"
                value={roomCodeInput}
                onChange={(e) => setRoomCodeInput(e.target.value.toUpperCase())}
                placeholder="Enter Room Code (e.g. DD8492)"
                maxLength={12}
                className="flex-1 rounded-xl border-2 border-slate-900 bg-white px-3.5 py-2.5 font-mono text-sm font-semibold uppercase tracking-widest text-slate-900 placeholder-slate-400 focus:outline-none dark:border-slate-600 dark:bg-[#141318] dark:text-white"
              />
              <button
                type="submit"
                disabled={busy}
                className="rounded-xl border-2 border-slate-900 bg-lime-300 px-6 py-2.5 text-sm font-bold text-slate-900 shadow-[3px_3px_0px_#111827] transition hover:bg-lime-200 active:translate-y-0.5 disabled:opacity-50"
              >
                {busy ? 'Joining...' : 'Join Room'}
              </button>
            </div>
          </form>
        </section>

        {/* Recent Completed Matches (Redis Cached) */}
        <section className="mt-6">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Recent Completed Matches
            </h2>
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {history.length > 0 ? `Last ${history.length} rounds` : 'No rounds yet'}
            </span>
          </div>

          {history.length === 0 ? (
            <div className="mt-3 rounded-xl border border-dashed border-slate-300 bg-[#FAF7F2] px-4 py-6 text-center text-sm text-slate-500 dark:border-slate-700 dark:bg-[#26242E] dark:text-slate-400">
              Completed matches will appear here once a round finishes.
            </div>
          ) : (
            <ul className="mt-3 space-y-2.5">
              {history.map((m, idx) => (
                <li
                  key={m.roomCode}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 dark:border-slate-700 dark:bg-[#26242E]"
                >
                  <div className="flex items-center gap-3">
                    <span
                      className={`rounded-lg border px-2.5 py-1 font-mono text-xs font-bold ${
                        BADGE_TINTS[idx % BADGE_TINTS.length]
                      }`}
                    >
                      {m.roomCode}
                    </span>
                    <div>
                      <div className="text-sm font-semibold text-slate-900 dark:text-white">
                        {m.playerAUsername ?? 'Player A'} vs {m.playerBUsername ?? 'Player B'}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        Host: {m.hostUsername} · {m.duration}s
                      </div>
                    </div>
                  </div>

                  <span className="rounded-full border border-lime-400 bg-lime-100 px-3 py-1 text-xs font-semibold text-slate-900">
                    {m.winnerSlot === 'TIE'
                      ? 'Tie'
                      : m.winnerSlot
                        ? `Winner: ${m.winnerSlot}`
                        : 'Completed'}
                  </span>
                </li>
              ))}
            </ul>
          )}

          {/* Technical Status & Cache Footer */}
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4 dark:border-slate-700">
            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 dark:text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full border border-slate-900 bg-lime-400" />
                Redis cache:{' '}
                <strong className="font-mono text-slate-900 dark:text-white">
                  {cacheInfo ? `${cacheInfo.status} (TTL ${cacheInfo.ttlSeconds}s)` : 'Ready'}
                </strong>
              </span>
              {healthInfo && (
                <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                  · PG: {healthInfo.postgres} · Redis: {healthInfo.redis}
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => void loadDashboardData()}
              className="rounded-xl border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-800 transition hover:bg-slate-50 dark:border-slate-600 dark:bg-[#26242E] dark:text-slate-100 dark:hover:bg-[#312E3B]"
            >
              ↻ Refresh
            </button>
          </div>
        </section>
      </main>
    </div>
  );
}
