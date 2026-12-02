import { and, eq, inArray } from 'drizzle-orm';
import type { LimitDb } from '../../auth/rate-limit';
import { schoolLedger, schoolPackages } from '../../db/schema/school-packages';
import type { PaymentEffect, PaymentRow } from '../payments/effects';

/* docs/10 § 5.2, § 9.1: paid activates; cancelled/refunded close the live package. */

async function lockByPayment(tx: LimitDb, paymentId: string) {
	const [row] = await tx
		.select()
		.from(schoolPackages)
		.where(eq(schoolPackages.paymentId, paymentId))
		.for('update');
	return row ?? null;
}

async function closePackage(tx: LimitDb, payment: PaymentRow, from: Array<'pending' | 'active'>) {
	const pkg = await lockByPayment(tx, payment.id);
	if (!pkg || !from.includes(pkg.status as 'pending' | 'active')) return;
	await tx
		.update(schoolPackages)
		.set({ status: 'cancelled' })
		.where(and(eq(schoolPackages.id, pkg.id), inArray(schoolPackages.status, from)));
	await tx.insert(schoolLedger).values({
		userId: pkg.userId,
		entryType: 'package_cancelled',
		deltaSessions: 0,
		packageId: pkg.id,
		paymentId: payment.id,
		createdBy: payment.confirmedBy
	});
}

async function activatePackage(tx: LimitDb, payment: PaymentRow) {
	const pkg = await lockByPayment(tx, payment.id);
	if (!pkg) return;
	if (pkg.status === 'active') return;
	if (pkg.status !== 'pending') return;

	const startsAt = new Date();
	const endsAt =
		pkg.durationDays == null ? null : new Date(startsAt.getTime() + pkg.durationDays * 86_400_000);

	await tx
		.update(schoolPackages)
		.set({ status: 'active', startsAt, endsAt })
		.where(eq(schoolPackages.id, pkg.id));

	await tx.insert(schoolLedger).values({
		userId: pkg.userId,
		entryType: 'payment_confirmed',
		deltaSessions: 0,
		packageId: pkg.id,
		paymentId: payment.id,
		createdBy: payment.confirmedBy
	});
}

/** Side effects for `payment_kind = school_package` (wave A transfer + confirm). */
export function schoolPackageEffects(): Partial<
	Record<'paid' | 'cancelled' | 'refunded', PaymentEffect>
> {
	return {
		paid: (tx, payment) => activatePackage(tx, payment),
		cancelled: (tx, payment) => closePackage(tx, payment, ['pending']),
		refunded: (tx, payment) => closePackage(tx, payment, ['pending', 'active'])
	};
}
