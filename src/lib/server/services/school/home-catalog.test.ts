import { afterAll, describe, expect, it } from 'vitest';
import { testDb, testDbUrl } from '../../db/test-db';
import { schoolProducts } from '../../db/schema/school';
import { listHomeSchoolProducts } from './home-catalog';

/* docs/10 § 12 + § 16 p.1: home shows published school tariffs only, sort_order. */

describe.skipIf(!testDbUrl)('school: home catalog', () => {
	const { inRollback, close } = testDb();
	afterAll(close);

	it('published by sortOrder with localized title; draft skipped', async () => {
		await inRollback(async (tx) => {
			await tx.insert(schoolProducts).values([
				{
					code: `h_draft_${crypto.randomUUID().slice(0, 8)}`,
					kind: 'package',
					title: { en: 'Hidden', ru: 'Скрытый' },
					sessionsCount: 4,
					durationDays: 30,
					amountMinor: 10_000,
					currency: 'AMD',
					status: 'draft',
					sortOrder: 0
				},
				{
					code: `h_b_${crypto.randomUUID().slice(0, 8)}`,
					kind: 'package',
					title: { en: 'Pack B', ru: 'Пакет Б' },
					sessionsCount: 8,
					durationDays: 45,
					amountMinor: 20_000,
					currency: 'AMD',
					status: 'published',
					sortOrder: 20
				},
				{
					code: `h_a_${crypto.randomUUID().slice(0, 8)}`,
					kind: 'single',
					title: { en: 'Single A', ru: 'Разовое А' },
					sessionsCount: 1,
					durationDays: null,
					amountMinor: 5_000,
					currency: 'AMD',
					status: 'published',
					sortOrder: 10
				}
			]);

			const rows = await listHomeSchoolProducts(tx, 'ru');
			const ours = rows.filter((r) => r.title === 'Разовое А' || r.title === 'Пакет Б');
			expect(ours.map((r) => r.title)).toEqual(['Разовое А', 'Пакет Б']);
			expect(ours[0]).toMatchObject({
				code: expect.stringMatching(/^h_a_/),
				sessionsCount: 1,
				durationDays: null,
				amountMinor: 5_000,
				currency: 'AMD',
				kind: 'single'
			});
			expect(ours.some((r) => r.title === 'Скрытый' || r.title === 'Hidden')).toBe(false);
		});
	});
});
