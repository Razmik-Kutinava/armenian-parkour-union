import { requireUser } from '#lib/server/auth/guard.ts';
import { db } from '#lib/server/db/index.ts';
import { isSchoolCoach } from '#lib/server/services/school/coach-access.ts';
import type { LayoutServerLoad } from './$types';

/* docs/06 section 3.2: every /cabinet page needs a signed-in user; pages check it again in actions. */
export const load: LayoutServerLoad = async ({ locals }) => {
	const user = requireUser(locals.user);
	return { showSchoolCoach: await isSchoolCoach(db, user.id, user.role) };
};
