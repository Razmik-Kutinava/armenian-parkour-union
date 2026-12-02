import { and, eq, isNull } from 'drizzle-orm';
import { afterAll, describe, expect, it } from 'vitest';
import { schoolSlots } from '../../db/schema/school-schedule';
import { insertUser, testDb, testDbUrl } from '../../db/test-db';
import { insertCertificate } from '../exams/test-support';
import { staff } from '../payments/admin/test-support';
import { expandPublishedTemplates, slotsOfTemplate } from './expand-slots';
import { createGroup } from './groups-admin';
import { createPlace } from './places-admin';
import { createTemplate } from './templates-admin';

/* docs/10 § 7.3: expand nearest slots for published templates; idempotent. */

describe.skipIf(!testDbUrl)('school: expand slots', () => {
	const { inRollback, close } = testDb();
	afterAll(close);

	it('expands published templates within horizon and does not duplicate', async () => {
		await inRollback(async (tx) => {
			const admin = await staff(tx);
			const trainer = await insertUser(tx, { emailVerified: true });
			await insertCertificate(tx, {
				userId: trainer.id,
				kind: 'trainer',
				issuedBy: admin.id,
				status: 'active'
			});
			const place = await createPlace(
				tx,
				admin,
				{
					title: { en: 'Park', hy: 'Park', ru: 'Парк' },
					address: 'Yerevan',
					status: 'published',
					sortOrder: 0
				},
				null
			);
			if (typeof place === 'string') throw new Error(place);
			const group = await createGroup(
				tx,
				admin,
				{
					title: { en: 'G', hy: 'G', ru: 'G' },
					trainerUserId: trainer.id,
					defaultPlaceId: place.id,
					status: 'published'
				},
				null
			);
			if (typeof group === 'string') throw new Error(group);

			/* Monday 18:00 Yerevan; now = Sunday 2026-03-01 12:00 +04 → horizon 14 days → 2 Mondays. */
			const now = new Date('2026-03-01T08:00:00.000Z');
			const created = await createTemplate(
				tx,
				admin,
				{
					groupId: group.id,
					placeId: place.id,
					trainerUserId: trainer.id,
					weekday: 1,
					startTime: '18:00:00',
					durationMinutes: 90,
					kind: 'regular',
					capacity: 12,
					status: 'published'
				},
				null,
				{ now, horizonDays: 14 }
			);
			if (typeof created === 'string') throw new Error(created);

			const first = await slotsOfTemplate(tx, created.id);
			expect(first).toHaveLength(2);
			expect(first[0].startsAt.toISOString()).toBe('2026-03-02T14:00:00.000Z');
			expect(first[0].endsAt.toISOString()).toBe('2026-03-02T15:30:00.000Z');
			expect(first[0]).toMatchObject({
				groupId: group.id,
				placeId: place.id,
				trainerUserId: trainer.id,
				kind: 'regular',
				capacity: 12
			});

			const again = await expandPublishedTemplates(tx, { now, horizonDays: 14 });
			expect(again.created).toBe(0);
			expect(await slotsOfTemplate(tx, created.id)).toHaveLength(2);

			const draft = await createTemplate(
				tx,
				admin,
				{
					groupId: group.id,
					placeId: place.id,
					trainerUserId: trainer.id,
					weekday: 3,
					startTime: '10:00:00',
					durationMinutes: 60,
					kind: 'open_free',
					capacity: null,
					status: 'draft'
				},
				null,
				{ now, horizonDays: 14 }
			);
			if (typeof draft === 'string') throw new Error(draft);
			expect(await slotsOfTemplate(tx, draft.id)).toHaveLength(0);

			const live = await tx
				.select({ id: schoolSlots.id })
				.from(schoolSlots)
				.where(and(eq(schoolSlots.templateId, created.id), isNull(schoolSlots.cancelledAt)));
			expect(live).toHaveLength(2);
		});
	});
});
