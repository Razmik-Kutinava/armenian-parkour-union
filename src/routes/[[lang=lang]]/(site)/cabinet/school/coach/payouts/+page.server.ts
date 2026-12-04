import { error } from '@sveltejs/kit';
import { formatPrice } from '#lib/money.ts';
import { requireUser } from '#lib/server/auth/guard.ts';
import { db } from '#lib/server/db/index.ts';
import { isSchoolCoach } from '#lib/server/services/school/coach-access.ts';
import { listOwnPayouts } from '#lib/server/services/school/payout.ts';
import type { PageServerLoad } from './$types';

/* 11.13: coach reads own payouts + stub contract/act links. */

export const load: PageServerLoad = async ({ locals, setHeaders }) => {
	const user = requireUser(locals.user);
	setHeaders({ 'cache-control': 'no-store' });
	if (!(await isSchoolCoach(db, user.id, user.role))) error(403, 'Forbidden');
	const rows = await listOwnPayouts(db, { id: user.id, role: user.role });
	return {
		rows: rows.map((p) => ({
			id: p.id,
			periodFrom: p.periodFrom,
			periodTo: p.periodTo,
			status: p.status,
			sessionsCount: p.sessionsCount,
			gross: formatPrice(p.grossMinor, p.currency, locals.locale),
			tax: formatPrice(p.taxMinor, p.currency, locals.locale),
			withhold: formatPrice(p.withholdMinor, p.currency, locals.locale),
			other: formatPrice(p.otherMinor, p.currency, locals.locale),
			net: formatPrice(p.netMinor, p.currency, locals.locale)
		}))
	};
};
