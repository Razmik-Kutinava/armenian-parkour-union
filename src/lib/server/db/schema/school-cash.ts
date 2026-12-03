import { sql } from 'drizzle-orm';
import {
	char,
	check,
	index,
	integer,
	pgTable,
	text,
	timestamp,
	uniqueIndex,
	uuid
} from 'drizzle-orm/pg-core';
import { payments } from './payments';
import { schoolPackages } from './school-packages';
import { users } from './users';

/* docs/02 § 13 / 11.10: cash match via coach → pupil confirm → deposit → admin settle. */

const createdAt = () => timestamp('created_at', { withTimezone: true }).notNull().defaultNow();
const updatedAt = () =>
	timestamp('updated_at', { withTimezone: true })
		.notNull()
		.defaultNow()
		.$onUpdate(() => new Date());

export const schoolCashSales = pgTable(
	'school_cash_sales',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		coachUserId: uuid('coach_user_id')
			.notNull()
			.references(() => users.id),
		pupilUserId: uuid('pupil_user_id')
			.notNull()
			.references(() => users.id),
		packageId: uuid('package_id')
			.notNull()
			.references(() => schoolPackages.id),
		paymentId: uuid('payment_id')
			.notNull()
			.references(() => payments.id),
		amountMinor: integer('amount_minor').notNull(),
		currency: char('currency', { length: 3 }).notNull(),
		tokenHash: text('token_hash').notNull(),
		tokenExpiresAt: timestamp('token_expires_at', { withTimezone: true }).notNull(),
		pupilConfirmedAt: timestamp('pupil_confirmed_at', { withTimezone: true }),
		depositDueAt: timestamp('deposit_due_at', { withTimezone: true }),
		coachDepositedAt: timestamp('coach_deposited_at', { withTimezone: true }),
		adminConfirmedAt: timestamp('admin_confirmed_at', { withTimezone: true }),
		adminConfirmedBy: uuid('admin_confirmed_by').references(() => users.id),
		coachDepositRemindedAt: timestamp('coach_deposit_reminded_at', { withTimezone: true }),
		adminEscalatedAt: timestamp('admin_escalated_at', { withTimezone: true }),
		createdAt: createdAt(),
		updatedAt: updatedAt()
	},
	(t) => [
		uniqueIndex('school_cash_sales_package_id_key').on(t.packageId),
		uniqueIndex('school_cash_sales_payment_id_key').on(t.paymentId),
		uniqueIndex('school_cash_sales_token_hash_key').on(t.tokenHash),
		index('school_cash_sales_pupil_open_idx').on(t.pupilUserId, t.pupilConfirmedAt),
		index('school_cash_sales_coach_due_idx').on(t.coachUserId, t.depositDueAt),
		index('school_cash_sales_admin_open_idx').on(t.coachDepositedAt, t.adminConfirmedAt),
		check('school_cash_sales_amount_minor', sql`${t.amountMinor} > 0`),
		check(
			'school_cash_sales_deposit_after_confirm',
			sql`${t.coachDepositedAt} IS NULL OR ${t.pupilConfirmedAt} IS NOT NULL`
		),
		check(
			'school_cash_sales_admin_after_deposit',
			sql`${t.adminConfirmedAt} IS NULL OR ${t.coachDepositedAt} IS NOT NULL`
		)
	]
);
