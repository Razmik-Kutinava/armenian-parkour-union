-- Rollback 0026_users_phone_unique: drop partial unique only (normalized values stay).
DROP INDEX IF EXISTS "users_phone_live_key";
