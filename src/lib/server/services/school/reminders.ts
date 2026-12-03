import type { LimitDb } from '../../auth/rate-limit';
import type { SchoolDailyDeps } from './expire-packages';

/* docs/10 § 5.4: remaining=2; 14 / 3 days before ends_at. */

/** Stub [RED]: real reminders land in GREEN. */
export async function sendSchoolReminders(
	_db: LimitDb,
	_now: Date,
	_deps: Pick<SchoolDailyDeps, 'send' | 'siteUrl'>
): Promise<number> {
	return 0;
}
