import type { LoginInput, PublicUser, RegisterInput } from '@drawduel/shared';
import {
  createSession,
  deleteSessionByToken,
  findSessionWithUser,
} from '../sessions/sessionRepository.js';
import {
  createUser,
  findUserByEmail,
  findUserByUsername,
  toPublicUser,
} from '../users/userRepository.js';
import { AppError } from '../utils/errors.js';
import { hashPassword, verifyPassword } from '../utils/password.js';

export interface AuthSessionResult {
  user: PublicUser;
  rawToken: string;
  expiresAt: Date;
}

export async function registerUser(input: RegisterInput): Promise<AuthSessionResult> {
  const existingEmail = await findUserByEmail(input.email);
  if (existingEmail) {
    throw new AppError(409, 'EMAIL_EXISTS', 'An account with this email already exists');
  }

  const existingUsername = await findUserByUsername(input.username);
  if (existingUsername) {
    throw new AppError(409, 'USERNAME_EXISTS', 'This username is already taken');
  }

  const passwordHash = await hashPassword(input.password);
  const created = await createUser({
    username: input.username,
    email: input.email,
    passwordHash,
    role: 'PLAYER',
  });

  const session = await createSession(created.id);

  return {
    user: toPublicUser(created),
    rawToken: session.rawToken,
    expiresAt: session.expiresAt,
  };
}

export async function loginUser(input: LoginInput): Promise<AuthSessionResult> {
  const user = await findUserByEmail(input.email);
  if (!user) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }

  const validPassword = await verifyPassword(input.password, user.passwordHash);
  if (!validPassword) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }

  const session = await createSession(user.id);

  return {
    user: toPublicUser(user),
    rawToken: session.rawToken,
    expiresAt: session.expiresAt,
  };
}

export async function logoutSession(rawToken: string | undefined): Promise<void> {
  if (rawToken) {
    await deleteSessionByToken(rawToken);
  }
}

export async function getAuthenticatedUser(rawToken: string): Promise<{
  user: PublicUser;
  sessionId: string;
} | null> {
  const session = await findSessionWithUser(rawToken);
  if (!session) {
    return null;
  }

  return {
    user: toPublicUser(session.user),
    sessionId: session.sessionId,
  };
}
