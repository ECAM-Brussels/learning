CREATE TABLE "grading_reports" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"user_email" text NOT NULL,
	"url" text NOT NULL,
	"sequence_id" text NOT NULL,
	"sequence_position" integer NOT NULL,
	"position" integer NOT NULL,
	"data" jsonb NOT NULL,
	"state" jsonb NOT NULL,
	"correct" boolean,
	"comment" text DEFAULT '' NOT NULL,
	"status" text DEFAULT 'open' NOT NULL,
	"reply" text,
	"regraded_to" boolean,
	"regrade_id" uuid,
	"resolved_by" text,
	"resolved" timestamp,
	"created" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "regrades" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"url" text NOT NULL,
	"sequence_id" text NOT NULL,
	"sequence_position" integer,
	"position" integer NOT NULL,
	"teacher_email" text NOT NULL,
	"changes" jsonb NOT NULL,
	"created" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "grading_reports_open_unique" ON "grading_reports" ("user_email","url","sequence_id","sequence_position","position") WHERE "status" = 'open';--> statement-breakpoint
CREATE INDEX "grading_reports_step" ON "grading_reports" ("url","sequence_id","status");--> statement-breakpoint
CREATE INDEX "regrades_step" ON "regrades" ("url","sequence_id");--> statement-breakpoint
ALTER TABLE "grading_reports" ADD CONSTRAINT "grading_reports_user_email_user_email_fkey" FOREIGN KEY ("user_email") REFERENCES "user"("email");--> statement-breakpoint
ALTER TABLE "grading_reports" ADD CONSTRAINT "grading_reports_regrade_id_regrades_id_fkey" FOREIGN KEY ("regrade_id") REFERENCES "regrades"("id");--> statement-breakpoint
ALTER TABLE "grading_reports" ADD CONSTRAINT "grading_reports_resolved_by_user_email_fkey" FOREIGN KEY ("resolved_by") REFERENCES "user"("email");--> statement-breakpoint
ALTER TABLE "regrades" ADD CONSTRAINT "regrades_teacher_email_user_email_fkey" FOREIGN KEY ("teacher_email") REFERENCES "user"("email");