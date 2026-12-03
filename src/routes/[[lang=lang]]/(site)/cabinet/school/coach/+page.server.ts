import { error, fail } from '@sveltejs/kit';
import { PUBLIC_SITE_URL } from '$app/env/private';
import { pickLocalized, type LocalizedText } from '#lib/i18n/localized.ts';
import { formatPrice } from '#lib/money.ts';
import type { MessageKey } from '#lib/i18n/translate.ts';
import { requireUser } from '#lib/server/auth/guard.ts';
import { db } from '#lib/server/db/index.ts';
import { sendMail } from '#lib/server/mail/index.ts';
import {
	isSchoolCoach,
	listCoachGroups,
	listVisibleCoachSlots
} from '#lib/server/services/school/coach-access.ts';
import { listCoachCashSales, markCashDeposited } from '#lib/server/services/school/cash-deposit.ts';
import { receiveCashSale } from '#lib/server/services/school/cash-receive.ts';
import { getCoachCashRestriction } from '#lib/server/services/school/cash-stopper.ts';
import { listBuyableProducts } from '#lib/server/services/school/purchase-read.ts';
import { schoolCabinetSettings } from '#lib/server/services/school/school-settings.ts';
import type { Actions, PageServerLoad } from './$types';

/* docs/10 § 11 / 11.10–11.11: coach home — slots + cash + stopper ladder. */

const RECEIVE_ERR: Record<string, MessageKey> = {
	forbidden: 'cabinet.school.coachCashError.forbidden',
	deposit_hold: 'cabinet.school.coachCashError.deposit_hold',
	pupil_not_found: 'cabinet.school.coachCashError.pupil',
	email_unverified: 'cabinet.school.coachCashError.ready',
	birth_date_missing: 'cabinet.school.coachCashError.ready',
	guardian_required: 'cabinet.school.coachCashError.ready',
	user_blocked: 'cabinet.school.coachCashError.ready',
	already_active: 'cabinet.school.coachCashError.already',
	product_unavailable: 'cabinet.school.coachCashError.product',
	not_found: 'cabinet.school.coachCashError.product'
};

export const load: PageServerLoad = async ({ locals, setHeaders }) => {
	const user = requireUser(locals.user);
	setHeaders({ 'cache-control': 'no-store' });
	if (!(await isSchoolCoach(db, user.id, user.role))) error(403, 'Forbidden');
	const settings = await schoolCabinetSettings(db);
	const actor = { id: user.id, role: user.role };
	const now = new Date();
	const [groups, slots, products, sales, hold] = await Promise.all([
		listCoachGroups(db, user.id),
		listVisibleCoachSlots(db, actor, { horizonDays: settings.slotHorizonDays }),
		listBuyableProducts(db),
		listCoachCashSales(db, user.id),
		getCoachCashRestriction(db, user.id, now)
	]);
	return {
		hold: {
			stopper: hold.stopper,
			cashBlocked: hold.cashBlocked,
			scanBlocked: hold.scanBlocked
		},
		groups: groups.map((g) => ({
			id: g.id,
			title: pickLocalized(g.title as LocalizedText, locals.locale)
		})),
		slots: slots.map((s) => ({
			id: s.id,
			startsAt: s.startsAt.toISOString(),
			kind: s.kind,
			groupTitle: pickLocalized(s.groupTitle as LocalizedText, locals.locale),
			placeTitle: pickLocalized(s.placeTitle as LocalizedText, locals.locale)
		})),
		products: products.map((p) => ({
			id: p.id,
			title: pickLocalized(p.title as LocalizedText, locals.locale),
			price: formatPrice(p.amountMinor, p.currency, locals.locale)
		})),
		sales: sales.map((s) => {
			const overdue = Boolean(
				s.pupilConfirmedAt &&
				!s.coachDepositedAt &&
				s.depositDueAt &&
				s.depositDueAt.getTime() <= now.getTime()
			);
			return {
				id: s.id,
				pupil: s.pupilName?.trim() || s.pupilEmail,
				amount: formatPrice(s.amountMinor, s.currency, locals.locale),
				dueAt: s.depositDueAt?.toISOString() ?? null,
				awaitingPupil: !s.pupilConfirmedAt,
				canDeposit: Boolean(s.pupilConfirmedAt && !s.coachDepositedAt),
				overdue,
				deposited: Boolean(s.coachDepositedAt && !s.adminConfirmedAt),
				settled: Boolean(s.adminConfirmedAt)
			};
		})
	};
};

export const actions: Actions = {
	receiveCash: async ({ request, locals, getClientAddress }) => {
		const user = requireUser(locals.user);
		const form = await request.formData();
		const result = await receiveCashSale(
			db,
			{ id: user.id, role: user.role },
			{
				pupilQuery: String(form.get('pupilQuery') ?? ''),
				productId: String(form.get('productId') ?? '')
			},
			{
				siteUrl: PUBLIC_SITE_URL ?? 'https://parkour.am',
				locale: locals.locale,
				send: sendMail,
				ip: getClientAddress()
			}
		);
		if (!result.ok)
			return fail(400, {
				cashError: RECEIVE_ERR[result.reason] ?? RECEIVE_ERR.forbidden
			});
		return { cashReceived: true as const };
	},
	depositCash: async ({ request, locals, getClientAddress }) => {
		const user = requireUser(locals.user);
		const saleId = String((await request.formData()).get('saleId') ?? '');
		const result = await markCashDeposited(db, { id: user.id, role: user.role }, saleId, {
			ip: getClientAddress()
		});
		if (!result.ok)
			return fail(400, { cashError: 'cabinet.school.coachCashError.deposit' as const });
		return { cashDeposited: true as const };
	}
};
