CREATE TYPE "public"."school_ledger_type" AS ENUM('package_purchase', 'payment_confirmed', 'package_cancelled', 'session_scan', 'session_manual', 'session_return', 'package_burn', 'trial_issued', 'trial_consumed', 'open_free_attend', 'attend_repeat', 'reversal');--> statement-breakpoint
CREATE TYPE "public"."school_package_status" AS ENUM('pending', 'active', 'exhausted', 'expired', 'cancelled');--> statement-breakpoint
CREATE TYPE "public"."school_product_kind" AS ENUM('single', 'package');--> statement-breakpoint
CREATE TYPE "public"."school_slot_kind" AS ENUM('regular', 'open_free');--> statement-breakpoint
ALTER TYPE "public"."payment_kind" ADD VALUE 'school_package';--> statement-breakpoint
CREATE TABLE "school_groups" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"title" jsonb NOT NULL,
	"trainer_user_id" uuid NOT NULL,
	"default_place_id" uuid,
	"status" "content_status" DEFAULT 'draft' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "school_products" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" text NOT NULL,
	"kind" "school_product_kind" NOT NULL,
	"title" jsonb NOT NULL,
	"description" jsonb,
	"sessions_count" smallint NOT NULL,
	"duration_days" integer,
	"amount_minor" integer NOT NULL,
	"currency" char(3) DEFAULT 'AMD' NOT NULL,
	"status" "content_status" DEFAULT 'draft' NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "school_products_code_unique" UNIQUE("code"),
	CONSTRAINT "school_products_sessions_count" CHECK ("school_products"."sessions_count" >= 1),
	CONSTRAINT "school_products_duration_days" CHECK ("school_products"."duration_days" IS NULL OR "school_products"."duration_days" >= 1),
	CONSTRAINT "school_products_amount_minor" CHECK ("school_products"."amount_minor" > 0)
);
--> statement-breakpoint
CREATE TABLE "training_places" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"title" jsonb NOT NULL,
	"address" text,
	"status" "content_status" DEFAULT 'draft' NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "school_attend_intents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"slot_id" uuid NOT NULL,
	"cancelled_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "school_slot_templates" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"group_id" uuid NOT NULL,
	"place_id" uuid NOT NULL,
	"trainer_user_id" uuid NOT NULL,
	"weekday" smallint NOT NULL,
	"start_time" time NOT NULL,
	"duration_minutes" smallint NOT NULL,
	"kind" "school_slot_kind" DEFAULT 'regular' NOT NULL,
	"capacity" smallint,
	"status" "content_status" DEFAULT 'draft' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "school_slot_templates_weekday" CHECK ("school_slot_templates"."weekday" BETWEEN 0 AND 6),
	CONSTRAINT "school_slot_templates_duration" CHECK ("school_slot_templates"."duration_minutes" >= 1),
	CONSTRAINT "school_slot_templates_capacity" CHECK ("school_slot_templates"."capacity" IS NULL OR "school_slot_templates"."capacity" >= 1)
);
--> statement-breakpoint
CREATE TABLE "school_slots" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"template_id" uuid,
	"group_id" uuid NOT NULL,
	"place_id" uuid NOT NULL,
	"trainer_user_id" uuid NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	"kind" "school_slot_kind" DEFAULT 'regular' NOT NULL,
	"capacity" smallint,
	"cancelled_at" timestamp with time zone,
	"rescheduled_from_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "school_slots_ends_after_starts" CHECK ("school_slots"."ends_at" > "school_slots"."starts_at"),
	CONSTRAINT "school_slots_capacity" CHECK ("school_slots"."capacity" IS NULL OR "school_slots"."capacity" >= 1)
);
--> statement-breakpoint
CREATE TABLE "school_guardian_confirmations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"guardian_name" text NOT NULL,
	"guardian_email" text NOT NULL,
	"token_hash" text NOT NULL,
	"token_expires_at" timestamp with time zone NOT NULL,
	"confirmed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "school_guardian_confirmations_token_hash_unique" UNIQUE("token_hash")
);
--> statement-breakpoint
CREATE TABLE "school_ledger" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"entry_type" "school_ledger_type" NOT NULL,
	"delta_sessions" integer DEFAULT 0 NOT NULL,
	"package_id" uuid,
	"trial_id" uuid,
	"slot_id" uuid,
	"payment_id" uuid,
	"comment" text,
	"reversal_of_id" uuid,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "school_ledger_reversal_link" CHECK (("school_ledger"."entry_type" = 'reversal') = ("school_ledger"."reversal_of_id" IS NOT NULL)),
	CONSTRAINT "school_ledger_reversal_comment" CHECK ("school_ledger"."entry_type" <> 'reversal' OR btrim(coalesce("school_ledger"."comment", '')) <> '')
);
--> statement-breakpoint
CREATE TABLE "school_packages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"product_id" uuid NOT NULL,
	"product_code" text NOT NULL,
	"product_kind" "school_product_kind" NOT NULL,
	"product_title" jsonb NOT NULL,
	"sessions_count" smallint NOT NULL,
	"duration_days" integer,
	"amount_minor" integer NOT NULL,
	"currency" char(3) NOT NULL,
	"status" "school_package_status" DEFAULT 'pending' NOT NULL,
	"remaining_sessions" smallint NOT NULL,
	"starts_at" timestamp with time zone,
	"ends_at" timestamp with time zone,
	"payment_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "school_packages_sessions_count" CHECK ("school_packages"."sessions_count" >= 1),
	CONSTRAINT "school_packages_remaining" CHECK ("school_packages"."remaining_sessions" >= 0),
	CONSTRAINT "school_packages_amount_minor" CHECK ("school_packages"."amount_minor" > 0),
	CONSTRAINT "school_packages_ends_after_starts" CHECK ("school_packages"."starts_at" IS NULL OR "school_packages"."ends_at" IS NULL OR "school_packages"."ends_at" >= "school_packages"."starts_at")
);
--> statement-breakpoint
CREATE TABLE "school_trials" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"issued_at" timestamp with time zone NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"consumed_at" timestamp with time zone,
	"consumed_slot_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "school_trials_user_id_unique" UNIQUE("user_id"),
	CONSTRAINT "school_trials_expires_after_issued" CHECK ("school_trials"."expires_at" >= "school_trials"."issued_at")
);
--> statement-breakpoint
ALTER TABLE "school_groups" ADD CONSTRAINT "school_groups_trainer_user_id_users_id_fk" FOREIGN KEY ("trainer_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "school_groups" ADD CONSTRAINT "school_groups_default_place_id_training_places_id_fk" FOREIGN KEY ("default_place_id") REFERENCES "public"."training_places"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "school_attend_intents" ADD CONSTRAINT "school_attend_intents_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "school_attend_intents" ADD CONSTRAINT "school_attend_intents_slot_id_school_slots_id_fk" FOREIGN KEY ("slot_id") REFERENCES "public"."school_slots"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "school_slot_templates" ADD CONSTRAINT "school_slot_templates_group_id_school_groups_id_fk" FOREIGN KEY ("group_id") REFERENCES "public"."school_groups"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "school_slot_templates" ADD CONSTRAINT "school_slot_templates_place_id_training_places_id_fk" FOREIGN KEY ("place_id") REFERENCES "public"."training_places"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "school_slot_templates" ADD CONSTRAINT "school_slot_templates_trainer_user_id_users_id_fk" FOREIGN KEY ("trainer_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "school_slots" ADD CONSTRAINT "school_slots_template_id_school_slot_templates_id_fk" FOREIGN KEY ("template_id") REFERENCES "public"."school_slot_templates"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "school_slots" ADD CONSTRAINT "school_slots_group_id_school_groups_id_fk" FOREIGN KEY ("group_id") REFERENCES "public"."school_groups"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "school_slots" ADD CONSTRAINT "school_slots_place_id_training_places_id_fk" FOREIGN KEY ("place_id") REFERENCES "public"."training_places"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "school_slots" ADD CONSTRAINT "school_slots_trainer_user_id_users_id_fk" FOREIGN KEY ("trainer_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "school_slots" ADD CONSTRAINT "school_slots_rescheduled_from_id_school_slots_id_fk" FOREIGN KEY ("rescheduled_from_id") REFERENCES "public"."school_slots"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "school_guardian_confirmations" ADD CONSTRAINT "school_guardian_confirmations_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "school_ledger" ADD CONSTRAINT "school_ledger_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "school_ledger" ADD CONSTRAINT "school_ledger_package_id_school_packages_id_fk" FOREIGN KEY ("package_id") REFERENCES "public"."school_packages"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "school_ledger" ADD CONSTRAINT "school_ledger_trial_id_school_trials_id_fk" FOREIGN KEY ("trial_id") REFERENCES "public"."school_trials"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "school_ledger" ADD CONSTRAINT "school_ledger_slot_id_school_slots_id_fk" FOREIGN KEY ("slot_id") REFERENCES "public"."school_slots"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "school_ledger" ADD CONSTRAINT "school_ledger_payment_id_payments_id_fk" FOREIGN KEY ("payment_id") REFERENCES "public"."payments"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "school_ledger" ADD CONSTRAINT "school_ledger_reversal_of_id_school_ledger_id_fk" FOREIGN KEY ("reversal_of_id") REFERENCES "public"."school_ledger"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "school_ledger" ADD CONSTRAINT "school_ledger_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "school_packages" ADD CONSTRAINT "school_packages_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "school_packages" ADD CONSTRAINT "school_packages_product_id_school_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."school_products"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "school_packages" ADD CONSTRAINT "school_packages_payment_id_payments_id_fk" FOREIGN KEY ("payment_id") REFERENCES "public"."payments"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "school_trials" ADD CONSTRAINT "school_trials_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "school_trials" ADD CONSTRAINT "school_trials_consumed_slot_id_school_slots_id_fk" FOREIGN KEY ("consumed_slot_id") REFERENCES "public"."school_slots"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "school_groups_trainer_user_id_idx" ON "school_groups" USING btree ("trainer_user_id");--> statement-breakpoint
CREATE INDEX "school_groups_status_idx" ON "school_groups" USING btree ("status");--> statement-breakpoint
CREATE INDEX "school_products_status_sort_order_idx" ON "school_products" USING btree ("status","sort_order");--> statement-breakpoint
CREATE INDEX "training_places_status_sort_order_idx" ON "training_places" USING btree ("status","sort_order");--> statement-breakpoint
CREATE INDEX "school_attend_intents_slot_id_idx" ON "school_attend_intents" USING btree ("slot_id");--> statement-breakpoint
CREATE INDEX "school_attend_intents_user_id_idx" ON "school_attend_intents" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "school_attend_intents_live_key" ON "school_attend_intents" USING btree ("user_id","slot_id") WHERE "school_attend_intents"."cancelled_at" IS NULL;--> statement-breakpoint
CREATE INDEX "school_slot_templates_group_id_idx" ON "school_slot_templates" USING btree ("group_id");--> statement-breakpoint
CREATE INDEX "school_slot_templates_status_weekday_idx" ON "school_slot_templates" USING btree ("status","weekday");--> statement-breakpoint
CREATE INDEX "school_slots_group_starts_at_idx" ON "school_slots" USING btree ("group_id","starts_at");--> statement-breakpoint
CREATE INDEX "school_slots_trainer_starts_at_idx" ON "school_slots" USING btree ("trainer_user_id","starts_at");--> statement-breakpoint
CREATE INDEX "school_slots_template_id_idx" ON "school_slots" USING btree ("template_id");--> statement-breakpoint
CREATE INDEX "school_guardian_confirmations_user_id_idx" ON "school_guardian_confirmations" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "school_guardian_confirmations_confirmed_at_idx" ON "school_guardian_confirmations" USING btree ("confirmed_at");--> statement-breakpoint
CREATE INDEX "school_ledger_user_created_idx" ON "school_ledger" USING btree ("user_id","created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "school_ledger_package_id_idx" ON "school_ledger" USING btree ("package_id");--> statement-breakpoint
CREATE INDEX "school_ledger_slot_id_idx" ON "school_ledger" USING btree ("slot_id");--> statement-breakpoint
CREATE UNIQUE INDEX "school_ledger_reversal_once_key" ON "school_ledger" USING btree ("reversal_of_id") WHERE "school_ledger"."reversal_of_id" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "school_packages_user_id_idx" ON "school_packages" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "school_packages_status_ends_at_idx" ON "school_packages" USING btree ("status","ends_at");--> statement-breakpoint
CREATE INDEX "school_packages_payment_id_idx" ON "school_packages" USING btree ("payment_id");--> statement-breakpoint
CREATE UNIQUE INDEX "school_packages_one_live_key" ON "school_packages" USING btree ("user_id") WHERE "school_packages"."status" IN ('pending', 'active');--> statement-breakpoint
CREATE INDEX "school_trials_expires_at_idx" ON "school_trials" USING btree ("expires_at");--> statement-breakpoint
CREATE TRIGGER "school_ledger_no_update_delete" BEFORE UPDATE OR DELETE ON "school_ledger"
	FOR EACH ROW EXECUTE FUNCTION "forbid_append_only_change"();--> statement-breakpoint
CREATE TRIGGER "school_ledger_no_truncate" BEFORE TRUNCATE ON "school_ledger"
	FOR EACH STATEMENT EXECUTE FUNCTION "forbid_append_only_change"();