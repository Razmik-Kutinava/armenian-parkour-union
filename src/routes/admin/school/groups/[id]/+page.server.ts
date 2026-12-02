import { error } from '@sveltejs/kit';
import { requirePermission } from '#lib/server/auth/guard.ts';
import { db } from '#lib/server/db/index.ts';
import { getGroup, updateGroup } from '#lib/server/services/school/groups-admin.ts';
import { listLiveTrainers } from '#lib/server/services/school/live-trainers.ts';
import { listPlacesAdmin } from '#lib/server/services/school/places-admin.ts';
import { readGroupForm, refusedGroup } from '../form';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, params }) => {
	requirePermission(locals.user, 'school.manage');
	const group = await getGroup(db, params.id);
	if (!group) error(404, 'Not found');
	const [trainers, places] = await Promise.all([listLiveTrainers(db), listPlacesAdmin(db)]);
	return { group, trainers, places };
};

export const actions: Actions = {
	update: async (event) => {
		const actor = requirePermission(event.locals.user, 'school.manage');
		const form = await readGroupForm(event.request);
		if (form.failure) return form.failure;
		const result = await updateGroup(
			db,
			actor,
			event.params.id,
			form.values,
			event.getClientAddress()
		);
		if (result !== 'ok') return refusedGroup(result, form.raw);
		return { saved: true };
	}
};
