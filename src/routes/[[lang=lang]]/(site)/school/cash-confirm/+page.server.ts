import { db } from '#lib/server/db/index.ts';
import { confirmCashSale } from '#lib/server/services/school/cash-confirm.ts';
import type { PageServerLoad } from './$types';

/* 11.10: pupil opens emailed cash-confirm link (GET). */

export const load: PageServerLoad = async ({ url, setHeaders }) => {
	setHeaders({ 'cache-control': 'no-store', 'x-robots-tag': 'noindex' });
	const token = url.searchParams.get('token');
	const outcome = token
		? await confirmCashSale(db, { token })
		: ({ ok: false, reason: 'invalid' } as const);
	return { result: outcome.ok ? 'ok' : outcome.reason };
};
