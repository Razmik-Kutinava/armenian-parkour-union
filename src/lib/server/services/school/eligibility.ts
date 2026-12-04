import { and, eq, isNotNull, isNull } from 'drizzle-orm';
import { ageOn } from '#lib/validation/auth.ts';
import type { LimitDb } from '../../auth/rate-limit';
import { schoolGuardianConfirmations } from '../../db/schema/school-packages';
import { users } from '../../db/schema/users';

/* docs/10 § 4.2–4.3, § 8.1: school age gate for trial / «приду» / purchase. */

/** Inclusive: 12 and under need school guardian confirmation. */
export const SCHOOL_GUARDIAN_MAX_AGE = 12;

export type SchoolReady =
	| 'ok'
	| 'email_unverified'
	| 'birth_date_missing'
	| 'phone_required'
	| 'guardian_required'
	| 'user_blocked';

export function needsSchoolGuardian(birthDate: string, today: Date): boolean {
	const age = ageOn(birthDate, today);
	return age !== null && age >= 0 && age <= SCHOOL_GUARDIAN_MAX_AGE;
}

/** Shared refuse for «приду» (11.5) and package purchase (11.4). */
export async function schoolReady(
	db: LimitDb,
	userId: string,
	today = new Date()
): Promise<SchoolReady> {
	const [user] = await db
		.select({
			emailVerified: users.emailVerified,
			birthDate: users.birthDate,
			phone: users.phone,
			status: users.status
		})
		.from(users)
		.where(and(eq(users.id, userId), isNull(users.deletedAt)));
	if (!user || user.status !== 'active') return 'user_blocked';
	if (!user.emailVerified) return 'email_unverified';
	if (!user.birthDate || ageOn(user.birthDate, today) === null) return 'birth_date_missing';
	if (!user.phone) return 'phone_required';
	if (!needsSchoolGuardian(user.birthDate, today)) return 'ok';

	const [ok] = await db
		.select({ id: schoolGuardianConfirmations.id })
		.from(schoolGuardianConfirmations)
		.where(
			and(
				eq(schoolGuardianConfirmations.userId, userId),
				isNotNull(schoolGuardianConfirmations.confirmedAt)
			)
		)
		.limit(1);
	return ok ? 'ok' : 'guardian_required';
}
