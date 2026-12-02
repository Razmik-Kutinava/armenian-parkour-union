import { afterAll, describe, expect, it } from 'vitest';
import { insertUser, testDb, testDbUrl } from '../../db/test-db';
import { schoolGroups, trainingPlaces } from '../../db/schema/school';
import { schoolSlots } from '../../db/schema/school-schedule';
import { insertCertificate } from '../exams/test-support';
import { assertCoachSlot } from './coach-access';

/* docs/10 § 11 / § 16 п.8: live trainer cert + own slot; admin may any slot. */

const now = new Date('2026-12-02T12:00:00Z');

type Tx = Parameters<Parameters<ReturnType<typeof testDb>['inRollback']>[0]>[0];

async function makeSlot(tx: Tx, trainerId: string) {
	const [place] = await tx
		.insert(trainingPlaces)
		.values({ title: { en: 'Hall' }, status: 'published' })
		.returning();
	const [group] = await tx
		.insert(schoolGroups)
		.values({
			title: { en: 'G' },
			trainerUserId: trainerId,
			defaultPlaceId: place.id,
			status: 'published'
		})
		.returning();
	const [slot] = await tx
		.insert(schoolSlots)
		.values({
			groupId: group.id,
			placeId: place.id,
			trainerUserId: trainerId,
			startsAt: new Date('2026-12-03T14:00:00Z'),
			endsAt: new Date('2026-12-03T15:30:00Z'),
			kind: 'regular',
			capacity: 10
		})
		.returning();
	return slot;
}

describe.skipIf(!testDbUrl)('school: coach access', () => {
	const { inRollback, close } = testDb();
	afterAll(close);

	it('allows assigned live trainer and admin; refuses stranger and cert-less', async () => {
		await inRollback(async (tx) => {
			const trainer = await insertUser(tx, { emailVerified: true, role: 'member' });
			await insertCertificate(tx, {
				userId: trainer.id,
				kind: 'trainer',
				issuedBy: trainer.id,
				status: 'active',
				expiresAt: new Date('2027-01-01T00:00:00Z')
			});
			const slot = await makeSlot(tx, trainer.id);

			expect(await assertCoachSlot(tx, { id: trainer.id, role: 'member' }, slot.id, now)).toEqual(
				{ ok: true }
			);

			const admin = await insertUser(tx, { emailVerified: true, role: 'admin' });
			expect(await assertCoachSlot(tx, { id: admin.id, role: 'admin' }, slot.id, now)).toEqual({
				ok: true
			});

			const stranger = await insertUser(tx, { emailVerified: true, role: 'member' });
			await insertCertificate(tx, {
				userId: stranger.id,
				kind: 'trainer',
				issuedBy: stranger.id,
				status: 'active',
				expiresAt: new Date('2027-01-01T00:00:00Z')
			});
			expect(await assertCoachSlot(tx, { id: stranger.id, role: 'member' }, slot.id, now)).toEqual(
				{ ok: false, reason: 'forbidden' }
			);

			const noCert = await insertUser(tx, { emailVerified: true, role: 'member' });
			const ownSlot = await makeSlot(tx, noCert.id);
			expect(await assertCoachSlot(tx, { id: noCert.id, role: 'member' }, ownSlot.id, now)).toEqual(
				{ ok: false, reason: 'forbidden' }
			);
		});
	});
});
