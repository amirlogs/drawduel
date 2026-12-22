import { relations } from 'drizzle-orm';
import {
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';

export const userRoleEnum = pgEnum('user_role', ['HOST', 'PLAYER']);

export const matchStatusEnum = pgEnum('match_status', [
  'WAITING',
  'READY',
  'RUNNING',
  'PAUSED',
  'COMPLETED',
]);

export const votingStatusEnum = pgEnum('voting_status', ['CLOSED', 'OPEN', 'FINALIZED']);

export const playerSlotEnum = pgEnum('player_slot', ['PLAYER_A', 'PLAYER_B']);

export const voteTypeEnum = pgEnum('vote_type', ['UPVOTE', 'DOWNVOTE']);

export const users = pgTable('users', {
  id: uuid('id').defaultRandom().primaryKey(),
  username: varchar('username', { length: 32 }).notNull().unique(),
  email: varchar('email', { length: 255 }).notNull().unique(),
  googleSub: varchar('google_sub', { length: 255 }).unique(),
  passwordHash: text('password_hash'),
  role: userRoleEnum('role').notNull().default('PLAYER'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const sessions = pgTable(
  'sessions',
  {
    id: varchar('id', { length: 128 }).primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('sessions_user_id_idx').on(table.userId),
    index('sessions_expires_at_idx').on(table.expiresAt),
  ],
);

export const matches = pgTable(
  'matches',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    roomCode: varchar('room_code', { length: 12 }).notNull().unique(),
    hostId: uuid('host_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    status: matchStatusEnum('status').notNull().default('WAITING'),
    votingStatus: votingStatusEnum('voting_status').notNull().default('CLOSED'),
    referenceImage: text('reference_image'),
    duration: integer('duration').notNull().default(90),
    startedAt: timestamp('started_at', { withTimezone: true }),
    endedAt: timestamp('ended_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('matches_host_id_idx').on(table.hostId),
    index('matches_status_idx').on(table.status),
  ],
);

export const matchParticipants = pgTable(
  'match_participants',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    matchId: uuid('match_id')
      .notNull()
      .references(() => matches.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    playerSlot: playerSlotEnum('player_slot').notNull(),
    joinedAt: timestamp('joined_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('match_participants_match_user_idx').on(table.matchId, table.userId),
    uniqueIndex('match_participants_match_slot_idx').on(table.matchId, table.playerSlot),
    index('match_participants_user_id_idx').on(table.userId),
  ],
);

export const drawings = pgTable(
  'drawings',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    matchId: uuid('match_id')
      .notNull()
      .references(() => matches.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    drawingData: jsonb('drawing_data').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('drawings_match_user_idx').on(table.matchId, table.userId),
    index('drawings_user_id_idx').on(table.userId),
  ],
);

export const votes = pgTable(
  'votes',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    matchId: uuid('match_id')
      .notNull()
      .references(() => matches.id, { onDelete: 'cascade' }),
    voterId: uuid('voter_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    votedForId: uuid('voted_for_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    voteType: voteTypeEnum('vote_type').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('votes_match_voter_idx').on(table.matchId, table.voterId),
    index('votes_voted_for_idx').on(table.votedForId),
  ],
);

export const aiEvaluations = pgTable(
  'ai_evaluations',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    matchId: uuid('match_id')
      .notNull()
      .references(() => matches.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    playerSlot: playerSlotEnum('player_slot').notNull(),
    similarityScore: integer('similarity_score').notNull(),
    completenessScore: integer('completeness_score').notNull(),
    creativityScore: integer('creativity_score').notNull(),
    overallScore: integer('overall_score').notNull(),
    explanation: text('explanation').notNull(),
    modelName: varchar('model_name', { length: 128 }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('ai_evaluations_match_user_idx').on(table.matchId, table.userId),
    index('ai_evaluations_match_id_idx').on(table.matchId),
  ],
);

export const usersRelations = relations(users, ({ many }) => ({
  sessions: many(sessions),
  hostedMatches: many(matches),
  participations: many(matchParticipants),
  drawings: many(drawings),
  votesCast: many(votes, { relationName: 'voter' }),
  votesReceived: many(votes, { relationName: 'votedFor' }),
}));

export const sessionsRelations = relations(sessions, ({ one }) => ({
  user: one(users, {
    fields: [sessions.userId],
    references: [users.id],
  }),
}));

export const matchesRelations = relations(matches, ({ one, many }) => ({
  host: one(users, {
    fields: [matches.hostId],
    references: [users.id],
  }),
  participants: many(matchParticipants),
  drawings: many(drawings),
  votes: many(votes),
  aiEvaluations: many(aiEvaluations),
}));

export const matchParticipantsRelations = relations(matchParticipants, ({ one }) => ({
  match: one(matches, {
    fields: [matchParticipants.matchId],
    references: [matches.id],
  }),
  user: one(users, {
    fields: [matchParticipants.userId],
    references: [users.id],
  }),
}));

export const drawingsRelations = relations(drawings, ({ one }) => ({
  match: one(matches, {
    fields: [drawings.matchId],
    references: [matches.id],
  }),
  user: one(users, {
    fields: [drawings.userId],
    references: [users.id],
  }),
}));

export const votesRelations = relations(votes, ({ one }) => ({
  match: one(matches, {
    fields: [votes.matchId],
    references: [matches.id],
  }),
  voter: one(users, {
    fields: [votes.voterId],
    references: [users.id],
    relationName: 'voter',
  }),
  votedFor: one(users, {
    fields: [votes.votedForId],
    references: [users.id],
    relationName: 'votedFor',
  }),
}));
