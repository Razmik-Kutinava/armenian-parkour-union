import { error, fail } from '@sveltejs/kit';
import { requirePermission } from '#lib/server/auth/guard.ts';
import { db } from '#lib/server/db/index.ts';
import {
	extendPackageManual,
	findPackageByEmail,
	freezePackage,
	returnSessions,
	unfreezePackage
} from '#lib/server/services/school/package-admin.ts';
import type { Actions, PageServerLoad } from './$types';

/* 11.12: admin package exceptions — freeze, extend, session return. */

export const load: PageServerLoad = async ({ locals, url, setHeaders }) => {
	requirePermission(locals.user, 'school.manage');
	setHeaders({ 'cache-control': 'no-store' });
	const email = String(url.searchParams.get('email') ?? '').trim();
	const pkg = email ? await findPackageByEmail(db, email) : null;
	return {
		email,
		pkg: pkg
			? {
					id: pkg.id,
					email: pkg.email,
					status: pkg.status,
					productCode: pkg.productCode,
					remaining: pkg.remainingSessions,
					sessions: pkg.sessionsCount,
					endsAt: pkg.endsAt?.toISOString() ?? null,
					frozenAt: pkg.frozenAt?.toISOString() ?? null,
					frozenUntil: pkg.frozenUntil?.toISOString() ?? null
				}
			: null
	};
};

function intField(form: FormData, name: string) {
	const n = Number(String(form.get(name) ?? ''));
	return Number.isInteger(n) ? n : NaN;
}

export const actions: Actions = {
	freeze: async ({ request, locals, getClientAddress }) => {
		const user = requirePermission(locals.user, 'school.manage');
		const form = await request.formData();
		const result = await freezePackage(
			db,
			{ id: user.id, role: user.role },
			String(form.get('packageId') ?? ''),
			intField(form, 'days'),
			{ ip: getClientAddress() }
		);
		if (!result.ok) {
			if (result.reason === 'forbidden') error(403, 'Forbidden');
			if (result.reason === 'not_found') error(404, 'Not found');
			return fail(400, { error: result.reason });
		}
		return { ok: true as const };
	},
	unfreeze: async ({ request, locals, getClientAddress }) => {
		const user = requirePermission(locals.user, 'school.manage');
		const form = await request.formData();
		const result = await unfreezePackage(
			db,
			{ id: user.id, role: user.role },
			String(form.get('packageId') ?? ''),
			{ ip: getClientAddress() }
		);
		if (!result.ok) {
			if (result.reason === 'forbidden') error(403, 'Forbidden');
			if (result.reason === 'not_found') error(404, 'Not found');
			return fail(400, { error: result.reason });
		}
		return { ok: true as const };
	},
	extend: async ({ request, locals, getClientAddress }) => {
		const user = requirePermission(locals.user, 'school.manage');
		const form = await request.formData();
		const result = await extendPackageManual(
			db,
			{ id: user.id, role: user.role },
			String(form.get('packageId') ?? ''),
			{
				days: intField(form, 'days'),
				reason: String(form.get('reason') ?? ''),
				weather: form.get('weather') === 'on'
			},
			{ ip: getClientAddress() }
		);
		if (!result.ok) {
			if (result.reason === 'forbidden') error(403, 'Forbidden');
			if (result.reason === 'not_found') error(404, 'Not found');
			return fail(400, { error: result.reason });
		}
		return { ok: true as const };
	},
	returnSessions: async ({ request, locals, getClientAddress }) => {
		const user = requirePermission(locals.user, 'school.manage');
		const form = await request.formData();
		const result = await returnSessions(
			db,
			{ id: user.id, role: user.role },
			String(form.get('packageId') ?? ''),
			intField(form, 'count'),
			{ ip: getClientAddress(), reason: String(form.get('reason') ?? '') || undefined }
		);
		if (!result.ok) {
			if (result.reason === 'forbidden') error(403, 'Forbidden');
			if (result.reason === 'not_found') error(404, 'Not found');
			return fail(400, { error: result.reason });
		}
		return { ok: true as const };
	}
};
