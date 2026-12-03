import { createHash, randomBytes } from 'node:crypto';
import { and, eq, inArray, sql } from 'drizzle-orm';
import type { Locale } from '#lib/i18n/locales.ts';
import { pickLocalized, type LocalizedText } from '#lib/i18n/localized.ts';
import { formatPrice } from '#lib/money.ts';
import type { UserRole } from '../../auth/session';
import type { LimitDb } from '../../auth/rate-limit';
import { payments } from '../../db/schema/payments';
import { schoolCashSales } from '../../db/schema/school-cash';
import { schoolProducts } from '../../db/schema/school';
import { schoolLedger, schoolPackages } from '../../db/schema/school-packages';
import { users } from '../../db/schema/users';
import { writeAudit } from '../audit';
import { isUuid } from '../users/target';
import { roleCan } from '../../auth/permissions';
import { findCheckInPupil, isSchoolCoach } from './coach-access';
import { schoolCashConfirmMail } from './cash-mail';
import { getCoachCashRestriction } from './cash-stopper';
import { schoolReady, type SchoolReady } from './eligibility';

/* docs/10 § 9.2 / 11.10: coach records cash → pending package + pupil confirm mail. */

export const CASH_TOKEN_TTL_MS = 7 * 86_400_000;
export const newCashToken = () => randomBytes(32).toString('base64url');
export const cashTokenHash = (token: string) => createHash('sha256').update(token).digest('hex');

export type CashReceiveInput = { pupilQuery: string; productId: string };
export type CashMailSend = (mail: { to: string; subject: string; text: string }) => Promise<void>;
export type CashReceiveDeps = {
	now?: Date;
	siteUrl: string;
	locale: Locale;
	send: CashMailSend;
	ip?: string | null;
};

type Refusal =
	| SchoolReady
	| 'forbidden'
	| 'deposit_hold'
	| 'pupil_not_found'
	| 'product_unavailable'
	| 'already_active'
	| 'not_found';

export type CashReceiveResult =
	| { ok: true; saleId: string; packageId: string; paymentId: string; token: string }
	| { ok: false; reason: Refusal };

/**
 * Coach (live trainer + group, or school.manage) starts a cash match for any schoolReady pupil.
 */
export async function receiveCashSale(
	db: LimitDb,
	coach: { id: string; role: UserRole },
	input: CashReceiveInput,
	deps: CashReceiveDeps
): Promise<CashReceiveResult> {
	if (!isUuid(coach.id) || !isUuid(input.productId)) return { ok: false, reason: 'not_found' };
	const now = deps.now ?? new Date();
	if (!(await isSchoolCoach(db, coach.id, coach.role, now))) {
		return { ok: false, reason: 'forbidden' };
	}
	if (!roleCan(coach.role, 'school.manage')) {
		const hold = await getCoachCashRestriction(db, coach.id, now);
		if (hold.cashBlocked) return { ok: false, reason: 'deposit_hold' };
	}
	const pupil = await findCheckInPupil(db, input.pupilQuery);
	if (!pupil) return { ok: false, reason: 'pupil_not_found' };
	const ready = await schoolReady(db, pupil.id, now);
	if (ready !== 'ok') return { ok: false, reason: ready };

	return db.transaction(async (tx): Promise<CashReceiveResult> => {
		await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`school:${pupil.id}:package`}))`);
		const [live] = await tx
			.select({ id: schoolPackages.id })
			.from(schoolPackages)
			.where(
				and(
					eq(schoolPackages.userId, pupil.id),
					inArray(schoolPackages.status, ['pending', 'active'])
				)
			)
			.limit(1);
		if (live) return { ok: false, reason: 'already_active' };

		const [product] = await tx
			.select()
			.from(schoolProducts)
			.where(and(eq(schoolProducts.id, input.productId), eq(schoolProducts.status, 'published')));
		if (!product) return { ok: false, reason: 'product_unavailable' };

		const [pupilRow] = await tx
			.select({ email: users.email, locale: users.locale })
			.from(users)
			.where(eq(users.id, pupil.id));
		if (!pupilRow) return { ok: false, reason: 'pupil_not_found' };

		const providerPaymentId = crypto.randomUUID();
		const [pay] = await tx
			.insert(payments)
			.values({
				userId: pupil.id,
				kind: 'school_package',
				amountMinor: product.amountMinor,
				currency: product.currency,
				provider: 'cash',
				providerPaymentId,
				locale: deps.locale
			})
			.returning({ id: payments.id });

		const [pkg] = await tx
			.insert(schoolPackages)
			.values({
				userId: pupil.id,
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

		const token = newCashToken();
		const [sale] = await tx
			.insert(schoolCashSales)
			.values({
				coachUserId: coach.id,
				pupilUserId: pupil.id,
				packageId: pkg.id,
				paymentId: pay.id,
				amountMinor: product.amountMinor,
				currency: product.currency,
				tokenHash: cashTokenHash(token),
				tokenExpiresAt: new Date(now.getTime() + CASH_TOKEN_TTL_MS)
			})
			.returning({ id: schoolCashSales.id });

		await tx.insert(schoolLedger).values({
			userId: pupil.id,
			entryType: 'package_purchase',
			deltaSessions: 0,
			packageId: pkg.id,
			paymentId: pay.id,
			createdBy: coach.id
		});

		await writeAudit(tx, {
			actorId: coach.id,
			action: 'school_cash.receive',
			entityType: 'school_cash_sale',
			entityId: sale.id,
			after: { packageId: pkg.id, paymentId: pay.id, pupilUserId: pupil.id },
			ip: deps.ip ?? null
		});

		const title = pickLocalized(product.title as LocalizedText, deps.locale);
		const amountLabel = formatPrice(product.amountMinor, product.currency, deps.locale);
		await deps.send(
			schoolCashConfirmMail({
				to: pupilRow.email,
				locale: (pupilRow.locale as Locale) || deps.locale,
				token,
				productTitle: title,
				amountLabel,
				siteUrl: deps.siteUrl
			})
		);

		return {
			ok: true,
			saleId: sale.id,
			packageId: pkg.id,
			paymentId: pay.id,
			token
		};
	});
}
