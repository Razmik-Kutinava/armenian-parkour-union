import { error } from '@sveltejs/kit';
import { translate } from '#lib/i18n/translate.ts';
import { verifyEmail } from '#lib/server/auth/password.ts';
import { db } from '#lib/server/db/index.ts';
import { syncSchoolAccess } from '#lib/server/services/school/sync-access.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ url, locals }) => {
	const token = url.searchParams.get('token');
	const result = token ? await verifyEmail(token) : 'invalid';
	if (result === 'invalid') error(400, translate(locals.locale, 'auth.linkInvalid'));
	if (locals.user) await syncSchoolAccess(db, locals.user.id);
	/* The layout read the viewer before this load verified the email. */
	return { emailJustVerified: true };
};
