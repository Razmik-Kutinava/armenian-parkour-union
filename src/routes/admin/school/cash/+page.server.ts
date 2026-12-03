import { error, fail } from '@sveltejs/kit';
import { formatPrice } from '#lib/money.ts';
import { requireUser } from '#lib/server/auth/guard.ts';
import { roleCan } from '#lib/server/auth/permissions.ts';
import { db } from '#lib/server/db/index.ts';
import {
	confirmCashSettled,
	listOpenCashDeposits,
	listOpenCashSettlements
} from '#lib/server/services/school/cash-deposit.ts';
import type { Actions, PageServerLoad } from './$types';

/* 11.10 settle; 11.11 overdue open deposits list. */

export const load: PageServerLoad = async ({ locals, setHeaders }) => {
	const user = requireUser(locals.user);
	setHeaders({ 'cache-control': 'no-store' });
	if (!roleCan(user.role, 'school.manage')) error(403, 'Forbidden');
	const [rows, open] = await Promise.all([listOpenCashSettlements(db), listOpenCashDeposits(db)]);
	return {
		rows: rows.map((r) => ({
			id: r.id,
			pupil: r.pupilName?.trim() || r.pupilEmail,
			amount: formatPrice(r.amountMinor, r.currency, locals.locale),
			depositedAt: r.coachDepositedAt?.toISOString() ?? null,
			dueAt: r.depositDueAt?.toISOString() ?? null
		})),
		open: open.map((r) => ({
			id: r.id,
			pupil: r.pupilName?.trim() || r.pupilEmail,
			coach: r.coachName?.trim() || r.coachEmail,
			amount: formatPrice(r.amountMinor, r.currency, locals.locale),
			dueAt: r.depositDueAt?.toISOString() ?? null,
			overdue: r.overdue
		}))
	};
};

export const actions: Actions = {
	settle: async ({ request, locals, getClientAddress }) => {
		const user = requireUser(locals.user);
		const saleId = String((await request.formData()).get('saleId') ?? '');
		const result = await confirmCashSettled(db, { id: user.id, role: user.role }, saleId, {
			ip: getClientAddress()
		});
		if (!result.ok) return fail(400, { error: true as const });
		return { settled: true as const };
	}
};
