import { and, desc, eq, inArray } from 'drizzle-orm';
import type { LimitDb } from '../../auth/rate-limit';
import { schoolLedger } from '../../db/schema/school-packages';
import { isUuid } from '../users/target';

/* docs/10 § 10: pupil history of session debits / returns / burns. */

export const SESSION_LEDGER_TYPES = [
	'session_scan',
	'session_manual',
	'trial_consumed',
	'open_free_attend',
	'attend_repeat',
	'session_return',
	'package_burn',
	'reversal'
] as const;

/** Own debit-related ledger rows, newest first. */
export async function listOwnSessionLedger(db: LimitDb, userId: string) {
	if (!isUuid(userId)) return [];
	return db
		.select({
			id: schoolLedger.id,
			userId: schoolLedger.userId,
			entryType: schoolLedger.entryType,
			deltaSessions: schoolLedger.deltaSessions,
			slotId: schoolLedger.slotId,
			packageId: schoolLedger.packageId,
			trialId: schoolLedger.trialId,
			comment: schoolLedger.comment,
			createdAt: schoolLedger.createdAt
		})
		.from(schoolLedger)
		.where(
			and(
				eq(schoolLedger.userId, userId),
				inArray(schoolLedger.entryType, [...SESSION_LEDGER_TYPES])
			)
		)
		.orderBy(desc(schoolLedger.createdAt));
}
