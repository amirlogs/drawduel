import { z } from 'zod';
import { MATCH_TIMING } from './constants.js';

export const UserRoleSchema = z.enum(['HOST', 'PLAYER']);

export const MatchStatusSchema = z.enum(['WAITING', 'READY', 'RUNNING', 'PAUSED', 'COMPLETED']);

export const VotingStatusSchema = z.enum(['CLOSED', 'OPEN', 'FINALIZED']);

export const PlayerSlotSchema = z.enum(['PLAYER_A', 'PLAYER_B']);

export const VoteTypeSchema = z.enum(['UPVOTE', 'DOWNVOTE']);

export const StrokeToolSchema = z.enum([
  'pen',
  'brush',
  'eraser',
  'line',
  'rectangle',
  'circle',
  'arrow',
]);

export const ParticipantRoleSchema = z.enum(['host', 'player_a', 'player_b']);

export const MatchPhaseSchema = z.enum(['lobby', 'countdown', 'drawing', 'judging', 'completed']);

export const UsernameSchema = z
  .string()
  .trim()
  .min(3, 'Username must be at least 3 characters')
  .max(32, 'Username must be at most 32 characters')
  .regex(
    /^[a-zA-Z0-9_-]+$/,
    'Username may only contain letters, numbers, underscores, and hyphens',
  );

export const EmailSchema = z.string().trim().toLowerCase().email('Invalid email address').max(255);

export const PasswordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128, 'Password must be at most 128 characters');

export const RegisterSchema = z
  .object({
    username: UsernameSchema,
    email: EmailSchema,
    password: PasswordSchema,
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export const LoginSchema = z.object({
  email: EmailSchema,
  password: z.string().min(1, 'Password is required').max(128),
});

export const GoogleAuthSchema = z.object({
  credential: z.string().min(1, 'Google credential is required').max(8192),
});

export const GuestPlaySchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(2, 'Name must be at least 2 characters')
    .max(24, 'Name must be at most 24 characters')
    .regex(/^[a-zA-Z0-9 _-]+$/, 'Name may only contain letters, numbers, spaces, _ and -'),
  roomCode: z
    .string()
    .trim()
    .toUpperCase()
    .min(4)
    .max(12)
    .regex(/^[A-Z0-9]+$/, 'Room code must be uppercase alphanumeric')
    .optional(),
});

export const PublicUserSchema = z.object({
  id: z.string().uuid(),
  username: z.string(),
  email: z.string().email(),
  role: UserRoleSchema,
  isGuest: z.boolean().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const RoomCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .min(4)
  .max(12)
  .regex(/^[A-Z0-9]+$/, 'Room code must be uppercase alphanumeric');

export const CreateRoomSchema = z.object({
  duration: z
    .number()
    .int()
    .min(MATCH_TIMING.MIN_DURATION_SECONDS)
    .max(MATCH_TIMING.MAX_DURATION_SECONDS)
    .optional(),
});

export const UpdateDurationSchema = z.object({
  duration: z
    .number()
    .int()
    .min(MATCH_TIMING.MIN_DURATION_SECONDS)
    .max(MATCH_TIMING.MAX_DURATION_SECONDS),
});

export const UploadReferenceImageSchema = z.object({
  dataUrl: z
    .string()
    .min(1)
    .max(3_000_000, 'Image payload is too large')
    .regex(
      /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/,
      'Reference image must be a valid PNG, JPEG, or WebP base64 data URL',
    ),
});

export const JoinRoomSocketSchema = z.object({
  roomCode: RoomCodeSchema,
});

export const StrokePointSchema = z.object({
  x: z.number().min(0).max(1),
  y: z.number().min(0).max(1),
});

export const DrawStrokePayloadSchema = z.object({
  roomCode: RoomCodeSchema,
  strokeId: z.string().min(1).max(64),
  tool: StrokeToolSchema,
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
  brushSize: z.number().min(1).max(64),
  opacity: z.number().min(0).max(1).default(1),
  points: z.array(StrokePointSchema).min(1).max(1000),
});

export const DrawActionPayloadSchema = z.object({
  roomCode: RoomCodeSchema,
});

export const CastVoteSchema = z.object({
  votedForId: z.string().uuid(),
  voteType: VoteTypeSchema,
});
