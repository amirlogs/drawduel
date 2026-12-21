import { useRef, useState, type ChangeEvent } from 'react';
import { MATCH_TIMING, type RoomState, type StoredStroke } from '@drawduel/shared';
import { clientEnv } from '../config/env';
import { useAuth } from '../context/AuthContext';
import { ApiError, roomApi } from '../lib/api';
import { DrawingCanvas } from '../components/DrawingCanvas';
import {
  DOODLE_PRESETS,
  DoodleStickWaiting,
  renderDoodlePresetToPngDataUrl,
} from '../components/DoodleArt';
import { MatchResultsPanel } from '../components/MatchResultsPanel';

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
    <div className="flex min-h-screen flex-col bg-[#0b0d14] text-slate-100">
      {/* Top Header Bar matching Stitch Host Design */}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 bg-[#0f111a] px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onLeaveRoom}
            className="flex items-center gap-2 text-left hover:opacity-90"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600 text-xs font-bold text-white">
              ✎
            </span>
            <span className="text-base font-bold tracking-tight text-white">DrawDuel</span>
          </button>

          <button
            type="button"
            onClick={() => void handleCopyCode()}
            className="flex items-center gap-2 rounded-md border border-slate-700/80 bg-slate-900 px-2.5 py-1 font-mono text-xs text-slate-300 hover:border-slate-600"
          >
            <span>
              ROOM <strong className="text-white">{room.roomCode}</strong>
            </span>
            <span className="text-indigo-400">{copied ? 'Copied' : '⧉'}</span>
          </button>

          <span
            className={`flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-semibold ${
              room.status === 'RUNNING'
                ? 'border-lime-400/40 bg-lime-400/10 text-lime-300'
                : 'border-slate-700 bg-slate-900 text-slate-300'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                room.status === 'RUNNING' ? 'bg-lime-400' : 'bg-slate-400'
              }`}
            />
            {room.status}
          </span>
        </div>

        {/* Center Timer */}
        <div className="flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-4 py-1.5 font-mono text-sm font-semibold text-white">
          <span className="text-slate-400">⏱</span>
          <span>{formatTimer(remainingSeconds)}</span>
        </div>

        {/* Right Phase Pills + Host Badge */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center rounded-lg border border-slate-800 bg-slate-950 p-0.5 text-xs">
            <span
              className={`rounded-md px-2.5 py-1 ${
                isWaitingPhase ? 'bg-indigo-600 font-semibold text-white' : 'text-slate-400'
              }`}
            >
              Waiting
            </span>
            <span
              className={`rounded-md px-2.5 py-1 ${
                isLivePhase ? 'bg-indigo-600 font-semibold text-white' : 'text-slate-400'
              }`}
            >
              Live
            </span>
            <span
              className={`rounded-md px-2.5 py-1 ${
                isCompletedPhase ? 'bg-indigo-600 font-semibold text-white' : 'text-slate-400'
              }`}
            >
              Completed
            </span>
          </div>

          <div className="text-right text-xs">
            <div className="font-medium text-white">{user?.username}</div>
            <div className="text-[10px] font-semibold tracking-wider text-indigo-400">HOST</div>
          </div>
        </div>
      </header>

      <div className="flex flex-1 flex-col gap-4 p-4">
        {error && (
          <div
            role="alert"
            className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-sm text-rose-200"
          >
            {error}
          </div>
        )}

        {/* Top Control & Reference Bar matching Stitch Host Design */}
        <section className="grid items-center gap-4 rounded-xl border border-slate-800 bg-[#121521] p-4 lg:grid-cols-[1fr_auto_1fr]">
          {/* Left: Duration & Reference Upload */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <label htmlFor="host-duration" className="text-xs text-slate-400">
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
                className="w-20 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-xs text-white disabled:opacity-50"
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
              className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-40"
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
              className="rounded-lg border border-amber-300/40 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-amber-200 disabled:opacity-40"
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
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs font-medium text-slate-400 hover:text-rose-300 disabled:opacity-40"
            >
              Close Room
            </button>
          </div>

          {/* Center: Reference Image Preview */}
          <div className="flex h-36 w-56 items-center justify-center overflow-hidden rounded-xl border border-slate-800 bg-white p-2 mx-auto">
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
              className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-40"
            >
              ▶ Start Match
            </button>

            {room.status === 'PAUSED' ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => void runAction(() => roomApi.resumeMatch(room.roomCode))}
                className="rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-700 disabled:opacity-40"
              >
                ▶ Resume
              </button>
            ) : (
              <button
                type="button"
                disabled={room.status !== 'RUNNING' || busy}
                onClick={() => void runAction(() => roomApi.pauseMatch(room.roomCode))}
                className="rounded-lg border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800 disabled:opacity-40"
              >
                ⏸ Pause
              </button>
            )}

            <button
              type="button"
              disabled={!isLivePhase || busy}
              onClick={() => void runAction(() => roomApi.endMatch(room.roomCode))}
              className="rounded-lg bg-rose-700 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-600 disabled:opacity-40"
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
            <div className="flex flex-col gap-3 rounded-xl border border-slate-800 bg-[#121521] p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <span className="text-xs font-semibold text-indigo-400">PLAYER A</span>
                  <span className="text-sm font-semibold text-white">
                    {room.playerA ? room.playerA.username : 'Waiting for Player A...'}
                  </span>
                  {room.playerA && (
                    <span
                      className={`flex items-center gap-1 text-xs ${
                        room.playerA.connected ? 'text-emerald-400' : 'text-slate-400'
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          room.playerA.connected ? 'bg-emerald-400' : 'bg-slate-500'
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
                    className="rounded border border-slate-700 px-2 py-1 text-xs text-slate-400 hover:text-rose-300"
                  >
                    Remove
                  </button>
                )}
              </div>

              <div className="flex-1 min-h-[380px] overflow-hidden rounded-xl border border-slate-800 bg-white">
                <DrawingCanvas strokes={playerAStrokes} interactive={false} />
              </div>
            </div>

            {/* Player B Card */}
            <div className="flex flex-col gap-3 rounded-xl border border-slate-800 bg-[#121521] p-4">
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
                    className="rounded border border-slate-700 px-2 py-1 text-xs text-slate-400 hover:text-rose-300"
                  >
                    Remove
                  </button>
                ) : (
                  <div />
                )}

                <div className="flex items-center gap-2.5">
                  {room.playerB && (
                    <span
                      className={`flex items-center gap-1 text-xs ${
                        room.playerB.connected ? 'text-emerald-400' : 'text-slate-400'
                      }`}
                    >
                      {room.playerB.connected ? 'Online' : 'Offline'}
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          room.playerB.connected ? 'bg-emerald-400' : 'bg-slate-500'
                        }`}
                      />
                    </span>
                  )}
                  <span className="text-sm font-semibold text-white">
                    {room.playerB ? room.playerB.username : 'Waiting for Player B...'}
                  </span>
                  <span className="text-xs font-semibold text-indigo-400">PLAYER B</span>
                </div>
              </div>

              <div className="flex-1 min-h-[380px] overflow-hidden rounded-xl border border-slate-800 bg-white">
                <DrawingCanvas strokes={playerBStrokes} interactive={false} />
              </div>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
