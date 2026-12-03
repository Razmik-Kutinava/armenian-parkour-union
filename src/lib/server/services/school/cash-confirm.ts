import { and, eq, isNull } from 'drizzle-orm';
import type { LimitDb } from '../../auth/rate-limit';
import { payments } from '../../db/schema/payments';
import { schoolCashSales } from '../../db/schema/school-cash';
import { paymentEffects, runEffects, withAfterCommit } from '../payments/effects';
import { canTransition } from '../payments/transitions';
import { writeAudit } from '../audit';
import { isUuid } from '../users/target';
import { addBusinessDays } from './cash-days';
import { cashTokenHash } from './cash-receive';

/* docs/10 § 9.2 / 11.10: pupil confirms cash → paid + active + deposit due. */

const TOKEN = /^[A-Za-z0-9_-]{43}$/;

export type CashConfirmLookup = { token: string } | { userId: string };
export type CashConfirmResult =
	| { ok: true }
	| { ok: false; reason: 'invalid' | 'expired' | 'already' | 'wrong_status' | 'not_found' };

async function loadOpenSale(db: LimitDb, lookup: CashConfirmLookup) {
	if ('token' in lookup) {
		if (!TOKEN.test(lookup.token)) return null;
		const [row] = await db
			.select()
			.from(schoolCashSales)
			.where(eq(schoolCashSales.tokenHash, cashTokenHash(lookup.token)))
			.limit(1);
		return row ?? null;
	}
	if (!isUuid(lookup.userId)) return null;
	const [row] = await db
		.select()
		.from(schoolCashSales)
		.where(
			and(eq(schoolCashSales.pupilUserId, lookup.userId), isNull(schoolCashSales.pupilConfirmedAt))
		)
		.limit(1);
	return row ?? null;
}

/** Pupil confirms via email token or open sale in cabinet. */
export async function confirmCashSale(
	db: LimitDb,
	lookup: CashConfirmLookup,
	deps: { now?: Date } = {}
): Promise<CashConfirmResult> {
	const now = deps.now ?? new Date();
	const sale = await loadOpenSale(db, lookup);
	if (!sale) {
		if ('userId' in lookup && isUuid(lookup.userId)) {
			const [prior] = await db
				.select({ id: schoolCashSales.id })
				.from(schoolCashSales)
				.where(eq(schoolCashSales.pupilUserId, lookup.userId))
				.limit(1);
			if (prior) return { ok: false, reason: 'already' };
		}
		if ('token' in lookup && TOKEN.test(lookup.token)) {
			const [prior] = await db
				.select({ id: schoolCashSales.id, pupilConfirmedAt: schoolCashSales.pupilConfirmedAt })
				.from(schoolCashSales)
				.where(eq(schoolCashSales.tokenHash, cashTokenHash(lookup.token)))
				.limit(1);
			if (prior?.pupilConfirmedAt) return { ok: false, reason: 'already' };
		}
		return { ok: false, reason: 'invalid' };
	}
	if (sale.pupilConfirmedAt) return { ok: false, reason: 'already' };
	if (sale.tokenExpiresAt <= now && 'token' in lookup) return { ok: false, reason: 'expired' };

	return withAfterCommit((after) =>
		db.transaction(async (tx): Promise<CashConfirmResult> => {
			const [locked] = await tx
				.select()
				.from(schoolCashSales)
				.where(eq(schoolCashSales.id, sale.id))
				.for('update');
			if (!locked) return { ok: false, reason: 'not_found' };
			if (locked.pupilConfirmedAt) return { ok: false, reason: 'already' };

			const [payment] = await tx
				.select()
				.from(payments)
				.where(eq(payments.id, locked.paymentId))
				.for('update');
			if (!payment) return { ok: false, reason: 'not_found' };
			if (!canTransition(payment.status, 'paid')) return { ok: false, reason: 'wrong_status' };

			const [paid] = await tx
				.update(payments)
				.set({
					status: 'paid',
					paidAt: now,
					confirmedBy: locked.pupilUserId,
					needsReview: false
				})
				.where(eq(payments.id, payment.id))
				.returning();
			await runEffects(tx, paymentEffects, paid, after);

			const due = addBusinessDays(now, 2);
			await tx
				.update(schoolCashSales)
				.set({ pupilConfirmedAt: now, depositDueAt: due })
				.where(eq(schoolCashSales.id, locked.id));

			await writeAudit(tx, {
				actorId: locked.pupilUserId,
				action: 'school_cash.pupil_confirm',
				entityType: 'school_cash_sale',
				entityId: locked.id,
				after: { paymentId: payment.id, depositDueAt: due.toISOString() },
				ip: null
			});
			return { ok: true };
		})
	);
}
