CREATE TYPE "public"."voting_status" AS ENUM('CLOSED', 'OPEN', 'FINALIZED');--> statement-breakpoint
ALTER TYPE "public"."match_status" ADD VALUE 'PAUSED' BEFORE 'COMPLETED';--> statement-breakpoint
ALTER TABLE "matches" ADD COLUMN "voting_status" "voting_status" DEFAULT 'CLOSED' NOT NULL;