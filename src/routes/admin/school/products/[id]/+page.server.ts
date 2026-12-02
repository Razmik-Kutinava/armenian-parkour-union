import { error } from '@sveltejs/kit';
import { requirePermission } from '#lib/server/auth/guard.ts';
import { db } from '#lib/server/db/index.ts';
import { getProduct, updateProduct } from '#lib/server/services/school/products-admin.ts';
import { readProductForm, refusedProduct } from '../form';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, params }) => {
	requirePermission(locals.user, 'school.manage');
	const product = await getProduct(db, params.id);
	if (!product) error(404, 'Not found');
	return { product };
};

export const actions: Actions = {
	update: async (event) => {
		const actor = requirePermission(event.locals.user, 'school.manage');
		const form = await readProductForm(event.request);
		if (form.failure) return form.failure;
		const result = await updateProduct(
			db,
			actor,
			event.params.id,
			form.values,
			event.getClientAddress()
		);
		if (result !== 'ok') return refusedProduct(result, form.raw);
		return { saved: true };
	}
};
