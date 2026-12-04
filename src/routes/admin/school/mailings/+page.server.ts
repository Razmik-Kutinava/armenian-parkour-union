import { fail } from '@sveltejs/kit';
import { requirePermission } from '#lib/server/auth/guard.ts';
import { db } from '#lib/server/db/index.ts';
import { sendMail } from '#lib/server/mail/index.ts';
import { FUNNEL_SEGMENTS } from '#lib/server/services/school/funnel.ts';
import { sendSchoolMarketing } from '#lib/server/services/school/marketing-mail.ts';
import type { Actions, PageServerLoad } from './$types';

/* 11.15e: HTML blast to funnel segment. */

export const load: PageServerLoad = async ({ locals, setHeaders }) => {
	requirePermission(locals.user, 'school.manage');
	setHeaders({ 'cache-control': 'no-store' });
	return { segments: FUNNEL_SEGMENTS };
};

export const actions: Actions = {
	preview: async ({ request, locals }) => {
		const user = requirePermission(locals.user, 'school.manage');
		const form = await request.formData();
		const result = await sendSchoolMarketing(
			db,
			{ id: user.id, role: user.role },
			{
				segment: String(form.get('segment') ?? ''),
				subject: String(form.get('subject') ?? ''),
				html: String(form.get('html') ?? ''),
				text: String(form.get('text') ?? ''),
				dryRun: true
			},
			{ ip: null, send: async () => undefined }
		);
		if (!result.ok) return fail(400, { error: result.reason });
		return { previewCount: result.count };
	},
	send: async ({ request, locals, getClientAddress }) => {
		const user = requirePermission(locals.user, 'school.manage');
		const form = await request.formData();
		const result = await sendSchoolMarketing(
			db,
			{ id: user.id, role: user.role },
			{
				segment: String(form.get('segment') ?? ''),
				subject: String(form.get('subject') ?? ''),
				html: String(form.get('html') ?? ''),
				text: String(form.get('text') ?? ''),
				dryRun: false
			},
			{ ip: getClientAddress(), send: sendMail }
		);
		if (!result.ok) return fail(400, { error: result.reason });
		return { sent: result.sent, count: result.count };
	}
};
