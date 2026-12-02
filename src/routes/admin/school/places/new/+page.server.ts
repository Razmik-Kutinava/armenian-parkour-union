import { redirect } from '@sveltejs/kit';
import { requirePermission } from '#lib/server/auth/guard.ts';
import { db } from '#lib/server/db/index.ts';
import { createPlace } from '#lib/server/services/school/places-admin.ts';
import { readPlaceForm, refusedPlace } from '../form';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals }) => {
	requirePermission(locals.user, 'school.manage');
};

export const actions: Actions = {
	default: async (event) => {
		const actor = requirePermission(event.locals.user, 'school.manage');
		const form = await readPlaceForm(event.request);
		if (form.failure) return form.failure;
		const result = await createPlace(db, actor, form.values, event.getClientAddress());
		if (typeof result === 'string') return refusedPlace(result, form.raw);
		redirect(303, `/admin/school/places/${result.id}`);
	}
};
