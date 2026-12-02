import { and, eq, isNull } from 'drizzle-orm';
import { afterAll, describe, expect, it } from 'vitest';
import { insertUser, testDb, testDbUrl } from '../../db/test-db';
import { schoolGroups, trainingPlaces } from '../../db/schema/school';
import { schoolAttendIntents, schoolSlots } from '../../db/schema/school-schedule';
import { bornYearsAgo } from '../consents/test-support';
import { cancelAttendIntent, setAttendIntent } from './attend-intent';

/* docs/10 § 8.1: «приду» plans attendance; no debit; cancel before start. */

const now = new Date('2026-12-02T12:00:00Z');

type Tx = Parameters<Parameters<ReturnType<typeof testDb>['inRollback']>[0]>[0];

async function readyUser(tx: Tx) {
	return insertUser(tx, {
		emailVerified: true,
		birthDate: bornYearsAgo(15, now)
	});
}

async function slot(
	tx: Tx,
	values: Partial<typeof schoolSlots.$inferInsert> & { capacity?: number | null } = {}
) {
	const trainer = await insertUser(tx, { emailVerified: true });
	const [place] = await tx
		.insert(trainingPlaces)
		.values({ title: { en: 'Hall' }, status: 'published' })
		.returning();
	const [group] = await tx
		.insert(schoolGroups)
		.values({
			title: { en: 'G' },
			trainerUserId: trainer.id,
			defaultPlaceId: place.id,
			status: 'published'
		})
		.returning();
	const startsAt = values.startsAt ?? new Date('2026-12-03T14:00:00Z');
	const endsAt = values.endsAt ?? new Date('2026-12-03T15:30:00Z');
	const [row] = await tx
		.insert(schoolSlots)
		.values({
			groupId: group.id,
			placeId: place.id,
			trainerUserId: trainer.id,
			startsAt,
			endsAt,
			kind: 'regular',
			capacity: values.capacity === undefined ? 2 : values.capacity,
			cancelledAt: values.cancelledAt ?? null
		})
		.returning();
	return row;
}

describe.skipIf(!testDbUrl)('school: attend intent', () => {
	const { inRollback, close } = testDb();
	afterAll(close);

	it('creates live intent, reuses, cancels before start; refuses ready/capacity/past', async () => {
		await inRollback(async (tx) => {
			const user = await readyUser(tx);
			const s = await slot(tx, { capacity: 1 });

			const first = await setAttendIntent(tx, user.id, s.id, now);
			expect(first).toMatchObject({ ok: true, reused: false });
			if (!first.ok) throw new Error(first.reason);

			const [live] = await tx
				.select()
				.from(schoolAttendIntents)
				.where(
					and(
						eq(schoolAttendIntents.userId, user.id),
						eq(schoolAttendIntents.slotId, s.id),
						isNull(schoolAttendIntents.cancelledAt)
					)
				);
			expect(live.id).toBe(first.intentId);

			const again = await setAttendIntent(tx, user.id, s.id, now);
			expect(again).toMatchObject({ ok: true, reused: true, intentId: first.intentId });

			const other = await readyUser(tx);
			expect(await setAttendIntent(tx, other.id, s.id, now)).toEqual({
				ok: false,
				reason: 'full'
			});

			expect(await cancelAttendIntent(tx, user.id, s.id, now)).toEqual({ ok: true });
			const [cancelled] = await tx
				.select()
				.from(schoolAttendIntents)
				.where(eq(schoolAttendIntents.id, first.intentId));
			expect(cancelled.cancelledAt).not.toBeNull();

			expect(await setAttendIntent(tx, other.id, s.id, now)).toMatchObject({
				ok: true,
				reused: false
			});

			const past = await slot(tx, {
				startsAt: new Date('2026-12-01T14:00:00Z'),
				endsAt: new Date('2026-12-01T15:30:00Z'),
				capacity: null
			});
			expect(await setAttendIntent(tx, user.id, past.id, now)).toEqual({
				ok: false,
				reason: 'slot_started'
			});

			const cancelledSlot = await slot(tx, {
				cancelledAt: now,
				capacity: null
			});
			expect(await setAttendIntent(tx, user.id, cancelledSlot.id, now)).toEqual({
				ok: false,
				reason: 'slot_unavailable'
			});

			const child = await insertUser(tx, {
				emailVerified: true,
				birthDate: bornYearsAgo(10, now),
				guardianName: 'P',
				guardianEmail: 'p@example.com'
			});
			expect(await setAttendIntent(tx, child.id, s.id, now)).toEqual({
				ok: false,
				reason: 'guardian_required'
			});
		});
	});
});
