import { error } from '@sveltejs/kit';
import { requireUser } from '#lib/server/auth/guard.ts';
import { db } from '#lib/server/db/index.ts';
import { isSchoolCoach } from '#lib/server/services/school/coach-access.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, setHeaders }) => {
	const user = requireUser(locals.user);
	setHeaders({ 'cache-control': 'no-store' });
	if (!(await isSchoolCoach(db, user.id, user.role))) error(403, 'Forbidden');
	return {};
};
