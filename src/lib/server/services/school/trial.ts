import { eq } from 'drizzle-orm';
import type { LimitDb } from '../../auth/rate-limit';
import { schoolTrials } from '../../db/schema/school-packages';
import { schoolReady, type SchoolReady } from './eligibility';

/* docs/10 § 6.1: one free trial per account, 30 days from issue. */

const TRIAL_MS = 30 * 86_400_000;

export type EnsureTrial = 'issued' | 'exists' | Exclude<SchoolReady, 'ok'>;

export async function ensureSchoolTrial(
	db: LimitDb,
	userId: string,
	now = new Date()
): Promise<EnsureTrial> {
	const ready = await schoolReady(db, userId, now);
	if (ready !== 'ok') return ready;

	const [existing] = await db
		.select({ id: schoolTrials.id })
		.from(schoolTrials)
		.where(eq(schoolTrials.userId, userId))
		.limit(1);
	if (existing) return 'exists';

	const issuedAt = now;
	const expiresAt = new Date(now.getTime() + TRIAL_MS);
	await db.insert(schoolTrials).values({ userId, issuedAt, expiresAt });
	return 'issued';
}
