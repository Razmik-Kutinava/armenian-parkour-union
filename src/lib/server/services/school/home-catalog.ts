import { pickLocalized, type LocalizedText } from '#lib/i18n/localized.ts';
import type { Locale } from '#lib/i18n/locales.ts';
import type { LimitDb } from '../../auth/rate-limit';
import { listBuyableProducts } from './purchase-read';

/* docs/10 § 12: published school tariffs for the public home block. */

export type HomeSchoolProduct = {
	id: string;
	code: string;
	kind: 'single' | 'package';
	title: string;
	sessionsCount: number;
	durationDays: number | null;
	amountMinor: number;
	currency: string;
};

export async function listHomeSchoolProducts(
	db: LimitDb,
	locale: Locale
): Promise<HomeSchoolProduct[]> {
	const rows = await listBuyableProducts(db);
	return rows.map((p) => ({
		id: p.id,
		code: p.code,
		kind: p.kind,
		title: pickLocalized(p.title as LocalizedText, locale),
		sessionsCount: p.sessionsCount,
		durationDays: p.durationDays,
		amountMinor: p.amountMinor,
		currency: p.currency
	}));
}
