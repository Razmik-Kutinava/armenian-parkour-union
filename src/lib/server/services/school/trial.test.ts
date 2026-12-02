import { eq } from 'drizzle-orm';
import { afterAll, describe, expect, it } from 'vitest';
import { insertUser, testDb, testDbUrl } from '../../db/test-db';
import { schoolTrials } from '../../db/schema/school-packages';
import { bornYearsAgo } from '../consents/test-support';
import { ensureSchoolTrial } from './trial';

/* docs/10 § 6.1: one trial / 30 days; ≤12 only after guardian confirm. */

describe.skipIf(!testDbUrl)('school: ensureSchoolTrial', () => {
	const { inRollback, close } = testDb();
	afterAll(close);
	const today = new Date('2026-12-02T12:00:00Z');

	it('issues 30-day trial for verified 13+ and is idempotent', async () => {
		await inRollback(async (tx) => {
			const user = await insertUser(tx, {
				emailVerified: true,
				birthDate: bornYearsAgo(14, today)
			});
			expect(await ensureSchoolTrial(tx, user.id, today)).toBe('issued');
			expect(await ensureSchoolTrial(tx, user.id, today)).toBe('exists');

			const [row] = await tx.select().from(schoolTrials).where(eq(schoolTrials.userId, user.id));
			expect(row.expiresAt.getTime() - row.issuedAt.getTime()).toBe(30 * 86_400_000);
			expect(row.consumedAt).toBeNull();
		});
	});

	it('does not issue for ≤12 until guardian confirmed', async () => {
		await inRollback(async (tx) => {
			const child = await insertUser(tx, {
				emailVerified: true,
				birthDate: bornYearsAgo(11, today),
				guardianName: 'Parent',
				guardianEmail: 'parent@example.com'
			});
			expect(await ensureSchoolTrial(tx, child.id, today)).toBe('guardian_required');

			const { requestSchoolGuardian, confirmSchoolGuardian } = await import('./guardian');
			const sent = await requestSchoolGuardian(tx, child.id, {
				now: today,
				siteUrl: 'https://parkour.am',
				send: async () => {}
			});
			if (typeof sent === 'string') throw new Error(sent);
			expect(await confirmSchoolGuardian(tx, sent.token, today)).toBe('ok');
			expect(await ensureSchoolTrial(tx, child.id, today)).toBe('issued');
		});
	});
});
