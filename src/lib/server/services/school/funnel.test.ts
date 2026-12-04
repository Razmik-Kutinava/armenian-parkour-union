import { describe, expect, it, afterAll } from 'vitest';
import { insertUser, testDb, testDbUrl } from '../../db/test-db';
import { schoolPackages, schoolTrials } from '../../db/schema/school-packages';
import { schoolProducts } from '../../db/schema/school';
import { classifyFunnel, schoolFunnel } from './funnel';

/* 11.15c: exclusive funnel segments. */

const NOW = new Date('2026-12-04T12:00:00Z');

describe('classifyFunnel', () => {
	it('orders live package → churned → trial → phone → no_trial', () => {
		expect(
			classifyFunnel({
				phone: null,
				hasLivePackage: true,
				hadEndedPackage: true,
				trialConsumedAt: null,
				trialExpiresAt: null,
				now: NOW
			})
		).toBe('active_package');
		expect(
			classifyFunnel({
				phone: '+37491111111',
				hasLivePackage: false,
				hadEndedPackage: true,
				trialConsumedAt: NOW,
				trialExpiresAt: NOW,
				now: NOW
			})
		).toBe('churned');
		expect(
			classifyFunnel({
				phone: '+37491111111',
				hasLivePackage: false,
				hadEndedPackage: false,
				trialConsumedAt: NOW,
				trialExpiresAt: new Date(NOW.getTime() + 86_400_000),
				now: NOW
			})
		).toBe('trial_consumed');
		expect(
			classifyFunnel({
				phone: '+37491111111',
				hasLivePackage: false,
				hadEndedPackage: false,
				trialConsumedAt: null,
				trialExpiresAt: new Date(NOW.getTime() + 86_400_000),
				now: NOW
			})
		).toBe('trial_active');
		expect(
			classifyFunnel({
				phone: null,
				hasLivePackage: false,
				hadEndedPackage: false,
				trialConsumedAt: null,
				trialExpiresAt: null,
				now: NOW
			})
		).toBe('no_phone');
		expect(
			classifyFunnel({
				phone: '+37491111111',
				hasLivePackage: false,
				hadEndedPackage: false,
				trialConsumedAt: null,
				trialExpiresAt: null,
				now: NOW
			})
		).toBe('no_trial');
	});
});

describe.skipIf(!testDbUrl)('schoolFunnel', () => {
	const { inRollback, close } = testDb();
	afterAll(close);

	it('counts and filters segments', async () => {
		await inRollback(async (tx) => {
			const noPhone = await insertUser(tx, {
				role: 'member',
				emailVerified: true,
				phone: null
			});
			const withTrial = await insertUser(tx, { role: 'member', emailVerified: true });
			await tx.insert(schoolTrials).values({
				userId: withTrial.id,
				issuedAt: NOW,
				expiresAt: new Date(NOW.getTime() + 10 * 86_400_000)
			});
			const packaged = await insertUser(tx, { role: 'member', emailVerified: true });
			const [prod] = await tx
				.insert(schoolProducts)
				.values({
					code: `f_${crypto.randomUUID().slice(0, 8)}`,
					kind: 'package',
					title: { en: '6' },
					sessionsCount: 6,
					durationDays: 30,
					amountMinor: 15000,
					currency: 'AMD',
					status: 'published'
				})
				.returning();
			await tx.insert(schoolPackages).values({
				userId: packaged.id,
				productId: prod.id,
				productCode: prod.code,
				productKind: 'package',
				productTitle: prod.title,
				sessionsCount: 6,
				durationDays: 30,
				amountMinor: 15000,
				currency: 'AMD',
				status: 'active',
				remainingSessions: 6,
				startsAt: NOW
			});

			const snap = await schoolFunnel(tx, { now: NOW, limit: 500 });
			expect(snap.counts.no_phone).toBeGreaterThanOrEqual(1);
			expect(snap.counts.trial_active).toBeGreaterThanOrEqual(1);
			expect(snap.counts.active_package).toBeGreaterThanOrEqual(1);

			const onlyTrial = await schoolFunnel(tx, {
				segment: 'trial_active',
				now: NOW,
				limit: 500
			});
			expect(onlyTrial.rows.every((r) => r.segment === 'trial_active')).toBe(true);
			expect(onlyTrial.rows.some((r) => r.id === withTrial.id)).toBe(true);
			expect(onlyTrial.rows.some((r) => r.id === noPhone.id)).toBe(false);
		});
	});
});
