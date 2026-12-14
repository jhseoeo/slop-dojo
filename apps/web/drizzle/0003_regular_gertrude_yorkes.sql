CREATE TABLE "round_extras" (
	"user_id" text NOT NULL,
	"unit_id" text NOT NULL,
	"round_id" text NOT NULL,
	"problems" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "round_extras_user_id_unit_id_round_id_pk" PRIMARY KEY("user_id","unit_id","round_id")
);
--> statement-breakpoint
CREATE TABLE "skill" (
	"user_id" text NOT NULL,
	"kind" text NOT NULL,
	"tag_id" text NOT NULL,
	"count" integer DEFAULT 0 NOT NULL,
	"problems" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"last_counted_at" timestamp with time zone,
	"due_at" timestamp with time zone,
	"first_caught_at" timestamp with time zone,
	"mastered_at" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "skill_user_id_kind_tag_id_pk" PRIMARY KEY("user_id","kind","tag_id")
);
--> statement-breakpoint
ALTER TABLE "round_extras" ADD CONSTRAINT "round_extras_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "skill" ADD CONSTRAINT "skill_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;