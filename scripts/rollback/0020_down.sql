-- Manual rollback of drizzle/0020_school.sql. Loses every school place, product, group,
-- template, slot, attend intent, package, trial, ledger row and guardian confirmation.
-- Run only with owner "go", after the code no longer reads the tables.
-- The payment_kind value school_package stays: PostgreSQL cannot drop an enum value.
-- After running, remove the 0020 row from drizzle.__drizzle_migrations and the 0020 entry from drizzle/meta.
BEGIN;
DROP TABLE IF EXISTS "school_ledger";
DROP TABLE IF EXISTS "school_guardian_confirmations";
DROP TABLE IF EXISTS "school_trials";
DROP TABLE IF EXISTS "school_packages";
DROP TABLE IF EXISTS "school_attend_intents";
DROP TABLE IF EXISTS "school_slots";
DROP TABLE IF EXISTS "school_slot_templates";
DROP TABLE IF EXISTS "school_groups";
DROP TABLE IF EXISTS "school_products";
DROP TABLE IF EXISTS "training_places";
DROP TYPE IF EXISTS "school_ledger_type";
DROP TYPE IF EXISTS "school_slot_kind";
DROP TYPE IF EXISTS "school_package_status";
DROP TYPE IF EXISTS "school_product_kind";
COMMIT;
