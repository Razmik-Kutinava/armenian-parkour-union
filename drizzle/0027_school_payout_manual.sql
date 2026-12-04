-- Manual tax/withhold/other lines on school payouts (amount + comment); other_minor for «прочий вычет».
ALTER TABLE "school_payouts" ADD COLUMN "manual_adjustments" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "school_payouts" ADD COLUMN "other_minor" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "school_payouts" ADD CONSTRAINT "school_payouts_other" CHECK ("other_minor" >= 0);
