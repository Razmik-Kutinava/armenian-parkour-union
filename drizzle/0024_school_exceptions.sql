ALTER TYPE "public"."school_ledger_type" ADD VALUE 'package_freeze';--> statement-breakpoint
ALTER TYPE "public"."school_ledger_type" ADD VALUE 'package_unfreeze';--> statement-breakpoint
ALTER TYPE "public"."school_ledger_type" ADD VALUE 'package_extend_manual';--> statement-breakpoint
ALTER TYPE "public"."school_ledger_type" ADD VALUE 'package_extend_weather';--> statement-breakpoint
ALTER TABLE "school_packages" ADD COLUMN "frozen_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "school_packages" ADD COLUMN "frozen_until" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "school_packages" ADD CONSTRAINT "school_packages_freeze_window" CHECK (("frozen_at" IS NULL AND "frozen_until" IS NULL) OR ("frozen_at" IS NOT NULL AND "frozen_until" IS NOT NULL AND "frozen_until" > "frozen_at") OR ("frozen_at" IS NOT NULL AND "frozen_until" IS NULL));--> statement-breakpoint
ALTER TABLE "school_slots" ADD COLUMN "cancel_reason" text;
