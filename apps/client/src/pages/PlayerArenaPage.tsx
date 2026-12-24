import { useState } from 'react';
import {
  SOCKET_EVENTS,
  type PlayerSlot,
  type RoomState,
  type StoredStroke,
  type StrokeTool,
} from '@drawduel/shared';
import { DrawingCanvas } from '../components/DrawingCanvas';
import { DrawingToolbar } from '../components/DrawingToolbar';
import { DoodleMascot, DoodleStickWaiting } from '../components/DoodleArt';
import { MatchResultsPanel } from '../components/MatchResultsPanel';
import { ThemeToggleButton } from '../components/ThemeToggleButton';
import { clientEnv } from '../config/env';
import { useAuth } from '../context/AuthContext';
import type { TypedSocket } from '../lib/socket';

interface PlayerArenaPageProps {
  room: RoomState;
  remainingSeconds: number;
  myStrokes: StoredStroke[];
  canRedo: boolean;
  opponentStrokes: StoredStroke[];
  socket: TypedSocket | null;
  connected: boolean;
  aiRevision?: number;
  onAddLocalStroke: (stroke: StoredStroke) => void;
  onLocalUndo: () => void;
  onLocalRedo: () => void;
  onLocalClear: () => void;
  onLeaveRoom: () => void;
}

function formatTimer(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function PlayerArenaPage({
  room,
  remainingSeconds,
  myStrokes,
  canRedo,
  opponentStrokes,
  socket,
  connected,
  aiRevision = 0,
  onAddLocalStroke,
  onLocalUndo,
  onLocalRedo,
  onLocalClear,
  onLeaveRoom,
}: PlayerArenaPageProps) {
  const { user } = useAuth();
  const [tool, setTool] = useState<StrokeTool>('pen');
  const [color, setColor] = useState<string>('#111827');
  const [brushSize, setBrushSize] = useState<number>(6);
  const [eraserSize, setEraserSize] = useState<number>(16);
  const [opacity, setOpacity] = useState<number>(1);
  const [recentColors, setRecentColors] = useState<string[]>([]);

  const mySlot: PlayerSlot = room.playerA?.userId === user?.id ? 'PLAYER_A' : 'PLAYER_B';
  const opponent = mySlot === 'PLAYER_A' ? room.playerB : room.playerA;
  const canDraw = room.status === 'RUNNING';
  const activeSize = tool === 'eraser' ? eraserSize : brushSize;

  function handleSelectColor(nextColor: string) {
    setColor(nextColor);
    setRecentColors((prev) => [nextColor, ...prev.filter((c) => c !== nextColor)].slice(0, 4));
  }

  function handleStrokeComplete(stroke: StoredStroke) {
    if (!canDraw) return;
    onAddLocalStroke(stroke);
    socket?.emit(SOCKET_EVENTS.DRAW_STROKE, {
      roomCode: room.roomCode,
      strokeId: stroke.strokeId,
      tool: stroke.tool,
      color: stroke.color,
      brushSize: stroke.brushSize,
      opacity: stroke.opacity ?? 1,
      points: stroke.points,
    });
  }

  function handleUndo() {
    if (!canDraw) return;
    onLocalUndo();
    socket?.emit(SOCKET_EVENTS.DRAW_UNDO, { roomCode: room.roomCode });
  }

  function handleRedo() {
    if (!canDraw) return;
    onLocalRedo();
    socket?.emit(SOCKET_EVENTS.DRAW_REDO, { roomCode: room.roomCode });
  }

  function handleClear() {
    if (!canDraw) return;
    onLocalClear();
    socket?.emit(SOCKET_EVENTS.DRAW_CLEAR, { roomCode: room.roomCode });
  }

  const referenceSrc = room.referenceImage
    ? room.referenceImage.startsWith('http')
      ? room.referenceImage
      : `${clientEnv.apiUrl}${room.referenceImage}`
    : null;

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
              QelemPlay
            </span>
          </button>

          <span className="rounded-xl border-2 border-slate-900 bg-[#FAF7F2] px-2.5 py-1 font-mono text-xs text-slate-700">
            ROOM <strong className="text-slate-900">{room.roomCode}</strong>
          </span>

          <div className="flex items-center gap-2 text-xs">
            <span className="font-semibold text-slate-900">{user?.username}</span>
            <span className="rounded-full border border-slate-900 bg-violet-200 px-2.5 py-0.5 font-bold text-slate-900">
              {mySlot === 'PLAYER_A' ? 'PLAYER A' : 'PLAYER B'}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 rounded-xl border border-slate-300 bg-[#FAF7F2] px-3 py-1.5 text-xs">
            <span
              className={`h-2 w-2 rounded-full ${
                opponent?.connected ? 'bg-lime-400 border border-slate-900' : 'bg-slate-400'
              }`}
            />
            <span className="font-medium text-slate-700">
              Opponent: {opponent ? opponent.username : 'Waiting...'}
            </span>
          </div>

          <div className="flex items-center gap-2 rounded-xl border-2 border-slate-900 bg-white px-3.5 py-1.5 font-mono text-sm font-bold text-slate-900 shadow-[2px_2px_0px_#111827]">
            <span className="text-slate-500">⏱</span>
            <span>{formatTimer(remainingSeconds)}</span>
          </div>
          <ThemeToggleButton />
        </div>
      </header>

      {room.status === 'COMPLETED' ? (
        <div className="mx-auto w-full max-w-6xl p-4 sm:p-6">
          <MatchResultsPanel room={room} aiRevision={aiRevision} onBackToLobby={onLeaveRoom} />
        </div>
      ) : (
        <div className="grid flex-1 gap-4 p-4 lg:grid-cols-[360px_1fr]">
          {/* Left Sidebar: Reference Image, Opponent Preview, Match Info */}
          <aside className="flex flex-col gap-4">
            {/* Reference Image Card (Larger) */}
            <div className="rounded-2xl border-2 border-slate-900 bg-white p-3.5 shadow-[4px_4px_0px_#111827] dark:border-slate-700 dark:bg-[#1E1D24] dark:shadow-[4px_4px_0px_#000000]">
              <div className="mb-2.5 flex items-center justify-between text-xs">
                <span className="font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  Reference Image
                </span>
                <span className="font-bold text-violet-700 dark:text-violet-300">
                  Recreate this
                </span>
              </div>
              <div className="flex aspect-[4/3] min-h-[220px] items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-white p-1.5">
                {referenceSrc ? (
                  <img
                    src={referenceSrc}
                    alt="Match reference"
                    className="h-full w-full object-contain"
                  />
                ) : (
                  <div className="flex flex-col items-center gap-1 text-center text-xs text-slate-500">
                    <DoodleStickWaiting className="h-12 w-12" />
                    <span>Waiting for host doodle</span>
                  </div>
                )}
              </div>
            </div>

            {/* Competitor Live Preview Card */}
            <div className="rounded-2xl border-2 border-slate-900 bg-white p-3.5 shadow-[4px_4px_0px_#111827] dark:border-slate-700 dark:bg-[#1E1D24] dark:shadow-[4px_4px_0px_#000000]">
              <div className="mb-2.5 flex items-center justify-between text-xs">
                <span className="font-bold text-slate-900 dark:text-white">
                  {opponent ? opponent.username : 'Waiting for opponent'}
                </span>
                <span className="flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-lime-400">
                  <span className="h-2 w-2 rounded-full border border-slate-900 bg-lime-400" />
                  {opponent?.connected ? 'Live' : 'Offline'}
                </span>
              </div>
              <div className="aspect-[4/3] overflow-hidden rounded-xl border-2 border-slate-900 bg-white">
                <DrawingCanvas strokes={opponentStrokes} interactive={false} />
              </div>
              <p className="mt-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                {mySlot === 'PLAYER_A' ? 'Player B' : 'Player A'} · {opponentStrokes.length} strokes
              </p>
            </div>

            {/* Match Info Card */}
            <div className="rounded-2xl border-2 border-slate-900 bg-white p-3.5 text-xs shadow-[4px_4px_0px_#111827] dark:border-slate-700 dark:bg-[#1E1D24] dark:shadow-[4px_4px_0px_#000000]">
              <h3 className="mb-2.5 font-bold text-slate-900 dark:text-white">Match Info</h3>
              <dl className="space-y-1.5">
                <div className="flex justify-between">
                  <dt className="text-slate-500 dark:text-slate-400">Host</dt>
                  <dd className="font-semibold text-slate-900 dark:text-white">
                    {room.hostUsername}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500 dark:text-slate-400">Status</dt>
                  <dd className="font-bold text-violet-700 dark:text-violet-300">{room.status}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500 dark:text-slate-400">Your Connection</dt>
                  <dd
                    className={
                      connected
                        ? 'font-semibold text-emerald-700 dark:text-lime-400'
                        : 'text-rose-600'
                    }
                  >
                    {connected ? 'Connected' : 'Reconnecting...'}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500 dark:text-slate-400">Opponent Status</dt>
                  <dd
                    className={
                      opponent?.connected
                        ? 'font-semibold text-emerald-700 dark:text-lime-400'
                        : 'text-slate-500'
                    }
                  >
                    {opponent ? (opponent.connected ? 'Active' : 'Disconnected') : 'Empty slot'}
                  </dd>
                </div>
              </dl>
            </div>
          </aside>

          {/* Right Primary Drawing Area */}
          <div className="flex flex-col gap-3">
            <DrawingToolbar
              tool={tool}
              color={color}
              size={brushSize}
              eraserSize={eraserSize}
              opacity={opacity}
              canDraw={canDraw}
              canUndo={myStrokes.length > 0}
              canRedo={canRedo}
              recentColors={recentColors}
              onSelectTool={setTool}
              onSelectColor={handleSelectColor}
              onChangeSize={setBrushSize}
              onChangeEraserSize={setEraserSize}
              onChangeOpacity={setOpacity}
              onUndo={handleUndo}
              onRedo={handleRedo}
              onClear={handleClear}
            />

            {/* White Drawing Canvas */}
            <div className="relative flex-1 min-h-[460px] rounded-2xl border-2 border-slate-900 bg-white p-1 shadow-[4px_4px_0px_#111827]">
              <div className="pointer-events-none absolute left-3 top-3 z-10 flex items-center gap-2 rounded-full border border-slate-900 bg-[#FAF7F2] px-3 py-1 text-xs font-semibold text-slate-900">
                <span
                  className={`h-2 w-2 rounded-full ${
                    room.status === 'RUNNING' && connected
                      ? 'bg-lime-400 border border-slate-900'
                      : room.status === 'PAUSED'
                        ? 'bg-amber-300 border border-slate-900'
                        : 'bg-slate-400'
                  }`}
                />
                <span>
                  {room.status === 'RUNNING'
                    ? 'Live Sync Active'
                    : room.status === 'PAUSED'
                      ? 'Match Paused — Canvas Locked'
                      : room.status === 'READY'
                        ? 'Ready — Waiting for Host to Start'
                        : 'Waiting for Players'}
                </span>
              </div>

              <DrawingCanvas
                strokes={myStrokes}
                interactive={canDraw}
                tool={tool}
                color={color}
                brushSize={activeSize}
                opacity={opacity}
                onStrokeComplete={handleStrokeComplete}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
