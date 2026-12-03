import { and, asc, eq, isNotNull, isNull, lte, sql, sum } from 'drizzle-orm';
import type { Locale } from '#lib/i18n/locales.ts';
import { formatPrice } from '#lib/money.ts';
import type { LimitDb } from '../../auth/rate-limit';
import type { Mail } from '../../mail/resend';
import { schoolCashSales } from '../../db/schema/school-cash';
import { users } from '../../db/schema/users';
import { isUuid } from '../users/target';
import { schoolCashAdminEscalateMail, schoolCashCoachRemindMail } from './cash-mail';

/* docs/10 § 9.2 / 11.11: overdue cash → remind/escalate; ladder cash then scan. */

export const PACKAGE_UNIT_MINOR = 15_000;
export const SCAN_OVERDUE_DAYS = 7;
const DAY_MS = 86_400_000;

export type CashLevels = {
	stopper: boolean;
	cashBlocked: boolean;
	scanBlocked: boolean;
};

export type CoachCashRestriction = CashLevels & {
	debtMinor: number;
	oldestOverdueAt: Date | null;
};

export function coachCashLevels(input: {
	debtMinor: number;
	oldestOverdueAt: Date | null;
	now: Date;
}): CashLevels {
	const overdue = input.debtMinor > 0 && input.oldestOverdueAt !== null;
	const weekHold =
		overdue && input.now.getTime() - input.oldestOverdueAt!.getTime() >= SCAN_OVERDUE_DAYS * DAY_MS;
	return {
		stopper: overdue,
		cashBlocked: overdue || input.debtMinor >= PACKAGE_UNIT_MINOR,
		scanBlocked: weekHold || input.debtMinor >= PACKAGE_UNIT_MINOR * 3
	};
}

export async function getCoachCashRestriction(
	db: LimitDb,
	coachUserId: string,
	now = new Date()
): Promise<CoachCashRestriction> {
	if (!isUuid(coachUserId)) {
		return {
			debtMinor: 0,
			oldestOverdueAt: null,
			...coachCashLevels({ debtMinor: 0, oldestOverdueAt: null, now })
		};
	}
	const [agg] = await db
		.select({
			debtMinor: sql<number>`coalesce(${sum(schoolCashSales.amountMinor)}, 0)`.mapWith(Number),
			oldestOverdueAt: sql<Date | null>`min(${schoolCashSales.depositDueAt})`.mapWith((v) =>
				v ? new Date(v as string | Date) : null
			)
		})
		.from(schoolCashSales)
		.where(
			and(
				eq(schoolCashSales.coachUserId, coachUserId),
				isNotNull(schoolCashSales.pupilConfirmedAt),
				isNull(schoolCashSales.coachDepositedAt),
				isNotNull(schoolCashSales.depositDueAt),
				lte(schoolCashSales.depositDueAt, now)
			)
		);
	const debtMinor = agg?.debtMinor ?? 0;
	const oldestOverdueAt = debtMinor > 0 ? (agg?.oldestOverdueAt ?? null) : null;
	return { debtMinor, oldestOverdueAt, ...coachCashLevels({ debtMinor, oldestOverdueAt, now }) };
}

export type CashStopperDeps = {
	send: (mail: Mail) => Promise<void>;
	siteUrl: string | undefined;
	now?: Date;
};

export type CashStopperSummary = { reminded: number; escalated: number };

async function activeAdmins(db: LimitDb) {
	return db
		.select({
			email: users.email,
			locale: users.locale,
			firstName: users.firstName,
			name: users.name
		})
		.from(users)
		.where(and(eq(users.role, 'admin'), eq(users.status, 'active'), isNull(users.deletedAt)))
		.orderBy(asc(users.id));
}

/** Daily cron: one coach remind + one admin escalate per overdue undeposited sale. */
export async function runCashStopperDaily(
	db: LimitDb,
	deps: CashStopperDeps
): Promise<CashStopperSummary> {
	const now = deps.now ?? new Date();
	const siteUrl = deps.siteUrl ?? 'https://parkour.am';
	const rows = await db
		.select({
			id: schoolCashSales.id,
			amountMinor: schoolCashSales.amountMinor,
			currency: schoolCashSales.currency,
			depositDueAt: schoolCashSales.depositDueAt,
			coachDepositRemindedAt: schoolCashSales.coachDepositRemindedAt,
			adminEscalatedAt: schoolCashSales.adminEscalatedAt,
			coachEmail: users.email,
			coachLocale: users.locale,
			coachFirstName: users.firstName,
			coachName: users.name
		})
		.from(schoolCashSales)
		.innerJoin(users, eq(users.id, schoolCashSales.coachUserId))
		.where(
			and(
				isNotNull(schoolCashSales.pupilConfirmedAt),
				isNull(schoolCashSales.coachDepositedAt),
				isNotNull(schoolCashSales.depositDueAt),
				lte(schoolCashSales.depositDueAt, now),
				eq(users.status, 'active'),
				isNull(users.deletedAt)
			)
		);

	let reminded = 0;
	let escalated = 0;
	const admins = rows.some((r) => !r.adminEscalatedAt) ? await activeAdmins(db) : [];

	for (const row of rows) {
		const amountLabel = formatPrice(row.amountMinor, row.currency, 'en');
		const due = row.depositDueAt!;
		if (!row.coachDepositRemindedAt) {
			const [claimed] = await db
				.update(schoolCashSales)
				.set({ coachDepositRemindedAt: now })
				.where(and(eq(schoolCashSales.id, row.id), isNull(schoolCashSales.coachDepositRemindedAt)))
				.returning({ id: schoolCashSales.id });
			if (claimed) {
				reminded += 1;
				try {
					await deps.send(
						schoolCashCoachRemindMail({
							to: row.coachEmail,
							locale: (row.coachLocale as Locale) || 'en',
							amountLabel,
							dueAt: due,
							siteUrl,
							firstName: row.coachFirstName,
							name: row.coachName
						})
					);
				} catch (error) {
					console.error(`school cash ${row.id}: coach remind not sent`, error);
				}
			}
		}
		if (!row.adminEscalatedAt && admins.length > 0) {
			const [claimed] = await db
				.update(schoolCashSales)
				.set({ adminEscalatedAt: now })
				.where(and(eq(schoolCashSales.id, row.id), isNull(schoolCashSales.adminEscalatedAt)))
				.returning({ id: schoolCashSales.id });
			if (claimed) {
				escalated += 1;
				for (const admin of admins) {
					try {
						await deps.send(
							schoolCashAdminEscalateMail({
								to: admin.email,
								locale: (admin.locale as Locale) || 'en',
								amountLabel,
								dueAt: due,
								coachName: row.coachName || row.coachEmail,
								siteUrl
							})
						);
					} catch (error) {
						console.error(`school cash ${row.id}: admin escalate not sent`, error);
					}
				}
			}
		}
	}
	return { reminded, escalated };
}
