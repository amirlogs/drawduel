import express, { Router } from 'express';
import {
  CastVoteSchema,
  CreateRoomSchema,
  RoomCodeSchema,
  UpdateDurationSchema,
  UploadReferenceImageSchema,
} from '@drawduel/shared';
import { triggerAiEvaluation } from '../ai/aiJudgeService.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { csrfProtection } from '../middleware/csrf.js';
import { validateBody } from '../middleware/validate.js';
import { AppError } from '../utils/errors.js';
import {
  closeRoom,
  closeVoting,
  createRoom,
  endMatch,
  getMatchResults,
  getRoomStateForUser,
  joinRoom,
  openVoting,
  pauseMatch,
  removePlayerFromRoom,
  resumeMatch,
  setReferenceImage,
  startMatch,
  submitVote,
  updateRoomDuration,
} from './roomService.js';

export const roomRouter = Router();

function parseRoomCodeParam(rawCode: string | string[] | undefined): string {
  const value = Array.isArray(rawCode) ? rawCode[0] : rawCode;
  const parsed = RoomCodeSchema.safeParse(value);
  if (!parsed.success) {
    throw new AppError(400, 'INVALID_ROOM_CODE', 'Invalid room code format');
  }
  return parsed.data;
}

roomRouter.post(
  '/',
  requireAuth,
  requireRole('HOST'),
  csrfProtection,
  validateBody(CreateRoomSchema),
  async (req, res, next) => {
    try {
      const room = await createRoom(req.user!.id, req.body.duration);
      res.status(201).json({ data: { room } });
    } catch (error) {
      next(error);
    }
  },
);

roomRouter.get('/:roomCode', requireAuth, async (req, res, next) => {
  try {
    const roomCode = parseRoomCodeParam(req.params.roomCode);
    const room = await getRoomStateForUser(roomCode, req.user!.id);
    res.json({ data: { room } });
  } catch (error) {
    next(error);
  }
});

roomRouter.post(
  '/:roomCode/join',
  requireAuth,
  requireRole('PLAYER'),
  csrfProtection,
  async (req, res, next) => {
    try {
      const roomCode = parseRoomCodeParam(req.params.roomCode);
      const room = await joinRoom(roomCode, req.user!.id);
      res.json({ data: { room } });
    } catch (error) {
      next(error);
    }
  },
);

roomRouter.delete(
  '/:roomCode/players/:userId',
  requireAuth,
  requireRole('HOST'),
  csrfProtection,
  async (req, res, next) => {
    try {
      const roomCode = parseRoomCodeParam(req.params.roomCode);
      const targetUserId = Array.isArray(req.params.userId)
        ? req.params.userId[0]
        : req.params.userId;
      if (!targetUserId) {
        throw new AppError(400, 'INVALID_USER_ID', 'Target user ID is required');
      }
      const room = await removePlayerFromRoom(roomCode, req.user!.id, targetUserId);
      res.json({ data: { room } });
    } catch (error) {
      next(error);
    }
  },
);

roomRouter.delete(
  '/:roomCode',
  requireAuth,
  requireRole('HOST'),
  csrfProtection,
  async (req, res, next) => {
    try {
      const roomCode = parseRoomCodeParam(req.params.roomCode);
      await closeRoom(roomCode, req.user!.id);
      res.json({ data: { message: 'Room closed successfully' } });
    } catch (error) {
      next(error);
    }
  },
);

roomRouter.post(
  '/:roomCode/reference-image',
  requireAuth,
  requireRole('HOST'),
  csrfProtection,
  express.json({ limit: '4mb' }),
  validateBody(UploadReferenceImageSchema),
  async (req, res, next) => {
    try {
      const roomCode = parseRoomCodeParam(req.params.roomCode);
      const room = await setReferenceImage(roomCode, req.user!.id, req.body.dataUrl);
      res.json({ data: { room } });
    } catch (error) {
      next(error);
    }
  },
);

roomRouter.patch(
  '/:roomCode/duration',
  requireAuth,
  requireRole('HOST'),
  csrfProtection,
  validateBody(UpdateDurationSchema),
  async (req, res, next) => {
    try {
      const roomCode = parseRoomCodeParam(req.params.roomCode);
      const room = await updateRoomDuration(roomCode, req.user!.id, req.body.duration);
      res.json({ data: { room } });
    } catch (error) {
      next(error);
    }
  },
);

roomRouter.post(
  '/:roomCode/start',
  requireAuth,
  requireRole('HOST'),
  csrfProtection,
  async (req, res, next) => {
    try {
      const roomCode = parseRoomCodeParam(req.params.roomCode);
      const room = await startMatch(roomCode, req.user!.id);
      res.json({ data: { room } });
    } catch (error) {
      next(error);
    }
  },
);

roomRouter.post(
  '/:roomCode/pause',
  requireAuth,
  requireRole('HOST'),
  csrfProtection,
  async (req, res, next) => {
    try {
      const roomCode = parseRoomCodeParam(req.params.roomCode);
      const room = await pauseMatch(roomCode, req.user!.id);
      res.json({ data: { room } });
    } catch (error) {
      next(error);
    }
  },
);

roomRouter.post(
  '/:roomCode/resume',
  requireAuth,
  requireRole('HOST'),
  csrfProtection,
  async (req, res, next) => {
    try {
      const roomCode = parseRoomCodeParam(req.params.roomCode);
      const room = await resumeMatch(roomCode, req.user!.id);
      res.json({ data: { room } });
    } catch (error) {
      next(error);
    }
  },
);

roomRouter.post(
  '/:roomCode/end',
  requireAuth,
  requireRole('HOST'),
  csrfProtection,
  async (req, res, next) => {
    try {
      const roomCode = parseRoomCodeParam(req.params.roomCode);
      const room = await endMatch(roomCode, req.user!.id);
      res.json({ data: { room } });
    } catch (error) {
      next(error);
    }
  },
);

roomRouter.post(
  '/:roomCode/voting/open',
  requireAuth,
  requireRole('HOST'),
  csrfProtection,
  async (req, res, next) => {
    try {
      const roomCode = parseRoomCodeParam(req.params.roomCode);
      const room = await openVoting(roomCode, req.user!.id);
      res.json({ data: { room } });
    } catch (error) {
      next(error);
    }
  },
);

roomRouter.post(
  '/:roomCode/voting/close',
  requireAuth,
  requireRole('HOST'),
  csrfProtection,
  async (req, res, next) => {
    try {
      const roomCode = parseRoomCodeParam(req.params.roomCode);
      const room = await closeVoting(roomCode, req.user!.id);
      res.json({ data: { room } });
    } catch (error) {
      next(error);
    }
  },
);

roomRouter.post(
  '/:roomCode/votes',
  requireAuth,
  csrfProtection,
  validateBody(CastVoteSchema),
  async (req, res, next) => {
    try {
      const roomCode = parseRoomCodeParam(req.params.roomCode);
      const results = await submitVote(
        roomCode,
        req.user!.id,
        req.body.votedForId,
        req.body.voteType,
      );
      res.status(201).json({ data: { results } });
    } catch (error) {
      next(error);
    }
  },
);

roomRouter.get('/:roomCode/results', requireAuth, async (req, res, next) => {
  try {
    const roomCode = parseRoomCodeParam(req.params.roomCode);
    const results = await getMatchResults(roomCode, req.user!.id);
    res.json({ data: { results } });
  } catch (error) {
    next(error);
  }
});

roomRouter.post(
  '/:roomCode/ai-judge',
  requireAuth,
  requireRole('HOST'),
  csrfProtection,
  async (req, res, next) => {
    try {
      const roomCode = parseRoomCodeParam(req.params.roomCode);
      const aiJob = await triggerAiEvaluation(roomCode, req.user!.id);
      res.status(202).json({ data: { aiJob } });
    } catch (error) {
      next(error);
    }
  },
);
