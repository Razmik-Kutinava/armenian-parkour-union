import type { LocalizedText } from '#lib/i18n/localized.ts';
import type { LimitDb } from '../auth/rate-limit';
import { schoolProducts } from '../db/schema/school';

type SeedProduct = {
	kind: 'single' | 'package';
	title: Required<LocalizedText>;
	sessionsCount: number;
	durationDays: number | null;
	amountMinor: number;
	currency: 'AMD';
	status: 'published';
	sortOrder: number;
};

/* docs/10-SCHOOL.md § 5.1; seed only fills missing codes (todo 11.2). */
export const SEED_SCHOOL_PRODUCTS: Record<string, SeedProduct> = {
	single: {
		kind: 'single',
		title: { en: 'Single visit', hy: 'Մեկ այց', ru: 'Разовое' },
		sessionsCount: 1,
		durationDays: null,
		amountMinor: 3000,
		currency: 'AMD',
		status: 'published',
		sortOrder: 0
	},
	package_6: {
		kind: 'package',
		title: { en: '6 sessions', hy: '6 պարապմունք', ru: 'Абонемент 6' },
		sessionsCount: 6,
		durationDays: 30,
		amountMinor: 15000,
		currency: 'AMD',
		status: 'published',
		sortOrder: 1
	},
	package_8: {
		kind: 'package',
		title: { en: '8 sessions', hy: '8 պարապմունք', ru: 'Абонемент 8' },
		sessionsCount: 8,
		durationDays: 45,
		amountMinor: 20000,
		currency: 'AMD',
		status: 'published',
		sortOrder: 2
	},
	package_12: {
		kind: 'package',
		title: { en: '12 sessions', hy: '12 պարապմունք', ru: 'Абонемент 12' },
		sessionsCount: 12,
		durationDays: 60,
		amountMinor: 25000,
		currency: 'AMD',
		status: 'published',
		sortOrder: 3
	}
};

/** Adds missing products only: price and titles edited in admin are never overwritten. */
export async function seedSchoolProducts(db: LimitDb): Promise<string[]> {
	const rows = await db
		.insert(schoolProducts)
		.values(Object.entries(SEED_SCHOOL_PRODUCTS).map(([code, product]) => ({ code, ...product })))
		.onConflictDoNothing({ target: schoolProducts.code })
		.returning({ code: schoolProducts.code });
	return rows.map((r) => r.code);
}

/**
 * One-shot align of the four § 5.1 catalog codes with SEED (insert or overwrite).
 * Does not touch other product codes. Run only after owner `go`.
 */
export async function syncSeedSchoolProducts(db: LimitDb): Promise<string[]> {
	const codes: string[] = [];
	for (const [code, product] of Object.entries(SEED_SCHOOL_PRODUCTS)) {
		const [row] = await db
			.insert(schoolProducts)
			.values({ code, ...product })
			.onConflictDoUpdate({
				target: schoolProducts.code,
				set: {
					kind: product.kind,
					title: product.title,
					sessionsCount: product.sessionsCount,
					durationDays: product.durationDays,
					amountMinor: product.amountMinor,
					currency: product.currency,
					status: product.status,
					sortOrder: product.sortOrder
				}
			})
			.returning({ code: schoolProducts.code });
		codes.push(row.code);
	}
	return codes;
}
