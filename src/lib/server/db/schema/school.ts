import { sql } from 'drizzle-orm';
import {
	char,
	check,
	index,
	integer,
	jsonb,
	pgTable,
	smallint,
	text,
	timestamp,
	uuid
} from 'drizzle-orm/pg-core';
import { contentStatus, schoolProductKind } from './enums';
import { users } from './users';

/* docs/02-DATABASE.md section 13 (places, products, groups). */

const createdAt = () => timestamp('created_at', { withTimezone: true }).notNull().defaultNow();
const updatedAt = () =>
	timestamp('updated_at', { withTimezone: true })
		.notNull()
		.defaultNow()
		.$onUpdate(() => new Date());

/** Training venues for school slots. Hidden with `archived`, never hard-deleted. */
export const trainingPlaces = pgTable(
	'training_places',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		title: jsonb('title').notNull(),
		address: text('address'),
		status: contentStatus('status').notNull().default('draft'),
		sortOrder: integer('sort_order').notNull().default(0),
		createdAt: createdAt(),
		updatedAt: updatedAt()
	},
	(t) => [index('training_places_status_sort_order_idx').on(t.status, t.sortOrder)]
);

/** Catalog of single visits and multi-session packages; price changes do not rewrite bought packages. */
export const schoolProducts = pgTable(
	'school_products',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		code: text('code').notNull().unique(),
		kind: schoolProductKind('kind').notNull(),
		title: jsonb('title').notNull(),
		description: jsonb('description'),
		sessionsCount: smallint('sessions_count').notNull(),
		/** `null` — no expiry (single visit). */
		durationDays: integer('duration_days'),
		amountMinor: integer('amount_minor').notNull(),
		currency: char('currency', { length: 3 }).notNull().default('AMD'),
		status: contentStatus('status').notNull().default('draft'),
		sortOrder: integer('sort_order').notNull().default(0),
		createdAt: createdAt(),
		updatedAt: updatedAt()
	},
	(t) => [
		index('school_products_status_sort_order_idx').on(t.status, t.sortOrder),
		check('school_products_sessions_count', sql`${t.sessionsCount} >= 1`),
		check(
			'school_products_duration_days',
			sql`${t.durationDays} IS NULL OR ${t.durationDays} >= 1`
		),
		check('school_products_amount_minor', sql`${t.amountMinor} > 0`)
	]
);

/** One trainer per group in wave A; trainer rights still need a live trainer certificate. */
export const schoolGroups = pgTable(
	'school_groups',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		title: jsonb('title').notNull(),
		trainerUserId: uuid('trainer_user_id')
			.notNull()
			.references(() => users.id),
		defaultPlaceId: uuid('default_place_id').references(() => trainingPlaces.id),
		status: contentStatus('status').notNull().default('draft'),
		createdAt: createdAt(),
		updatedAt: updatedAt()
	},
	(t) => [
		index('school_groups_trainer_user_id_idx').on(t.trainerUserId),
		index('school_groups_status_idx').on(t.status)
	]
);
