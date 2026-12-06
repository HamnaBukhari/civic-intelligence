CREATE TABLE "budget_data" (
	"id" serial PRIMARY KEY NOT NULL,
	"year" integer NOT NULL,
	"category" text NOT NULL,
	"amount" integer NOT NULL,
	"type" text NOT NULL,
	"department" text,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "business_guides" (
	"id" serial PRIMARY KEY NOT NULL,
	"step" integer NOT NULL,
	"title" text NOT NULL,
	"description" text NOT NULL,
	"items" jsonb NOT NULL,
	"category" text NOT NULL,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "civic_events" (
	"id" serial PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"date" text NOT NULL,
	"time" text,
	"location" text,
	"type" text NOT NULL,
	"description" text,
	"body" text,
	"agenda_url" text,
	"reminder_note" text,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "contract_awards" (
	"id" serial PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"vendor" text NOT NULL,
	"amount" text NOT NULL,
	"award_date" text NOT NULL,
	"department" text NOT NULL,
	"category" text NOT NULL,
	"description" text,
	"term" text,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "resources" (
	"id" serial PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"type" text NOT NULL,
	"description" text NOT NULL,
	"eligibility" text,
	"deadline" text,
	"amount" text,
	"url" text,
	"category" text NOT NULL,
	"tags" text[],
	"action_steps" jsonb,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "upcoming_decisions" (
	"id" serial PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"type" text NOT NULL,
	"date" text NOT NULL,
	"description" text NOT NULL,
	"status" text DEFAULT 'upcoming' NOT NULL,
	"impact" text,
	"public_comment_deadline" text,
	"location" text,
	"department" text,
	"process_stage" text DEFAULT 'proposal',
	"action_steps" jsonb,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"username" text NOT NULL,
	"email" text NOT NULL,
	"password" text NOT NULL,
	"first_name" text,
	"last_name" text,
	"country" text,
	"role" text DEFAULT 'user' NOT NULL,
	"trial_start" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"trial_end" timestamp NOT NULL,
	"stripe_customer_id" text,
	"subscription_status" text DEFAULT 'trial' NOT NULL,
	"subscription_id" text,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	CONSTRAINT "users_username_unique" UNIQUE("username"),
	CONSTRAINT "users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "voting_records" (
	"id" serial PRIMARY KEY NOT NULL,
	"commissioner" text NOT NULL,
	"district" text,
	"issue_title" text NOT NULL,
	"issue_description" text NOT NULL,
	"vote" text NOT NULL,
	"date" text NOT NULL,
	"category" text NOT NULL,
	"meeting_type" text NOT NULL,
	"result" text NOT NULL,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "conversations" (
	"id" serial PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "messages" (
	"id" serial PRIMARY KEY NOT NULL,
	"conversation_id" integer NOT NULL,
	"role" text NOT NULL,
	"content" text NOT NULL,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
ALTER TABLE "messages" ADD CONSTRAINT "messages_conversation_id_conversations_id_fk" FOREIGN KEY ("conversation_id") REFERENCES "public"."conversations"("id") ON DELETE cascade ON UPDATE no action;
