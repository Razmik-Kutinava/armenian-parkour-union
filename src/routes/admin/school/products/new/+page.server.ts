import { redirect } from '@sveltejs/kit';
import { requirePermission } from '#lib/server/auth/guard.ts';
import { db } from '#lib/server/db/index.ts';
import { createProduct } from '#lib/server/services/school/products-admin.ts';
import { readProductForm, refusedProduct } from '../form';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals }) => {
	requirePermission(locals.user, 'school.manage');
};

export const actions: Actions = {
	default: async (event) => {
		const actor = requirePermission(event.locals.user, 'school.manage');
		const form = await readProductForm(event.request);
		if (form.failure) return form.failure;
		const result = await createProduct(db, actor, form.values, event.getClientAddress());
		if (typeof result === 'string') return refusedProduct(result, form.raw);
		redirect(303, `/admin/school/products/${result.id}`);
	}
};
