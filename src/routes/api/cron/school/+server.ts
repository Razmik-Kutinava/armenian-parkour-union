import { json } from '@sveltejs/kit';
import { CRON_SECRET, PUBLIC_SITE_URL } from '$app/env/private';
import { cronAccess } from '#lib/server/auth/cron.ts';
import { db } from '#lib/server/db/index.ts';
import { sendMail } from '#lib/server/mail/index.ts';
import { runSchoolDaily } from '#lib/server/services/school/expire-packages.ts';
import type { RequestHandler } from './$types';

/** docs/10 § 5.2–5.4: daily burn + package reminders (cron.yml, 09:00 Yerevan). */
export const POST: RequestHandler = async ({ request }) => {
	const status = cronAccess(request.headers.get('authorization'), CRON_SECRET);
	if (status !== 200) return new Response(null, { status });
	const summary = await runSchoolDaily(db, { send: sendMail, siteUrl: PUBLIC_SITE_URL });
	console.info('school daily:', JSON.stringify(summary));
	return json(summary);
};
