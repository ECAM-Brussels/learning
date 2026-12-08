-- Databases created before migrations, with `drizzle-kit push`, already have these tables:
-- everything here is skipped if it exists. Later migrations needn't do so.
CREATE TABLE IF NOT EXISTS "annotation_sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"url" text NOT NULL,
	"deck" text NOT NULL,
	"name" text NOT NULL,
	"created_by" text NOT NULL,
	"created" timestamp DEFAULT now() NOT NULL,
	"presenter" text,
	"slide" jsonb
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "steps" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"user_email" text NOT NULL,
	"url" text NOT NULL,
	"sequence_id" text NOT NULL,
	"sequence_position" integer DEFAULT 0 NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"name" text,
	"data" jsonb NOT NULL,
	"state" jsonb NOT NULL,
	"submitted" boolean DEFAULT false NOT NULL,
	"correct" boolean,
	"created" timestamp DEFAULT now() NOT NULL,
	"deleted" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "strokes" (
	"id" uuid PRIMARY KEY,
	"session_id" uuid NOT NULL,
	"slide" text NOT NULL,
	"user_email" text NOT NULL,
	"tool" text NOT NULL,
	"color" text NOT NULL,
	"width" real NOT NULL,
	"points" jsonb NOT NULL,
	"created" timestamp DEFAULT now() NOT NULL,
	"deleted" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "account" (
	"id" text PRIMARY KEY,
	"issuer" text NOT NULL,
	"account_id" text NOT NULL,
	"provider_id" text NOT NULL,
	"user_id" text NOT NULL,
	"access_token" text,
	"refresh_token" text,
	"id_token" text,
	"access_token_expires_at" timestamp,
	"refresh_token_expires_at" timestamp,
	"scope" text,
	"password" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "session" (
	"id" text PRIMARY KEY,
	"expires_at" timestamp NOT NULL,
	"token" text NOT NULL UNIQUE,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp NOT NULL,
	"ip_address" text,
	"user_agent" text,
	"user_id" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "user" (
	"id" text PRIMARY KEY,
	"name" text NOT NULL,
	"email" text NOT NULL UNIQUE,
	"email_verified" boolean DEFAULT false NOT NULL,
	"image" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "verification" (
	"id" text PRIMARY KEY,
	"identifier" text NOT NULL,
	"value" text NOT NULL,
	"expires_at" timestamp NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "annotation_sessions_deck" ON "annotation_sessions" ("url","deck");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "steps_active_unique" ON "steps" ("user_email","url","sequence_id","sequence_position","position") WHERE "deleted" = false;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "strokes_session" ON "strokes" ("session_id");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "account_issuer_accountId_uidx" ON "account" ("issuer","account_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "account_userId_idx" ON "account" ("user_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "session_userId_idx" ON "session" ("user_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "verification_identifier_idx" ON "verification" ("identifier");--> statement-breakpoint
DO $$ BEGIN ALTER TABLE "annotation_sessions" ADD CONSTRAINT "annotation_sessions_created_by_user_email_fkey" FOREIGN KEY ("created_by") REFERENCES "user"("email"); EXCEPTION WHEN duplicate_object THEN NULL; END $$;--> statement-breakpoint
DO $$ BEGIN ALTER TABLE "annotation_sessions" ADD CONSTRAINT "annotation_sessions_presenter_user_email_fkey" FOREIGN KEY ("presenter") REFERENCES "user"("email"); EXCEPTION WHEN duplicate_object THEN NULL; END $$;--> statement-breakpoint
DO $$ BEGIN ALTER TABLE "steps" ADD CONSTRAINT "steps_user_email_user_email_fkey" FOREIGN KEY ("user_email") REFERENCES "user"("email"); EXCEPTION WHEN duplicate_object THEN NULL; END $$;--> statement-breakpoint
DO $$ BEGIN ALTER TABLE "strokes" ADD CONSTRAINT "strokes_session_id_annotation_sessions_id_fkey" FOREIGN KEY ("session_id") REFERENCES "annotation_sessions"("id") ON DELETE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;--> statement-breakpoint
DO $$ BEGIN ALTER TABLE "strokes" ADD CONSTRAINT "strokes_user_email_user_email_fkey" FOREIGN KEY ("user_email") REFERENCES "user"("email"); EXCEPTION WHEN duplicate_object THEN NULL; END $$;--> statement-breakpoint
DO $$ BEGIN ALTER TABLE "account" ADD CONSTRAINT "account_user_id_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;--> statement-breakpoint
DO $$ BEGIN ALTER TABLE "session" ADD CONSTRAINT "session_user_id_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;