import { z } from 'zod';

export const UserRoleSchema = z.enum(['HOST', 'PLAYER']);

export const MatchStatusSchema = z.enum(['WAITING', 'READY', 'RUNNING', 'COMPLETED']);

export const PlayerSlotSchema = z.enum(['PLAYER_A', 'PLAYER_B']);

export const VoteTypeSchema = z.enum(['UPVOTE', 'DOWNVOTE']);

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

export const PublicUserSchema = z.object({
  id: z.string().uuid(),
  username: z.string(),
  email: z.string().email(),
  role: UserRoleSchema,
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const MatchCodeSchema = z
  .string()
  .trim()
  .min(4)
  .max(12)
  .regex(/^[A-Z0-9]+$/, 'Match code must be uppercase alphanumeric');

export const JoinMatchPayloadSchema = z.object({
  matchCode: MatchCodeSchema,
  role: ParticipantRoleSchema,
  displayName: z.string().trim().min(1).max(32),
});

export const StrokePointSchema = z.object({
  x: z.number().min(0).max(1),
  y: z.number().min(0).max(1),
});

export const DrawStrokePayloadSchema = z.object({
  matchCode: MatchCodeSchema,
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
  brushSize: z.number().min(1).max(64),
  points: z.array(StrokePointSchema).min(1).max(500),
});

export const MatchStateSchema = z.object({
  matchCode: MatchCodeSchema,
  phase: MatchPhaseSchema,
  durationSeconds: z.number().int().positive(),
  remainingSeconds: z.number().int().nonnegative(),
  referenceImageUrl: z.string().url().nullable(),
  participants: z.object({
    hostConnected: z.boolean(),
    playerA: z.object({
      connected: z.boolean(),
      displayName: z.string().nullable(),
    }),
    playerB: z.object({
      connected: z.boolean(),
      displayName: z.string().nullable(),
    }),
  }),
});
