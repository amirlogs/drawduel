import { createHash, randomBytes } from 'node:crypto';
import { eq, lt } from 'drizzle-orm';
import { env } from '../config/env.js';
import { db } from '../db/index.js';
import { sessions, users } from '../db/schema.js';
import type { UserRecord } from '../users/userRepository.js';

export interface SessionWithUser {
  sessionId: string;
  expiresAt: Date;
  user: UserRecord;
}

export function hashSessionToken(rawToken: string): string {
  return createHash('sha256').update(rawToken).digest('hex');
}

export async function createSession(
  userId: string,
  ttlHours: number = env.SESSION_TTL_HOURS,
): Promise<{ rawToken: string; sessionId: string; expiresAt: Date }> {
  const rawToken = randomBytes(32).toString('hex');
  const sessionId = hashSessionToken(rawToken);
  const expiresAt = new Date(Date.now() + ttlHours * 60 * 60 * 1000);

  await db.insert(sessions).values({
    id: sessionId,
    userId,
    expiresAt,
  });

  return { rawToken, sessionId, expiresAt };
}

export async function findSessionWithUser(rawToken: string): Promise<SessionWithUser | null> {
  const sessionId = hashSessionToken(rawToken);

  const rows = await db
    .select({
      sessionId: sessions.id,
      expiresAt: sessions.expiresAt,
      user: users,
    })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(eq(sessions.id, sessionId))
    .limit(1);

  const row = rows[0];
  if (!row) {
    return null;
  }

  if (row.expiresAt.getTime() <= Date.now()) {
    await deleteSessionById(row.sessionId);
    return null;
  }

  return row;
}

export async function deleteSessionById(sessionId: string): Promise<void> {
  await db.delete(sessions).where(eq(sessions.id, sessionId));
}

export async function deleteSessionByToken(rawToken: string): Promise<void> {
  const sessionId = hashSessionToken(rawToken);
  await deleteSessionById(sessionId);
}

export async function deleteExpiredSessions(): Promise<void> {
  await db.delete(sessions).where(lt(sessions.expiresAt, new Date()));
}
