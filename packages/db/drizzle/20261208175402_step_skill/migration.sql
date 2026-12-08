-- Tolerates databases that already have `skill`, or that lost `name` while this was in development.
ALTER TABLE "steps" ADD COLUMN IF NOT EXISTS "name" text;--> statement-breakpoint
ALTER TABLE "steps" ADD COLUMN IF NOT EXISTS "skill" text;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "steps_skill" ON "steps" ("skill","user_email");