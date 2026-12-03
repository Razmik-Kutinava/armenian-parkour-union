import { eq } from 'drizzle-orm';
import { afterAll, describe, expect, it } from 'vitest';
import { insertUser, testDb, testDbUrl } from '../../db/test-db';
import { payments } from '../../db/schema/payments';
import { schoolCashSales } from '../../db/schema/school-cash';
import { schoolGroups, schoolProducts, trainingPlaces } from '../../db/schema/school';
import { schoolLedger, schoolPackages } from '../../db/schema/school-packages';
import { bornYearsAgo } from '../consents/test-support';
import { insertCertificate } from '../exams/test-support';
import { confirmCashSale } from './cash-confirm';
import { receiveCashSale } from './cash-receive';

/* 11.10: pupil confirm → payment paid + package active + deposit due +2 weekdays. */

const now = new Date('2026-12-03T08:00:00Z'); // Thu Yerevan

type Tx = Parameters<Parameters<ReturnType<typeof testDb>['inRollback']>[0]>[0];

async function setup(tx: Tx) {
	const coach = await insertUser(tx, { emailVerified: true, role: 'member' });
	await insertCertificate(tx, {
		userId: coach.id,
		kind: 'trainer',
		issuedBy: coach.id,
		status: 'active',
		expiresAt: new Date('2027-06-01T00:00:00Z')
	});
	const [place] = await tx
		.insert(trainingPlaces)
		.values({ title: { en: 'Hall' }, status: 'published' })
		.returning();
	await tx.insert(schoolGroups).values({
		title: { en: 'G' },
		trainerUserId: coach.id,
		defaultPlaceId: place.id,
		status: 'published'
	});
	const pupil = await insertUser(tx, {
		emailVerified: true,
		birthDate: bornYearsAgo(16, now),
		email: `p-${crypto.randomUUID().slice(0, 8)}@example.com`
	});
	const [product] = await tx
		.insert(schoolProducts)
		.values({
			code: `c_${crypto.randomUUID().slice(0, 8)}`,
			kind: 'package',
			title: { en: '6' },
			sessionsCount: 6,
			durationDays: 30,
			amountMinor: 15_000,
			currency: 'AMD',
			status: 'published'
		})
		.returning();
	return { coach, pupil, product };
}

describe.skipIf(!testDbUrl)('school: confirmCashSale', () => {
	const { inRollback, close } = testDb();
	afterAll(close);

	it('activates package on token confirm and sets due Monday after Thursday', async () => {
		await inRollback(async (tx) => {
			const { coach, pupil, product } = await setup(tx);
			let token = '';
			const received = await receiveCashSale(
				tx,
				{ id: coach.id, role: 'member' },
				{ pupilQuery: pupil.email, productId: product.id },
				{
					now,
					siteUrl: 'https://parkour.am',
					locale: 'en',
					send: async (m) => {
						const match = /token=([^&\s]+)/.exec(m.text);
						token = decodeURIComponent(match?.[1] ?? '');
					}
				}
			);
			expect(received.ok).toBe(true);
			if (!received.ok) throw new Error(received.reason);
			expect(token.length).toBeGreaterThan(20);

			const result = await confirmCashSale(tx, { token }, { now });
			expect(result).toEqual({ ok: true });

			const [pkg] = await tx
				.select()
				.from(schoolPackages)
				.where(eq(schoolPackages.id, received.packageId));
			expect(pkg.status).toBe('active');
			expect(pkg.startsAt).toBeTruthy();

			const [pay] = await tx.select().from(payments).where(eq(payments.id, received.paymentId));
			expect(pay.status).toBe('paid');

			const [sale] = await tx
				.select()
				.from(schoolCashSales)
				.where(eq(schoolCashSales.id, received.saleId));
			expect(sale.pupilConfirmedAt?.toISOString()).toBe(now.toISOString());
			expect(sale.depositDueAt?.toISOString()).toBe('2026-12-07T08:00:00.000Z');

			const [ledger] = await tx
				.select()
				.from(schoolLedger)
				.where(eq(schoolLedger.entryType, 'payment_confirmed'));
			expect(ledger?.packageId).toBe(received.packageId);

			expect(await confirmCashSale(tx, { token }, { now })).toEqual({
				ok: false,
				reason: 'already'
			});
			expect(await confirmCashSale(tx, { userId: pupil.id }, { now })).toEqual({
				ok: false,
				reason: 'already'
			});
		});
	});
});
