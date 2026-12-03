import { and, eq, gt, isNull, lte } from 'drizzle-orm';
import type { LimitDb } from '../../auth/rate-limit';
import type { Mail } from '../../mail/resend';
import { schoolPackages } from '../../db/schema/school-packages';
import { users } from '../../db/schema/users';
import { endsSoonLetter, remainingTwoLetter } from './school-mail';

/* docs/10 § 5.4: remaining=2; 14 / 3 days before ends_at; claim before send. */

const DAY_MS = 86_400_000;

type MailDeps = { send: (mail: Mail) => Promise<void>; siteUrl: string | undefined };

const END_REMINDERS = [
	{ days: 3, column: schoolPackages.reminded3At, field: 'reminded3At' as const, after: 0 },
	{ days: 14, column: schoolPackages.reminded14At, field: 'reminded14At' as const, after: 3 }
] as const;

type EndReminder = (typeof END_REMINDERS)[number];

function recipient(row: { email: string; locale: string; firstName: string | null; name: string }) {
	return {
		email: row.email,
		locale: row.locale,
		firstName: row.firstName,
		name: row.name
	};
}

async function sendRemainingTwo(db: LimitDb, now: Date, deps: MailDeps): Promise<number> {
	const rows = await db
		.select({
			id: schoolPackages.id,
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
				eq(schoolPackages.remainingSessions, 2),
				isNull(schoolPackages.remindedRemaining2At),
				eq(users.status, 'active'),
				isNull(users.deletedAt)
			)
		);
	let sent = 0;
	for (const row of rows) {
		const [claimed] = await db
			.update(schoolPackages)
			.set({ remindedRemaining2At: now })
			.where(and(eq(schoolPackages.id, row.id), isNull(schoolPackages.remindedRemaining2At)))
			.returning({ id: schoolPackages.id });
		if (!claimed) continue;
		sent += 1;
		try {
			await deps.send(remainingTwoLetter(recipient(row), deps.siteUrl));
		} catch (error) {
			console.error(`school package ${row.id}: remaining-2 reminder not sent`, error);
		}
	}
	return sent;
}

async function sendEndsSoon(
	db: LimitDb,
	reminder: EndReminder,
	now: Date,
	deps: MailDeps
): Promise<number> {
	const from = new Date(now.getTime() + reminder.after * DAY_MS);
	const to = new Date(now.getTime() + reminder.days * DAY_MS);
	const rows = await db
		.select({
			id: schoolPackages.id,
			endsAt: schoolPackages.endsAt,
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
				gt(schoolPackages.endsAt, from),
				lte(schoolPackages.endsAt, to),
				isNull(reminder.column),
				eq(users.status, 'active'),
				isNull(users.deletedAt)
			)
		);
	let sent = 0;
	for (const row of rows) {
		const [claimed] = await db
			.update(schoolPackages)
			.set({ [reminder.field]: now })
			.where(and(eq(schoolPackages.id, row.id), isNull(reminder.column)))
			.returning({ id: schoolPackages.id });
		if (!claimed) continue;
		sent += 1;
		try {
			await deps.send(endsSoonLetter(recipient(row), row.endsAt!, deps.siteUrl));
		} catch (error) {
			console.error(`school package ${row.id}: ends-soon reminder not sent`, error);
		}
	}
	return sent;
}

export async function sendSchoolReminders(db: LimitDb, now: Date, deps: MailDeps): Promise<number> {
	let sent = await sendRemainingTwo(db, now, deps);
	for (const reminder of END_REMINDERS) {
		sent += await sendEndsSoon(db, reminder, now, deps);
	}
	return sent;
}
