ALTER TABLE "grading_reports" ADD COLUMN "step_name" text;--> statement-breakpoint
ALTER TABLE "grading_reports" ADD COLUMN "version" integer;--> statement-breakpoint
ALTER TABLE "steps" ADD COLUMN "step_name" text;--> statement-breakpoint
ALTER TABLE "steps" ADD COLUMN "version" integer;