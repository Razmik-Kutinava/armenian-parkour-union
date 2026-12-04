import { fail } from '@sveltejs/kit';
import { formatPrice } from '#lib/money.ts';
import { requirePermission } from '#lib/server/auth/guard.ts';
import { db } from '#lib/server/db/index.ts';
import { listLiveTrainers } from '#lib/server/services/school/live-trainers.ts';
import { listCoachRates, setCoachRateVersion } from '#lib/server/services/school/coach-rates.ts';
import { adjustmentsFromForm } from '#lib/server/services/school/payout-adjustments.ts';
import {
	cancelPayout,
	confirmPayout,
	draftPayout,
	listPayoutsAdmin,
	markPayoutPaid
} from '#lib/server/services/school/payout.ts';
import type { Actions, PageServerLoad } from './$types';

/* 11.13: coach rates + draft/confirm/paid payouts; manual adjustment lines on draft. */

export const load: PageServerLoad = async ({ locals, setHeaders }) => {
	requirePermission(locals.user, 'school.manage');
	setHeaders({ 'cache-control': 'no-store' });
	const [coaches, rates, payouts] = await Promise.all([
		listLiveTrainers(db),
		listCoachRates(db),
		listPayoutsAdmin(db)
	]);
	return {
		coaches,
		rates,
		payouts: payouts.map((p) => ({
			id: p.id,
			coachUserId: p.coachUserId,
			periodFrom: p.periodFrom,
			periodTo: p.periodTo,
			status: p.status,
			sessionsCount: p.sessionsCount,
			gross: formatPrice(p.grossMinor, p.currency, locals.locale),
			tax: formatPrice(p.taxMinor, p.currency, locals.locale),
			withhold: formatPrice(p.withholdMinor, p.currency, locals.locale),
			other: formatPrice(p.otherMinor, p.currency, locals.locale),
			net: formatPrice(p.netMinor, p.currency, locals.locale),
			manualAdjustments: p.manualAdjustments as {
				kind: string;
				amountMinor: number;
				comment: string;
			}[]
		}))
	};
};

export const actions: Actions = {
	setRate: async ({ request, locals, getClientAddress }) => {
		const user = requirePermission(locals.user, 'school.manage');
		const form = await request.formData();
		const result = await setCoachRateVersion(
			db,
			{ id: user.id, role: user.role },
			{
				coachUserId: String(form.get('coachUserId') ?? ''),
				amountMinor: Number(String(form.get('amountMinor') ?? '')),
				currency: 'AMD',
				validFrom: String(form.get('validFrom') ?? '').trim()
			},
			{ ip: getClientAddress() }
		);
		if (!result.ok) return fail(400, { error: result.reason });
		return { saved: true as const };
	},
	draft: async ({ request, locals, getClientAddress }) => {
		const user = requirePermission(locals.user, 'school.manage');
		const form = await request.formData();
		const manual = adjustmentsFromForm(form);
		if (!manual) return fail(400, { error: 'invalid' });
		const result = await draftPayout(
			db,
			{ id: user.id, role: user.role },
			{
				coachUserId: String(form.get('coachUserId') ?? ''),
				periodFrom: String(form.get('periodFrom') ?? '').trim(),
				periodTo: String(form.get('periodTo') ?? '').trim(),
				manualAdjustments: manual
			},
			{ ip: getClientAddress() }
		);
		if (!result.ok) return fail(400, { error: result.reason });
		return { drafted: true as const };
	},
	confirm: async ({ request, locals, getClientAddress }) => {
		const user = requirePermission(locals.user, 'school.manage');
		const id = String((await request.formData()).get('payoutId') ?? '');
		const result = await confirmPayout(db, { id: user.id, role: user.role }, id, {
			ip: getClientAddress()
		});
		if (!result.ok) return fail(400, { error: result.reason });
		return { saved: true as const };
	},
	paid: async ({ request, locals, getClientAddress }) => {
		const user = requirePermission(locals.user, 'school.manage');
		const id = String((await request.formData()).get('payoutId') ?? '');
		const result = await markPayoutPaid(db, { id: user.id, role: user.role }, id, {
			ip: getClientAddress()
		});
		if (!result.ok) return fail(400, { error: result.reason });
		return { saved: true as const };
	},
	cancel: async ({ request, locals, getClientAddress }) => {
		const user = requirePermission(locals.user, 'school.manage');
		const id = String((await request.formData()).get('payoutId') ?? '');
		const result = await cancelPayout(db, { id: user.id, role: user.role }, id, {
			ip: getClientAddress()
		});
		if (!result.ok) return fail(400, { error: result.reason });
		return { saved: true as const };
	}
};
