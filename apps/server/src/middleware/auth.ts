import type { NextFunction, Request, Response } from 'express';
import type { UserRole } from '@drawduel/shared';
import { getAuthenticatedUser } from '../auth/authService.js';
import { env } from '../config/env.js';
import { parseCookies } from '../utils/cookies.js';
import { AppError } from '../utils/errors.js';

export async function requireAuth(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const cookies = parseCookies(req.headers.cookie);
    const rawToken = cookies[env.SESSION_COOKIE_NAME];

    if (!rawToken) {
      next(new AppError(401, 'UNAUTHORIZED', 'Authentication required'));
      return;
    }

    const auth = await getAuthenticatedUser(rawToken);
    if (!auth) {
      next(new AppError(401, 'SESSION_INVALID', 'Session is invalid or has expired'));
      return;
    }

    req.user = auth.user;
    req.sessionId = auth.sessionId;
    next();
  } catch (error) {
    next(error);
  }
}

export function isGuestUser(user: { isGuest?: boolean; email: string }): boolean {
  return user.isGuest === true || user.email.endsWith('@guest.drawduel.local');
}

export function requireNonGuest(req: Request, _res: Response, next: NextFunction): void {
  if (!req.user) {
    next(new AppError(401, 'UNAUTHORIZED', 'Authentication required'));
    return;
  }

  if (isGuestUser(req.user)) {
    next(
      new AppError(
        403,
        'GOOGLE_SIGNIN_REQUIRED',
        'Only signed-in Google users can perform this action',
      ),
    );
    return;
  }

  next();
}

export function requireRole(...allowedRoles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new AppError(401, 'UNAUTHORIZED', 'Authentication required'));
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      next(new AppError(403, 'FORBIDDEN', 'You do not have permission to access this resource'));
      return;
    }

    next();
  };
}
