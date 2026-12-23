CREATE TABLE "attendance" (
	"id" char(24) PRIMARY KEY NOT NULL,
	"user_id" char(24) NOT NULL,
	"work_day" date NOT NULL,
	"date" timestamp (3) with time zone,
	"office_in" text,
	"office_out" text,
	"lunch_in" text,
	"lunch_out" text,
	"break_in" text,
	"break_out" text,
	"breaks" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"button_disabled_office_in" boolean DEFAULT true NOT NULL,
	"button_disabled_lunch_in" boolean DEFAULT false NOT NULL,
	"button_disabled_lunch_out" boolean DEFAULT false NOT NULL,
	"button_disabled_break_in" boolean DEFAULT false NOT NULL,
	"button_disabled_break_out" boolean DEFAULT false NOT NULL,
	"button_disabled_office_out" boolean DEFAULT false NOT NULL,
	"total_working_hours" text,
	"ip_address" text,
	"status" text DEFAULT 'Absent',
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "attendance" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE INDEX "attendance_user_created_idx" ON "attendance" USING btree ("user_id","created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "attendance_created_idx" ON "attendance" USING btree ("created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE UNIQUE INDEX "attendance_user_day_uq" ON "attendance" USING btree ("user_id","work_day");