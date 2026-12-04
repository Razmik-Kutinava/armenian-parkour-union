import { and, asc, eq, gte, isNull, lte } from 'drizzle-orm';
import type { UserRole } from '../../auth/session';
import type { LimitDb } from '../../auth/rate-limit';
import { roleCan } from '../../auth/permissions';
import { certificates } from '../../db/schema/certification';
import { schoolGroups, trainingPlaces } from '../../db/schema/school';
import { schoolAttendIntents, schoolSlots } from '../../db/schema/school-schedule';
import { users } from '../../db/schema/users';
import { liveCertificateOf } from '../staff/profile';
import { isUuid } from '../users/target';
import { getCoachCashRestriction } from './cash-stopper';

/* docs/10 § 11 / 11.11: coach = cert + group; scan blocked on cash ladder. */

export type CoachActor = { id: string; role: UserRole };

export async function hasLiveTrainerCert(db: LimitDb, userId: string, now = new Date()) {
	if (!isUuid(userId)) return false;
	const [row] = await db
		.select({ id: certificates.id })
		.from(certificates)
		.where(liveCertificateOf(userId, 'trainer', now))
		.limit(1);
	return Boolean(row);
}

export async function listCoachGroups(db: LimitDb, trainerUserId: string) {
	if (!isUuid(trainerUserId)) return [];
	return db
		.select({
			id: schoolGroups.id,
			title: schoolGroups.title,
			status: schoolGroups.status
		})
		.from(schoolGroups)
		.where(and(eq(schoolGroups.trainerUserId, trainerUserId), eq(schoolGroups.status, 'published')))
		.orderBy(asc(schoolGroups.createdAt));
}

export async function listCoachSlots(
	db: LimitDb,
	trainerUserId: string,
	opts: { now?: Date; horizonDays: number }
) {
	if (!isUuid(trainerUserId)) return [];
	const now = opts.now ?? new Date();
	const until = new Date(now.getTime() + opts.horizonDays * 86_400_000);
	return db
		.select({
			id: schoolSlots.id,
			startsAt: schoolSlots.startsAt,
			endsAt: schoolSlots.endsAt,
			kind: schoolSlots.kind,
			groupTitle: schoolGroups.title,
			placeTitle: trainingPlaces.title
		})
		.from(schoolSlots)
		.innerJoin(schoolGroups, eq(schoolGroups.id, schoolSlots.groupId))
		.innerJoin(trainingPlaces, eq(trainingPlaces.id, schoolSlots.placeId))
		.where(
			and(
				eq(schoolSlots.trainerUserId, trainerUserId),
				eq(schoolGroups.status, 'published'),
				isNull(schoolSlots.cancelledAt),
				gte(schoolSlots.startsAt, now),
				lte(schoolSlots.startsAt, until)
			)
		)
		.orderBy(asc(schoolSlots.startsAt));
}

/** Live «приду» for a slot (coach view). */
export async function listSlotIntents(db: LimitDb, slotId: string) {
	if (!isUuid(slotId)) return [];
	return db
		.select({
			intentId: schoolAttendIntents.id,
			userId: users.id,
			name: users.name,
			email: users.email
		})
		.from(schoolAttendIntents)
		.innerJoin(users, eq(users.id, schoolAttendIntents.userId))
		.where(and(eq(schoolAttendIntents.slotId, slotId), isNull(schoolAttendIntents.cancelledAt)))
		.orderBy(asc(users.name));
}

export type AssertCoach =
	| { ok: true }
	| { ok: false; reason: 'not_found' | 'forbidden' | 'slot_unavailable' | 'deposit_hold' };

export async function assertCoachSlot(
	db: LimitDb,
	actor: CoachActor,
	slotId: string,
	now = new Date(),
	allowCancelled = false
): Promise<AssertCoach> {
	if (!isUuid(slotId) || !isUuid(actor.id)) return { ok: false, reason: 'not_found' };
	const [slot] = await db
		.select({
			id: schoolSlots.id,
			trainerUserId: schoolSlots.trainerUserId,
			cancelledAt: schoolSlots.cancelledAt
		})
		.from(schoolSlots)
		.where(eq(schoolSlots.id, slotId))
		.limit(1);
	if (!slot) return { ok: false, reason: 'not_found' };
	if (slot.cancelledAt && !allowCancelled) return { ok: false, reason: 'slot_unavailable' };
	if (roleCan(actor.role, 'school.manage')) return { ok: true };
	if (slot.trainerUserId !== actor.id) return { ok: false, reason: 'forbidden' };
	if (!(await hasLiveTrainerCert(db, actor.id, now))) return { ok: false, reason: 'forbidden' };
	if (!allowCancelled) {
		const hold = await getCoachCashRestriction(db, actor.id, now);
		if (hold.scanBlocked) return { ok: false, reason: 'deposit_hold' };
	}
	return { ok: true };
}

export async function isSchoolCoach(db: LimitDb, userId: string, role: UserRole, now = new Date()) {
	if (roleCan(role, 'school.manage')) return true;
	if (!(await hasLiveTrainerCert(db, userId, now))) return false;
	const groups = await listCoachGroups(db, userId);
	return groups.length > 0;
}

/** Upcoming slots for coach UI: own trainer slots, or all for school.manage. */
export async function listVisibleCoachSlots(
	db: LimitDb,
	actor: CoachActor,
	opts: { now?: Date; horizonDays: number }
) {
	if (roleCan(actor.role, 'school.manage')) {
		const now = opts.now ?? new Date();
		const until = new Date(now.getTime() + opts.horizonDays * 86_400_000);
		return db
			.select({
				id: schoolSlots.id,
				startsAt: schoolSlots.startsAt,
				endsAt: schoolSlots.endsAt,
				kind: schoolSlots.kind,
				groupTitle: schoolGroups.title,
				placeTitle: trainingPlaces.title
			})
			.from(schoolSlots)
			.innerJoin(schoolGroups, eq(schoolGroups.id, schoolSlots.groupId))
			.innerJoin(trainingPlaces, eq(trainingPlaces.id, schoolSlots.placeId))
			.where(
				and(
					eq(schoolGroups.status, 'published'),
					isNull(schoolSlots.cancelledAt),
					gte(schoolSlots.startsAt, now),
					lte(schoolSlots.startsAt, until)
				)
			)
			.orderBy(asc(schoolSlots.startsAt));
	}
	return listCoachSlots(db, actor.id, opts);
}

/** Resolve pupil by uuid or exact email (manual check-in search). */
export async function findCheckInPupil(db: LimitDb, query: string) {
	const q = query.trim();
	if (!q) return null;
	if (isUuid(q)) {
		const [row] = await db
			.select({ id: users.id, name: users.name, email: users.email })
			.from(users)
			.where(and(eq(users.id, q), isNull(users.deletedAt)))
			.limit(1);
		return row ?? null;
	}
	const [row] = await db
		.select({ id: users.id, name: users.name, email: users.email })
		.from(users)
		.where(and(eq(users.email, q.toLowerCase()), isNull(users.deletedAt)))
		.limit(1);
	return row ?? null;
}
