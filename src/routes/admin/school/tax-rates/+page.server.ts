import { fail } from '@sveltejs/kit';
import { requirePermission } from '#lib/server/auth/guard.ts';
import { db } from '#lib/server/db/index.ts';
import { addTaxRateVersion, listTaxRateCodes } from '#lib/server/services/school/tax-rates.ts';
import type { Actions, PageServerLoad } from './$types';

/* 11.13: named tax rate versions (empty until accountant). */

export const load: PageServerLoad = async ({ locals, setHeaders }) => {
	requirePermission(locals.user, 'school.manage');
	setHeaders({ 'cache-control': 'no-store' });
	return { rows: await listTaxRateCodes(db) };
};

export const actions: Actions = {
	add: async ({ request, locals, getClientAddress }) => {
		const user = requirePermission(locals.user, 'school.manage');
		const form = await request.formData();
		const result = await addTaxRateVersion(
			db,
			{ id: user.id, role: user.role },
			{
				code: String(form.get('code') ?? '').trim(),
				name: {
					en: String(form.get('nameEn') ?? '').trim(),
					hy: String(form.get('nameHy') ?? '').trim() || undefined,
					ru: String(form.get('nameRu') ?? '').trim() || undefined
				},
				rateBps: Number(String(form.get('rateBps') ?? '')),
				validFrom: String(form.get('validFrom') ?? '').trim()
			},
			{ ip: getClientAddress() }
		);
		if (!result.ok) return fail(400, { error: result.reason });
		return { saved: true as const };
	}
};
