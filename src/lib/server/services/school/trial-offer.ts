import { and, eq, isNull } from 'drizzle-orm';
import type { LimitDb } from '../../auth/rate-limit';
import type { Mail } from '../../mail/resend';
import { schoolTrials } from '../../db/schema/school-packages';
import { users } from '../../db/schema/users';
import { trialOfferLetter } from './school-mail';

/* docs/10 § 6.1: after trial_consumed — one package-offer letter. */

export type TrialOfferMailDeps = {
	send: (mail: Mail) => Promise<void>;
	siteUrl: string | undefined;
};

export async function mailTrialOffer(
	db: LimitDb,
	trialId: string,
	pupilId: string,
	now: Date,
	mail: TrialOfferMailDeps | undefined
) {
	if (!mail) return;
	const [claimed] = await db
		.update(schoolTrials)
		.set({ offerMailedAt: now })
		.where(and(eq(schoolTrials.id, trialId), isNull(schoolTrials.offerMailedAt)))
		.returning({ id: schoolTrials.id });
	if (!claimed) return;
	const [pupil] = await db
		.select({
			email: users.email,
			locale: users.locale,
			firstName: users.firstName,
			name: users.name
		})
		.from(users)
		.where(eq(users.id, pupilId))
		.limit(1);
	if (!pupil) return;
	try {
		await mail.send(trialOfferLetter(pupil, mail.siteUrl));
	} catch (error) {
		console.error(`school trial ${trialId}: offer letter not sent`, error);
	}
}
