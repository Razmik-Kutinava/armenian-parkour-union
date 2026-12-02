import { requirePermission } from '#lib/server/auth/guard.ts';
import { db } from '#lib/server/db/index.ts';
import { listTemplatesAdmin } from '#lib/server/services/school/templates-admin.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	requirePermission(locals.user, 'school.manage');
	return { templates: await listTemplatesAdmin(db) };
};
