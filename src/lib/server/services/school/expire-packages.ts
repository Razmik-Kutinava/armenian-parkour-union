import { and, eq, isNotNull, isNull, lte, or } from 'drizzle-orm';
import type { LimitDb } from '../../auth/rate-limit';
import type { Mail } from '../../mail/resend';
import { schoolLedger, schoolPackages } from '../../db/schema/school-packages';
import { users } from '../../db/schema/users';
import { runCashStopperDaily } from './cash-stopper';
import { releaseExpiredFreezes } from './package-admin';
import { sendSchoolReminders } from './reminders';
import { burnedLetter } from './school-mail';

/* docs/10 § 5.2–5.4 / 11.11: daily burn + reminders + cash stopper. */

export type SchoolDailyDeps = {
	send: (mail: Mail) => Promise<void>;
	siteUrl: string | undefined;
	now?: Date;
};

export type SchoolDailySummary = {
	burned: number;
	reminded: number;
	cashReminded: number;
	cashEscalated: number;
};

async function burnEnded(
	db: LimitDb,
	now: Date,
	deps: Pick<SchoolDailyDeps, 'send' | 'siteUrl'>
): Promise<number> {
	const due = await db
		.select({
			id: schoolPackages.id,
			userId: schoolPackages.userId,
			remainingSessions: schoolPackages.remainingSessions,
			email: users.email,
			locale: users.locale,
			firstName: users.firstName,
			name: users.name
		})
		.from(schoolPackages)
		.innerJoin(users, eq(users.id, schoolPackages.userId))
		.where(
			and(
				eq(schoolPackages.status, 'active'),
				isNotNull(schoolPackages.endsAt),
				lte(schoolPackages.endsAt, now),
				or(isNull(schoolPackages.frozenUntil), lte(schoolPackages.frozenUntil, now)),
				eq(users.status, 'active'),
				isNull(users.deletedAt)
			)
		);

	let burned = 0;
	for (const row of due) {
		const outcome = await db.transaction(async (tx) => {
			const [claimed] = await tx
				.update(schoolPackages)
				.set({ status: 'expired', remainingSessions: 0 })
				.where(and(eq(schoolPackages.id, row.id), eq(schoolPackages.status, 'active')))
				.returning({ id: schoolPackages.id });
			if (!claimed) return null;
			const delta = -row.remainingSessions;
			await tx.insert(schoolLedger).values({
				userId: row.userId,
				entryType: 'package_burn',
				deltaSessions: delta,
				packageId: row.id,
				createdBy: null
			});
			return delta;
		});
		if (outcome === null) continue;
		burned += 1;
		try {
			await deps.send(
				burnedLetter(
					{
						email: row.email,
						locale: row.locale,
						firstName: row.firstName,
						name: row.name
					},
					deps.siteUrl
				)
			);
		} catch (error) {
			console.error(`school package ${row.id}: burn letter not sent`, error);
		}
	}
	return burned;
}

/** Once a day (`POST /api/cron/school`); safe to run again. */
export async function runSchoolDaily(
	db: LimitDb,
	deps: SchoolDailyDeps
): Promise<SchoolDailySummary> {
	const now = deps.now ?? new Date();
	await releaseExpiredFreezes(db, now);
	const burned = await burnEnded(db, now, deps);
	const reminded = await sendSchoolReminders(db, now, deps);
	const cash = await runCashStopperDaily(db, { ...deps, now });
	return {
		burned,
		reminded,
		cashReminded: cash.reminded,
		cashEscalated: cash.escalated
	};
}
