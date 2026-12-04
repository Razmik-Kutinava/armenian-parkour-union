-- Manual rollback of drizzle/0025_school_payouts.sql.
-- Enum school_payout_status is dropped with the tables cascade below.
-- Run only with owner "go". After running, remove the 0025 row from
-- drizzle.__drizzle_migrations and the 0025 entry from drizzle/meta/_journal.json.
BEGIN;
DROP TABLE IF EXISTS "school_payout_withholds";
DROP TABLE IF EXISTS "school_payouts";
DROP TABLE IF EXISTS "school_coach_rate_versions";
DROP TABLE IF EXISTS "school_tax_rate_versions";
DROP TYPE IF EXISTS "public"."school_payout_status";
COMMIT;
