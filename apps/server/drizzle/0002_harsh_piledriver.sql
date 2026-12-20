CREATE TABLE "ai_evaluations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"match_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"player_slot" "player_slot" NOT NULL,
	"similarity_score" integer NOT NULL,
	"completeness_score" integer NOT NULL,
	"creativity_score" integer NOT NULL,
	"overall_score" integer NOT NULL,
	"explanation" text NOT NULL,
	"model_name" varchar(128) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "ai_evaluations" ADD CONSTRAINT "ai_evaluations_match_id_matches_id_fk" FOREIGN KEY ("match_id") REFERENCES "public"."matches"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ai_evaluations" ADD CONSTRAINT "ai_evaluations_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "ai_evaluations_match_user_idx" ON "ai_evaluations" USING btree ("match_id","user_id");--> statement-breakpoint
CREATE INDEX "ai_evaluations_match_id_idx" ON "ai_evaluations" USING btree ("match_id");