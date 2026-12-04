import { fail } from '@sveltejs/kit';
import { BETTER_AUTH_SECRET } from '$app/env/private';
import { pickLocalized, type LocalizedText } from '#lib/i18n/localized.ts';
import type { MessageKey } from '#lib/i18n/translate.ts';
import { requireUser } from '#lib/server/auth/guard.ts';
import { db } from '#lib/server/db/index.ts';
import { cancelAttendIntent, setAttendIntent } from '#lib/server/services/school/attend-intent.ts';
import { schoolReady } from '#lib/server/services/school/eligibility.ts';
import { listOwnSessionLedger } from '#lib/server/services/school/ledger-read.ts';
import { confirmCashSale } from '#lib/server/services/school/cash-confirm.ts';
import { openCashSaleForPupil } from '#lib/server/services/school/cash-deposit.ts';
import { orderSchoolPackage } from '#lib/server/services/school/purchase.ts';
import { listBuyableProducts, ownLivePackage } from '#lib/server/services/school/purchase-read.ts';
import { issuePupilQr } from '#lib/server/services/school/pupil-qr.ts';
import { schoolCabinetSettings } from '#lib/server/services/school/school-settings.ts';
import { listCabinetSlots, ownSchoolTrial } from '#lib/server/services/school/slots-cabinet.ts';
import { paymentWaitMinutes } from '#lib/server/services/payments/settings.ts';
import { getFooterSettings } from '#lib/server/services/site-settings.ts';
import type { Actions, PageServerLoad } from './$types';

/* docs/10 § 8–9: cabinet — package, QR, slots «приду», debit history. */

const ORDER_REFUSED: Record<string, MessageKey> = {
	email_unverified: 'cabinet.school.error.ready',
	birth_date_missing: 'cabinet.school.error.ready',
	phone_required: 'cabinet.school.error.phone',
	guardian_required: 'cabinet.school.error.ready',
	user_blocked: 'cabinet.school.error.ready',
	already_active: 'cabinet.school.error.already',
	product_unavailable: 'cabinet.school.error.product',
	unavailable: 'cabinet.school.error.unavailable',
	not_found: 'cabinet.school.error.product'
};

const INTENT_REFUSED: Record<string, MessageKey> = {
	email_unverified: 'cabinet.school.error.ready',
	birth_date_missing: 'cabinet.school.error.ready',
	phone_required: 'cabinet.school.error.phone',
	guardian_required: 'cabinet.school.error.ready',
	user_blocked: 'cabinet.school.error.ready',
	not_found: 'cabinet.school.error.slot',
	slot_unavailable: 'cabinet.school.error.slot',
	slot_started: 'cabinet.school.error.slotStarted',
	full: 'cabinet.school.error.full',
	no_intent: 'cabinet.school.error.noIntent'
};

export const load: PageServerLoad = async ({ locals, setHeaders }) => {
	const user = requireUser(locals.user);
	setHeaders({ 'cache-control': 'no-store' });
	const settings = await schoolCabinetSettings(db);
	const [products, live, footer, ready, trial, slots, ledger, openCash] = await Promise.all([
		listBuyableProducts(db),
		ownLivePackage(db, user.id),
		getFooterSettings(db, locals.locale),
		schoolReady(db, user.id),
		ownSchoolTrial(db, user.id),
		listCabinetSlots(db, user.id, { horizonDays: settings.slotHorizonDays }),
		listOwnSessionLedger(db, user.id),
		openCashSaleForPupil(db, user.id)
	]);
	const qr =
		ready === 'ok' && BETTER_AUTH_SECRET
			? issuePupilQr(user.id, { secret: BETTER_AUTH_SECRET, ttlSeconds: settings.qrTtlSeconds })
			: null;
	const name = user.name.trim() || user.email;
	return {
		ready,
		openCash: Boolean(openCash),
		requisites: footer.requisites,
		payerName: name,
		qr: qr
			? { svg: qr.svg, expiresAt: qr.expiresAt.toISOString(), ttlSeconds: settings.qrTtlSeconds }
			: null,
		trial,
		ledger,
		live: live
			? {
					...live,
					title: pickLocalized(live.productTitle as LocalizedText, locals.locale),
					ref: live.paymentId ? live.paymentId.slice(0, 8) : live.packageId.slice(0, 8)
				}
			: null,
		products: products.map((p) => ({
			...p,
			title: pickLocalized(p.title as LocalizedText, locals.locale)
		})),
		slots: slots.map((s) => ({
			id: s.id,
			startsAt: s.startsAt.toISOString(),
			endsAt: s.endsAt.toISOString(),
			kind: s.kind,
			capacity: s.capacity,
			placeTitle: pickLocalized(s.placeTitle as LocalizedText, locals.locale),
			groupTitle: pickLocalized(s.groupTitle as LocalizedText, locals.locale),
			trainerName: s.trainerName,
			coming: Boolean(s.intentId)
		}))
	};
};

export const actions: Actions = {
	confirmCash: async ({ locals }) => {
		const user = requireUser(locals.user);
		const result = await confirmCashSale(db, { userId: user.id });
		if (!result.ok) return fail(400, { cashError: true as const });
		return { cashConfirmed: true as const };
	},
	order: async ({ request, locals }) => {
		const user = requireUser(locals.user);
		const form = await request.formData();
		const productId = String(form.get('productId') ?? '');
		const result = await orderSchoolPackage(db, user.id, productId, locals.locale, {
			waitMinutes: await paymentWaitMinutes(db)
		});
		if (!result.ok)
			return fail(400, { orderError: ORDER_REFUSED[result.reason] ?? ORDER_REFUSED.unavailable });
		return { ordered: true as const, reused: result.reused };
	},
	come: async ({ request, locals }) => {
		const user = requireUser(locals.user);
		const slotId = String((await request.formData()).get('slotId') ?? '');
		const result = await setAttendIntent(db, user.id, slotId);
		if (!result.ok)
			return fail(400, { intentError: INTENT_REFUSED[result.reason] ?? INTENT_REFUSED.not_found });
		return { came: true as const };
	},
	cancelCome: async ({ request, locals }) => {
		const user = requireUser(locals.user);
		const slotId = String((await request.formData()).get('slotId') ?? '');
		const result = await cancelAttendIntent(db, user.id, slotId);
		if (!result.ok)
			return fail(400, { intentError: INTENT_REFUSED[result.reason] ?? INTENT_REFUSED.not_found });
		return { cancelledCome: true as const };
	}
};
