import { eq } from 'drizzle-orm';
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
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
  };
}

export async function findUserById(id: string): Promise<UserRecord | null> {
  const [user] = await db.select().from(users).where(eq(users.id, id)).limit(1);
  return user ?? null;
}

export async function findUserByEmail(email: string): Promise<UserRecord | null> {
  const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);
  return user ?? null;
}

export async function findUserByUsername(username: string): Promise<UserRecord | null> {
  const [user] = await db.select().from(users).where(eq(users.username, username)).limit(1);
  return user ?? null;
}

export async function createUser(input: {
  username: string;
  email: string;
  passwordHash: string;
  role?: UserRole;
}): Promise<UserRecord> {
  const [created] = await db
    .insert(users)
    .values({
      username: input.username,
      email: input.email,
      passwordHash: input.passwordHash,
      role: input.role ?? 'PLAYER',
    })
    .returning();

  if (!created) {
    throw new Error('Failed to insert user record');
  }
  return created;
}
