ALTER TABLE "conversations" ADD COLUMN IF NOT EXISTS "user_id" varchar;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "ai_usage_daily" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" varchar NOT NULL,
	"usage_day" text NOT NULL,
	"scope" text NOT NULL,
	"request_count" integer DEFAULT 0 NOT NULL,
	"cost_micros" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	CONSTRAINT "ai_usage_daily_user_day_scope_unique" UNIQUE("user_id","usage_day","scope")
);
--> statement-breakpoint
DO $$
BEGIN
	IF NOT EXISTS (
		SELECT 1
		FROM pg_constraint
		WHERE conname = 'ai_usage_daily_user_id_users_id_fk'
	) THEN
		ALTER TABLE "ai_usage_daily"
			ADD CONSTRAINT "ai_usage_daily_user_id_users_id_fk"
			FOREIGN KEY ("user_id") REFERENCES "public"."users"("id")
			ON DELETE cascade ON UPDATE no action;
	END IF;
END $$;
