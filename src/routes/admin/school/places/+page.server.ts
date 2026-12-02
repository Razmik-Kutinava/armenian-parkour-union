import { requirePermission } from '#lib/server/auth/guard.ts';
import { db } from '#lib/server/db/index.ts';
import { listPlacesAdmin } from '#lib/server/services/school/places-admin.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	requirePermission(locals.user, 'school.manage');
	return { places: await listPlacesAdmin(db) };
};
