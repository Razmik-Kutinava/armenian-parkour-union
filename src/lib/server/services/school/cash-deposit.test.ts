import { eq } from 'drizzle-orm';
import { afterAll, describe, expect, it } from 'vitest';
import { insertUser, testDb, testDbUrl } from '../../db/test-db';
import { schoolCashSales } from '../../db/schema/school-cash';
import { schoolGroups, schoolProducts, trainingPlaces } from '../../db/schema/school';
import { bornYearsAgo } from '../consents/test-support';
import { insertCertificate } from '../exams/test-support';
import { confirmCashSale } from './cash-confirm';
import { confirmCashSettled, markCashDeposited } from './cash-deposit';
import { receiveCashSale } from './cash-receive';

/* 11.10: coach marks deposited → admin settles on bank sight. */

const now = new Date('2026-12-03T08:00:00Z');

type Tx = Parameters<Parameters<ReturnType<typeof testDb>['inRollback']>[0]>[0];

async function matchedSale(tx: Tx) {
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
		email: `d-${crypto.randomUUID().slice(0, 8)}@example.com`
	});
	const [product] = await tx
		.insert(schoolProducts)
		.values({
			code: `d_${crypto.randomUUID().slice(0, 8)}`,
			kind: 'single',
			title: { en: '1' },
			sessionsCount: 1,
			durationDays: null,
			amountMinor: 3_000,
			currency: 'AMD',
			status: 'published'
		})
		.returning();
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
				token = decodeURIComponent(/token=([^&\s]+)/.exec(m.text)?.[1] ?? '');
			}
		}
	);
	if (!received.ok) throw new Error(received.reason);
	await confirmCashSale(tx, { token }, { now });
	return { coach, saleId: received.saleId };
}

describe.skipIf(!testDbUrl)('school: cash deposit settle', () => {
	const { inRollback, close } = testDb();
	afterAll(close);

	it('coach deposits then admin settles; order enforced', async () => {
		await inRollback(async (tx) => {
			const { coach, saleId } = await matchedSale(tx);
			const admin = await insertUser(tx, { emailVerified: true, role: 'admin' });

			expect(
				await confirmCashSettled(tx, { id: admin.id, role: 'admin' }, saleId, {
					now,
					ip: null
				})
			).toEqual({ ok: false, reason: 'not_deposited' });

			expect(
				await markCashDeposited(tx, { id: coach.id, role: 'member' }, saleId, { now, ip: null })
			).toEqual({ ok: true });

			const [mid] = await tx.select().from(schoolCashSales).where(eq(schoolCashSales.id, saleId));
			expect(mid.coachDepositedAt?.toISOString()).toBe(now.toISOString());
			expect(mid.adminConfirmedAt).toBeNull();

			expect(
				await confirmCashSettled(tx, { id: admin.id, role: 'admin' }, saleId, {
					now: new Date(now.getTime() + 60_000),
					ip: '1.1.1.1'
				})
			).toEqual({ ok: true });

			const [done] = await tx.select().from(schoolCashSales).where(eq(schoolCashSales.id, saleId));
			expect(done.adminConfirmedAt).toBeTruthy();
			expect(done.adminConfirmedBy).toBe(admin.id);

			expect(
				await markCashDeposited(tx, { id: coach.id, role: 'member' }, saleId, { now, ip: null })
			).toEqual({ ok: false, reason: 'already' });
		});
	});
});
