import { redirect } from '@sveltejs/kit';
import { requirePermission } from '#lib/server/auth/guard.ts';
import { db } from '#lib/server/db/index.ts';
import { createGroup } from '#lib/server/services/school/groups-admin.ts';
import { listLiveTrainers } from '#lib/server/services/school/live-trainers.ts';
import { listPlacesAdmin } from '#lib/server/services/school/places-admin.ts';
import { readGroupForm, refusedGroup } from '../form';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	requirePermission(locals.user, 'school.manage');
	const [trainers, places] = await Promise.all([listLiveTrainers(db), listPlacesAdmin(db)]);
	return { trainers, places };
};

export const actions: Actions = {
	default: async (event) => {
		const actor = requirePermission(event.locals.user, 'school.manage');
		const form = await readGroupForm(event.request);
		if (form.failure) return form.failure;
		const result = await createGroup(db, actor, form.values, event.getClientAddress());
		if (typeof result === 'string') return refusedGroup(result, form.raw);
		redirect(303, `/admin/school/groups/${result.id}`);
	}
};
