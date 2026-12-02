import { createHash } from 'node:crypto';
import { and, eq, isNull } from 'drizzle-orm';
import { afterAll, describe, expect, it } from 'vitest';
import { insertUser, testDb, testDbUrl } from '../../db/test-db';
import { schoolGuardianConfirmations } from '../../db/schema/school-packages';
import { bornYearsAgo } from '../consents/test-support';
import { confirmSchoolGuardian, requestSchoolGuardian } from './guardian';

/* docs/10 § 4.2: email-link guardian confirm for school ≤12 (not federal consents). */

describe.skipIf(!testDbUrl)('school: guardian confirm', () => {
	const { inRollback, close } = testDb();
	afterAll(close);
	const today = new Date('2026-12-02T12:00:00Z');

	it('mails hashed token for ≤12; confirm ok; rejects invalid/expired; 13+ not_needed', async () => {
		await inRollback(async (tx) => {
			const mails: { to: string; text: string }[] = [];
			const child = await insertUser(tx, {
				emailVerified: true,
				birthDate: bornYearsAgo(10, today),
				guardianName: 'Armen Parent',
				guardianEmail: 'armen.parent@example.com',
				locale: 'en'
			});

			const first = await requestSchoolGuardian(tx, child.id, {
				now: today,
				siteUrl: 'https://parkour.am',
				send: async (m) => {
					mails.push(m);
				}
			});
			if (typeof first === 'string') throw new Error(first);

			expect(mails).toHaveLength(1);
			expect(mails[0].to).toBe('armen.parent@example.com');
			expect(mails[0].text).toContain('/school/guardian-confirm');

			const [row] = await tx
				.select()
				.from(schoolGuardianConfirmations)
				.where(
					and(
						eq(schoolGuardianConfirmations.userId, child.id),
						isNull(schoolGuardianConfirmations.confirmedAt)
					)
				);
			expect(row.tokenHash).toBe(createHash('sha256').update(first.token).digest('hex'));

			const second = await requestSchoolGuardian(tx, child.id, {
				now: today,
				siteUrl: 'https://parkour.am',
				send: async () => {}
			});
			if (typeof second === 'string') throw new Error(second);
			expect(second.token).not.toBe(first.token);
			expect(await confirmSchoolGuardian(tx, first.token, today)).toBe('invalid');
			expect(await confirmSchoolGuardian(tx, 'not-a-token', today)).toBe('invalid');
			expect(await confirmSchoolGuardian(tx, second.token, today)).toBe('ok');
			expect(await confirmSchoolGuardian(tx, second.token, today)).toBe('already');

			const teen = await insertUser(tx, {
				emailVerified: true,
				birthDate: bornYearsAgo(14, today),
				guardianName: 'X',
				guardianEmail: 'x@example.com'
			});
			expect(
				await requestSchoolGuardian(tx, teen.id, {
					now: today,
					siteUrl: 'https://x',
					send: async () => {}
				})
			).toBe('not_needed');

			const expiredChild = await insertUser(tx, {
				emailVerified: true,
				birthDate: bornYearsAgo(9, today),
				guardianName: 'Y',
				guardianEmail: 'y@example.com'
			});
			const stale = await requestSchoolGuardian(tx, expiredChild.id, {
				now: today,
				siteUrl: 'https://parkour.am',
				send: async () => {}
			});
			if (typeof stale === 'string') throw new Error(stale);
			expect(
				await confirmSchoolGuardian(tx, stale.token, new Date(today.getTime() + 8 * 86_400_000))
			).toBe('expired');
		});
	});
});
