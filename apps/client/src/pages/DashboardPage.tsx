import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { MATCH_TIMING, RoomCodeSchema, type MatchHistoryEntry } from '@drawduel/shared';
import { DoodleMascot, DoodleSparkle } from '../components/DoodleArt';
import { useAuth } from '../context/AuthContext';
import { ApiError, matchesApi, roomApi } from '../lib/api';

interface DashboardPageProps {
  onEnterRoom: (roomCode: string) => void;
}

export function DashboardPage({ onEnterRoom }: DashboardPageProps) {
  const { user, logout } = useAuth();
  const [loggingOut, setLoggingOut] = useState(false);
  const [duration, setDuration] = useState<number>(MATCH_TIMING.DEFAULT_DURATION_SECONDS);
  const [roomCodeInput, setRoomCodeInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<MatchHistoryEntry[]>([]);
  const [cacheInfo, setCacheInfo] = useState<{ status: string; ttlSeconds: number } | null>(null);

  const loadHistory = useCallback(async () => {
    try {
      const data = await matchesApi.getHistory();
      setHistory(data.matches);
      setCacheInfo({ status: data.cache.status, ttlSeconds: data.cache.ttlSeconds });
    } catch {
      // Non-fatal in lobby
    }
  }, []);

  useEffect(() => {
    if (user) {
      void loadHistory();
    }
  }, [user, loadHistory]);

  if (!user) {
    return null;
  }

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
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col justify-center px-6 py-12">
      <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-8 shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-6">
          <div className="flex items-center gap-4">
            <DoodleMascot className="h-14 w-14 shrink-0" />
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/40 bg-amber-300/10 px-3 py-1 text-xs font-medium text-amber-200">
                <DoodleSparkle className="h-3.5 w-3.5" />
                DrawDuel Lobby
              </span>
              <h1 className="mt-2 text-3xl font-bold tracking-tight text-white">
                Welcome, {user.username}
              </h1>
              <p className="mt-1 text-sm text-slate-400">
                {user.email} · <span className="font-semibold text-violet-300">{user.role}</span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-sm font-medium text-slate-200 transition hover:bg-slate-700 disabled:opacity-50"
          >
            {loggingOut ? 'Signing out...' : 'Sign out'}
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-6 rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200"
          >
            {error}
          </div>
        )}

        {user.role === 'HOST' ? (
          <form onSubmit={handleCreateRoom} className="mt-6 space-y-4">
            <h2 className="text-lg font-semibold text-white">Host a 1v1 Competition</h2>
            <p className="text-sm text-slate-400">
              Create a competition room, share the generated room code with Player A and Player B,
              and upload a reference image.
            </p>
            <div className="flex flex-wrap items-end gap-4">
              <div>
                <label htmlFor="room-duration" className="block text-xs font-medium text-slate-400">
                  Round Duration (seconds)
                </label>
                <input
                  id="room-duration"
                  type="number"
                  min={MATCH_TIMING.MIN_DURATION_SECONDS}
                  max={MATCH_TIMING.MAX_DURATION_SECONDS}
                  value={duration}
                  onChange={(e) => setDuration(Number(e.target.value))}
                  className="mt-1.5 w-36 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:from-indigo-500 hover:to-violet-500 disabled:opacity-50"
              >
                {busy ? 'Creating Room...' : 'Create Competition Room'}
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleJoinRoom} className="mt-6 space-y-4">
            <h2 className="text-lg font-semibold text-white">Join a Competition Room</h2>
            <p className="text-sm text-slate-400">
              Enter the 6-character room code provided by the match host to claim Player A or Player
              B.
            </p>
            <div className="flex flex-wrap items-end gap-4">
              <div className="flex-1 min-w-[200px]">
                <label
                  htmlFor="join-room-code"
                  className="block text-xs font-medium text-slate-400"
                >
                  Room Code
                </label>
                <input
                  id="join-room-code"
                  type="text"
                  value={roomCodeInput}
                  onChange={(e) => setRoomCodeInput(e.target.value.toUpperCase())}
                  placeholder="e.g. DD8492"
                  maxLength={12}
                  className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 font-mono text-sm uppercase tracking-widest text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:from-indigo-500 hover:to-violet-500 disabled:opacity-50"
              >
                {busy ? 'Joining...' : 'Join Room'}
              </button>
            </div>
          </form>
        )}

        {/* Recent Match History (Redis Cached) */}
        <section className="mt-8 border-t border-slate-800 pt-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-400">
              Recent Completed Matches
            </h2>
            <div className="flex items-center gap-2 text-xs">
              {cacheInfo && (
                <span className="rounded border border-slate-700 bg-slate-950 px-2 py-0.5 font-mono text-slate-300">
                  Cache: {cacheInfo.status} (TTL {cacheInfo.ttlSeconds}s)
                </span>
              )}
              <button
                type="button"
                onClick={() => void loadHistory()}
                className="rounded border border-slate-700 bg-slate-900 px-2.5 py-1 text-slate-300 hover:bg-slate-800"
              >
                Refresh
              </button>
            </div>
          </div>

          {history.length === 0 ? (
            <p className="mt-3 text-xs text-slate-500">No completed matches yet.</p>
          ) : (
            <ul className="mt-3 space-y-2 text-xs">
              {history.map((m) => (
                <li
                  key={m.roomCode}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950/60 px-3.5 py-2.5"
                >
                  <div>
                    <span className="font-mono font-semibold text-white">{m.roomCode}</span>
                    <span className="ml-2 text-slate-400">
                      {m.playerAUsername ?? 'Player A'} vs {m.playerBUsername ?? 'Player B'}
                    </span>
                  </div>
                  <span className="font-medium text-indigo-300">
                    {m.winnerSlot ? `Winner: ${m.winnerSlot}` : 'Completed'}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </main>
  );
}
