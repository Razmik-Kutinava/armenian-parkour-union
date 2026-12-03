import { and, asc, eq, isNotNull, isNull } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { roleCan } from '../../auth/permissions';
import type { UserRole } from '../../auth/session';
import type { LimitDb } from '../../auth/rate-limit';
import { schoolCashSales } from '../../db/schema/school-cash';
import { users } from '../../db/schema/users';
import { writeAudit } from '../audit';
import { isUuid } from '../users/target';

/* docs/10 § 9.2 / 11.10–11.11: coach deposit → admin settle; open overdue list. */

const cashPupil = alias(users, 'cash_pupil');
const cashCoach = alias(users, 'cash_coach');

export type CashDepositResult =
	| { ok: true }
	| {
			ok: false;
			reason: 'not_found' | 'forbidden' | 'not_confirmed' | 'not_deposited' | 'already';
	  };

/** Coach (owner of the sale) marks cash handed to the federation account. */
export async function markCashDeposited(
	db: LimitDb,
	coach: { id: string; role: UserRole },
	saleId: string,
	deps: { now?: Date; ip: string | null }
): Promise<CashDepositResult> {
	if (!isUuid(saleId) || !isUuid(coach.id)) return { ok: false, reason: 'not_found' };
	const now = deps.now ?? new Date();
	return db.transaction(async (tx): Promise<CashDepositResult> => {
		const [sale] = await tx
			.select()
			.from(schoolCashSales)
			.where(eq(schoolCashSales.id, saleId))
			.for('update');
		if (!sale) return { ok: false, reason: 'not_found' };
		const admin = roleCan(coach.role, 'school.manage');
		if (!admin && sale.coachUserId !== coach.id) return { ok: false, reason: 'forbidden' };
		if (!sale.pupilConfirmedAt) return { ok: false, reason: 'not_confirmed' };
		if (sale.coachDepositedAt) return { ok: false, reason: 'already' };

		await tx
			.update(schoolCashSales)
			.set({ coachDepositedAt: now })
			.where(eq(schoolCashSales.id, sale.id));
		await writeAudit(tx, {
			actorId: coach.id,
			action: 'school_cash.deposit',
			entityType: 'school_cash_sale',
			entityId: sale.id,
			after: { coachDepositedAt: now.toISOString() },
			ip: deps.ip
		});
		return { ok: true };
	});
}

/** Admin confirms the amount is on the federation account → cash cycle settled. */
export async function confirmCashSettled(
	db: LimitDb,
	admin: { id: string; role: UserRole },
	saleId: string,
	deps: { now?: Date; ip: string | null }
): Promise<CashDepositResult> {
	if (!isUuid(saleId) || !isUuid(admin.id)) return { ok: false, reason: 'not_found' };
	if (!roleCan(admin.role, 'school.manage')) return { ok: false, reason: 'forbidden' };
	const now = deps.now ?? new Date();
	return db.transaction(async (tx): Promise<CashDepositResult> => {
		const [sale] = await tx
			.select()
			.from(schoolCashSales)
			.where(eq(schoolCashSales.id, saleId))
			.for('update');
		if (!sale) return { ok: false, reason: 'not_found' };
		if (!sale.pupilConfirmedAt) return { ok: false, reason: 'not_confirmed' };
		if (!sale.coachDepositedAt) return { ok: false, reason: 'not_deposited' };
		if (sale.adminConfirmedAt) return { ok: false, reason: 'already' };

		await tx
			.update(schoolCashSales)
			.set({ adminConfirmedAt: now, adminConfirmedBy: admin.id })
			.where(eq(schoolCashSales.id, sale.id));
		await writeAudit(tx, {
			actorId: admin.id,
			action: 'school_cash.settle',
			entityType: 'school_cash_sale',
			entityId: sale.id,
			after: { adminConfirmedAt: now.toISOString() },
			ip: deps.ip
		});
		return { ok: true };
	});
}

export async function listCoachCashSales(db: LimitDb, coachUserId: string) {
	if (!isUuid(coachUserId)) return [];
	return db
		.select({
			id: schoolCashSales.id,
			amountMinor: schoolCashSales.amountMinor,
			currency: schoolCashSales.currency,
			pupilConfirmedAt: schoolCashSales.pupilConfirmedAt,
			depositDueAt: schoolCashSales.depositDueAt,
			coachDepositedAt: schoolCashSales.coachDepositedAt,
			adminConfirmedAt: schoolCashSales.adminConfirmedAt,
			pupilEmail: users.email,
			pupilName: users.name
		})
		.from(schoolCashSales)
		.innerJoin(users, eq(users.id, schoolCashSales.pupilUserId))
		.where(eq(schoolCashSales.coachUserId, coachUserId))
		.orderBy(asc(schoolCashSales.createdAt));
}

export async function listOpenCashSettlements(db: LimitDb) {
	return db
		.select({
			id: schoolCashSales.id,
			amountMinor: schoolCashSales.amountMinor,
			currency: schoolCashSales.currency,
			coachDepositedAt: schoolCashSales.coachDepositedAt,
			depositDueAt: schoolCashSales.depositDueAt,
			coachUserId: schoolCashSales.coachUserId,
			pupilEmail: users.email,
			pupilName: users.name
		})
		.from(schoolCashSales)
		.innerJoin(users, eq(users.id, schoolCashSales.pupilUserId))
		.where(
			and(isNotNull(schoolCashSales.coachDepositedAt), isNull(schoolCashSales.adminConfirmedAt))
		)
		.orderBy(asc(schoolCashSales.coachDepositedAt));
}

/** Confirmed by pupil, not yet deposited by coach (in window or overdue). */
export async function listOpenCashDeposits(db: LimitDb, now = new Date()) {
	const rows = await db
		.select({
			id: schoolCashSales.id,
			amountMinor: schoolCashSales.amountMinor,
			currency: schoolCashSales.currency,
			depositDueAt: schoolCashSales.depositDueAt,
			coachUserId: schoolCashSales.coachUserId,
			coachEmail: cashCoach.email,
			coachName: cashCoach.name,
			pupilEmail: cashPupil.email,
			pupilName: cashPupil.name
		})
		.from(schoolCashSales)
		.innerJoin(cashCoach, eq(cashCoach.id, schoolCashSales.coachUserId))
		.innerJoin(cashPupil, eq(cashPupil.id, schoolCashSales.pupilUserId))
		.where(
			and(isNotNull(schoolCashSales.pupilConfirmedAt), isNull(schoolCashSales.coachDepositedAt))
		)
		.orderBy(asc(schoolCashSales.depositDueAt));
	return rows.map((r) => ({
		...r,
		overdue: Boolean(r.depositDueAt && r.depositDueAt.getTime() <= now.getTime())
	}));
}

export async function openCashSaleForPupil(db: LimitDb, pupilUserId: string) {
	if (!isUuid(pupilUserId)) return null;
	const [row] = await db
		.select()
		.from(schoolCashSales)
		.where(
			and(eq(schoolCashSales.pupilUserId, pupilUserId), isNull(schoolCashSales.pupilConfirmedAt))
		)
		.limit(1);
	return row ?? null;
}
