import type { LimitDb } from '../../auth/rate-limit';
import type { Mail } from '../../mail/resend';
import { sendSchoolReminders } from './reminders';

/* docs/10 § 5.2–5.4: daily burn + reminders (POST /api/cron/school). */

export type SchoolDailyDeps = {
	send: (mail: Mail) => Promise<void>;
	siteUrl: string | undefined;
	now?: Date;
};

export type SchoolDailySummary = { burned: number; reminded: number };

/** Stub [RED]: real burn lands in GREEN. */
export async function runSchoolDaily(
	_db: LimitDb,
	_deps: SchoolDailyDeps
): Promise<SchoolDailySummary> {
	return { burned: 0, reminded: await sendSchoolReminders(_db, _deps.now ?? new Date(), _deps) };
}
