import { desc, eq, inArray } from 'drizzle-orm';
import { roleCan } from '../../auth/permissions';
import type { LimitDb } from '../../auth/rate-limit';
import { schoolCashSales } from '../../db/schema/school-cash';
import { schoolPayouts, schoolPayoutWithholds } from '../../db/schema/school-payouts';
import { writeAudit } from '../audit';
import { isUuid, type Actor } from '../users/target';
import { getCoachCashRestriction } from './cash-stopper';
import { computePayoutAmounts } from './payout-calc';
import { isYmd } from './yerevan-period';

/* 11.13: draft → confirm → paid (+ cancel); coach read-own.
 * 11.15b: confirm/paid refused while coach cashBlocked. */

export type DraftInput = { coachUserId: string; periodFrom: string; periodTo: string };
export type PayoutFail =
	| 'forbidden'
	| 'invalid'
	| 'not_found'
	| 'no_rate'
	| 'bad_status'
	| 'exists'
	| 'cash_hold';
export type PayoutResult = { ok: true; id: string } | { ok: false; reason: PayoutFail };
export type OkOnly = { ok: true } | { ok: false; reason: PayoutFail };

const canManage = (actor: Actor) => roleCan(actor.role, 'school.manage');

export async function draftPayout(
	db: LimitDb,
	actor: Actor,
	input: DraftInput,
	deps: { ip: string | null }
): Promise<PayoutResult> {
	if (!canManage(actor) || !isUuid(actor.id)) return { ok: false, reason: 'forbidden' };
	if (!isUuid(input.coachUserId) || !isYmd(input.periodFrom) || !isYmd(input.periodTo)) {
		return { ok: false, reason: 'invalid' };
	}
	if (input.periodTo < input.periodFrom) return { ok: false, reason: 'invalid' };

	const calc = await computePayoutAmounts(db, input.coachUserId, input.periodFrom, input.periodTo);
	if (!calc) return { ok: false, reason: 'no_rate' };

	return db.transaction(async (tx): Promise<PayoutResult> => {
		const [row] = await tx
			.insert(schoolPayouts)
			.values({
				coachUserId: input.coachUserId,
				periodFrom: input.periodFrom,
				periodTo: input.periodTo,
				status: 'draft',
				sessionsCount: calc.sessionsCount,
				grossMinor: calc.grossMinor,
				taxMinor: calc.taxMinor,
				withholdMinor: calc.withholdMinor,
				netMinor: calc.netMinor,
				currency: calc.rate.currency,
				ratesSnapshot: calc.ratesSnapshot,
				createdBy: actor.id
			})
			.returning({ id: schoolPayouts.id });
		await writeAudit(tx, {
			actorId: actor.id,
			action: 'school_payout.draft',
			entityType: 'school_payout',
			entityId: row.id,
			after: {
				sessionsCount: calc.sessionsCount,
				grossMinor: calc.grossMinor,
				taxMinor: calc.taxMinor,
				withholdMinor: calc.withholdMinor,
				netMinor: calc.netMinor
			},
			ip: deps.ip
		});
		return { ok: true, id: row.id };
	});
}

export async function confirmPayout(
	db: LimitDb,
	actor: Actor,
	payoutId: string,
	deps: { ip: string | null; now?: Date }
): Promise<OkOnly> {
	if (!canManage(actor) || !isUuid(actor.id) || !isUuid(payoutId)) {
		return { ok: false, reason: 'forbidden' };
	}
	const now = deps.now ?? new Date();
	return db.transaction(async (tx): Promise<OkOnly> => {
		const [row] = await tx
			.select()
			.from(schoolPayouts)
			.where(eq(schoolPayouts.id, payoutId))
			.for('update');
		if (!row) return { ok: false, reason: 'not_found' };
		if (row.status !== 'draft') return { ok: false, reason: 'bad_status' };
		const hold = await getCoachCashRestriction(tx, row.coachUserId, now);
		if (hold.cashBlocked) return { ok: false, reason: 'cash_hold' };

		const snap = row.ratesSnapshot as { cashSaleIds?: string[] };
		const ids = snap.cashSaleIds ?? [];
		if (ids.length) {
			const sales = await tx
				.select({ id: schoolCashSales.id, amountMinor: schoolCashSales.amountMinor })
				.from(schoolCashSales)
				.where(inArray(schoolCashSales.id, ids));
			if (sales.length) {
				await tx.insert(schoolPayoutWithholds).values(
					sales.map((s) => ({
						payoutId: row.id,
						cashSaleId: s.id,
						amountMinor: s.amountMinor
					}))
				);
			}
		}
		await tx
			.update(schoolPayouts)
			.set({ status: 'confirmed', confirmedAt: now, confirmedBy: actor.id })
			.where(eq(schoolPayouts.id, row.id));
		await writeAudit(tx, {
			actorId: actor.id,
			action: 'school_payout.confirm',
			entityType: 'school_payout',
			entityId: row.id,
			after: { status: 'confirmed' },
			ip: deps.ip
		});
		return { ok: true };
	});
}

export async function markPayoutPaid(
	db: LimitDb,
	actor: Actor,
	payoutId: string,
	deps: { ip: string | null; now?: Date }
): Promise<OkOnly> {
	if (!canManage(actor) || !isUuid(actor.id) || !isUuid(payoutId)) {
		return { ok: false, reason: 'forbidden' };
	}
	const now = deps.now ?? new Date();
	return db.transaction(async (tx): Promise<OkOnly> => {
		const [row] = await tx
			.select()
			.from(schoolPayouts)
			.where(eq(schoolPayouts.id, payoutId))
			.for('update');
		if (!row) return { ok: false, reason: 'not_found' };
		if (row.status !== 'confirmed') return { ok: false, reason: 'bad_status' };
		const hold = await getCoachCashRestriction(tx, row.coachUserId, now);
		if (hold.cashBlocked) return { ok: false, reason: 'cash_hold' };
		await tx
			.update(schoolPayouts)
			.set({ status: 'paid', paidAt: now, paidBy: actor.id })
			.where(eq(schoolPayouts.id, row.id));
		await writeAudit(tx, {
			actorId: actor.id,
			action: 'school_payout.paid',
			entityType: 'school_payout',
			entityId: row.id,
			after: { status: 'paid' },
			ip: deps.ip
		});
		return { ok: true };
	});
}

export async function cancelPayout(
	db: LimitDb,
	actor: Actor,
	payoutId: string,
	deps: { ip: string | null; now?: Date }
): Promise<OkOnly> {
	if (!canManage(actor) || !isUuid(actor.id) || !isUuid(payoutId)) {
		return { ok: false, reason: 'forbidden' };
	}
	const now = deps.now ?? new Date();
	return db.transaction(async (tx): Promise<OkOnly> => {
		const [row] = await tx
			.select()
			.from(schoolPayouts)
			.where(eq(schoolPayouts.id, payoutId))
			.for('update');
		if (!row) return { ok: false, reason: 'not_found' };
		if (row.status !== 'draft' && row.status !== 'confirmed') {
			return { ok: false, reason: 'bad_status' };
		}
		await tx
			.update(schoolPayouts)
			.set({ status: 'cancelled', cancelledAt: now })
			.where(eq(schoolPayouts.id, row.id));
		await writeAudit(tx, {
			actorId: actor.id,
			action: 'school_payout.cancel',
			entityType: 'school_payout',
			entityId: row.id,
			after: { status: 'cancelled' },
			ip: deps.ip
		});
		return { ok: true };
	});
}

export async function listPayoutsAdmin(db: LimitDb) {
	return db.select().from(schoolPayouts).orderBy(desc(schoolPayouts.createdAt)).limit(100);
}

export async function listOwnPayouts(db: LimitDb, actor: Actor) {
	if (!isUuid(actor.id)) return [];
	return db
		.select({
			id: schoolPayouts.id,
			periodFrom: schoolPayouts.periodFrom,
			periodTo: schoolPayouts.periodTo,
			status: schoolPayouts.status,
			grossMinor: schoolPayouts.grossMinor,
			taxMinor: schoolPayouts.taxMinor,
			withholdMinor: schoolPayouts.withholdMinor,
			netMinor: schoolPayouts.netMinor,
			currency: schoolPayouts.currency,
			sessionsCount: schoolPayouts.sessionsCount
		})
		.from(schoolPayouts)
		.where(eq(schoolPayouts.coachUserId, actor.id))
		.orderBy(desc(schoolPayouts.createdAt))
		.limit(50);
}
