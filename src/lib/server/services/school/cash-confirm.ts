import type { LimitDb } from '../../auth/rate-limit';

/* 11.10 RED stub — replaced in GREEN. */

export type CashConfirmLookup = { token: string } | { userId: string };
export type CashConfirmResult = { ok: true } | { ok: false; reason: string };

export async function confirmCashSale(
	_db: LimitDb,
	_lookup: CashConfirmLookup,
	_deps?: { now?: Date }
): Promise<CashConfirmResult> {
	return { ok: false, reason: 'invalid' };
}
