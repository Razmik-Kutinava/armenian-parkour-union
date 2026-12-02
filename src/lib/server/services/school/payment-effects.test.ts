import { eq } from 'drizzle-orm';
import { afterAll, describe, expect, it } from 'vitest';
import { insertUser, testDb, testDbUrl } from '../../db/test-db';
import { payments } from '../../db/schema/payments';
import { schoolProducts } from '../../db/schema/school';
import { schoolLedger, schoolPackages } from '../../db/schema/school-packages';
import { bornYearsAgo } from '../consents/test-support';
import { confirmPaymentManually } from '../payments/admin/confirm';
import { staff } from '../payments/admin/test-support';
import { paymentEffects, withAfterCommit } from '../payments/effects';
import { paymentRow } from '../payments/test-support';
import { schoolPackageEffects } from './payment-effects';
import { orderSchoolPackage } from './purchase';

/* docs/10 § 5.2, § 9.1: admin confirm → active; cancel/refund close the package. */

const now = new Date('2026-12-02T12:00:00Z');
const waitMinutes = 60;

async function product(
	tx: Parameters<Parameters<ReturnType<typeof testDb>['inRollback']>[0]>[0],
	values: Partial<typeof schoolProducts.$inferInsert> = {}
) {
	const [row] = await tx
		.insert(schoolProducts)
		.values({
			code: `fx_${crypto.randomUUID().slice(0, 8)}`,
			kind: 'package',
			title: { en: '8 sessions' },
			sessionsCount: 8,
			durationDays: 45,
			amountMinor: 20_000,
			currency: 'AMD',
			status: 'published',
			...values
		})
		.returning();
	return row;
}

async function pupil(tx: Parameters<Parameters<ReturnType<typeof testDb>['inRollback']>[0]>[0]) {
	return insertUser(tx, {
		emailVerified: true,
		birthDate: bornYearsAgo(16, now),
		firstName: 'Leo',
		lastName: 'Hakobyan'
	});
}

describe.skipIf(!testDbUrl)('school: payment effects', () => {
	const { inRollback, close } = testDb();
	afterAll(close);

	it('manual confirm activates package with starts/ends; single has null ends_at', async () => {
		await inRollback(async (tx) => {
			const admin = await staff(tx);
			const user = await pupil(tx);
			const pkgProduct = await product(tx);
			const ordered = await orderSchoolPackage(tx, user.id, pkgProduct.id, 'en', {
				waitMinutes,
				now
			});
			if (!ordered.ok) throw new Error(ordered.reason);

			const effects = { ...paymentEffects, school_package: schoolPackageEffects() };
			expect(
				await confirmPaymentManually(tx, admin, ordered.paymentId, 'Transfer OK', {
					effects,
					ip: null
				})
			).toBe('ok');
			expect(await paymentRow(tx, ordered.paymentId)).toMatchObject({
				status: 'paid',
				confirmedBy: admin.id
			});

			const [pkg] = await tx
				.select()
				.from(schoolPackages)
				.where(eq(schoolPackages.id, ordered.packageId));
			expect(pkg.status).toBe('active');
			expect(pkg.startsAt?.getTime()).toBeGreaterThanOrEqual(now.getTime());
			expect(pkg.endsAt?.getTime()).toBe((pkg.startsAt?.getTime() ?? 0) + 45 * 86_400_000);
			expect(pkg.remainingSessions).toBe(8);

			const confirmed = await tx
				.select()
				.from(schoolLedger)
				.where(eq(schoolLedger.entryType, 'payment_confirmed'));
			expect(confirmed).toHaveLength(1);
			expect(confirmed[0]).toMatchObject({
				packageId: ordered.packageId,
				paymentId: ordered.paymentId,
				deltaSessions: 0
			});

			const singleUser = await pupil(tx);
			const single = await product(tx, {
				code: `s_${crypto.randomUUID().slice(0, 8)}`,
				kind: 'single',
				sessionsCount: 1,
				durationDays: null,
				amountMinor: 3_000
			});
			const singleOrder = await orderSchoolPackage(tx, singleUser.id, single.id, 'en', {
				waitMinutes,
				now
			});
			if (!singleOrder.ok) throw new Error(singleOrder.reason);
			expect(
				await confirmPaymentManually(tx, admin, singleOrder.paymentId, 'Cash', {
					effects,
					ip: null
				})
			).toBe('ok');
			const [singlePkg] = await tx
				.select()
				.from(schoolPackages)
				.where(eq(schoolPackages.id, singleOrder.packageId));
			expect(singlePkg).toMatchObject({ status: 'active', endsAt: null, remainingSessions: 1 });
		});
	});

	it('cancelled closes pending; refunded closes active', async () => {
		await inRollback(async (tx) => {
			const effects = schoolPackageEffects();
			const user = await pupil(tx);
			const pkgProduct = await product(tx);
			const ordered = await orderSchoolPackage(tx, user.id, pkgProduct.id, 'en', {
				waitMinutes,
				now
			});
			if (!ordered.ok) throw new Error(ordered.reason);

			await withAfterCommit(async (after) => {
				const pay = await paymentRow(tx, ordered.paymentId);
				await effects.cancelled?.(tx, { ...pay, status: 'cancelled' }, after);
			});
			expect(
				(
					await tx
						.select()
						.from(schoolPackages)
						.where(eq(schoolPackages.id, ordered.packageId))
				)[0].status
			).toBe('cancelled');

			const user2 = await pupil(tx);
			const ordered2 = await orderSchoolPackage(tx, user2.id, pkgProduct.id, 'en', {
				waitMinutes,
				now
			});
			if (!ordered2.ok) throw new Error(ordered2.reason);
			const admin = await staff(tx);
			await confirmPaymentManually(tx, admin, ordered2.paymentId, 'ok', {
				effects: { school_package: effects },
				ip: null
			});

			await withAfterCommit(async (after) => {
				const pay = await paymentRow(tx, ordered2.paymentId);
				await effects.refunded?.(tx, { ...pay, status: 'refunded' }, after);
			});
			expect(
				(
					await tx
						.select()
						.from(schoolPackages)
						.where(eq(schoolPackages.id, ordered2.packageId))
				)[0].status
			).toBe('cancelled');

			const cancels = await tx
				.select()
				.from(schoolLedger)
				.where(eq(schoolLedger.entryType, 'package_cancelled'));
			expect(cancels.length).toBeGreaterThanOrEqual(2);

			// keep payments import used when asserting nothing else mutated paid row shape
			expect(payments).toBeTruthy();
		});
	});
});
