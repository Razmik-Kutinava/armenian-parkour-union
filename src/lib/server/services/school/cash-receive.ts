import type { Locale } from '#lib/i18n/locales.ts';
import type { UserRole } from '../../auth/session';
import type { LimitDb } from '../../auth/rate-limit';

/* 11.10 RED stub — replaced in GREEN. */

export type CashReceiveInput = { pupilQuery: string; productId: string };
export type CashMailSend = (mail: { to: string; subject: string; text: string }) => Promise<void>;
export type CashReceiveDeps = {
	now?: Date;
	siteUrl: string;
	locale: Locale;
	send: CashMailSend;
};

export type CashReceiveResult =
	| { ok: true; saleId: string; packageId: string; paymentId: string; token: string }
	| { ok: false; reason: string };

export async function receiveCashSale(
	_db: LimitDb,
	_coach: { id: string; role: UserRole },
	_input: CashReceiveInput,
	_deps: CashReceiveDeps
): Promise<CashReceiveResult> {
	return { ok: false, reason: 'unavailable' };
}
