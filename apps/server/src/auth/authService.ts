import { randomBytes, randomUUID } from 'node:crypto';
import { OAuth2Client } from 'google-auth-library';
import type { GuestPlayInput, PublicUser } from '@drawduel/shared';
import { env } from '../config/env.js';
import {
  createSession,
  deleteSessionByToken,
  findSessionWithUser,
} from '../sessions/sessionRepository.js';
import {
  createUser,
  findUserByEmail,
  findUserByGoogleSub,
  findUserByUsername,
  linkGoogleSub,
  toPublicUser,
} from '../users/userRepository.js';
import { AppError } from '../utils/errors.js';

export interface AuthSessionResult {
  user: PublicUser;
  rawToken: string;
  expiresAt: Date;
}

const VALID_GOOGLE_ISSUERS = new Set(['accounts.google.com', 'https://accounts.google.com']);
const oauthClient = new OAuth2Client();

export interface VerifiedGoogleIdentity {
  sub: string;
  email: string;
  name?: string;
}

export async function verifyGoogleIdToken(credential: string): Promise<VerifiedGoogleIdentity> {
  if (!env.GOOGLE_CLIENT_ID) {
    throw new AppError(
      503,
      'GOOGLE_AUTH_NOT_CONFIGURED',
      'Google Sign-In is not configured on the server',
    );
  }

  let payload;
  try {
    const ticket = await oauthClient.verifyIdToken({
      idToken: credential,
      audience: env.GOOGLE_CLIENT_ID,
    });
    payload = ticket.getPayload();
  } catch (err) {
    console.warn('[Google Auth] verifyIdToken failed:', err instanceof Error ? err.message : err);
    throw new AppError(401, 'INVALID_GOOGLE_TOKEN', 'Invalid or expired Google ID token');
  }

  if (!payload || !payload.sub || !payload.email) {
    throw new AppError(401, 'INVALID_GOOGLE_TOKEN', 'Google token is missing required claims');
  }

  if (!payload.iss || !VALID_GOOGLE_ISSUERS.has(payload.iss)) {
    throw new AppError(401, 'INVALID_GOOGLE_ISSUER', 'Untrusted Google token issuer');
  }

  if (payload.aud !== env.GOOGLE_CLIENT_ID) {
    throw new AppError(401, 'INVALID_GOOGLE_AUDIENCE', 'Google token audience mismatch');
  }

  if (payload.email_verified !== true) {
    throw new AppError(
      403,
      'EMAIL_NOT_VERIFIED',
      'Your Google account email must be verified to sign in',
    );
  }

  return {
    sub: payload.sub,
    email: payload.email.toLowerCase(),
    ...(payload.name ? { name: payload.name } : {}),
  };
}

async function generateUniqueUsername(rawName: string | undefined, email: string): Promise<string> {
  const baseSource = rawName || email.split('@')[0] || 'player';
  const sanitized = baseSource
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .replace(/_+/g, '_')
    .slice(0, 24);
  const base = sanitized.length >= 3 ? sanitized : `player_${sanitized}`;

  const existing = await findUserByUsername(base);
  if (!existing) {
    return base;
  }

  for (let i = 0; i < 5; i += 1) {
    const candidate = `${base.slice(0, 25)}_${randomBytes(3).toString('hex')}`;
    if (!(await findUserByUsername(candidate))) {
      return candidate;
    }
  }

  return `player_${randomBytes(5).toString('hex')}`;
}

export async function authenticateWithGoogle(credential: string): Promise<AuthSessionResult> {
  const identity = await verifyGoogleIdToken(credential);

  let user = await findUserByGoogleSub(identity.sub);

  if (!user) {
    const existingByEmail = await findUserByEmail(identity.email);
    if (existingByEmail) {
      if (existingByEmail.googleSub && existingByEmail.googleSub !== identity.sub) {
        throw new AppError(
          409,
          'GOOGLE_ACCOUNT_CONFLICT',
          'This email is already linked to a different Google account',
        );
      }
      // Preserve existing user's role (including HOST) when linking Google identity
      user = await linkGoogleSub(existingByEmail.id, identity.sub);
    } else {
      const username = await generateUniqueUsername(identity.name, identity.email);
      try {
        user = await createUser({
          username,
          email: identity.email,
          googleSub: identity.sub,
          passwordHash: null,
          role: 'PLAYER',
        });
      } catch {
        // Handle concurrent Google login race condition by re-fetching existing record
        user = (await findUserByGoogleSub(identity.sub)) ?? (await findUserByEmail(identity.email));
        if (!user) {
          throw new AppError(500, 'USER_CREATE_FAILED', 'Failed to create or load user');
        }
      }
    }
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

export async function createGuestPlayerSession(input: GuestPlayInput): Promise<AuthSessionResult> {
  const baseName = input.displayName.replace(/\s+/g, '_').slice(0, 20) || 'Player';
  const suffix = randomBytes(3).toString('hex');
  const uniqueUsername = `${baseName}_${suffix}`.slice(0, 32);
  const guestEmail = `guest_${randomUUID()}@guest.drawduel.local`;

  const created = await createUser({
    username: uniqueUsername,
    email: guestEmail,
    googleSub: null,
    passwordHash: null,
    role: 'PLAYER',
  });

  const session = await createSession(created.id);

  return {
    user: toPublicUser(created),
    rawToken: session.rawToken,
    expiresAt: session.expiresAt,
  };
}
