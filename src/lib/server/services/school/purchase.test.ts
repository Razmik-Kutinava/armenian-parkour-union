import { and, eq } from 'drizzle-orm';
import { afterAll, describe, expect, it } from 'vitest';
import { insertUser, testDb, testDbUrl } from '../../db/test-db';
import { payments } from '../../db/schema/payments';
import { schoolProducts } from '../../db/schema/school';
import { schoolLedger, schoolPackages } from '../../db/schema/school-packages';
import { bornYearsAgo } from '../consents/test-support';
import { orderSchoolPackage } from './purchase';

/* docs/10 § 5.3, § 9.1: one pending|active; bank transfer order; amount from product. */

const now = new Date('2026-12-02T12:00:00Z');
const waitMinutes = 60;

async function publishedProduct(
	tx: Parameters<Parameters<ReturnType<typeof testDb>['inRollback']>[0]>[0],
	values: Partial<typeof schoolProducts.$inferInsert> = {}
) {
	const [row] = await tx
		.insert(schoolProducts)
		.values({
			code: `pkg_${crypto.randomUUID().slice(0, 8)}`,
			kind: 'package',
			title: { en: '6 sessions' },
			sessionsCount: 6,
			durationDays: 30,
			amountMinor: 15_000,
			currency: 'AMD',
			status: 'published',
			...values
		})
		.returning();
	return row;
}

async function readyUser(
	tx: Parameters<Parameters<ReturnType<typeof testDb>['inRollback']>[0]>[0]
) {
	return insertUser(tx, {
		emailVerified: true,
		birthDate: bornYearsAgo(15, now),
		firstName: 'Ani',
		lastName: 'Sargsyan'
	});
}

describe.skipIf(!testDbUrl)('school: orderSchoolPackage', () => {
	const { inRollback, close } = testDb();
	afterAll(close);

	it('creates pending payment+package snapshot and ledger; reuses same pending product', async () => {
		await inRollback(async (tx) => {
			const user = await readyUser(tx);
			const product = await publishedProduct(tx);
			const deps = { waitMinutes, now };

			const first = await orderSchoolPackage(tx, user.id, product.id, 'en', deps);
			expect(first).toMatchObject({
				ok: true,
				reused: false,
				amountMinor: 15_000,
				currency: 'AMD'
			});
			if (!first.ok) throw new Error(first.reason);

			const [pkg] = await tx
				.select()
				.from(schoolPackages)
				.where(eq(schoolPackages.id, first.packageId));
			expect(pkg).toMatchObject({
				userId: user.id,
				productId: product.id,
				productCode: product.code,
				productKind: 'package',
				sessionsCount: 6,
				durationDays: 30,
				amountMinor: 15_000,
				currency: 'AMD',
				status: 'pending',
				remainingSessions: 6,
				paymentId: first.paymentId,
				startsAt: null,
				endsAt: null
			});

			const [pay] = await tx.select().from(payments).where(eq(payments.id, first.paymentId));
			expect(pay).toMatchObject({
				kind: 'school_package',
				status: 'pending',
				provider: 'manual',
				amountMinor: 15_000,
				currency: 'AMD',
				userId: user.id,
				locale: 'en'
			});
			expect(pay.expiresAt?.getTime()).toBe(now.getTime() + waitMinutes * 60_000);

			const [entry] = await tx
				.select()
				.from(schoolLedger)
				.where(
					and(
						eq(schoolLedger.packageId, first.packageId),
						eq(schoolLedger.entryType, 'package_purchase')
					)
				);
			expect(entry).toMatchObject({
				userId: user.id,
				deltaSessions: 0,
				paymentId: first.paymentId
			});

			const second = await orderSchoolPackage(tx, user.id, product.id, 'ru', deps);
			expect(second).toMatchObject({
				ok: true,
				reused: true,
				packageId: first.packageId,
				paymentId: first.paymentId
			});
			const packages = await tx
				.select()
				.from(schoolPackages)
				.where(eq(schoolPackages.userId, user.id));
			expect(packages).toHaveLength(1);
		});
	});

	it('refuses when not schoolReady, draft product, missing wait, or another live package', async () => {
		await inRollback(async (tx) => {
			const product = await publishedProduct(tx);
			const deps = { waitMinutes, now };

			const unverified = await insertUser(tx, {
				emailVerified: false,
				birthDate: bornYearsAgo(15, now)
			});
			expect(await orderSchoolPackage(tx, unverified.id, product.id, 'en', deps)).toEqual({
				ok: false,
				reason: 'email_unverified'
			});

			const draft = await publishedProduct(tx, {
				status: 'draft',
				code: `d_${crypto.randomUUID().slice(0, 8)}`
			});
			const user = await readyUser(tx);
			expect(await orderSchoolPackage(tx, user.id, draft.id, 'en', deps)).toEqual({
				ok: false,
				reason: 'product_unavailable'
			});

			expect(
				await orderSchoolPackage(tx, user.id, product.id, 'en', { waitMinutes: null, now })
			).toEqual({
				ok: false,
				reason: 'unavailable'
			});

			const first = await orderSchoolPackage(tx, user.id, product.id, 'en', deps);
			if (!first.ok) throw new Error(first.reason);
			const other = await publishedProduct(tx, {
				code: `other_${crypto.randomUUID().slice(0, 8)}`,
				kind: 'single',
				sessionsCount: 1,
				durationDays: null,
				amountMinor: 3_000
			});
			expect(await orderSchoolPackage(tx, user.id, other.id, 'en', deps)).toEqual({
				ok: false,
				reason: 'already_active'
			});
		});
	});
});
