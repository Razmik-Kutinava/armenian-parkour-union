import { error } from '@sveltejs/kit';
import { requirePermission } from '#lib/server/auth/guard.ts';
import { db } from '#lib/server/db/index.ts';
import { getPlace, updatePlace } from '#lib/server/services/school/places-admin.ts';
import { readPlaceForm, refusedPlace } from '../form';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, params }) => {
	requirePermission(locals.user, 'school.manage');
	const place = await getPlace(db, params.id);
	if (!place) error(404, 'Not found');
	return { place };
};

export const actions: Actions = {
	update: async (event) => {
		const actor = requirePermission(event.locals.user, 'school.manage');
		const form = await readPlaceForm(event.request);
		if (form.failure) return form.failure;
		const result = await updatePlace(
			db,
			actor,
			event.params.id,
			form.values,
			event.getClientAddress()
		);
		if (result !== 'ok') return refusedPlace(result, form.raw);
		return { saved: true };
	}
};
