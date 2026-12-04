import { sql } from 'drizzle-orm';
import {
	char,
	check,
	date,
	index,
	integer,
	jsonb,
	pgTable,
	text,
	timestamp,
	uniqueIndex,
	uuid
} from 'drizzle-orm/pg-core';
import { schoolPayoutStatus } from './enums';
import { schoolCashSales } from './school-cash';
import { users } from './users';

/* docs/02 § 13 / 11.13: tax & coach rate versions, payouts, cash withhold snapshots. */

const createdAt = () => timestamp('created_at', { withTimezone: true }).notNull().defaultNow();
const updatedAt = () =>
	timestamp('updated_at', { withTimezone: true })
		.notNull()
		.defaultNow()
		.$onUpdate(() => new Date());

/** Named tax/contribution rate versions (empty seed; admin fills after accountant). */
export const schoolTaxRateVersions = pgTable(
	'school_tax_rate_versions',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		code: text('code').notNull(),
		name: jsonb('name').notNull(),
		rateBps: integer('rate_bps').notNull(),
		validFrom: date('valid_from').notNull(),
		validTo: date('valid_to'),
		createdBy: uuid('created_by').references(() => users.id),
		createdAt: createdAt()
	},
	(t) => [
		index('school_tax_rate_versions_code_from_idx').on(t.code, t.validFrom),
		uniqueIndex('school_tax_rate_versions_code_open_key')
			.on(t.code)
			.where(sql`${t.validTo} IS NULL`),
		check('school_tax_rate_versions_bps', sql`${t.rateBps} >= 0 AND ${t.rateBps} <= 10000`),
		check(
			'school_tax_rate_versions_window',
			sql`${t.validTo} IS NULL OR ${t.validTo} > ${t.validFrom}`
		),
		check('school_tax_rate_versions_code', sql`${t.code} ~ '^[a-z][a-z0-9_]{0,31}$'`)
	]
);

/** Coach pay per attended session; versions by valid_from. */
export const schoolCoachRateVersions = pgTable(
	'school_coach_rate_versions',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		coachUserId: uuid('coach_user_id')
			.notNull()
			.references(() => users.id),
		amountMinor: integer('amount_minor').notNull(),
		currency: char('currency', { length: 3 }).notNull(),
		validFrom: date('valid_from').notNull(),
		validTo: date('valid_to'),
		createdBy: uuid('created_by').references(() => users.id),
		createdAt: createdAt()
	},
	(t) => [
		index('school_coach_rate_versions_coach_from_idx').on(t.coachUserId, t.validFrom),
		uniqueIndex('school_coach_rate_versions_coach_open_key')
			.on(t.coachUserId)
			.where(sql`${t.validTo} IS NULL`),
		check('school_coach_rate_versions_amount', sql`${t.amountMinor} > 0`),
		check(
			'school_coach_rate_versions_window',
			sql`${t.validTo} IS NULL OR ${t.validTo} > ${t.validFrom}`
		)
	]
);

export const schoolPayouts = pgTable(
	'school_payouts',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		coachUserId: uuid('coach_user_id')
			.notNull()
			.references(() => users.id),
		periodFrom: date('period_from').notNull(),
		periodTo: date('period_to').notNull(),
		status: schoolPayoutStatus('status').notNull().default('draft'),
		sessionsCount: integer('sessions_count').notNull(),
		grossMinor: integer('gross_minor').notNull(),
		taxMinor: integer('tax_minor').notNull(),
		withholdMinor: integer('withhold_minor').notNull(),
		otherMinor: integer('other_minor').notNull().default(0),
		netMinor: integer('net_minor').notNull(),
		currency: char('currency', { length: 3 }).notNull(),
		ratesSnapshot: jsonb('rates_snapshot').notNull(),
		/** Manual lines: { kind: tax|withhold|other, amountMinor, comment }[] */
		manualAdjustments: jsonb('manual_adjustments').notNull().default([]),
		createdBy: uuid('created_by')
			.notNull()
			.references(() => users.id),
		confirmedAt: timestamp('confirmed_at', { withTimezone: true }),
		confirmedBy: uuid('confirmed_by').references(() => users.id),
		paidAt: timestamp('paid_at', { withTimezone: true }),
		paidBy: uuid('paid_by').references(() => users.id),
		cancelledAt: timestamp('cancelled_at', { withTimezone: true }),
		createdAt: createdAt(),
		updatedAt: updatedAt()
	},
	(t) => [
		index('school_payouts_coach_period_idx').on(t.coachUserId, t.periodFrom, t.periodTo),
		index('school_payouts_status_idx').on(t.status),
		check('school_payouts_period', sql`${t.periodTo} >= ${t.periodFrom}`),
		check('school_payouts_sessions', sql`${t.sessionsCount} >= 0`),
		check('school_payouts_gross', sql`${t.grossMinor} >= 0`),
		check('school_payouts_tax', sql`${t.taxMinor} >= 0`),
		check('school_payouts_withhold', sql`${t.withholdMinor} >= 0`),
		check('school_payouts_other', sql`${t.otherMinor} >= 0`),
		check('school_payouts_net', sql`${t.netMinor} >= 0`)
	]
);

/** Snapshot of unsettled cash sales withheld at confirm time. */
export const schoolPayoutWithholds = pgTable(
	'school_payout_withholds',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		payoutId: uuid('payout_id')
			.notNull()
			.references(() => schoolPayouts.id),
		cashSaleId: uuid('cash_sale_id')
			.notNull()
			.references(() => schoolCashSales.id),
		amountMinor: integer('amount_minor').notNull(),
		createdAt: createdAt()
	},
	(t) => [
		uniqueIndex('school_payout_withholds_payout_sale_key').on(t.payoutId, t.cashSaleId),
		index('school_payout_withholds_sale_idx').on(t.cashSaleId),
		check('school_payout_withholds_amount', sql`${t.amountMinor} > 0`)
	]
);
