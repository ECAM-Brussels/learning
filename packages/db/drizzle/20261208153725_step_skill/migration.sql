-- Tolerates databases that `drizzle-kit push` had already brought here.
ALTER TABLE "steps" ADD COLUMN IF NOT EXISTS "skill" text;--> statement-breakpoint
ALTER TABLE "steps" DROP COLUMN IF EXISTS "name";--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "steps_skill" ON "steps" ("skill","user_email");