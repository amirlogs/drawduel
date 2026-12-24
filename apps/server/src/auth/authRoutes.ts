import { randomBytes } from 'node:crypto';
import { Router } from 'express';
import { GuestPlaySchema, GoogleAuthSchema } from '@drawduel/shared';
import { env } from '../config/env.js';
import { requireAuth } from '../middleware/auth.js';
import { csrfProtection } from '../middleware/csrf.js';
import { createLoginRateLimiter } from '../middleware/rateLimit.js';
import { validateBody } from '../middleware/validate.js';
import { joinRoom } from '../rooms/roomService.js';
import { getCsrfCookieOptions, getSessionCookieOptions, parseCookies } from '../utils/cookies.js';
import { AppError } from '../utils/errors.js';
import {
  authenticateWithGoogle,
  createGuestPlayerSession,
  getAuthenticatedUser,
  logoutSession,
} from './authService.js';

export const authRouter = Router();
const authRateLimiter = createLoginRateLimiter();

authRouter.get('/csrf', (req, res) => {
  const cookies = parseCookies(req.headers.cookie);
  const existingToken = cookies[env.CSRF_COOKIE_NAME];
  const csrfToken = existingToken || randomBytes(32).toString('hex');

  res.cookie(env.CSRF_COOKIE_NAME, csrfToken, getCsrfCookieOptions());
  res.json({ data: { csrfToken } });
});

authRouter.post(
  '/google',
  csrfProtection,
  authRateLimiter,
  validateBody(GoogleAuthSchema),
  async (req, res, next) => {
    try {
      const cookies = parseCookies(req.headers.cookie);
      const previousToken = cookies[env.SESSION_COOKIE_NAME];

      const result = await authenticateWithGoogle(req.body.credential);
      if (previousToken) {
        await logoutSession(previousToken);
      }

      res.cookie(
        env.SESSION_COOKIE_NAME,
        result.rawToken,
        getSessionCookieOptions(result.expiresAt),
      );
      res.json({ data: { user: result.user } });
    } catch (error) {
      next(error);
    }
  },
);

authRouter.post('/logout', csrfProtection, async (req, res, next) => {
  try {
    const cookies = parseCookies(req.headers.cookie);
    const rawToken = cookies[env.SESSION_COOKIE_NAME];
    await logoutSession(rawToken);

    res.clearCookie(env.SESSION_COOKIE_NAME, getSessionCookieOptions());
    res.json({ data: { message: 'Logged out successfully' } });
  } catch (error) {
    next(error);
  }
});

authRouter.get('/me', requireAuth, (req, res) => {
  res.json({ data: { user: req.user } });
});

authRouter.post(
  '/guest',
  csrfProtection,
  authRateLimiter,
  validateBody(GuestPlaySchema),
  async (req, res, next) => {
    try {
      const cookies = parseCookies(req.headers.cookie);
      const previousToken = cookies[env.SESSION_COOKIE_NAME];
      if (previousToken) {
        const existingAuth = await getAuthenticatedUser(previousToken);
        if (
          existingAuth &&
          existingAuth.user.isGuest !== true &&
          !existingAuth.user.email.endsWith('@guest.drawduel.local')
        ) {
          throw new AppError(
            403,
            'ALREADY_AUTHENTICATED',
            'Signed-in users cannot start a guest session. Sign out first.',
          );
        }
      }

      const result = await createGuestPlayerSession(req.body);
      let room = null;
      if (req.body.roomCode) {
        room = await joinRoom(req.body.roomCode, result.user.id);
      }

      if (previousToken) {
        await logoutSession(previousToken);
      }

      res.cookie(
        env.SESSION_COOKIE_NAME,
        result.rawToken,
        getSessionCookieOptions(result.expiresAt),
      );
      res.status(201).json({ data: { user: result.user, room } });
    } catch (error) {
      next(error);
    }
  },
);
