CREATE TYPE "public"."school_payout_status" AS ENUM('draft', 'confirmed', 'paid', 'cancelled');--> statement-breakpoint
CREATE TABLE "school_tax_rate_versions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" text NOT NULL,
	"name" jsonb NOT NULL,
	"rate_bps" integer NOT NULL,
	"valid_from" date NOT NULL,
	"valid_to" date,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE TABLE "school_coach_rate_versions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coach_user_id" uuid NOT NULL,
	"amount_minor" integer NOT NULL,
	"currency" char(3) NOT NULL,
	"valid_from" date NOT NULL,
	"valid_to" date,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE TABLE "school_payouts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coach_user_id" uuid NOT NULL,
	"period_from" date NOT NULL,
	"period_to" date NOT NULL,
	"status" "school_payout_status" DEFAULT 'draft' NOT NULL,
	"sessions_count" integer NOT NULL,
	"gross_minor" integer NOT NULL,
	"tax_minor" integer NOT NULL,
	"withhold_minor" integer NOT NULL,
	"net_minor" integer NOT NULL,
	"currency" char(3) NOT NULL,
	"rates_snapshot" jsonb NOT NULL,
	"created_by" uuid NOT NULL,
	"confirmed_at" timestamp with time zone,
	"confirmed_by" uuid,
	"paid_at" timestamp with time zone,
	"paid_by" uuid,
	"cancelled_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE TABLE "school_payout_withholds" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"payout_id" uuid NOT NULL,
	"cash_sale_id" uuid NOT NULL,
	"amount_minor" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
ALTER TABLE "school_tax_rate_versions" ADD CONSTRAINT "school_tax_rate_versions_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "school_coach_rate_versions" ADD CONSTRAINT "school_coach_rate_versions_coach_user_id_users_id_fk" FOREIGN KEY ("coach_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "school_coach_rate_versions" ADD CONSTRAINT "school_coach_rate_versions_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "school_payouts" ADD CONSTRAINT "school_payouts_coach_user_id_users_id_fk" FOREIGN KEY ("coach_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "school_payouts" ADD CONSTRAINT "school_payouts_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "school_payouts" ADD CONSTRAINT "school_payouts_confirmed_by_users_id_fk" FOREIGN KEY ("confirmed_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "school_payouts" ADD CONSTRAINT "school_payouts_paid_by_users_id_fk" FOREIGN KEY ("paid_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "school_payout_withholds" ADD CONSTRAINT "school_payout_withholds_payout_id_school_payouts_id_fk" FOREIGN KEY ("payout_id") REFERENCES "public"."school_payouts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "school_payout_withholds" ADD CONSTRAINT "school_payout_withholds_cash_sale_id_school_cash_sales_id_fk" FOREIGN KEY ("cash_sale_id") REFERENCES "public"."school_cash_sales"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "school_tax_rate_versions" ADD CONSTRAINT "school_tax_rate_versions_bps" CHECK ("rate_bps" >= 0 AND "rate_bps" <= 10000);--> statement-breakpoint
ALTER TABLE "school_tax_rate_versions" ADD CONSTRAINT "school_tax_rate_versions_window" CHECK ("valid_to" IS NULL OR "valid_to" > "valid_from");--> statement-breakpoint
ALTER TABLE "school_tax_rate_versions" ADD CONSTRAINT "school_tax_rate_versions_code" CHECK ("code" ~ '^[a-z][a-z0-9_]{0,31}$');--> statement-breakpoint
ALTER TABLE "school_coach_rate_versions" ADD CONSTRAINT "school_coach_rate_versions_amount" CHECK ("amount_minor" > 0);--> statement-breakpoint
ALTER TABLE "school_coach_rate_versions" ADD CONSTRAINT "school_coach_rate_versions_window" CHECK ("valid_to" IS NULL OR "valid_to" > "valid_from");--> statement-breakpoint
ALTER TABLE "school_payouts" ADD CONSTRAINT "school_payouts_period" CHECK ("period_to" >= "period_from");--> statement-breakpoint
ALTER TABLE "school_payouts" ADD CONSTRAINT "school_payouts_sessions" CHECK ("sessions_count" >= 0);--> statement-breakpoint
ALTER TABLE "school_payouts" ADD CONSTRAINT "school_payouts_gross" CHECK ("gross_minor" >= 0);--> statement-breakpoint
ALTER TABLE "school_payouts" ADD CONSTRAINT "school_payouts_tax" CHECK ("tax_minor" >= 0);--> statement-breakpoint
ALTER TABLE "school_payouts" ADD CONSTRAINT "school_payouts_withhold" CHECK ("withhold_minor" >= 0);--> statement-breakpoint
ALTER TABLE "school_payouts" ADD CONSTRAINT "school_payouts_net" CHECK ("net_minor" >= 0);--> statement-breakpoint
ALTER TABLE "school_payout_withholds" ADD CONSTRAINT "school_payout_withholds_amount" CHECK ("amount_minor" > 0);--> statement-breakpoint
CREATE INDEX "school_tax_rate_versions_code_from_idx" ON "school_tax_rate_versions" USING btree ("code","valid_from");--> statement-breakpoint
CREATE UNIQUE INDEX "school_tax_rate_versions_code_open_key" ON "school_tax_rate_versions" USING btree ("code") WHERE "valid_to" IS NULL;--> statement-breakpoint
CREATE INDEX "school_coach_rate_versions_coach_from_idx" ON "school_coach_rate_versions" USING btree ("coach_user_id","valid_from");--> statement-breakpoint
CREATE UNIQUE INDEX "school_coach_rate_versions_coach_open_key" ON "school_coach_rate_versions" USING btree ("coach_user_id") WHERE "valid_to" IS NULL;--> statement-breakpoint
CREATE INDEX "school_payouts_coach_period_idx" ON "school_payouts" USING btree ("coach_user_id","period_from","period_to");--> statement-breakpoint
CREATE INDEX "school_payouts_status_idx" ON "school_payouts" USING btree ("status");--> statement-breakpoint
CREATE UNIQUE INDEX "school_payout_withholds_payout_sale_key" ON "school_payout_withholds" USING btree ("payout_id","cash_sale_id");--> statement-breakpoint
CREATE INDEX "school_payout_withholds_sale_idx" ON "school_payout_withholds" USING btree ("cash_sale_id");
