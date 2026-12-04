import { requirePermission } from '#lib/server/auth/guard.ts';
import { db } from '#lib/server/db/index.ts';
import {
	FUNNEL_SEGMENTS,
	parseFunnelSegment,
	schoolFunnel
} from '#lib/server/services/school/funnel.ts';
import type { PageServerLoad } from './$types';

/* 11.15c: funnel counters + filtered pupil list. */

export const load: PageServerLoad = async ({ locals, url, setHeaders }) => {
	requirePermission(locals.user, 'school.manage');
	setHeaders({ 'cache-control': 'no-store' });
	const segment = parseFunnelSegment(url.searchParams.get('segment'));
	const { counts, rows } = await schoolFunnel(db, { segment, limit: 100 });
	return { segments: FUNNEL_SEGMENTS, segment: segment ?? null, counts, rows };
};
