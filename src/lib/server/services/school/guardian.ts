import { createHash, randomBytes } from 'node:crypto';
import { and, eq, isNotNull, isNull } from 'drizzle-orm';
import type { Locale } from '#lib/i18n/locales.ts';
import { consume, limits, type LimitDb } from '../../auth/rate-limit';
import { schoolGuardianConfirmations } from '../../db/schema/school-packages';
import { users } from '../../db/schema/users';
import { needsSchoolGuardian } from './eligibility';
import { schoolGuardianMail } from './guardian-mail';
import { ensureSchoolTrial } from './trial';

/* docs/10 § 4.2: school guardian confirm via email (not federal consents). */

export const GUARDIAN_TOKEN_TTL_MS = 7 * 86_400_000;
export const newGuardianToken = () => randomBytes(32).toString('base64url');
export const guardianTokenHash = (token: string) =>
	createHash('sha256').update(token).digest('hex');

const TOKEN = /^[A-Za-z0-9_-]{43}$/;

export type GuardianMailSend = (mail: {
	to: string;
	subject: string;
	text: string;
}) => Promise<void>;

export type RequestGuardian =
	| { token: string }
	| 'not_needed'
	| 'already_confirmed'
	| 'email_unverified'
	| 'birth_date_missing'
	| 'guardian_data_missing'
	| 'user_blocked'
	| 'limited';

export type ConfirmGuardian = 'ok' | 'already' | 'invalid' | 'expired';

export async function requestSchoolGuardian(
	db: LimitDb,
	userId: string,
	opts: { siteUrl: string; now?: Date; send: GuardianMailSend }
): Promise<RequestGuardian> {
	const now = opts.now ?? new Date();
	const [user] = await db
		.select({
			emailVerified: users.emailVerified,
			birthDate: users.birthDate,
			status: users.status,
			name: users.name,
			locale: users.locale,
			guardianName: users.guardianName,
			guardianEmail: users.guardianEmail
		})
		.from(users)
		.where(and(eq(users.id, userId), isNull(users.deletedAt)));
	if (!user || user.status !== 'active') return 'user_blocked';
	if (!user.emailVerified) return 'email_unverified';
	if (!user.birthDate) return 'birth_date_missing';
	if (!needsSchoolGuardian(user.birthDate, now)) return 'not_needed';

	const [prior] = await db
		.select({ id: schoolGuardianConfirmations.id })
		.from(schoolGuardianConfirmations)
		.where(
			and(
				eq(schoolGuardianConfirmations.userId, userId),
				isNotNull(schoolGuardianConfirmations.confirmedAt)
			)
		)
		.limit(1);
	if (prior) return 'already_confirmed';

	if (!user.guardianName?.trim() || !user.guardianEmail?.trim()) return 'guardian_data_missing';
	if (!(await consume(db, `school-guardian:user:${userId}`, limits.schoolGuardianPerUser))) {
		return 'limited';
	}

	await db
		.delete(schoolGuardianConfirmations)
		.where(
			and(
				eq(schoolGuardianConfirmations.userId, userId),
				isNull(schoolGuardianConfirmations.confirmedAt)
			)
		);

	const token = newGuardianToken();
	await db.insert(schoolGuardianConfirmations).values({
		userId,
		guardianName: user.guardianName.trim(),
		guardianEmail: user.guardianEmail.trim().toLowerCase(),
		tokenHash: guardianTokenHash(token),
		tokenExpiresAt: new Date(now.getTime() + GUARDIAN_TOKEN_TTL_MS)
	});

	await opts.send(
		schoolGuardianMail({
			to: user.guardianEmail.trim().toLowerCase(),
			locale: user.locale as Locale,
			token,
			pupilName: user.name,
			siteUrl: opts.siteUrl
		})
	);
	return { token };
}

export async function confirmSchoolGuardian(
	db: LimitDb,
	token: string,
	now = new Date()
): Promise<ConfirmGuardian> {
	if (!TOKEN.test(token)) return 'invalid';
	const [row] = await db
		.select({
			id: schoolGuardianConfirmations.id,
			userId: schoolGuardianConfirmations.userId,
			confirmedAt: schoolGuardianConfirmations.confirmedAt,
			tokenExpiresAt: schoolGuardianConfirmations.tokenExpiresAt
		})
		.from(schoolGuardianConfirmations)
		.where(eq(schoolGuardianConfirmations.tokenHash, guardianTokenHash(token)))
		.limit(1);
	if (!row) return 'invalid';
	if (row.confirmedAt) return 'already';
	if (row.tokenExpiresAt.getTime() <= now.getTime()) return 'expired';

	await db
		.update(schoolGuardianConfirmations)
		.set({ confirmedAt: now })
		.where(eq(schoolGuardianConfirmations.id, row.id));
	await ensureSchoolTrial(db, row.userId, now);
	return 'ok';
}
