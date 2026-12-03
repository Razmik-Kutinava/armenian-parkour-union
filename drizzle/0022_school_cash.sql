CREATE TABLE "school_cash_sales" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coach_user_id" uuid NOT NULL,
	"pupil_user_id" uuid NOT NULL,
	"package_id" uuid NOT NULL,
	"payment_id" uuid NOT NULL,
	"amount_minor" integer NOT NULL,
	"currency" char(3) NOT NULL,
	"token_hash" text NOT NULL,
	"token_expires_at" timestamp with time zone NOT NULL,
	"pupil_confirmed_at" timestamp with time zone,
	"deposit_due_at" timestamp with time zone,
	"coach_deposited_at" timestamp with time zone,
	"admin_confirmed_at" timestamp with time zone,
	"admin_confirmed_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
ALTER TABLE "school_cash_sales" ADD CONSTRAINT "school_cash_sales_coach_user_id_users_id_fk" FOREIGN KEY ("coach_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "school_cash_sales" ADD CONSTRAINT "school_cash_sales_pupil_user_id_users_id_fk" FOREIGN KEY ("pupil_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "school_cash_sales" ADD CONSTRAINT "school_cash_sales_package_id_school_packages_id_fk" FOREIGN KEY ("package_id") REFERENCES "public"."school_packages"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "school_cash_sales" ADD CONSTRAINT "school_cash_sales_payment_id_payments_id_fk" FOREIGN KEY ("payment_id") REFERENCES "public"."payments"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "school_cash_sales" ADD CONSTRAINT "school_cash_sales_admin_confirmed_by_users_id_fk" FOREIGN KEY ("admin_confirmed_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "school_cash_sales" ADD CONSTRAINT "school_cash_sales_amount_minor" CHECK ("amount_minor" > 0);--> statement-breakpoint
ALTER TABLE "school_cash_sales" ADD CONSTRAINT "school_cash_sales_deposit_after_confirm" CHECK ("coach_deposited_at" IS NULL OR "pupil_confirmed_at" IS NOT NULL);--> statement-breakpoint
ALTER TABLE "school_cash_sales" ADD CONSTRAINT "school_cash_sales_admin_after_deposit" CHECK ("admin_confirmed_at" IS NULL OR "coach_deposited_at" IS NOT NULL);--> statement-breakpoint
CREATE UNIQUE INDEX "school_cash_sales_package_id_key" ON "school_cash_sales" USING btree ("package_id");--> statement-breakpoint
CREATE UNIQUE INDEX "school_cash_sales_payment_id_key" ON "school_cash_sales" USING btree ("payment_id");--> statement-breakpoint
CREATE UNIQUE INDEX "school_cash_sales_token_hash_key" ON "school_cash_sales" USING btree ("token_hash");--> statement-breakpoint
CREATE INDEX "school_cash_sales_pupil_open_idx" ON "school_cash_sales" USING btree ("pupil_user_id","pupil_confirmed_at");--> statement-breakpoint
CREATE INDEX "school_cash_sales_coach_due_idx" ON "school_cash_sales" USING btree ("coach_user_id","deposit_due_at");--> statement-breakpoint
CREATE INDEX "school_cash_sales_admin_open_idx" ON "school_cash_sales" USING btree ("coach_deposited_at","admin_confirmed_at");
