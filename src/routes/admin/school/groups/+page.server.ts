import { requirePermission } from '#lib/server/auth/guard.ts';
import { db } from '#lib/server/db/index.ts';
import { listGroupsAdmin } from '#lib/server/services/school/groups-admin.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	requirePermission(locals.user, 'school.manage');
	return { groups: await listGroupsAdmin(db) };
};
