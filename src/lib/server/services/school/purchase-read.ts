import { and, asc, eq, inArray } from 'drizzle-orm';
import type { LimitDb } from '../../auth/rate-limit';
import { payments } from '../../db/schema/payments';
import { schoolProducts } from '../../db/schema/school';
import { schoolPackages } from '../../db/schema/school-packages';
import { isUuid } from '../users/target';

/* Cabinet read helpers for school package purchase (docs/10 § 9.1). */

/** Published catalog for the cabinet buy page. */
export async function listBuyableProducts(db: LimitDb) {
	return db
		.select({
			id: schoolProducts.id,
			code: schoolProducts.code,
			kind: schoolProducts.kind,
			title: schoolProducts.title,
			sessionsCount: schoolProducts.sessionsCount,
			durationDays: schoolProducts.durationDays,
			amountMinor: schoolProducts.amountMinor,
			currency: schoolProducts.currency
		})
		.from(schoolProducts)
		.where(eq(schoolProducts.status, 'published'))
		.orderBy(asc(schoolProducts.sortOrder), asc(schoolProducts.createdAt));
}

/** Current pending|active package + its payment, if any. */
export async function ownLivePackage(db: LimitDb, userId: string) {
	if (!isUuid(userId)) return null;
	const [row] = await db
		.select({
			packageId: schoolPackages.id,
			productId: schoolPackages.productId,
			productCode: schoolPackages.productCode,
			productKind: schoolPackages.productKind,
			productTitle: schoolPackages.productTitle,
			sessionsCount: schoolPackages.sessionsCount,
			remainingSessions: schoolPackages.remainingSessions,
			durationDays: schoolPackages.durationDays,
			amountMinor: schoolPackages.amountMinor,
			currency: schoolPackages.currency,
			status: schoolPackages.status,
			startsAt: schoolPackages.startsAt,
			endsAt: schoolPackages.endsAt,
			paymentId: schoolPackages.paymentId,
			paymentStatus: payments.status,
			paymentExpiresAt: payments.expiresAt
		})
		.from(schoolPackages)
		.leftJoin(payments, eq(payments.id, schoolPackages.paymentId))
		.where(
			and(eq(schoolPackages.userId, userId), inArray(schoolPackages.status, ['pending', 'active']))
		)
		.limit(1);
	return row ?? null;
}
