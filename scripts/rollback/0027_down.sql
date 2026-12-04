-- Manual rollback of drizzle/0027_school_payout_manual.sql.
-- Run only with owner "go". After running, remove the 0027 row from
-- drizzle.__drizzle_migrations and the 0027 entry from drizzle/meta/_journal.json.
BEGIN;
ALTER TABLE "school_payouts" DROP CONSTRAINT IF EXISTS "school_payouts_other";
ALTER TABLE "school_payouts" DROP COLUMN IF EXISTS "other_minor";
ALTER TABLE "school_payouts" DROP COLUMN IF EXISTS "manual_adjustments";
COMMIT;
