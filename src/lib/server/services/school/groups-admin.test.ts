import { afterAll, describe, expect, it } from 'vitest';
import { insertUser, testDb, testDbUrl } from '../../db/test-db';
import { insertCertificate } from '../exams/test-support';
import { auditFor } from '../memberships/test-support';
import { staff } from '../payments/admin/test-support';
import { createGroup, updateGroup } from './groups-admin';
import { createPlace } from './places-admin';

/* docs/10 § 7.2: group trainer must hold a live certificate kind=trainer. */

const title = { en: 'Kids A', hy: 'Kids A', ru: 'Дети A' };

describe.skipIf(!testDbUrl)('school: groups admin', () => {
	const { inRollback, close } = testDb();
	afterAll(close);

	it('create/update require school.manage and a live trainer certificate', async () => {
		await inRollback(async (tx) => {
			const admin = await staff(tx);
			const mod = await staff(tx, 'moderator');
			const place = await createPlace(
				tx,
				admin,
				{
					title: { en: 'Hall', hy: 'Hall', ru: 'Зал' },
					address: null,
					status: 'published',
					sortOrder: 0
				},
				null
			);
			if (typeof place === 'string') throw new Error(place);

			const bare = await insertUser(tx, { emailVerified: true });
			expect(
				await createGroup(
					tx,
					admin,
					{ title, trainerUserId: bare.id, defaultPlaceId: place.id, status: 'draft' },
					null
				)
			).toBe('no_live_certificate');

			const trainer = await insertUser(tx, { emailVerified: true, name: 'Coach' });
			await insertCertificate(tx, {
				userId: trainer.id,
				kind: 'trainer',
				issuedBy: admin.id,
				status: 'active'
			});

			expect(
				await createGroup(
					tx,
					mod,
					{ title, trainerUserId: trainer.id, defaultPlaceId: place.id, status: 'draft' },
					null
				)
			).toBe('not_allowed');

			const created = await createGroup(
				tx,
				admin,
				{ title, trainerUserId: trainer.id, defaultPlaceId: place.id, status: 'published' },
				'10.0.0.1'
			);
			if (typeof created === 'string') throw new Error(created);

			const other = await insertUser(tx, { emailVerified: true });
			expect(
				await updateGroup(
					tx,
					admin,
					created.id,
					{ title, trainerUserId: other.id, defaultPlaceId: place.id, status: 'published' },
					null
				)
			).toBe('no_live_certificate');

			expect(await auditFor(tx, 'school_group', created.id)).toMatchObject([
				{ actorId: admin.id, action: 'school_group.create', ip: '10.0.0.1' }
			]);
		});
	});
});
