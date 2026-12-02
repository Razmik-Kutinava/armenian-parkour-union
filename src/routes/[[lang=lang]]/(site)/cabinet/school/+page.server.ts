import { fail } from '@sveltejs/kit';
import { pickLocalized, type LocalizedText } from '#lib/i18n/localized.ts';
import type { MessageKey } from '#lib/i18n/translate.ts';
import { requireUser } from '#lib/server/auth/guard.ts';
import { db } from '#lib/server/db/index.ts';
import { schoolReady } from '#lib/server/services/school/eligibility.ts';
import { orderSchoolPackage } from '#lib/server/services/school/purchase.ts';
import { listBuyableProducts, ownLivePackage } from '#lib/server/services/school/purchase-read.ts';
import { paymentWaitMinutes } from '#lib/server/services/payments/settings.ts';
import { getFooterSettings } from '#lib/server/services/site-settings.ts';
import type { Actions, PageServerLoad } from './$types';

/* docs/10 § 9.1: catalog, bank transfer order, requisites; card stub in UI. */

const REFUSED: Record<string, MessageKey> = {
	email_unverified: 'cabinet.school.error.ready',
	birth_date_missing: 'cabinet.school.error.ready',
	guardian_required: 'cabinet.school.error.ready',
	user_blocked: 'cabinet.school.error.ready',
	already_active: 'cabinet.school.error.already',
	product_unavailable: 'cabinet.school.error.product',
	unavailable: 'cabinet.school.error.unavailable',
	not_found: 'cabinet.school.error.product'
};

export const load: PageServerLoad = async ({ locals, setHeaders }) => {
	const user = requireUser(locals.user);
	setHeaders({ 'cache-control': 'no-store' });
	const [products, live, footer, ready] = await Promise.all([
		listBuyableProducts(db),
		ownLivePackage(db, user.id),
		getFooterSettings(db, locals.locale),
		schoolReady(db, user.id)
	]);
	const name = user.name.trim() || user.email;
	return {
		ready,
		requisites: footer.requisites,
		payerName: name,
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
		}))
	};
};

export const actions: Actions = {
	order: async ({ request, locals }) => {
		const user = requireUser(locals.user);
		const form = await request.formData();
		const productId = String(form.get('productId') ?? '');
		const result = await orderSchoolPackage(db, user.id, productId, locals.locale, {
			waitMinutes: await paymentWaitMinutes(db)
		});
		if (!result.ok) return fail(400, { orderError: REFUSED[result.reason] ?? REFUSED.unavailable });
		return { ordered: true as const, reused: result.reused };
	}
};
