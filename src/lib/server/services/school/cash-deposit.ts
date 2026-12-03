import type { UserRole } from '../../auth/session';
import type { LimitDb } from '../../auth/rate-limit';

/* 11.10 RED stub — replaced in GREEN. */

export type CashDepositResult = { ok: true } | { ok: false; reason: string };

export async function markCashDeposited(
	_db: LimitDb,
	_coach: { id: string; role: UserRole },
	_saleId: string,
	_deps: { now?: Date; ip: string | null }
): Promise<CashDepositResult> {
	return { ok: false, reason: 'not_found' };
}

export async function confirmCashSettled(
	_db: LimitDb,
	_admin: { id: string; role: UserRole },
	_saleId: string,
	_deps: { now?: Date; ip: string | null }
): Promise<CashDepositResult> {
	return { ok: false, reason: 'not_found' };
}
