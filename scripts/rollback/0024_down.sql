-- Manual rollback of drizzle/0024_school_exceptions.sql.
-- Enum values (package_freeze/unfreeze/extend_*) are not removed (Postgres).
-- Run only with owner "go". After running, remove the 0024 row from
-- drizzle.__drizzle_migrations and the 0024 entry from drizzle/meta/_journal.json.
BEGIN;
ALTER TABLE "school_packages" DROP CONSTRAINT IF EXISTS "school_packages_freeze_window";
ALTER TABLE "school_packages" DROP COLUMN IF EXISTS "frozen_until";
ALTER TABLE "school_packages" DROP COLUMN IF EXISTS "frozen_at";
ALTER TABLE "school_slots" DROP COLUMN IF EXISTS "cancel_reason";
COMMIT;
