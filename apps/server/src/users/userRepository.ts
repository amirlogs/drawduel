import { eq, sql } from 'drizzle-orm';
import type { PublicUser, UserRole } from '@drawduel/shared';
import { db } from '../db/index.js';
import { users } from '../db/schema.js';

export type UserRecord = typeof users.$inferSelect;

export function toPublicUser(user: UserRecord): PublicUser {
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    role: user.role,
    isGuest: !user.googleSub && user.email.endsWith('@guest.drawduel.local'),
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
  };
}

export async function findUserById(id: string): Promise<UserRecord | null> {
  const [user] = await db.select().from(users).where(eq(users.id, id)).limit(1);
  return user ?? null;
}

export async function findUserByEmail(email: string): Promise<UserRecord | null> {
  const normalized = email.trim().toLowerCase();
  const [user] = await db
    .select()
    .from(users)
    .where(sql`lower(${users.email}) = ${normalized}`)
    .limit(1);
  return user ?? null;
}

export async function findUserByGoogleSub(googleSub: string): Promise<UserRecord | null> {
  const [user] = await db.select().from(users).where(eq(users.googleSub, googleSub)).limit(1);
  return user ?? null;
}

export async function findUserByUsername(username: string): Promise<UserRecord | null> {
  const [user] = await db.select().from(users).where(eq(users.username, username)).limit(1);
  return user ?? null;
}

export async function linkGoogleSub(userId: string, googleSub: string): Promise<UserRecord> {
  const [updated] = await db
    .update(users)
    .set({ googleSub, updatedAt: new Date() })
    .where(eq(users.id, userId))
    .returning();

  if (!updated) {
    throw new Error('Failed to link Google subject to user');
  }
  return updated;
}

export async function createUser(input: {
  username: string;
  email: string;
  googleSub?: string | null;
  passwordHash?: string | null;
  role?: UserRole;
}): Promise<UserRecord> {
  const [created] = await db
    .insert(users)
    .values({
      username: input.username,
      email: input.email,
      googleSub: input.googleSub ?? null,
      passwordHash: input.passwordHash ?? null,
      role: input.role ?? 'PLAYER',
    })
    .returning();

  if (!created) {
    throw new Error('Failed to insert user record');
  }
  return created;
}
