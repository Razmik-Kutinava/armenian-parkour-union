import { afterAll, describe, expect, it } from 'vitest';
import { insertUser, testDb, testDbUrl } from '../../db/test-db';
import { bornYearsAgo } from '../consents/test-support';
import { needsSchoolGuardian, schoolReady } from './eligibility';

/* docs/10 § 4.2–4.3, § 8.1: ≤12 needs school guardian; gates «приду»/purchase. */

describe('school: needsSchoolGuardian', () => {
	const today = new Date('2026-12-02T12:00:00Z');

	it('is true at 12 and false at 13', () => {
		expect(needsSchoolGuardian(bornYearsAgo(12, today), today)).toBe(true);
		expect(needsSchoolGuardian(bornYearsAgo(13, today), today)).toBe(false);
	});
});

describe.skipIf(!testDbUrl)('school: schoolReady', () => {
	const { inRollback, close } = testDb();
	afterAll(close);
	const today = new Date('2026-12-02T12:00:00Z');

	it('refuses unverified, missing birth/phone, blocked, and ≤12 without confirm', async () => {
		await inRollback(async (tx) => {
			const unverified = await insertUser(tx, {
				emailVerified: false,
				birthDate: bornYearsAgo(15, today)
			});
			expect(await schoolReady(tx, unverified.id, today)).toBe('email_unverified');

			const noBirth = await insertUser(tx, { emailVerified: true, birthDate: null });
			expect(await schoolReady(tx, noBirth.id, today)).toBe('birth_date_missing');

			const noPhone = await insertUser(tx, {
				emailVerified: true,
				birthDate: bornYearsAgo(15, today),
				phone: null
			});
			expect(await schoolReady(tx, noPhone.id, today)).toBe('phone_required');

			const blocked = await insertUser(tx, {
				emailVerified: true,
				status: 'blocked',
				birthDate: bornYearsAgo(15, today)
			});
			expect(await schoolReady(tx, blocked.id, today)).toBe('user_blocked');

			const child = await insertUser(tx, {
				emailVerified: true,
				birthDate: bornYearsAgo(10, today),
				guardianName: 'Parent',
				guardianEmail: 'parent@example.com'
			});
			expect(await schoolReady(tx, child.id, today)).toBe('guardian_required');
		});
	});

	it('allows 13+ verified and ≤12 after guardian confirm', async () => {
		await inRollback(async (tx) => {
			const teen = await insertUser(tx, {
				emailVerified: true,
				birthDate: bornYearsAgo(13, today)
			});
			expect(await schoolReady(tx, teen.id, today)).toBe('ok');

			const { requestSchoolGuardian, confirmSchoolGuardian } = await import('./guardian');
			const child = await insertUser(tx, {
				emailVerified: true,
				birthDate: bornYearsAgo(10, today),
				guardianName: 'Parent',
				guardianEmail: 'parent@example.com'
			});
			const sent = await requestSchoolGuardian(tx, child.id, {
				now: today,
				siteUrl: 'https://parkour.am',
				send: async () => {}
			});
			if (typeof sent === 'string') throw new Error(sent);
			expect(await confirmSchoolGuardian(tx, sent.token, today)).toBe('ok');
			expect(await schoolReady(tx, child.id, today)).toBe('ok');
		});
	});
});
