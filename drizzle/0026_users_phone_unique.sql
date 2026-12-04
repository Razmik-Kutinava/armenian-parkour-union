-- 11.15a: normalize users.phone to E.164-ish, clear live duplicates, partial unique.
UPDATE "users"
SET "phone" = NULLIF(
	CASE
		WHEN "phone" IS NULL OR btrim("phone") = '' THEN NULL
		WHEN regexp_replace("phone", '[^0-9+]', '', 'g') ~ '^\+[1-9][0-9]{7,14}$'
			THEN regexp_replace("phone", '[^0-9+]', '', 'g')
		WHEN regexp_replace("phone", '[^0-9]', '', 'g') ~ '^374[0-9]{8,12}$'
			THEN '+' || regexp_replace("phone", '[^0-9]', '', 'g')
		WHEN regexp_replace("phone", '[^0-9]', '', 'g') ~ '^0[0-9]{8,9}$'
			THEN '+374' || substr(regexp_replace("phone", '[^0-9]', '', 'g'), 2)
		WHEN regexp_replace("phone", '[^0-9]', '', 'g') ~ '^[0-9]{8,9}$'
			THEN '+374' || regexp_replace("phone", '[^0-9]', '', 'g')
		ELSE NULL
	END,
	''
);--> statement-breakpoint
WITH ranked AS (
	SELECT
		"id",
		row_number() OVER (PARTITION BY "phone" ORDER BY "created_at" ASC, "id" ASC) AS rn
	FROM "users"
	WHERE "phone" IS NOT NULL AND "deleted_at" IS NULL
)
UPDATE "users" AS u
SET "phone" = NULL
FROM ranked AS r
WHERE u."id" = r."id" AND r.rn > 1;--> statement-breakpoint
CREATE UNIQUE INDEX "users_phone_live_key" ON "users" ("phone") WHERE "phone" IS NOT NULL AND "deleted_at" IS NULL;
