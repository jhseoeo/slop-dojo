ALTER TABLE "attempt" ADD COLUMN "language" text DEFAULT 'go' NOT NULL;--> statement-breakpoint
ALTER TABLE "round_extras" ADD COLUMN "language" text DEFAULT 'go' NOT NULL;--> statement-breakpoint
ALTER TABLE "round_progress" ADD COLUMN "language" text DEFAULT 'go' NOT NULL;--> statement-breakpoint
ALTER TABLE "skill" ADD COLUMN "language" text DEFAULT 'go' NOT NULL;--> statement-breakpoint
ALTER TABLE "round_extras" DROP CONSTRAINT "round_extras_user_id_unit_id_round_id_pk";--> statement-breakpoint
ALTER TABLE "round_extras" ADD CONSTRAINT "round_extras_user_id_language_unit_id_round_id_pk" PRIMARY KEY("user_id","language","unit_id","round_id");--> statement-breakpoint
ALTER TABLE "round_progress" DROP CONSTRAINT "round_progress_user_id_unit_id_round_id_pk";--> statement-breakpoint
ALTER TABLE "round_progress" ADD CONSTRAINT "round_progress_user_id_language_unit_id_round_id_pk" PRIMARY KEY("user_id","language","unit_id","round_id");--> statement-breakpoint
ALTER TABLE "skill" DROP CONSTRAINT "skill_user_id_kind_tag_id_pk";--> statement-breakpoint
ALTER TABLE "skill" ADD CONSTRAINT "skill_user_id_language_kind_tag_id_pk" PRIMARY KEY("user_id","language","kind","tag_id");--> statement-breakpoint
DROP INDEX "attempt_user_created_idx";--> statement-breakpoint
CREATE INDEX "attempt_user_language_created_idx" ON "attempt" USING btree ("user_id","language","created_at");
