import type { PlayerSlot, StoredStroke } from '@drawduel/shared';

interface RoomRuntime {
  roomCode: string;
  remainingSeconds: number;
  timer: ReturnType<typeof setInterval> | null;
  playerAStrokes: StoredStroke[];
  playerARedo: StoredStroke[];
  playerBStrokes: StoredStroke[];
  playerBRedo: StoredStroke[];
  hostSockets: Set<string>;
  playerASockets: Set<string>;
  playerBSockets: Set<string>;
}

interface SocketRegistration {
  roomCode: string;
  role: 'HOST' | PlayerSlot;
}

export class MatchManager {
  private readonly runtimes = new Map<string, RoomRuntime>();
  private readonly socketIndex = new Map<string, SocketRegistration>();

  getOrCreateRuntime(roomCode: string, initialDuration: number): RoomRuntime {
    const key = roomCode.toUpperCase();
    let runtime = this.runtimes.get(key);
    if (!runtime) {
      runtime = {
        roomCode: key,
        remainingSeconds: initialDuration,
        timer: null,
        playerAStrokes: [],
        playerARedo: [],
        playerBStrokes: [],
        playerBRedo: [],
        hostSockets: new Set(),
        playerASockets: new Set(),
        playerBSockets: new Set(),
      };
      this.runtimes.set(key, runtime);
    }
    return runtime;
  }

  getRemainingSeconds(roomCode: string, fallbackDuration: number): number {
    return this.runtimes.get(roomCode.toUpperCase())?.remainingSeconds ?? fallbackDuration;
  }

  setRemainingSeconds(roomCode: string, seconds: number): void {
    const runtime = this.getOrCreateRuntime(roomCode, seconds);
    runtime.remainingSeconds = seconds;
  }

  startTimer(
    roomCode: string,
    durationSeconds: number,
    onTick: (remainingSeconds: number) => void,
    onComplete: () => void,
  ): void {
    const runtime = this.getOrCreateRuntime(roomCode, durationSeconds);
    this.stopTimer(roomCode);
    runtime.remainingSeconds = durationSeconds;

    runtime.timer = setInterval(() => {
      runtime.remainingSeconds = Math.max(0, runtime.remainingSeconds - 1);
      onTick(runtime.remainingSeconds);

      if (runtime.remainingSeconds <= 0) {
        this.stopTimer(roomCode);
        onComplete();
      }
    }, 1000);
  }

  pauseTimer(roomCode: string): number {
    const runtime = this.runtimes.get(roomCode.toUpperCase());
    if (!runtime) return 0;
    this.stopTimer(roomCode);
    return runtime.remainingSeconds;
  }

  resumeTimer(
    roomCode: string,
    onTick: (remainingSeconds: number) => void,
    onComplete: () => void,
  ): void {
    const runtime = this.runtimes.get(roomCode.toUpperCase());
    if (!runtime) return;
    if (runtime.remainingSeconds <= 0) {
      onComplete();
      return;
    }

    this.stopTimer(roomCode);
    runtime.timer = setInterval(() => {
      runtime.remainingSeconds = Math.max(0, runtime.remainingSeconds - 1);
      onTick(runtime.remainingSeconds);

      if (runtime.remainingSeconds <= 0) {
        this.stopTimer(roomCode);
        onComplete();
      }
    }, 1000);
  }

  stopTimer(roomCode: string): void {
    const runtime = this.runtimes.get(roomCode.toUpperCase());
    if (runtime?.timer) {
      clearInterval(runtime.timer);
      runtime.timer = null;
    }
  }

  addStroke(roomCode: string, slot: PlayerSlot, stroke: StoredStroke): void {
    const runtime = this.getOrCreateRuntime(roomCode, 90);
    if (slot === 'PLAYER_A') {
      runtime.playerAStrokes.push(stroke);
      runtime.playerARedo = [];
    } else {
      runtime.playerBStrokes.push(stroke);
      runtime.playerBRedo = [];
    }
  }

  undoStroke(roomCode: string, slot: PlayerSlot): boolean {
    const runtime = this.runtimes.get(roomCode.toUpperCase());
    if (!runtime) return false;
    if (slot === 'PLAYER_A') {
      const removed = runtime.playerAStrokes.pop();
      if (!removed) return false;
      runtime.playerARedo.push(removed);
      return true;
    }
    const removed = runtime.playerBStrokes.pop();
    if (!removed) return false;
    runtime.playerBRedo.push(removed);
    return true;
  }

  redoStroke(roomCode: string, slot: PlayerSlot): StoredStroke | null {
    const runtime = this.runtimes.get(roomCode.toUpperCase());
    if (!runtime) return null;
    if (slot === 'PLAYER_A') {
      const restored = runtime.playerARedo.pop();
      if (!restored) return null;
      runtime.playerAStrokes.push(restored);
      return restored;
    }
    const restored = runtime.playerBRedo.pop();
    if (!restored) return null;
    runtime.playerBStrokes.push(restored);
    return restored;
  }

  clearStrokes(roomCode: string, slot: PlayerSlot): void {
    const runtime = this.runtimes.get(roomCode.toUpperCase());
    if (!runtime) return;
    if (slot === 'PLAYER_A') {
      runtime.playerAStrokes = [];
      runtime.playerARedo = [];
    } else {
      runtime.playerBStrokes = [];
      runtime.playerBRedo = [];
    }
  }

  getAllStrokes(roomCode: string): {
    playerAStrokes: StoredStroke[];
    playerBStrokes: StoredStroke[];
  } {
    const runtime = this.runtimes.get(roomCode.toUpperCase());
    return {
      playerAStrokes: runtime ? [...runtime.playerAStrokes] : [],
      playerBStrokes: runtime ? [...runtime.playerBStrokes] : [],
    };
  }

  registerSocket(roomCode: string, role: 'HOST' | PlayerSlot, socketId: string): void {
    const runtime = this.getOrCreateRuntime(roomCode, 90);
    if (role === 'HOST') runtime.hostSockets.add(socketId);
    else if (role === 'PLAYER_A') runtime.playerASockets.add(socketId);
    else runtime.playerBSockets.add(socketId);

    this.socketIndex.set(socketId, { roomCode: runtime.roomCode, role });
  }

  unregisterSocket(socketId: string): SocketRegistration | null {
    const reg = this.socketIndex.get(socketId);
    if (!reg) return null;
    this.socketIndex.delete(socketId);

    const runtime = this.runtimes.get(reg.roomCode);
    if (runtime) {
      if (reg.role === 'HOST') runtime.hostSockets.delete(socketId);
      else if (reg.role === 'PLAYER_A') runtime.playerASockets.delete(socketId);
      else runtime.playerBSockets.delete(socketId);
    }
    return reg;
  }

  getConnectionFlags(roomCode: string): {
    hostConnected: boolean;
    playerAConnected: boolean;
    playerBConnected: boolean;
  } {
    const runtime = this.runtimes.get(roomCode.toUpperCase());
    return {
      hostConnected: (runtime?.hostSockets.size ?? 0) > 0,
      playerAConnected: (runtime?.playerASockets.size ?? 0) > 0,
      playerBConnected: (runtime?.playerBSockets.size ?? 0) > 0,
    };
  }

  cleanupRoom(roomCode: string): void {
    const key = roomCode.toUpperCase();
    this.stopTimer(key);
    this.runtimes.delete(key);
  }
}

export const matchManager = new MatchManager();
