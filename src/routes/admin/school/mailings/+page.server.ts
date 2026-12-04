import { fail } from '@sveltejs/kit';
import { requirePermission } from '#lib/server/auth/guard.ts';
import { db } from '#lib/server/db/index.ts';
import { sendMail } from '#lib/server/mail/index.ts';
import { FUNNEL_SEGMENTS } from '#lib/server/services/school/funnel.ts';
import { sendSchoolMarketing } from '#lib/server/services/school/marketing-mail.ts';
import type { Actions, PageServerLoad } from './$types';

/* 11.15e: HTML blast to funnel segment — preview stamps before send. */

function fields(form: FormData) {
	return {
		segment: String(form.get('segment') ?? ''),
		subject: String(form.get('subject') ?? ''),
		html: String(form.get('html') ?? ''),
		text: String(form.get('text') ?? '')
	};
}

export const load: PageServerLoad = async ({ locals, setHeaders }) => {
	requirePermission(locals.user, 'school.manage');
	setHeaders({ 'cache-control': 'no-store' });
	return { segments: FUNNEL_SEGMENTS };
};

export const actions: Actions = {
	preview: async ({ request, locals }) => {
		const user = requirePermission(locals.user, 'school.manage');
		const body = fields(await request.formData());
		const result = await sendSchoolMarketing(
			db,
			{ id: user.id, role: user.role },
			{ ...body, dryRun: true },
			{ ip: null, send: async () => undefined }
		);
		if (!result.ok) return fail(400, { error: result.reason, values: body });
		return {
			previewCount: result.count,
			emails: result.emails ?? [],
			more: result.more ?? 0,
			values: body
		};
	},
	send: async ({ request, locals, getClientAddress }) => {
		const user = requirePermission(locals.user, 'school.manage');
		const body = fields(await request.formData());
		const result = await sendSchoolMarketing(
			db,
			{ id: user.id, role: user.role },
			{ ...body, dryRun: false },
			{ ip: getClientAddress(), send: sendMail }
		);
		if (!result.ok) return fail(400, { error: result.reason, values: body });
		return { sent: result.sent, count: result.count };
	}
};
