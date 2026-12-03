-- Manual rollback of drizzle/0021_school_reminders.sql. Loses only school reminder /
-- trial-offer letter marks (the daily job may send those letters again): run only with owner "go".
-- After running, remove the 0021 row from drizzle.__drizzle_migrations and the 0021 entry from drizzle/meta.
BEGIN;
ALTER TABLE "school_trials" DROP COLUMN IF EXISTS "offer_mailed_at";
ALTER TABLE "school_packages" DROP COLUMN IF EXISTS "reminded_3_at";
ALTER TABLE "school_packages" DROP COLUMN IF EXISTS "reminded_14_at";
ALTER TABLE "school_packages" DROP COLUMN IF EXISTS "reminded_remaining_2_at";
COMMIT;
