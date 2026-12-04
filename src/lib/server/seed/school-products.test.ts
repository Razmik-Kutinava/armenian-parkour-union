import { eq, inArray, sql } from 'drizzle-orm';
import { afterAll, describe, expect, it } from 'vitest';
import { localizedText } from '#lib/validation/site-settings.ts';
import { schoolProducts } from '../db/schema/school';
import { testDb, testDbUrl } from '../db/test-db';
import {
	SEED_SCHOOL_PRODUCTS,
	seedSchoolProducts,
	syncSeedSchoolProducts
} from './school-products';

/* docs/10-SCHOOL.md § 5.1; codes — docs/todo.md 11.2. */
const EXPECTED = {
	single: { kind: 'single', sessionsCount: 1, durationDays: null, amountMinor: 3000 },
	package_6: { kind: 'package', sessionsCount: 6, durationDays: 30, amountMinor: 15000 },
	package_8: { kind: 'package', sessionsCount: 8, durationDays: 45, amountMinor: 20000 },
	package_12: { kind: 'package', sessionsCount: 12, durationDays: 60, amountMinor: 25000 }
};
const CODES = Object.keys(EXPECTED);

describe('seed: school products values', () => {
	it('catalog matches docs/10 § 5.1 (todo 11.2)', () => {
		expect(Object.keys(SEED_SCHOOL_PRODUCTS).sort()).toEqual(CODES.sort());
		for (const [code, row] of Object.entries(EXPECTED)) {
			expect(SEED_SCHOOL_PRODUCTS[code], code).toMatchObject({
				...row,
				currency: 'AMD',
				status: 'published'
			});
		}
	});

	it('titles in all three languages', () => {
		for (const [code, product] of Object.entries(SEED_SCHOOL_PRODUCTS)) {
			expect(localizedText(200).safeParse(product.title).success, code).toBe(true);
			expect(Object.keys(product.title).sort(), code).toEqual(['en', 'hy', 'ru']);
		}
	});
});

describe.skipIf(!testDbUrl)('seed: school products in the database', () => {
	const { inRollback, close } = testDb();
	afterAll(close);

	it('adds missing products and never overwrites one edited by the owner', async () => {
		await inRollback(async (tx) => {
			await tx
				.update(schoolProducts)
				.set({ code: sql`'old-' || ${schoolProducts.id}` })
				.where(inArray(schoolProducts.code, CODES));
			await tx.insert(schoolProducts).values({
				code: 'single',
				kind: 'single',
				title: { en: 'Edited' },
				sessionsCount: 1,
				amountMinor: 1,
				status: 'draft',
				sortOrder: 99
			});

			const added = await seedSchoolProducts(tx);
			expect(added.sort()).toEqual(CODES.filter((c) => c !== 'single').sort());
			const [edited] = await tx
				.select()
				.from(schoolProducts)
				.where(eq(schoolProducts.code, 'single'));
			expect(edited).toMatchObject({ title: { en: 'Edited' }, amountMinor: 1, status: 'draft' });
			expect(await seedSchoolProducts(tx)).toEqual([]);
		});
	});

	it('sync overwrites the four § 5.1 codes to seed values', async () => {
		await inRollback(async (tx) => {
			await tx
				.update(schoolProducts)
				.set({ code: sql`'old-' || ${schoolProducts.id}` })
				.where(inArray(schoolProducts.code, CODES));
			await tx.insert(schoolProducts).values({
				code: 'package_6',
				kind: 'package',
				title: { en: 'Stale' },
				sessionsCount: 6,
				durationDays: 60,
				amountMinor: 999,
				status: 'draft',
				sortOrder: 50
			});

			const synced = await syncSeedSchoolProducts(tx);
			expect(synced.sort()).toEqual(CODES.sort());
			const rows = await tx
				.select()
				.from(schoolProducts)
				.where(inArray(schoolProducts.code, CODES));
			expect(rows).toHaveLength(4);
			for (const row of rows) {
				expect(row).toMatchObject({
					...EXPECTED[row.code as keyof typeof EXPECTED],
					status: 'published',
					currency: 'AMD'
				});
				expect(row.title).toEqual(SEED_SCHOOL_PRODUCTS[row.code].title);
			}
		});
	});
});
