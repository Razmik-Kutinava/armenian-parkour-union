-- Manual rollback of drizzle/0023_school_cash_stopper.sql. Drops reminder stamps.
-- Run only with owner "go". After running, remove the 0023 row from
-- drizzle.__drizzle_migrations and the 0023 entry from drizzle/meta/_journal.json.
BEGIN;
ALTER TABLE "school_cash_sales" DROP COLUMN IF EXISTS "admin_escalated_at";
ALTER TABLE "school_cash_sales" DROP COLUMN IF EXISTS "coach_deposit_reminded_at";
COMMIT;
