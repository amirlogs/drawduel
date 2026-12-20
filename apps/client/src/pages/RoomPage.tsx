import { useEffect, useRef, useState } from 'react';
import { SOCKET_EVENTS, type RoomState, type StoredStroke } from '@drawduel/shared';
import { useAuth } from '../context/AuthContext';
import { ApiError, roomApi } from '../lib/api';
import { createSocketClient, type TypedSocket } from '../lib/socket';
import { HostDashboardPage } from './HostDashboardPage';
import { PlayerArenaPage } from './PlayerArenaPage';

interface RoomPageProps {
  roomCode: string;
  onLeaveRoom: () => void;
}

export function RoomPage({ roomCode, onLeaveRoom }: RoomPageProps) {
  const { user } = useAuth();
  const [room, setRoom] = useState<RoomState | null>(null);
  const [remainingSeconds, setRemainingSeconds] = useState<number>(0);
  const [playerAStrokes, setPlayerAStrokes] = useState<StoredStroke[]>([]);
  const [playerARedo, setPlayerARedo] = useState<StoredStroke[]>([]);
  const [playerBStrokes, setPlayerBStrokes] = useState<StoredStroke[]>([]);
  const [playerBRedo, setPlayerBRedo] = useState<StoredStroke[]>([]);
  const [connected, setConnected] = useState(false);
  const [aiRevision, setAiRevision] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const socketRef = useRef<TypedSocket | null>(null);

  useEffect(() => {
    let active = true;

    roomApi
      .getRoom(roomCode)
      .then(({ room: fetched }) => {
        if (!active) return;
        setRoom(fetched);
        setRemainingSeconds(fetched.remainingSeconds);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof ApiError ? err.message : 'Unable to load room');
      });

    const socket = createSocketClient();
    socketRef.current = socket;

    socket.on('connect', () => {
      if (!active) return;
      setConnected(true);
      socket.emit(SOCKET_EVENTS.ROOM_JOIN, { roomCode });
    });

    socket.on('disconnect', () => {
      if (active) setConnected(false);
    });

    socket.on(SOCKET_EVENTS.ROOM_STATE, (nextState) => {
      if (!active) return;
      setRoom(nextState);
      setRemainingSeconds(nextState.remainingSeconds);
    });

    socket.on(SOCKET_EVENTS.MATCH_TIMER, (payload) => {
      if (active && payload.roomCode === roomCode.toUpperCase()) {
        setRemainingSeconds(payload.remainingSeconds);
      }
    });

    socket.on(SOCKET_EVENTS.MATCH_STATUS, (payload) => {
      if (active && payload.roomCode === roomCode.toUpperCase()) {
        setRoom((prev) => (prev ? { ...prev, status: payload.status } : prev));
      }
    });

    socket.on(SOCKET_EVENTS.DRAW_SYNC, (payload) => {
      if (!active) return;
      setPlayerAStrokes(payload.playerAStrokes);
      setPlayerBStrokes(payload.playerBStrokes);
    });

    socket.on(SOCKET_EVENTS.DRAW_STROKE, (payload) => {
      if (!active) return;
      const stroke: StoredStroke = {
        strokeId: payload.strokeId,
        tool: payload.tool,
        color: payload.color,
        brushSize: payload.brushSize,
        points: payload.points,
      };
      if (payload.playerSlot === 'PLAYER_A') {
        setPlayerAStrokes((prev) => [...prev, stroke]);
      } else {
        setPlayerBStrokes((prev) => [...prev, stroke]);
      }
    });

    socket.on(SOCKET_EVENTS.DRAW_UNDO, (payload) => {
      if (!active) return;
      if (payload.playerSlot === 'PLAYER_A') {
        setPlayerAStrokes((prev) => prev.slice(0, -1));
      } else {
        setPlayerBStrokes((prev) => prev.slice(0, -1));
      }
    });

    socket.on(SOCKET_EVENTS.DRAW_REDO, (payload) => {
      if (!active) return;
      if (payload.playerSlot === 'PLAYER_A') {
        setPlayerAStrokes((prev) => [...prev, payload.stroke]);
      } else {
        setPlayerBStrokes((prev) => [...prev, payload.stroke]);
      }
    });

    socket.on(SOCKET_EVENTS.DRAW_CLEAR, (payload) => {
      if (!active) return;
      if (payload.playerSlot === 'PLAYER_A') {
        setPlayerAStrokes([]);
      } else {
        setPlayerBStrokes([]);
      }
    });

    socket.on(SOCKET_EVENTS.ROOM_PLAYER_REMOVED, (payload) => {
      if (active && payload.userId === user?.id) {
        onLeaveRoom();
      }
    });

    socket.on(SOCKET_EVENTS.ROOM_CLOSED, () => {
      if (active) {
        onLeaveRoom();
      }
    });

    socket.on(SOCKET_EVENTS.AI_UPDATED, () => {
      if (active) {
        setAiRevision((prev) => prev + 1);
      }
    });

    socket.connect();

    return () => {
      active = false;
      socket.disconnect();
      socketRef.current = null;
    };
  }, [roomCode, user?.id, onLeaveRoom]);

  if (error) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6">
        <div className="rounded-2xl border border-rose-500/40 bg-slate-900/80 p-8 text-center">
          <h1 className="text-xl font-semibold text-white">Room Error</h1>
          <p className="mt-2 text-sm text-rose-200">{error}</p>
          <button
            type="button"
            onClick={onLeaveRoom}
            className="mt-6 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500"
          >
            Back to Lobby
          </button>
        </div>
      </main>
    );
  }

  if (!room) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-slate-400">
        Loading room {roomCode}...
      </div>
    );
  }

  if (user?.id === room.hostId) {
    return (
      <HostDashboardPage
        room={room}
        remainingSeconds={remainingSeconds}
        playerAStrokes={playerAStrokes}
        playerBStrokes={playerBStrokes}
        aiRevision={aiRevision}
        onRoomUpdated={setRoom}
        onLeaveRoom={onLeaveRoom}
      />
    );
  }

  const isPlayerA = room.playerA?.userId === user?.id;
  const myStrokes = isPlayerA ? playerAStrokes : playerBStrokes;
  const opponentStrokes = isPlayerA ? playerBStrokes : playerAStrokes;

  function addLocalStroke(stroke: StoredStroke) {
    if (isPlayerA) {
      setPlayerAStrokes((prev) => [...prev, stroke]);
      setPlayerARedo([]);
    } else {
      setPlayerBStrokes((prev) => [...prev, stroke]);
      setPlayerBRedo([]);
    }
  }

  function localUndo() {
    if (isPlayerA) {
      setPlayerAStrokes((prev) => {
        const last = prev[prev.length - 1];
        if (last) setPlayerARedo((r) => [...r, last]);
        return prev.slice(0, -1);
      });
    } else {
      setPlayerBStrokes((prev) => {
        const last = prev[prev.length - 1];
        if (last) setPlayerBRedo((r) => [...r, last]);
        return prev.slice(0, -1);
      });
    }
  }

  function localRedo() {
    if (isPlayerA) {
      const restored = playerARedo[playerARedo.length - 1];
      if (!restored) return;
      setPlayerARedo((prev) => prev.slice(0, -1));
      setPlayerAStrokes((prev) => [...prev, restored]);
    } else {
      const restored = playerBRedo[playerBRedo.length - 1];
      if (!restored) return;
      setPlayerBRedo((prev) => prev.slice(0, -1));
      setPlayerBStrokes((prev) => [...prev, restored]);
    }
  }

  function localClear() {
    if (isPlayerA) {
      setPlayerAStrokes([]);
      setPlayerARedo([]);
    } else {
      setPlayerBStrokes([]);
      setPlayerBRedo([]);
    }
  }

  return (
    <PlayerArenaPage
      room={room}
      remainingSeconds={remainingSeconds}
      myStrokes={myStrokes}
      opponentStrokes={opponentStrokes}
      socket={socketRef.current}
      connected={connected}
      aiRevision={aiRevision}
      onAddLocalStroke={addLocalStroke}
      onLocalUndo={localUndo}
      onLocalRedo={localRedo}
      onLocalClear={localClear}
      onLeaveRoom={onLeaveRoom}
    />
  );
}
