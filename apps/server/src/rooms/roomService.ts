import {
  MATCH_TIMING,
  SOCKET_EVENTS,
  type MatchHistoryEntry,
  type MatchResultsSummary,
  type PlayerSlot,
  type RoomPlayerInfo,
  type RoomState,
  type VoteType,
} from '@drawduel/shared';
import { getAiJobState } from '../ai/aiJudgeService.js';
import { cacheService } from '../cache/cacheService.js';
import { env } from '../config/env.js';
import type { TypedSocketServer } from '../socket/index.js';
import { AppError } from '../utils/errors.js';
import { saveReferenceImage } from './imageStorage.js';
import { matchManager } from './matchManager.js';
import {
  addMatchParticipant,
  createMatchRoom,
  deleteMatchById,
  findMatchByCode,
  findVoteByVoter,
  getAiEvaluationsByMatchId,
  getCompletedMatchesHistory,
  getDrawingsByMatchId,
  getMatchParticipants,
  getVotesByMatchId,
  insertVote,
  removeMatchParticipant,
  updateMatchFields,
  upsertDrawing,
  type MatchParticipantWithUser,
  type MatchWithHost,
} from './roomRepository.js';

export const MATCH_HISTORY_CACHE_KEY = 'match-history';

let ioInstance: TypedSocketServer | null = null;

export function setRoomSocketServer(io: TypedSocketServer): void {
  ioInstance = io;
}

export function getRoomSocketServer(): TypedSocketServer | null {
  return ioInstance;
}

export function getRoomChannel(roomCode: string): string {
  return `room:${roomCode.toUpperCase()}`;
}

function buildRoomState(
  matchWithHost: MatchWithHost,
  participants: MatchParticipantWithUser[],
): RoomState {
  const { match, hostUsername } = matchWithHost;
  const flags = matchManager.getConnectionFlags(match.roomCode);
  const playerARec = participants.find((p) => p.playerSlot === 'PLAYER_A') ?? null;
  const playerBRec = participants.find((p) => p.playerSlot === 'PLAYER_B') ?? null;

  const toPlayerInfo = (
    rec: MatchParticipantWithUser | null,
    connected: boolean,
  ): RoomPlayerInfo | null =>
    rec
      ? {
          userId: rec.userId,
          username: rec.username,
          playerSlot: rec.playerSlot,
          connected,
          joinedAt: rec.joinedAt.toISOString(),
        }
      : null;

  return {
    id: match.id,
    roomCode: match.roomCode,
    hostId: match.hostId,
    hostUsername,
    hostConnected: flags.hostConnected,
    status: match.status,
    votingStatus: match.votingStatus,
    referenceImage: match.referenceImage ?? null,
    duration: match.duration,
    remainingSeconds:
      match.status === 'COMPLETED'
        ? 0
        : matchManager.getRemainingSeconds(match.roomCode, match.duration),
    startedAt: match.startedAt ? match.startedAt.toISOString() : null,
    endedAt: match.endedAt ? match.endedAt.toISOString() : null,
    playerA: toPlayerInfo(playerARec, flags.playerAConnected),
    playerB: toPlayerInfo(playerBRec, flags.playerBConnected),
  };
}

async function requireMatch(roomCode: string): Promise<{
  matchWithHost: MatchWithHost;
  participants: MatchParticipantWithUser[];
}> {
  const matchWithHost = await findMatchByCode(roomCode);
  if (!matchWithHost) {
    throw new AppError(404, 'ROOM_NOT_FOUND', `Room ${roomCode.toUpperCase()} not found`);
  }
  const participants = await getMatchParticipants(matchWithHost.match.id);
  return { matchWithHost, participants };
}

function assertIsHost(matchWithHost: MatchWithHost, userId: string): void {
  if (matchWithHost.match.hostId !== userId) {
    throw new AppError(403, 'FORBIDDEN', 'Only the room host can perform this action');
  }
}

export async function emitRoomState(roomCode: string): Promise<RoomState | null> {
  const found = await findMatchByCode(roomCode);
  if (!found) return null;
  const participants = await getMatchParticipants(found.match.id);
  const state = buildRoomState(found, participants);
  ioInstance?.to(getRoomChannel(roomCode)).emit(SOCKET_EVENTS.ROOM_STATE, state);
  return state;
}

export async function createRoom(
  hostId: string,
  duration: number = MATCH_TIMING.DEFAULT_DURATION_SECONDS,
): Promise<RoomState> {
  const created = await createMatchRoom(hostId, duration);
  matchManager.getOrCreateRuntime(created.roomCode, created.duration);
  const found = await findMatchByCode(created.roomCode);
  if (!found) {
    throw new AppError(500, 'ROOM_CREATE_FAILED', 'Failed to load created room');
  }
  return buildRoomState(found, []);
}

export async function getRoomStateForUser(roomCode: string, userId: string): Promise<RoomState> {
  const { matchWithHost, participants } = await requireMatch(roomCode);
  const isHost = matchWithHost.match.hostId === userId;
  const isParticipant = participants.some((p) => p.userId === userId);
  if (!isHost && !isParticipant) {
    throw new AppError(403, 'FORBIDDEN', 'You are not a member of this room');
  }
  return buildRoomState(matchWithHost, participants);
}

export async function joinRoom(roomCode: string, userId: string): Promise<RoomState> {
  const { matchWithHost, participants } = await requireMatch(roomCode);
  const { match } = matchWithHost;

  if (match.hostId === userId) {
    throw new AppError(
      400,
      'HOST_CANNOT_JOIN_AS_PLAYER',
      'Host cannot join their own room as a player',
    );
  }

  const existing = participants.find((p) => p.userId === userId);
  if (existing) {
    return buildRoomState(matchWithHost, participants);
  }

  if (match.status !== 'WAITING') {
    throw new AppError(409, 'ROOM_NOT_ACCEPTING_PLAYERS', 'Room is not accepting new players');
  }

  const hasA = participants.some((p) => p.playerSlot === 'PLAYER_A');
  const hasB = participants.some((p) => p.playerSlot === 'PLAYER_B');

  let assignedSlot: PlayerSlot;
  if (!hasA) {
    assignedSlot = 'PLAYER_A';
  } else if (!hasB) {
    assignedSlot = 'PLAYER_B';
  } else {
    throw new AppError(409, 'ROOM_FULL', 'Both player slots are already occupied');
  }

  await addMatchParticipant(match.id, userId, assignedSlot);
  const updatedParticipants = await getMatchParticipants(match.id);

  if (updatedParticipants.length >= 2) {
    await updateMatchFields(match.id, { status: 'READY' });
  }

  const updated = await emitRoomState(match.roomCode);
  return updated ?? buildRoomState(matchWithHost, updatedParticipants);
}

export async function removePlayerFromRoom(
  roomCode: string,
  hostId: string,
  targetUserId: string,
): Promise<RoomState> {
  const { matchWithHost } = await requireMatch(roomCode);
  assertIsHost(matchWithHost, hostId);

  if (matchWithHost.match.status !== 'WAITING' && matchWithHost.match.status !== 'READY') {
    throw new AppError(409, 'INVALID_STATE', 'Cannot remove players after the match has started');
  }

  const removed = await removeMatchParticipant(matchWithHost.match.id, targetUserId);
  if (!removed) {
    throw new AppError(404, 'PLAYER_NOT_FOUND', 'Player is not in this room');
  }

  await updateMatchFields(matchWithHost.match.id, { status: 'WAITING' });
  ioInstance?.to(getRoomChannel(roomCode)).emit(SOCKET_EVENTS.ROOM_PLAYER_REMOVED, {
    roomCode: matchWithHost.match.roomCode,
    userId: targetUserId,
  });

  const updated = await emitRoomState(matchWithHost.match.roomCode);
  if (!updated) {
    throw new AppError(404, 'ROOM_NOT_FOUND', 'Room not found');
  }
  return updated;
}

export async function closeRoom(roomCode: string, hostId: string): Promise<void> {
  const { matchWithHost } = await requireMatch(roomCode);
  assertIsHost(matchWithHost, hostId);

  matchManager.cleanupRoom(matchWithHost.match.roomCode);
  await deleteMatchById(matchWithHost.match.id);
  await cacheService.invalidate(MATCH_HISTORY_CACHE_KEY);

  ioInstance?.to(getRoomChannel(roomCode)).emit(SOCKET_EVENTS.ROOM_CLOSED, {
    roomCode: matchWithHost.match.roomCode,
  });
}

export async function setReferenceImage(
  roomCode: string,
  hostId: string,
  dataUrl: string,
): Promise<RoomState> {
  const { matchWithHost } = await requireMatch(roomCode);
  assertIsHost(matchWithHost, hostId);

  if (matchWithHost.match.status === 'RUNNING' || matchWithHost.match.status === 'COMPLETED') {
    throw new AppError(
      409,
      'INVALID_STATE',
      'Cannot change reference image during or after a match',
    );
  }

  const imageUrl = await saveReferenceImage(dataUrl);
  await updateMatchFields(matchWithHost.match.id, { referenceImage: imageUrl });

  const updated = await emitRoomState(matchWithHost.match.roomCode);
  if (!updated) throw new AppError(404, 'ROOM_NOT_FOUND', 'Room not found');
  return updated;
}

export async function updateRoomDuration(
  roomCode: string,
  hostId: string,
  duration: number,
): Promise<RoomState> {
  const { matchWithHost } = await requireMatch(roomCode);
  assertIsHost(matchWithHost, hostId);

  if (matchWithHost.match.status !== 'WAITING' && matchWithHost.match.status !== 'READY') {
    throw new AppError(
      409,
      'INVALID_STATE',
      'Duration can only be configured before the match starts',
    );
  }

  await updateMatchFields(matchWithHost.match.id, { duration });
  matchManager.setRemainingSeconds(matchWithHost.match.roomCode, duration);

  const updated = await emitRoomState(matchWithHost.match.roomCode);
  if (!updated) throw new AppError(404, 'ROOM_NOT_FOUND', 'Room not found');
  return updated;
}

async function finalizeMatchCompletion(roomCode: string): Promise<RoomState | null> {
  const found = await findMatchByCode(roomCode);
  if (!found) return null;

  matchManager.stopTimer(found.match.roomCode);
  await updateMatchFields(found.match.id, {
    status: 'COMPLETED',
    endedAt: new Date(),
  });

  const participants = await getMatchParticipants(found.match.id);
  const { playerAStrokes, playerBStrokes } = matchManager.getAllStrokes(found.match.roomCode);

  const playerA = participants.find((p) => p.playerSlot === 'PLAYER_A');
  const playerB = participants.find((p) => p.playerSlot === 'PLAYER_B');

  await Promise.all([
    playerA ? upsertDrawing(found.match.id, playerA.userId, playerAStrokes) : Promise.resolve(),
    playerB ? upsertDrawing(found.match.id, playerB.userId, playerBStrokes) : Promise.resolve(),
  ]);

  ioInstance?.to(getRoomChannel(found.match.roomCode)).emit(SOCKET_EVENTS.MATCH_STATUS, {
    roomCode: found.match.roomCode,
    status: 'COMPLETED',
  });

  await cacheService.invalidate(MATCH_HISTORY_CACHE_KEY);

  return emitRoomState(found.match.roomCode);
}

function createTimerCallbacks(roomCode: string) {
  return {
    onTick: (remainingSeconds: number) => {
      ioInstance?.to(getRoomChannel(roomCode)).emit(SOCKET_EVENTS.MATCH_TIMER, {
        roomCode: roomCode.toUpperCase(),
        remainingSeconds,
      });
    },
    onComplete: () => {
      void finalizeMatchCompletion(roomCode);
    },
  };
}

export async function startMatch(roomCode: string, hostId: string): Promise<RoomState> {
  const { matchWithHost, participants } = await requireMatch(roomCode);
  assertIsHost(matchWithHost, hostId);

  if (matchWithHost.match.status !== 'READY' || participants.length < 2) {
    throw new AppError(409, 'NOT_READY', 'Both players must join before starting the match');
  }
  if (!matchWithHost.match.referenceImage) {
    throw new AppError(
      409,
      'REFERENCE_IMAGE_REQUIRED',
      'Please upload a reference image before starting',
    );
  }

  const startedAt = new Date();
  await updateMatchFields(matchWithHost.match.id, {
    status: 'RUNNING',
    startedAt,
    endedAt: null,
  });

  const { onTick, onComplete } = createTimerCallbacks(matchWithHost.match.roomCode);
  matchManager.startTimer(
    matchWithHost.match.roomCode,
    matchWithHost.match.duration,
    onTick,
    onComplete,
  );

  ioInstance?.to(getRoomChannel(roomCode)).emit(SOCKET_EVENTS.MATCH_STATUS, {
    roomCode: matchWithHost.match.roomCode,
    status: 'RUNNING',
  });

  const updated = await emitRoomState(matchWithHost.match.roomCode);
  if (!updated) throw new AppError(404, 'ROOM_NOT_FOUND', 'Room not found');
  return updated;
}

export async function pauseMatch(roomCode: string, hostId: string): Promise<RoomState> {
  const { matchWithHost } = await requireMatch(roomCode);
  assertIsHost(matchWithHost, hostId);

  if (matchWithHost.match.status !== 'RUNNING') {
    throw new AppError(409, 'INVALID_STATE', 'Only a running match can be paused');
  }

  matchManager.pauseTimer(matchWithHost.match.roomCode);
  await updateMatchFields(matchWithHost.match.id, { status: 'PAUSED' });

  ioInstance?.to(getRoomChannel(roomCode)).emit(SOCKET_EVENTS.MATCH_STATUS, {
    roomCode: matchWithHost.match.roomCode,
    status: 'PAUSED',
  });

  const updated = await emitRoomState(matchWithHost.match.roomCode);
  if (!updated) throw new AppError(404, 'ROOM_NOT_FOUND', 'Room not found');
  return updated;
}

export async function resumeMatch(roomCode: string, hostId: string): Promise<RoomState> {
  const { matchWithHost } = await requireMatch(roomCode);
  assertIsHost(matchWithHost, hostId);

  if (matchWithHost.match.status !== 'PAUSED') {
    throw new AppError(409, 'INVALID_STATE', 'Only a paused match can be resumed');
  }

  await updateMatchFields(matchWithHost.match.id, { status: 'RUNNING' });
  const { onTick, onComplete } = createTimerCallbacks(matchWithHost.match.roomCode);
  matchManager.resumeTimer(matchWithHost.match.roomCode, onTick, onComplete);

  ioInstance?.to(getRoomChannel(roomCode)).emit(SOCKET_EVENTS.MATCH_STATUS, {
    roomCode: matchWithHost.match.roomCode,
    status: 'RUNNING',
  });

  const updated = await emitRoomState(matchWithHost.match.roomCode);
  if (!updated) throw new AppError(404, 'ROOM_NOT_FOUND', 'Room not found');
  return updated;
}

export async function endMatch(roomCode: string, hostId: string): Promise<RoomState> {
  const { matchWithHost } = await requireMatch(roomCode);
  assertIsHost(matchWithHost, hostId);

  if (matchWithHost.match.status !== 'RUNNING' && matchWithHost.match.status !== 'PAUSED') {
    throw new AppError(409, 'INVALID_STATE', 'Match is not active');
  }

  const updated = await finalizeMatchCompletion(matchWithHost.match.roomCode);
  if (!updated) throw new AppError(404, 'ROOM_NOT_FOUND', 'Room not found');
  return updated;
}

export async function openVoting(roomCode: string, hostId: string): Promise<RoomState> {
  const { matchWithHost } = await requireMatch(roomCode);
  assertIsHost(matchWithHost, hostId);

  if (matchWithHost.match.status !== 'COMPLETED') {
    throw new AppError(409, 'INVALID_STATE', 'Voting can only be opened after the match completes');
  }

  await updateMatchFields(matchWithHost.match.id, { votingStatus: 'OPEN' });
  ioInstance?.to(getRoomChannel(roomCode)).emit(SOCKET_EVENTS.VOTING_UPDATED, {
    roomCode: matchWithHost.match.roomCode,
    votingStatus: 'OPEN',
  });

  const updated = await emitRoomState(matchWithHost.match.roomCode);
  if (!updated) throw new AppError(404, 'ROOM_NOT_FOUND', 'Room not found');
  return updated;
}

export async function closeVoting(roomCode: string, hostId: string): Promise<RoomState> {
  const { matchWithHost } = await requireMatch(roomCode);
  assertIsHost(matchWithHost, hostId);

  if (matchWithHost.match.status !== 'COMPLETED') {
    throw new AppError(409, 'INVALID_STATE', 'Match is not completed');
  }

  await updateMatchFields(matchWithHost.match.id, { votingStatus: 'FINALIZED' });
  ioInstance?.to(getRoomChannel(roomCode)).emit(SOCKET_EVENTS.VOTING_UPDATED, {
    roomCode: matchWithHost.match.roomCode,
    votingStatus: 'FINALIZED',
  });

  const updated = await emitRoomState(matchWithHost.match.roomCode);
  if (!updated) throw new AppError(404, 'ROOM_NOT_FOUND', 'Room not found');
  return updated;
}

export async function submitVote(
  roomCode: string,
  voterId: string,
  votedForId: string,
  voteType: VoteType,
): Promise<MatchResultsSummary> {
  const { matchWithHost, participants } = await requireMatch(roomCode);
  const { match } = matchWithHost;

  if (match.status !== 'COMPLETED') {
    throw new AppError(
      409,
      'MATCH_NOT_COMPLETED',
      'Voting is only available after match completion',
    );
  }
  if (match.votingStatus !== 'OPEN') {
    throw new AppError(409, 'VOTING_CLOSED', 'Voting is currently closed');
  }

  const isHost = match.hostId === voterId;
  const isParticipant = participants.some((p) => p.userId === voterId);
  if (!isHost && !isParticipant) {
    throw new AppError(403, 'FORBIDDEN', 'Only match participants or the host can vote');
  }

  if (voterId === votedForId) {
    throw new AppError(400, 'SELF_VOTE_FORBIDDEN', 'Players cannot vote for themselves');
  }

  const targetParticipant = participants.find((p) => p.userId === votedForId);
  if (!targetParticipant) {
    throw new AppError(400, 'INVALID_VOTE_TARGET', 'Votes must target a competitor in this match');
  }

  const existingVote = await findVoteByVoter(match.id, voterId);
  if (existingVote) {
    throw new AppError(409, 'DUPLICATE_VOTE', 'You have already voted in this match');
  }

  await insertVote(match.id, voterId, votedForId, voteType);
  await cacheService.invalidate(MATCH_HISTORY_CACHE_KEY);

  ioInstance?.to(getRoomChannel(roomCode)).emit(SOCKET_EVENTS.VOTING_UPDATED, {
    roomCode: match.roomCode,
    votingStatus: match.votingStatus,
  });

  return getMatchResults(roomCode, voterId);
}

export async function getMatchResults(
  roomCode: string,
  requesterId: string,
): Promise<MatchResultsSummary> {
  const { matchWithHost, participants } = await requireMatch(roomCode);
  const { match } = matchWithHost;

  const isHost = match.hostId === requesterId;
  const isParticipant = participants.some((p) => p.userId === requesterId);
  if (!isHost && !isParticipant) {
    throw new AppError(403, 'FORBIDDEN', 'You are not a member of this room');
  }

  const [savedDrawings, matchVotes, aiRows] = await Promise.all([
    getDrawingsByMatchId(match.id),
    getVotesByMatchId(match.id),
    getAiEvaluationsByMatchId(match.id),
  ]);

  const runtimeStrokes = matchManager.getAllStrokes(match.roomCode);

  const buildPlayerResult = (slot: PlayerSlot) => {
    const participant = participants.find((p) => p.playerSlot === slot);
    if (!participant) return null;

    const upvotes = matchVotes.filter(
      (v) => v.votedForId === participant.userId && v.voteType === 'UPVOTE',
    ).length;
    const downvotes = matchVotes.filter(
      (v) => v.votedForId === participant.userId && v.voteType === 'DOWNVOTE',
    ).length;

    const persisted = savedDrawings.find((d) => d.userId === participant.userId)?.strokes;
    const fallback =
      slot === 'PLAYER_A' ? runtimeStrokes.playerAStrokes : runtimeStrokes.playerBStrokes;

    return {
      userId: participant.userId,
      username: participant.username,
      playerSlot: slot,
      upvotes,
      downvotes,
      score: upvotes - downvotes,
      strokes: persisted && persisted.length > 0 ? persisted : fallback,
    };
  };

  const playerA = buildPlayerResult('PLAYER_A');
  const playerB = buildPlayerResult('PLAYER_B');

  let winnerSlot: PlayerSlot | 'TIE' | null = null;
  if (match.status === 'COMPLETED' && playerA && playerB) {
    if (playerA.score > playerB.score) winnerSlot = 'PLAYER_A';
    else if (playerB.score > playerA.score) winnerSlot = 'PLAYER_B';
    else winnerSlot = 'TIE';
  }

  const mapAi = (slot: PlayerSlot) => {
    const row = aiRows.find((r) => r.playerSlot === slot);
    if (!row) return null;
    return {
      playerSlot: row.playerSlot,
      similarityScore: row.similarityScore,
      completenessScore: row.completenessScore,
      creativityScore: row.creativityScore,
      overallScore: row.overallScore,
      explanation: row.explanation,
      modelName: row.modelName,
      evaluatedAt: row.createdAt.toISOString(),
    };
  };

  const aiJob = getAiJobState(match.roomCode);
  const aiA = mapAi('PLAYER_A');
  const aiB = mapAi('PLAYER_B');
  const aiStatus = aiA || aiB ? 'COMPLETED' : aiJob.status;

  return {
    roomCode: match.roomCode,
    status: match.status,
    votingStatus: match.votingStatus,
    playerA,
    playerB,
    winnerSlot,
    aiJudge: {
      status: aiStatus,
      modelName: aiA?.modelName ?? aiB?.modelName ?? aiJob.modelName,
      error: aiJob.error,
      playerA: aiA,
      playerB: aiB,
    },
  };
}

export async function getCachedMatchHistory(ttlSeconds?: number) {
  return cacheService.getOrSet<MatchHistoryEntry[]>(
    MATCH_HISTORY_CACHE_KEY,
    async () => {
      const completed = await getCompletedMatchesHistory(10);
      const entries: MatchHistoryEntry[] = [];

      for (const row of completed) {
        const [participants, matchVotes] = await Promise.all([
          getMatchParticipants(row.match.id),
          getVotesByMatchId(row.match.id),
        ]);
        const pa = participants.find((p) => p.playerSlot === 'PLAYER_A') ?? null;
        const pb = participants.find((p) => p.playerSlot === 'PLAYER_B') ?? null;

        let winnerSlot: PlayerSlot | 'TIE' | null = null;
        if (pa && pb) {
          const scoreFor = (uid: string) =>
            matchVotes.reduce((acc, v) => {
              if (v.votedForId !== uid) return acc;
              return acc + (v.voteType === 'UPVOTE' ? 1 : -1);
            }, 0);
          const sa = scoreFor(pa.userId);
          const sb = scoreFor(pb.userId);
          winnerSlot = sa > sb ? 'PLAYER_A' : sb > sa ? 'PLAYER_B' : 'TIE';
        }

        entries.push({
          roomCode: row.match.roomCode,
          hostUsername: row.hostUsername,
          duration: row.match.duration,
          endedAt: row.match.endedAt ? row.match.endedAt.toISOString() : null,
          playerAUsername: pa?.username ?? null,
          playerBUsername: pb?.username ?? null,
          winnerSlot,
        });
      }

      return entries;
    },
    ttlSeconds ?? env.CACHE_MATCH_HISTORY_TTL_SECONDS,
  );
}
