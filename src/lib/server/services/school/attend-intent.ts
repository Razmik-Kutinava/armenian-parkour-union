import { and, count, eq, isNull } from 'drizzle-orm';
import type { LimitDb } from '../../auth/rate-limit';
import { schoolPackages } from '../../db/schema/school-packages';
import { schoolAttendIntents, schoolSlots } from '../../db/schema/school-schedule';
import { isUuid } from '../users/target';
import { schoolReady, type SchoolReady } from './eligibility';
import { isPackageFrozen } from './package-admin';

/* docs/10 § 8.1: «приду» — plan only; cancel before start; no ledger debit. */

export type AttendRefuse =
	| SchoolReady
	| 'not_found'
	| 'slot_unavailable'
	| 'slot_started'
	| 'full'
	| 'no_intent'
	| 'frozen';

export type SetAttend =
	{ ok: true; intentId: string; reused: boolean } | { ok: false; reason: AttendRefuse };

export type CancelAttend = { ok: true } | { ok: false; reason: AttendRefuse };

async function loadSlot(db: LimitDb, slotId: string) {
	if (!isUuid(slotId)) return null;
	const [row] = await db
		.select({
			id: schoolSlots.id,
			startsAt: schoolSlots.startsAt,
			capacity: schoolSlots.capacity,
			cancelledAt: schoolSlots.cancelledAt
		})
		.from(schoolSlots)
		.where(eq(schoolSlots.id, slotId))
		.limit(1);
	return row ?? null;
}

export async function setAttendIntent(
	db: LimitDb,
	userId: string,
	slotId: string,
	now = new Date()
): Promise<SetAttend> {
	if (!isUuid(userId)) return { ok: false, reason: 'not_found' };
	const ready = await schoolReady(db, userId, now);
	if (ready !== 'ok') return { ok: false, reason: ready };

	const [livePkg] = await db
		.select({ frozenUntil: schoolPackages.frozenUntil })
		.from(schoolPackages)
		.where(and(eq(schoolPackages.userId, userId), eq(schoolPackages.status, 'active')))
		.limit(1);
	if (livePkg && isPackageFrozen(livePkg, now)) return { ok: false, reason: 'frozen' };

	const slot = await loadSlot(db, slotId);
	if (!slot) return { ok: false, reason: 'not_found' };
	if (slot.cancelledAt) return { ok: false, reason: 'slot_unavailable' };
	if (slot.startsAt.getTime() <= now.getTime()) return { ok: false, reason: 'slot_started' };

	const [existing] = await db
		.select({ id: schoolAttendIntents.id })
		.from(schoolAttendIntents)
		.where(
			and(
				eq(schoolAttendIntents.userId, userId),
				eq(schoolAttendIntents.slotId, slot.id),
				isNull(schoolAttendIntents.cancelledAt)
			)
		)
		.limit(1);
	if (existing) return { ok: true, intentId: existing.id, reused: true };

	if (slot.capacity != null) {
		const [agg] = await db
			.select({ n: count() })
			.from(schoolAttendIntents)
			.where(and(eq(schoolAttendIntents.slotId, slot.id), isNull(schoolAttendIntents.cancelledAt)));
		if (Number(agg?.n ?? 0) >= slot.capacity) return { ok: false, reason: 'full' };
	}

	const [row] = await db
		.insert(schoolAttendIntents)
		.values({ userId, slotId: slot.id })
		.returning({ id: schoolAttendIntents.id });
	return { ok: true, intentId: row.id, reused: false };
}

export async function cancelAttendIntent(
	db: LimitDb,
	userId: string,
	slotId: string,
	now = new Date()
): Promise<CancelAttend> {
	if (!isUuid(userId) || !isUuid(slotId)) return { ok: false, reason: 'not_found' };
	const slot = await loadSlot(db, slotId);
	if (!slot) return { ok: false, reason: 'not_found' };
	if (slot.startsAt.getTime() <= now.getTime()) return { ok: false, reason: 'slot_started' };

	const [live] = await db
		.select({ id: schoolAttendIntents.id })
		.from(schoolAttendIntents)
		.where(
			and(
				eq(schoolAttendIntents.userId, userId),
				eq(schoolAttendIntents.slotId, slotId),
				isNull(schoolAttendIntents.cancelledAt)
			)
		)
		.limit(1);
	if (!live) return { ok: false, reason: 'no_intent' };

	await db
		.update(schoolAttendIntents)
		.set({ cancelledAt: now })
		.where(eq(schoolAttendIntents.id, live.id));
	return { ok: true };
}
