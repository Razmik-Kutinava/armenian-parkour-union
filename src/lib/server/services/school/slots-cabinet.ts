import { and, asc, eq, gte, isNull, lte, sql } from 'drizzle-orm';
import type { LimitDb } from '../../auth/rate-limit';
import { schoolGroups, trainingPlaces } from '../../db/schema/school';
import { schoolAttendIntents, schoolSlots } from '../../db/schema/school-schedule';
import { schoolTrials } from '../../db/schema/school-packages';
import { users } from '../../db/schema/users';
import { isUuid } from '../users/target';

/* docs/10 § 7.3–7.4: upcoming slots + own «приду» for pupil cabinet. */

export async function ownSchoolTrial(db: LimitDb, userId: string, now = new Date()) {
	if (!isUuid(userId)) return null;
	const [row] = await db
		.select({
			id: schoolTrials.id,
			expiresAt: schoolTrials.expiresAt,
			consumedAt: schoolTrials.consumedAt
		})
		.from(schoolTrials)
		.where(eq(schoolTrials.userId, userId))
		.limit(1);
	if (!row) return null;
	if (row.consumedAt) return { ...row, status: 'consumed' as const };
	if (row.expiresAt.getTime() <= now.getTime()) return { ...row, status: 'expired' as const };
	return { ...row, status: 'active' as const };
}

/** Upcoming non-cancelled slots in horizon, with place/group/trainer and own live intent. */
export async function listCabinetSlots(
	db: LimitDb,
	userId: string,
	opts: { now?: Date; horizonDays: number }
) {
	if (!isUuid(userId)) return [];
	const now = opts.now ?? new Date();
	const until = new Date(now.getTime() + opts.horizonDays * 86_400_000);
	return db
		.select({
			id: schoolSlots.id,
			startsAt: schoolSlots.startsAt,
			endsAt: schoolSlots.endsAt,
			kind: schoolSlots.kind,
			capacity: schoolSlots.capacity,
			placeTitle: trainingPlaces.title,
			groupTitle: schoolGroups.title,
			trainerName: users.name,
			intentId: schoolAttendIntents.id
		})
		.from(schoolSlots)
		.innerJoin(trainingPlaces, eq(trainingPlaces.id, schoolSlots.placeId))
		.innerJoin(schoolGroups, eq(schoolGroups.id, schoolSlots.groupId))
		.innerJoin(users, eq(users.id, schoolSlots.trainerUserId))
		.leftJoin(
			schoolAttendIntents,
			and(
				eq(schoolAttendIntents.slotId, schoolSlots.id),
				eq(schoolAttendIntents.userId, userId),
				isNull(schoolAttendIntents.cancelledAt)
			)
		)
		.where(
			and(
				eq(schoolGroups.status, 'published'),
				isNull(schoolSlots.cancelledAt),
				gte(schoolSlots.startsAt, now),
				lte(schoolSlots.startsAt, until)
			)
		)
		.orderBy(asc(schoolSlots.startsAt), asc(sql`${schoolSlots.id}`));
}
