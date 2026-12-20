import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';

export const protectedRouter = Router();

protectedRouter.get('/host', requireAuth, requireRole('HOST'), (req, res) => {
  res.json({
    data: {
      message: 'Host access granted',
      user: req.user,
    },
  });
});

protectedRouter.get('/player', requireAuth, requireRole('PLAYER'), (req, res) => {
  res.json({
    data: {
      message: 'Player access granted',
      user: req.user,
    },
  });
});
