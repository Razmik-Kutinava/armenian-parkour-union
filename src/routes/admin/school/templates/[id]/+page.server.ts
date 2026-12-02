import { error } from '@sveltejs/kit';
import { requirePermission } from '#lib/server/auth/guard.ts';
import { db } from '#lib/server/db/index.ts';
import { slotsOfTemplate } from '#lib/server/services/school/expand-slots.ts';
import { listGroupsAdmin } from '#lib/server/services/school/groups-admin.ts';
import { listLiveTrainers } from '#lib/server/services/school/live-trainers.ts';
import { listPlacesAdmin } from '#lib/server/services/school/places-admin.ts';
import { getTemplate, updateTemplate } from '#lib/server/services/school/templates-admin.ts';
import { readTemplateForm, refusedTemplate } from '../form';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, params }) => {
	requirePermission(locals.user, 'school.manage');
	const template = await getTemplate(db, params.id);
	if (!template) error(404, 'Not found');
	const [groups, places, trainers, slots] = await Promise.all([
		listGroupsAdmin(db),
		listPlacesAdmin(db),
		listLiveTrainers(db),
		slotsOfTemplate(db, params.id)
	]);
	return { template, groups, places, trainers, slots };
};

export const actions: Actions = {
	update: async (event) => {
		const actor = requirePermission(event.locals.user, 'school.manage');
		const form = await readTemplateForm(event.request);
		if (form.failure) return form.failure;
		const result = await updateTemplate(
			db,
			actor,
			event.params.id,
			form.values,
			event.getClientAddress()
		);
		if (result !== 'ok') return refusedTemplate(result, form.raw);
		return { saved: true };
	}
};
