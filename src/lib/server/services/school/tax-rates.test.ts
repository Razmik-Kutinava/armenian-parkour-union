import { and, eq, isNull } from 'drizzle-orm';
import { afterAll, describe, expect, it } from 'vitest';
import { insertUser, testDb, testDbUrl } from '../../db/test-db';
import { schoolTaxRateVersions } from '../../db/schema/school-payouts';
import { addTaxRateVersion, listTaxRateCodes } from './tax-rates';

/* 11.13: named tax rates with valid_from versions; empty seed. */

type Tx = Parameters<Parameters<ReturnType<typeof testDb>['inRollback']>[0]>[0];

describe.skipIf(!testDbUrl)('school: tax rate versions', () => {
	const { inRollback, close } = testDb();
	afterAll(close);

	it('admin adds version; closes previous open row for same code; member forbidden', async () => {
		await inRollback(async (tx: Tx) => {
			const admin = await insertUser(tx, { role: 'admin', emailVerified: true });
			const member = await insertUser(tx, { role: 'member', emailVerified: true });

			const denied = await addTaxRateVersion(
				tx,
				{ id: member.id, role: 'member' },
				{
					code: 'income',
					name: { en: 'Income', hy: 'Եկամուտ', ru: 'Подоходный' },
					rateBps: 2000,
					validFrom: '2026-01-01'
				},
				{ ip: null }
			);
			expect(denied).toEqual({ ok: false, reason: 'forbidden' });

			const first = await addTaxRateVersion(
				tx,
				{ id: admin.id, role: 'admin' },
				{
					code: 'income',
					name: { en: 'Income', hy: 'Եկամուտ', ru: 'Подоходный' },
					rateBps: 2000,
					validFrom: '2026-01-01'
				},
				{ ip: null }
			);
			expect(first).toMatchObject({ ok: true });

			const second = await addTaxRateVersion(
				tx,
				{ id: admin.id, role: 'admin' },
				{
					code: 'income',
					name: { en: 'Income', hy: 'Եկամուտ', ru: 'Подоходный' },
					rateBps: 1500,
					validFrom: '2026-07-01'
				},
				{ ip: null }
			);
			expect(second).toMatchObject({ ok: true });

			const rows = await tx
				.select()
				.from(schoolTaxRateVersions)
				.where(eq(schoolTaxRateVersions.code, 'income'));
			expect(rows).toHaveLength(2);
			const closed = rows.find((r) => r.rateBps === 2000);
			const open = rows.find((r) => r.rateBps === 1500);
			expect(closed?.validTo).toBe('2026-07-01');
			expect(open?.validTo).toBeNull();

			const codes = await listTaxRateCodes(tx);
			expect(codes.some((c) => c.code === 'income')).toBe(true);

			const stillOpen = await tx
				.select()
				.from(schoolTaxRateVersions)
				.where(
					and(eq(schoolTaxRateVersions.code, 'income'), isNull(schoolTaxRateVersions.validTo))
				);
			expect(stillOpen).toHaveLength(1);
			expect(stillOpen[0]?.rateBps).toBe(1500);
		});
	});
});
