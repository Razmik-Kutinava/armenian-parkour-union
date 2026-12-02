import { redirect } from '@sveltejs/kit';
import { requirePermission } from '#lib/server/auth/guard.ts';
import { db } from '#lib/server/db/index.ts';
import { listGroupsAdmin } from '#lib/server/services/school/groups-admin.ts';
import { listLiveTrainers } from '#lib/server/services/school/live-trainers.ts';
import { listPlacesAdmin } from '#lib/server/services/school/places-admin.ts';
import { createTemplate } from '#lib/server/services/school/templates-admin.ts';
import { readTemplateForm, refusedTemplate } from '../form';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	requirePermission(locals.user, 'school.manage');
	const [groups, places, trainers] = await Promise.all([
		listGroupsAdmin(db),
		listPlacesAdmin(db),
		listLiveTrainers(db)
	]);
	return { groups, places, trainers };
};

export const actions: Actions = {
	default: async (event) => {
		const actor = requirePermission(event.locals.user, 'school.manage');
		const form = await readTemplateForm(event.request);
		if (form.failure) return form.failure;
		const result = await createTemplate(db, actor, form.values, event.getClientAddress());
		if (typeof result === 'string') return refusedTemplate(result, form.raw);
		redirect(303, `/admin/school/templates/${result.id}`);
	}
};
