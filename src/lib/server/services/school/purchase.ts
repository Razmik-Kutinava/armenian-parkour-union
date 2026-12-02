import { and, eq, inArray, sql } from 'drizzle-orm';
import type { Locale } from '#lib/i18n/locales.ts';
import type { LimitDb } from '../../auth/rate-limit';
import { payments } from '../../db/schema/payments';
import { schoolProducts } from '../../db/schema/school';
import { schoolLedger, schoolPackages } from '../../db/schema/school-packages';
import { isUuid } from '../users/target';
import { schoolReady, type SchoolReady } from './eligibility';

/* docs/10 § 5.3, § 9.1: bank-transfer order; one pending|active; amount from product. */

export type PurchaseDeps = { waitMinutes: number | null; now?: Date };

type Refusal = SchoolReady | 'unavailable' | 'product_unavailable' | 'already_active' | 'not_found';

export type OrderResult =
	| {
			ok: true;
			packageId: string;
			paymentId: string;
			reused: boolean;
			amountMinor: number;
			currency: string;
	  }
	| { ok: false; reason: Refusal };

async function livePackage(tx: LimitDb, userId: string) {
	const [row] = await tx
		.select({
			id: schoolPackages.id,
			productId: schoolPackages.productId,
			paymentId: schoolPackages.paymentId,
			status: schoolPackages.status
		})
		.from(schoolPackages)
		.where(
			and(eq(schoolPackages.userId, userId), inArray(schoolPackages.status, ['pending', 'active']))
		)
		.limit(1);
	return row ?? null;
}

async function reusablePending(
	tx: LimitDb,
	userId: string,
	productId: string,
	now: Date
): Promise<OrderResult | null> {
	const live = await livePackage(tx, userId);
	if (!live) return null;
	if (live.status === 'active' || live.productId !== productId || !live.paymentId) {
		return { ok: false, reason: 'already_active' };
	}
	const [pay] = await tx
		.select({
			id: payments.id,
			status: payments.status,
			expiresAt: payments.expiresAt,
			amountMinor: payments.amountMinor,
			currency: payments.currency
		})
		.from(payments)
		.where(eq(payments.id, live.paymentId));
	if (!pay || pay.status !== 'pending' || (pay.expiresAt !== null && pay.expiresAt <= now)) {
		return { ok: false, reason: 'already_active' };
	}
	return {
		ok: true,
		packageId: live.id,
		paymentId: pay.id,
		reused: true,
		amountMinor: pay.amountMinor,
		currency: pay.currency
	};
}

/**
 * Creates a pending school package + manual pending payment (wave A transfer).
 * Reuses a still-valid pending order for the same product.
 */
export async function orderSchoolPackage(
	db: LimitDb,
	userId: string,
	productId: string,
	locale: Locale,
	deps: PurchaseDeps
): Promise<OrderResult> {
	if (!isUuid(userId) || !isUuid(productId)) return { ok: false, reason: 'not_found' };
	const now = deps.now ?? new Date();
	const ready = await schoolReady(db, userId, now);
	if (ready !== 'ok') return { ok: false, reason: ready };
	if (!deps.waitMinutes) return { ok: false, reason: 'unavailable' };

	return db.transaction(async (tx): Promise<OrderResult> => {
		await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`school:${userId}:package`}))`);
		const reused = await reusablePending(tx, userId, productId, now);
		if (reused) return reused;

		const [product] = await tx
			.select()
			.from(schoolProducts)
			.where(and(eq(schoolProducts.id, productId), eq(schoolProducts.status, 'published')));
		if (!product) return { ok: false, reason: 'product_unavailable' };

		const [pay] = await tx
			.insert(payments)
			.values({
				userId,
				kind: 'school_package',
				amountMinor: product.amountMinor,
				currency: product.currency,
				provider: 'manual',
				expiresAt: new Date(now.getTime() + deps.waitMinutes! * 60_000),
				locale
			})
			.returning({ id: payments.id });

		const [pkg] = await tx
			.insert(schoolPackages)
			.values({
				userId,
				productId: product.id,
				productCode: product.code,
				productKind: product.kind,
				productTitle: product.title,
				sessionsCount: product.sessionsCount,
				durationDays: product.durationDays,
				amountMinor: product.amountMinor,
				currency: product.currency,
				status: 'pending',
				remainingSessions: product.sessionsCount,
				paymentId: pay.id
			})
			.returning({ id: schoolPackages.id });

		await tx.insert(schoolLedger).values({
			userId,
			entryType: 'package_purchase',
			deltaSessions: 0,
			packageId: pkg.id,
			paymentId: pay.id,
			createdBy: userId
		});

		return {
			ok: true,
			packageId: pkg.id,
			paymentId: pay.id,
			reused: false,
			amountMinor: product.amountMinor,
			currency: product.currency
		};
	});
}
