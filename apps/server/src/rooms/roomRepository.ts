import { randomBytes } from 'node:crypto';
import { and, asc, desc, eq } from 'drizzle-orm';
import type {
  MatchStatus,
  PlayerSlot,
  StoredStroke,
  VoteType,
  VotingStatus,
} from '@drawduel/shared';
import { db } from '../db/index.js';
import { aiEvaluations, drawings, matchParticipants, matches, users, votes } from '../db/schema.js';

export type MatchRecord = typeof matches.$inferSelect;
export type MatchParticipantRecord = typeof matchParticipants.$inferSelect;
export type VoteRecord = typeof votes.$inferSelect;

export interface MatchParticipantWithUser {
  id: string;
  matchId: string;
  userId: string;
  username: string;
  playerSlot: PlayerSlot;
  joinedAt: Date;
}

export interface MatchWithHost {
  match: MatchRecord;
  hostUsername: string;
}

const ROOM_CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateCandidateRoomCode(length = 6): string {
  const bytes = randomBytes(length);
  let code = '';
  for (let i = 0; i < length; i += 1) {
    const byte = bytes[i] ?? 0;
    code += ROOM_CODE_CHARS[byte % ROOM_CODE_CHARS.length];
  }
  return code;
}

export async function findMatchByCode(roomCode: string): Promise<MatchWithHost | null> {
  const rows = await db
    .select({
      match: matches,
      hostUsername: users.username,
    })
    .from(matches)
    .innerJoin(users, eq(matches.hostId, users.id))
    .where(eq(matches.roomCode, roomCode.toUpperCase()))
    .limit(1);

  return rows[0] ?? null;
}

export async function createMatchRoom(hostId: string, duration: number): Promise<MatchRecord> {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const roomCode = generateCandidateRoomCode(6);
    const existing = await findMatchByCode(roomCode);
    if (existing) {
      continue;
    }

    const [created] = await db
      .insert(matches)
      .values({
        roomCode,
        hostId,
        duration,
        status: 'WAITING',
        votingStatus: 'CLOSED',
      })
      .returning();

    if (created) {
      return created;
    }
  }

  throw new Error('Failed to generate a unique room code');
}

export async function getMatchParticipants(matchId: string): Promise<MatchParticipantWithUser[]> {
  return db
    .select({
      id: matchParticipants.id,
      matchId: matchParticipants.matchId,
      userId: matchParticipants.userId,
      username: users.username,
      playerSlot: matchParticipants.playerSlot,
      joinedAt: matchParticipants.joinedAt,
    })
    .from(matchParticipants)
    .innerJoin(users, eq(matchParticipants.userId, users.id))
    .where(eq(matchParticipants.matchId, matchId))
    .orderBy(asc(matchParticipants.joinedAt));
}

export async function addMatchParticipant(
  matchId: string,
  userId: string,
  playerSlot: PlayerSlot,
): Promise<MatchParticipantRecord> {
  const [inserted] = await db
    .insert(matchParticipants)
    .values({
      matchId,
      userId,
      playerSlot,
    })
    .returning();

  if (!inserted) {
    throw new Error('Failed to add match participant');
  }
  return inserted;
}

export async function removeMatchParticipant(matchId: string, userId: string): Promise<boolean> {
  const deleted = await db
    .delete(matchParticipants)
    .where(and(eq(matchParticipants.matchId, matchId), eq(matchParticipants.userId, userId)))
    .returning({ id: matchParticipants.id });

  return deleted.length > 0;
}

export async function deleteMatchById(matchId: string): Promise<void> {
  await db.delete(matches).where(eq(matches.id, matchId));
}

export async function updateMatchFields(
  matchId: string,
  patch: Partial<{
    status: MatchStatus;
    votingStatus: VotingStatus;
    referenceImage: string | null;
    duration: number;
    startedAt: Date | null;
    endedAt: Date | null;
  }>,
): Promise<MatchRecord> {
  const [updated] = await db.update(matches).set(patch).where(eq(matches.id, matchId)).returning();

  if (!updated) {
    throw new Error('Match not found for update');
  }
  return updated;
}

export async function upsertDrawing(
  matchId: string,
  userId: string,
  strokes: StoredStroke[],
): Promise<void> {
  const now = new Date();
  await db
    .insert(drawings)
    .values({
      matchId,
      userId,
      drawingData: strokes,
      createdAt: now,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: [drawings.matchId, drawings.userId],
      set: {
        drawingData: strokes,
        updatedAt: now,
      },
    });
}

export async function getDrawingsByMatchId(
  matchId: string,
): Promise<Array<{ userId: string; strokes: StoredStroke[] }>> {
  const rows = await db.select().from(drawings).where(eq(drawings.matchId, matchId));
  return rows.map((row) => ({
    userId: row.userId,
    strokes: Array.isArray(row.drawingData) ? (row.drawingData as StoredStroke[]) : [],
  }));
}

export async function findVoteByVoter(
  matchId: string,
  voterId: string,
): Promise<VoteRecord | null> {
  const [vote] = await db
    .select()
    .from(votes)
    .where(and(eq(votes.matchId, matchId), eq(votes.voterId, voterId)))
    .limit(1);
  return vote ?? null;
}

export async function insertVote(
  matchId: string,
  voterId: string,
  votedForId: string,
  voteType: VoteType,
): Promise<VoteRecord> {
  const [created] = await db
    .insert(votes)
    .values({
      matchId,
      voterId,
      votedForId,
      voteType,
    })
    .returning();

  if (!created) {
    throw new Error('Failed to record vote');
  }
  return created;
}

export async function getVotesByMatchId(matchId: string): Promise<VoteRecord[]> {
  return db.select().from(votes).where(eq(votes.matchId, matchId));
}

export type AiEvaluationRecord = typeof aiEvaluations.$inferSelect;

export async function upsertAiEvaluation(input: {
  matchId: string;
  userId: string;
  playerSlot: PlayerSlot;
  similarityScore: number;
  completenessScore: number;
  creativityScore: number;
  overallScore: number;
  explanation: string;
  modelName: string;
}): Promise<void> {
  await db
    .insert(aiEvaluations)
    .values(input)
    .onConflictDoUpdate({
      target: [aiEvaluations.matchId, aiEvaluations.userId],
      set: {
        similarityScore: input.similarityScore,
        completenessScore: input.completenessScore,
        creativityScore: input.creativityScore,
        overallScore: input.overallScore,
        explanation: input.explanation,
        modelName: input.modelName,
        createdAt: new Date(),
      },
    });
}

export async function getAiEvaluationsByMatchId(matchId: string): Promise<AiEvaluationRecord[]> {
  return db.select().from(aiEvaluations).where(eq(aiEvaluations.matchId, matchId));
}

export async function getCompletedMatchesHistory(limit = 10) {
  return db
    .select({
      match: matches,
      hostUsername: users.username,
    })
    .from(matches)
    .innerJoin(users, eq(matches.hostId, users.id))
    .where(eq(matches.status, 'COMPLETED'))
    .orderBy(desc(matches.endedAt), desc(matches.createdAt))
    .limit(limit);
}
