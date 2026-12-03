-- Manual rollback of drizzle/0022_school_cash.sql. Drops cash-sale matching rows.
-- Run only with owner "go". After running, remove the 0022 row from
-- drizzle.__drizzle_migrations and the 0022 entry from drizzle/meta/_journal.json.
BEGIN;
DROP TABLE IF EXISTS "school_cash_sales";
COMMIT;
