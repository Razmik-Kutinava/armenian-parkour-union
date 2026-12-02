import { db } from '#lib/server/db/index.ts';
import { confirmSchoolGuardian } from '#lib/server/services/school/guardian.ts';
import type { PageServerLoad } from './$types';

/* docs/10 § 4.2: parent opens the emailed link (GET, like verify-email). */
export const load: PageServerLoad = async ({ url, setHeaders }) => {
	setHeaders({ 'cache-control': 'no-store', 'x-robots-tag': 'noindex' });
	const token = url.searchParams.get('token');
	const result = token ? await confirmSchoolGuardian(db, token) : 'invalid';
	return { result };
};
