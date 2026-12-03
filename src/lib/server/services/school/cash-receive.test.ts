import { eq } from 'drizzle-orm';
import { afterAll, describe, expect, it } from 'vitest';
import { insertUser, testDb, testDbUrl } from '../../db/test-db';
import { payments } from '../../db/schema/payments';
import { schoolCashSales } from '../../db/schema/school-cash';
import { schoolGroups, schoolProducts, trainingPlaces } from '../../db/schema/school';
import { schoolPackages } from '../../db/schema/school-packages';
import { bornYearsAgo } from '../consents/test-support';
import { insertCertificate } from '../exams/test-support';
import { receiveCashSale } from './cash-receive';

/* 11.10: coach receives cash → pending package + cash sale + mail token. */

const now = new Date('2026-12-03T08:00:00Z');

type Tx = Parameters<Parameters<ReturnType<typeof testDb>['inRollback']>[0]>[0];

async function coachWithGroup(tx: Tx) {
	const coach = await insertUser(tx, { emailVerified: true, role: 'member', name: 'Coach' });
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
	return coach;
}

async function pupil(tx: Tx) {
	return insertUser(tx, {
		emailVerified: true,
		birthDate: bornYearsAgo(16, now),
		firstName: 'Ani',
		lastName: 'Pupil',
		email: `pupil-${crypto.randomUUID().slice(0, 8)}@example.com`
	});
}

async function product(tx: Tx) {
	const [row] = await tx
		.insert(schoolProducts)
		.values({
			code: `cash_${crypto.randomUUID().slice(0, 8)}`,
			kind: 'package',
			title: { en: '6' },
			sessionsCount: 6,
			durationDays: 30,
			amountMinor: 15_000,
			currency: 'AMD',
			status: 'published'
		})
		.returning();
	return row;
}

describe.skipIf(!testDbUrl)('school: receiveCashSale', () => {
	const { inRollback, close } = testDb();
	afterAll(close);

	it('creates cash pending package for any schoolReady pupil; refuses non-coach', async () => {
		await inRollback(async (tx) => {
			const coach = await coachWithGroup(tx);
			const otherCoach = await coachWithGroup(tx);
			const user = await pupil(tx);
			const prod = await product(tx);
			const mails: { to: string; subject: string; text: string }[] = [];

			const ok = await receiveCashSale(
				tx,
				{ id: coach.id, role: 'member' },
				{ pupilQuery: user.email, productId: prod.id },
				{
					now,
					siteUrl: 'https://parkour.am',
					locale: 'en',
					send: async (m) => {
						mails.push(m);
					}
				}
			);
			expect(ok).toMatchObject({ ok: true });
			if (!ok.ok) throw new Error(ok.reason);

			const [sale] = await tx
				.select()
				.from(schoolCashSales)
				.where(eq(schoolCashSales.id, ok.saleId));
			expect(sale).toMatchObject({
				coachUserId: coach.id,
				pupilUserId: user.id,
				amountMinor: 15_000,
				currency: 'AMD',
				pupilConfirmedAt: null,
				coachDepositedAt: null
			});

			const [pkg] = await tx
				.select()
				.from(schoolPackages)
				.where(eq(schoolPackages.id, ok.packageId));
			expect(pkg.status).toBe('pending');

			const [pay] = await tx.select().from(payments).where(eq(payments.id, ok.paymentId));
			expect(pay).toMatchObject({
				kind: 'school_package',
				provider: 'cash',
				status: 'pending',
				amountMinor: 15_000
			});

			expect(mails).toHaveLength(1);
			expect(mails[0]?.to).toBe(user.email);
			expect(mails[0]?.text).toContain('token=');

			const stranger = await insertUser(tx, { emailVerified: true, role: 'member' });
			const denied = await receiveCashSale(
				tx,
				{ id: stranger.id, role: 'member' },
				{ pupilQuery: user.email, productId: prod.id },
				{ now, siteUrl: 'https://parkour.am', locale: 'en', send: async () => {} }
			);
			expect(denied).toEqual({ ok: false, reason: 'forbidden' });

			// Substitute coach (other group) may still sell to the same pupil once first is cancelled — blocked by live pending
			const blocked = await receiveCashSale(
				tx,
				{ id: otherCoach.id, role: 'member' },
				{ pupilQuery: user.email, productId: prod.id },
				{ now, siteUrl: 'https://parkour.am', locale: 'en', send: async () => {} }
			);
			expect(blocked).toEqual({ ok: false, reason: 'already_active' });
		});
	});
});
