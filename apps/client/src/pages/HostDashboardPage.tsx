import { useRef, useState, type ChangeEvent } from 'react';
import { MATCH_TIMING, type RoomState, type StoredStroke } from '@drawduel/shared';
import { clientEnv } from '../config/env';
import { useAuth } from '../context/AuthContext';
import { ApiError, roomApi } from '../lib/api';
import { DrawingCanvas } from '../components/DrawingCanvas';
import {
  DOODLE_PRESETS,
  DoodleMascot,
  DoodleStickWaiting,
  renderDoodlePresetToPngDataUrl,
} from '../components/DoodleArt';
import { MatchResultsPanel } from '../components/MatchResultsPanel';
import { ThemeToggleButton } from '../components/ThemeToggleButton';

interface HostDashboardPageProps {
  room: RoomState;
  remainingSeconds: number;
  playerAStrokes: StoredStroke[];
  playerBStrokes: StoredStroke[];
  aiRevision?: number;
  onRoomUpdated: (room: RoomState) => void;
  onLeaveRoom: () => void;
}

function formatTimer(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function HostDashboardPage({
  room,
  remainingSeconds,
  playerAStrokes,
  playerBStrokes,
  aiRevision = 0,
  onRoomUpdated,
  onLeaveRoom,
}: HostDashboardPageProps) {
  const { user } = useAuth();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [durationInput, setDurationInput] = useState<number>(room.duration);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const canEditSetup = room.status === 'WAITING' || room.status === 'READY';

  async function runAction(action: () => Promise<{ room: RoomState }>) {
    setError(null);
    setBusy(true);
    try {
      const data = await action();
      onRoomUpdated(data.room);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Action failed');
    } finally {
      setBusy(false);
    }
  }

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setError('Reference image must be PNG, JPEG, or WebP');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setError('Reference image must be 2 MB or smaller');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        void runAction(() => roomApi.uploadReferenceImage(room.roomCode, reader.result as string));
      }
    };
    reader.readAsDataURL(file);
  }

  async function handleSelectDoodlePreset(presetId: string) {
    const preset = DOODLE_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setError(null);
    setBusy(true);
    try {
      const dataUrl = await renderDoodlePresetToPngDataUrl(preset);
      const data = await roomApi.uploadReferenceImage(room.roomCode, dataUrl);
      onRoomUpdated(data.room);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load doodle preset');
    } finally {
      setBusy(false);
    }
  }

  async function handleCopyCode() {
    await navigator.clipboard?.writeText(room.roomCode).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  async function handleCloseRoom() {
    setError(null);
    setBusy(true);
    try {
      await roomApi.closeRoom(room.roomCode);
      onLeaveRoom();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to close room');
      setBusy(false);
    }
  }

  const referenceSrc = room.referenceImage
    ? room.referenceImage.startsWith('http')
      ? room.referenceImage
      : `${clientEnv.apiUrl}${room.referenceImage}`
    : null;

  const isWaitingPhase = room.status === 'WAITING' || room.status === 'READY';
  const isLivePhase = room.status === 'RUNNING' || room.status === 'PAUSED';
  const isCompletedPhase = room.status === 'COMPLETED';

  return (
    <div className="flex min-h-screen flex-col bg-[#FAF8F5] text-slate-900 dark:bg-[#141318] dark:text-slate-100">
      {/* Top Header Bar */}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-slate-900 bg-white px-4 py-2.5 dark:border-slate-700 dark:bg-[#1E1D24]">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onLeaveRoom}
            className="flex items-center gap-2 text-left hover:opacity-85"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-xl border-2 border-slate-900 bg-white shadow-[2px_2px_0px_#8b5cf6] dark:border-slate-600">
              <DoodleMascot className="h-6 w-6" />
            </span>
            <span className="text-base font-bold tracking-tight text-slate-900 dark:text-white">
              DrawDuel
            </span>
          </button>

          <button
            type="button"
            onClick={() => void handleCopyCode()}
            className="flex items-center gap-2 rounded-xl border-2 border-slate-900 bg-[#FAF7F2] px-2.5 py-1 font-mono text-xs text-slate-700 hover:bg-amber-100"
          >
            <span>
              ROOM <strong className="text-slate-900">{room.roomCode}</strong>
            </span>
            <span className="font-bold text-violet-700">{copied ? 'Copied' : '⧉'}</span>
          </button>

          <span
            className={`flex items-center gap-1.5 rounded-full border border-slate-900 px-2.5 py-1 text-xs font-bold ${
              room.status === 'RUNNING'
                ? 'bg-lime-300 text-slate-900'
                : 'bg-amber-200 text-slate-900'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                room.status === 'RUNNING' ? 'bg-slate-900' : 'bg-slate-700'
              }`}
            />
            {room.status}
          </span>
        </div>

        {/* Center Timer */}
        <div className="flex items-center gap-2 rounded-xl border-2 border-slate-900 bg-white px-4 py-1.5 font-mono text-sm font-bold text-slate-900 shadow-[2px_2px_0px_#111827]">
          <span className="text-slate-500">⏱</span>
          <span>{formatTimer(remainingSeconds)}</span>
        </div>

        {/* Right Phase Pills + Host Badge */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center rounded-xl border border-slate-300 bg-[#FAF7F2] p-0.5 text-xs">
            <span
              className={`rounded-lg px-2.5 py-1 ${
                isWaitingPhase ? 'bg-violet-600 font-semibold text-white' : 'text-slate-500'
              }`}
            >
              Waiting
            </span>
            <span
              className={`rounded-lg px-2.5 py-1 ${
                isLivePhase ? 'bg-violet-600 font-semibold text-white' : 'text-slate-500'
              }`}
            >
              Live
            </span>
            <span
              className={`rounded-lg px-2.5 py-1 ${
                isCompletedPhase ? 'bg-violet-600 font-semibold text-white' : 'text-slate-500'
              }`}
            >
              Completed
            </span>
          </div>

          <div className="text-right text-xs">
            <div className="font-semibold text-slate-900 dark:text-white">{user?.username}</div>
            <div className="text-[10px] font-bold tracking-wider text-violet-700 dark:text-violet-300">
              HOST
            </div>
          </div>
          <ThemeToggleButton />
        </div>
      </header>

      <div className="flex flex-1 flex-col gap-4 p-4">
        {error && (
          <div
            role="alert"
            className="rounded-xl border-2 border-rose-500 bg-rose-50 px-4 py-2.5 text-sm font-medium text-rose-800"
          >
            {error}
          </div>
        )}

        {/* Top Control & Reference Bar */}
        <section className="grid items-center gap-4 rounded-2xl border-2 border-slate-900 bg-white p-4 shadow-[4px_4px_0px_#111827] dark:border-slate-700 dark:bg-[#1E1D24] dark:shadow-[4px_4px_0px_#000000] lg:grid-cols-[1fr_auto_1fr]">
          {/* Left: Duration & Reference Upload */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <label htmlFor="host-duration" className="text-xs font-semibold text-slate-700">
                Duration (s)
              </label>
              <input
                id="host-duration"
                type="number"
                disabled={!canEditSetup || busy}
                min={MATCH_TIMING.MIN_DURATION_SECONDS}
                max={MATCH_TIMING.MAX_DURATION_SECONDS}
                value={durationInput}
                onChange={(e) => setDurationInput(Number(e.target.value))}
                onBlur={() => {
                  if (canEditSetup && durationInput !== room.duration) {
                    void runAction(() => roomApi.updateDuration(room.roomCode, durationInput));
                  }
                }}
                className="w-20 rounded-xl border-2 border-slate-900 bg-white px-2.5 py-1.5 font-mono text-xs font-semibold text-slate-900 disabled:opacity-50"
              />
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => void handleFileChange(e)}
            />
            <button
              type="button"
              disabled={!canEditSetup || busy}
              onClick={() => fileInputRef.current?.click()}
              className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-40"
            >
              ⇄ {room.referenceImage ? 'Change image' : 'Upload reference'}
            </button>

            <select
              aria-label="Pick quick doodle"
              disabled={!canEditSetup || busy}
              defaultValue=""
              onChange={(e) => {
                if (e.target.value) {
                  void handleSelectDoodlePreset(e.target.value);
                  e.target.value = '';
                }
              }}
              className="rounded-xl border-2 border-slate-900 bg-amber-200 px-2.5 py-1.5 text-xs font-bold text-slate-900 disabled:opacity-40"
            >
              <option value="" disabled>
                ★ Quick Doodle...
              </option>
              {DOODLE_PRESETS.map((preset) => (
                <option key={preset.id} value={preset.id}>
                  {preset.label}
                </option>
              ))}
            </select>

            <button
              type="button"
              disabled={busy}
              onClick={() => void handleCloseRoom()}
              className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:border-rose-400 hover:text-rose-700 disabled:opacity-40"
            >
              Close Room
            </button>
          </div>

          {/* Center: Reference Image Preview */}
          <div className="mx-auto flex h-36 w-56 items-center justify-center overflow-hidden rounded-xl border-2 border-slate-900 bg-white p-2">
            {referenceSrc ? (
              <img
                src={referenceSrc}
                alt="Match reference"
                className="max-h-full max-w-full object-contain"
              />
            ) : (
              <div className="flex flex-col items-center gap-1 text-center text-xs text-slate-500">
                <DoodleStickWaiting className="h-12 w-12" />
                <span>Pick a doodle or upload</span>
              </div>
            )}
          </div>

          {/* Right: Match Controls */}
          <div className="flex flex-wrap items-center justify-end gap-2.5">
            <button
              type="button"
              disabled={room.status !== 'READY' || !room.referenceImage || busy}
              onClick={() => void runAction(() => roomApi.startMatch(room.roomCode))}
              className="rounded-xl border-2 border-slate-900 bg-lime-300 px-4 py-2 text-xs font-bold text-slate-900 shadow-[2px_2px_0px_#111827] hover:bg-lime-200 disabled:opacity-40"
            >
              ▶ Start Match
            </button>

            {room.status === 'PAUSED' ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => void runAction(() => roomApi.resumeMatch(room.roomCode))}
                className="rounded-xl border-2 border-slate-900 bg-amber-300 px-4 py-2 text-xs font-bold text-slate-900 shadow-[2px_2px_0px_#111827] hover:bg-amber-200 disabled:opacity-40"
              >
                ▶ Resume
              </button>
            ) : (
              <button
                type="button"
                disabled={room.status !== 'RUNNING' || busy}
                onClick={() => void runAction(() => roomApi.pauseMatch(room.roomCode))}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-40"
              >
                ⏸ Pause
              </button>
            )}

            <button
              type="button"
              disabled={!isLivePhase || busy}
              onClick={() => void runAction(() => roomApi.endMatch(room.roomCode))}
              className="rounded-xl border-2 border-slate-900 bg-[#FF6B4A] px-4 py-2 text-xs font-bold text-slate-950 shadow-[2px_2px_0px_#111827] hover:bg-[#f65a38] disabled:opacity-40"
            >
              ⏹ End Match
            </button>
          </div>
        </section>

        {isCompletedPhase ? (
          <MatchResultsPanel room={room} aiRevision={aiRevision} onBackToLobby={onLeaveRoom} />
        ) : (
          /* Equal-width Side-by-Side Player Canvases */
          <section className="grid flex-1 gap-4 lg:grid-cols-2">
            {/* Player A Card */}
            <div className="flex flex-col gap-3 rounded-2xl border-2 border-slate-900 bg-white p-4 shadow-[4px_4px_0px_#111827] dark:border-slate-700 dark:bg-[#1E1D24] dark:shadow-[4px_4px_0px_#000000]">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <span className="rounded-md bg-violet-100 px-2 py-0.5 text-xs font-bold text-violet-800">
                    PLAYER A
                  </span>
                  <span className="text-sm font-bold text-slate-900 dark:text-white">
                    {room.playerA ? room.playerA.username : 'Waiting for Player A...'}
                  </span>
                  {room.playerA && (
                    <span
                      className={`flex items-center gap-1 text-xs font-medium ${
                        room.playerA.connected ? 'text-emerald-700' : 'text-slate-400'
                      }`}
                    >
                      <span
                        className={`h-2 w-2 rounded-full ${
                          room.playerA.connected
                            ? 'bg-lime-400 border border-slate-900'
                            : 'bg-slate-400'
                        }`}
                      />
                      {room.playerA.connected ? 'Online' : 'Offline'}
                    </span>
                  )}
                </div>

                {room.playerA && canEditSetup && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void runAction(() =>
                        roomApi.removePlayer(room.roomCode, room.playerA!.userId),
                      )
                    }
                    className="rounded-lg border border-slate-300 px-2 py-1 text-xs font-medium text-slate-600 hover:border-rose-400 hover:text-rose-700"
                  >
                    Remove
                  </button>
                )}
              </div>

              <div className="flex-1 min-h-[380px] overflow-hidden rounded-xl border-2 border-slate-900 bg-white">
                <DrawingCanvas strokes={playerAStrokes} interactive={false} />
              </div>
            </div>

            {/* Player B Card */}
            <div className="flex flex-col gap-3 rounded-2xl border-2 border-slate-900 bg-white p-4 shadow-[4px_4px_0px_#111827] dark:border-slate-700 dark:bg-[#1E1D24] dark:shadow-[4px_4px_0px_#000000]">
              <div className="flex items-center justify-between">
                {room.playerB && canEditSetup ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void runAction(() =>
                        roomApi.removePlayer(room.roomCode, room.playerB!.userId),
                      )
                    }
                    className="rounded-lg border border-slate-300 px-2 py-1 text-xs font-medium text-slate-600 hover:border-rose-400 hover:text-rose-700"
                  >
                    Remove
                  </button>
                ) : (
                  <div />
                )}

                <div className="flex items-center gap-2.5">
                  {room.playerB && (
                    <span
                      className={`flex items-center gap-1 text-xs font-medium ${
                        room.playerB.connected ? 'text-emerald-700' : 'text-slate-400'
                      }`}
                    >
                      {room.playerB.connected ? 'Online' : 'Offline'}
                      <span
                        className={`h-2 w-2 rounded-full ${
                          room.playerB.connected
                            ? 'bg-lime-400 border border-slate-900'
                            : 'bg-slate-400'
                        }`}
                      />
                    </span>
                  )}
                  <span className="text-sm font-bold text-slate-900">
                    {room.playerB ? room.playerB.username : 'Waiting for Player B...'}
                  </span>
                  <span className="rounded-md bg-rose-100 px-2 py-0.5 text-xs font-bold text-rose-800">
                    PLAYER B
                  </span>
                </div>
              </div>

              <div className="flex-1 min-h-[380px] overflow-hidden rounded-xl border-2 border-slate-900 bg-white">
                <DrawingCanvas strokes={playerBStrokes} interactive={false} />
              </div>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
