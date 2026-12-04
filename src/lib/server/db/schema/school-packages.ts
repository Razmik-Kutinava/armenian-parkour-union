import { sql } from 'drizzle-orm';
import {
	type AnyPgColumn,
	char,
	check,
	index,
	integer,
	jsonb,
	pgTable,
	smallint,
	text,
	timestamp,
	uniqueIndex,
	uuid
} from 'drizzle-orm/pg-core';
import { schoolLedgerType, schoolPackageStatus, schoolProductKind } from './enums';
import { payments } from './payments';
import { schoolProducts } from './school';
import { schoolSlots } from './school-schedule';
import { users } from './users';

/* docs/02-DATABASE.md section 13 (packages, trials, ledger, guardian). */

const createdAt = () => timestamp('created_at', { withTimezone: true }).notNull().defaultNow();
const updatedAt = () =>
	timestamp('updated_at', { withTimezone: true })
		.notNull()
		.defaultNow()
		.$onUpdate(() => new Date());

/** Bought package or single visit; product fields are snapshotted at purchase. */
export const schoolPackages = pgTable(
	'school_packages',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		userId: uuid('user_id')
			.notNull()
			.references(() => users.id),
		productId: uuid('product_id')
			.notNull()
			.references(() => schoolProducts.id),
		productCode: text('product_code').notNull(),
		productKind: schoolProductKind('product_kind').notNull(),
		productTitle: jsonb('product_title').notNull(),
		sessionsCount: smallint('sessions_count').notNull(),
		durationDays: integer('duration_days'),
		amountMinor: integer('amount_minor').notNull(),
		currency: char('currency', { length: 3 }).notNull(),
		status: schoolPackageStatus('status').notNull().default('pending'),
		remainingSessions: smallint('remaining_sessions').notNull(),
		startsAt: timestamp('starts_at', { withTimezone: true }),
		endsAt: timestamp('ends_at', { withTimezone: true }),
		paymentId: uuid('payment_id').references(() => payments.id),
		remindedRemaining2At: timestamp('reminded_remaining_2_at', { withTimezone: true }),
		reminded14At: timestamp('reminded_14_at', { withTimezone: true }),
		reminded3At: timestamp('reminded_3_at', { withTimezone: true }),
		/** Wave C: one freeze per package; active while `frozen_until` > now. */
		frozenAt: timestamp('frozen_at', { withTimezone: true }),
		frozenUntil: timestamp('frozen_until', { withTimezone: true }),
		createdAt: createdAt(),
		updatedAt: updatedAt()
	},
	(t) => [
		index('school_packages_user_id_idx').on(t.userId),
		index('school_packages_status_ends_at_idx').on(t.status, t.endsAt),
		index('school_packages_payment_id_idx').on(t.paymentId),
		uniqueIndex('school_packages_one_live_key')
			.on(t.userId)
			.where(sql`${t.status} IN ('pending', 'active')`),
		check('school_packages_sessions_count', sql`${t.sessionsCount} >= 1`),
		check('school_packages_remaining', sql`${t.remainingSessions} >= 0`),
		check('school_packages_amount_minor', sql`${t.amountMinor} > 0`),
		check(
			'school_packages_ends_after_starts',
			sql`${t.startsAt} IS NULL OR ${t.endsAt} IS NULL OR ${t.endsAt} >= ${t.startsAt}`
		),
		check(
			'school_packages_freeze_window',
			sql`(${t.frozenAt} IS NULL AND ${t.frozenUntil} IS NULL) OR (${t.frozenAt} IS NOT NULL AND ${t.frozenUntil} IS NOT NULL AND ${t.frozenUntil} > ${t.frozenAt}) OR (${t.frozenAt} IS NOT NULL AND ${t.frozenUntil} IS NULL)`
		)
	]
);

/** One free trial per account; issued after email (and guardian ≤12) confirmation. */
export const schoolTrials = pgTable(
	'school_trials',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		userId: uuid('user_id')
			.notNull()
			.unique()
			.references(() => users.id),
		issuedAt: timestamp('issued_at', { withTimezone: true }).notNull(),
		expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
		consumedAt: timestamp('consumed_at', { withTimezone: true }),
		consumedSlotId: uuid('consumed_slot_id').references(() => schoolSlots.id),
		offerMailedAt: timestamp('offer_mailed_at', { withTimezone: true }),
		createdAt: createdAt(),
		updatedAt: updatedAt()
	},
	(t) => [
		index('school_trials_expires_at_idx').on(t.expiresAt),
		check('school_trials_expires_after_issued', sql`${t.expiresAt} >= ${t.issuedAt}`)
	]
);

/** Append-only school operations journal; mistakes → `reversal` row (migration 0020 trigger). */
export const schoolLedger = pgTable(
	'school_ledger',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		userId: uuid('user_id')
			.notNull()
			.references(() => users.id),
		entryType: schoolLedgerType('entry_type').notNull(),
		deltaSessions: integer('delta_sessions').notNull().default(0),
		packageId: uuid('package_id').references(() => schoolPackages.id),
		trialId: uuid('trial_id').references(() => schoolTrials.id),
		slotId: uuid('slot_id').references(() => schoolSlots.id),
		paymentId: uuid('payment_id').references(() => payments.id),
		comment: text('comment'),
		reversalOfId: uuid('reversal_of_id').references((): AnyPgColumn => schoolLedger.id),
		createdBy: uuid('created_by').references(() => users.id),
		createdAt: createdAt()
	},
	(t) => [
		index('school_ledger_user_created_idx').on(t.userId, t.createdAt.desc()),
		index('school_ledger_package_id_idx').on(t.packageId),
		index('school_ledger_slot_id_idx').on(t.slotId),
		uniqueIndex('school_ledger_reversal_once_key')
			.on(t.reversalOfId)
			.where(sql`${t.reversalOfId} IS NOT NULL`),
		check(
			'school_ledger_reversal_link',
			sql`(${t.entryType} = 'reversal') = (${t.reversalOfId} IS NOT NULL)`
		),
		check(
			'school_ledger_reversal_comment',
			sql`${t.entryType} <> 'reversal' OR btrim(coalesce(${t.comment}, '')) <> ''`
		)
	]
);

/** Email-link guardian confirmation for school pupils ≤12 (separate from federal `consents`). */
export const schoolGuardianConfirmations = pgTable(
	'school_guardian_confirmations',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		userId: uuid('user_id')
			.notNull()
			.references(() => users.id),
		guardianName: text('guardian_name').notNull(),
		guardianEmail: text('guardian_email').notNull(),
		tokenHash: text('token_hash').notNull().unique(),
		tokenExpiresAt: timestamp('token_expires_at', { withTimezone: true }).notNull(),
		confirmedAt: timestamp('confirmed_at', { withTimezone: true }),
		createdAt: createdAt(),
		updatedAt: updatedAt()
	},
	(t) => [
		index('school_guardian_confirmations_user_id_idx').on(t.userId),
		index('school_guardian_confirmations_confirmed_at_idx').on(t.confirmedAt)
	]
);
