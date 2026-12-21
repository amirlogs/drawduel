import { randomBytes } from 'node:crypto';
import { Router } from 'express';
import { GuestPlaySchema, LoginSchema, RegisterSchema } from '@drawduel/shared';
import { env } from '../config/env.js';
import { requireAuth } from '../middleware/auth.js';
import { csrfProtection } from '../middleware/csrf.js';
import { createLoginRateLimiter } from '../middleware/rateLimit.js';
import { validateBody } from '../middleware/validate.js';
import { joinRoom } from '../rooms/roomService.js';
import { getCsrfCookieOptions, getSessionCookieOptions, parseCookies } from '../utils/cookies.js';
import { createGuestPlayerSession, loginUser, logoutSession, registerUser } from './authService.js';

export const authRouter = Router();
const loginRateLimiter = createLoginRateLimiter();

authRouter.get('/csrf', (req, res) => {
  const cookies = parseCookies(req.headers.cookie);
  const existingToken = cookies[env.CSRF_COOKIE_NAME];
  const csrfToken = existingToken || randomBytes(32).toString('hex');

  res.cookie(env.CSRF_COOKIE_NAME, csrfToken, getCsrfCookieOptions());
  res.json({ data: { csrfToken } });
});

authRouter.post(
  '/register',
  csrfProtection,
  validateBody(RegisterSchema),
  async (req, res, next) => {
    try {
      const result = await registerUser(req.body);
      res.cookie(
        env.SESSION_COOKIE_NAME,
        result.rawToken,
        getSessionCookieOptions(result.expiresAt),
      );
      res.status(201).json({ data: { user: result.user } });
    } catch (error) {
      next(error);
    }
  },
);

authRouter.post(
  '/login',
  csrfProtection,
  loginRateLimiter,
  validateBody(LoginSchema),
  async (req, res, next) => {
    try {
      const result = await loginUser(req.body);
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

authRouter.post('/guest', csrfProtection, validateBody(GuestPlaySchema), async (req, res, next) => {
  try {
    const result = await createGuestPlayerSession(req.body);
    let room = null;
    if (req.body.roomCode) {
      room = await joinRoom(req.body.roomCode, result.user.id);
    }

    res.cookie(env.SESSION_COOKIE_NAME, result.rawToken, getSessionCookieOptions(result.expiresAt));
    res.status(201).json({ data: { user: result.user, room } });
  } catch (error) {
    next(error);
  }
});
