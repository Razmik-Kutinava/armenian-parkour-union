import { eq } from 'drizzle-orm';
import { afterAll, describe, expect, it } from 'vitest';
import { insertUser, testDb, testDbUrl } from '../../db/test-db';
import { schoolProducts } from '../../db/schema/school';
import { schoolPackages } from '../../db/schema/school-packages';
import { runSchoolDaily } from './expire-packages';

/* docs/10 § 5.4: remaining=2; 14 and 3 days before ends_at; claim before send. */

const NOW = new Date('2026-12-03T09:00:00Z');
const DAY_MS = 86_400_000;
const SITE = 'https://parkour.am';

type Tx = Parameters<Parameters<ReturnType<typeof testDb>['inRollback']>[0]>[0];

async function activePackage(
	tx: Tx,
	userId: string,
	opts: { remaining: number; endsAt: Date | null }
) {
	const [prod] = await tx
		.insert(schoolProducts)
		.values({
			code: `r_${crypto.randomUUID().slice(0, 8)}`,
			kind: 'package',
			title: { en: '6' },
			sessionsCount: 6,
			durationDays: 30,
			amountMinor: 15000,
			currency: 'AMD',
			status: 'published'
		})
		.returning();
	const [pkg] = await tx
		.insert(schoolPackages)
		.values({
			userId,
			productId: prod.id,
			productCode: prod.code,
			productKind: 'package',
			productTitle: prod.title,
			sessionsCount: 6,
			durationDays: 30,
			amountMinor: 15000,
			currency: 'AMD',
			status: 'active',
			remainingSessions: opts.remaining,
			startsAt: new Date('2026-11-01T00:00:00Z'),
			endsAt: opts.endsAt
		})
		.returning();
	return pkg;
}

function mailbox() {
	const sent: { to: string; subject: string; text: string }[] = [];
	return {
		sent,
		send: async (m: { to: string; subject: string; text: string }) => {
			sent.push(m);
		}
	};
}

describe.skipIf(!testDbUrl)('school: package reminders', () => {
	const { inRollback, close } = testDb();
	afterAll(close);

	it('mails remaining=2, 3-day and 14-day windows once; no double on rerun', async () => {
		await inRollback(async (tx) => {
			const twoLeft = await insertUser(tx, {
				email: `two-${crypto.randomUUID().slice(0, 8)}@example.com`,
				emailVerified: true,
				locale: 'en'
			});
			const soon = await insertUser(tx, {
				email: `soon-${crypto.randomUUID().slice(0, 8)}@example.com`,
				emailVerified: true,
				locale: 'en'
			});
			const later = await insertUser(tx, {
				email: `later-${crypto.randomUUID().slice(0, 8)}@example.com`,
				emailVerified: true,
				locale: 'en'
			});

			const pkgTwo = await activePackage(tx, twoLeft.id, {
				remaining: 2,
				endsAt: new Date(NOW.getTime() + 40 * DAY_MS)
			});
			const pkg3 = await activePackage(tx, soon.id, {
				remaining: 4,
				endsAt: new Date(NOW.getTime() + 2 * DAY_MS)
			});
			const pkg14 = await activePackage(tx, later.id, {
				remaining: 4,
				endsAt: new Date(NOW.getTime() + 10 * DAY_MS)
			});

			const { sent, send } = mailbox();
			const summary = await runSchoolDaily(tx, { send, siteUrl: SITE, now: NOW });
			expect(summary.reminded).toBe(3);
			expect(sent).toHaveLength(3);
			expect(sent.map((m) => m.to).sort()).toEqual(
				[twoLeft.email, soon.email, later.email].sort()
			);

			const [m2] = await tx.select().from(schoolPackages).where(eq(schoolPackages.id, pkgTwo.id));
			const [m3] = await tx.select().from(schoolPackages).where(eq(schoolPackages.id, pkg3.id));
			const [m14] = await tx.select().from(schoolPackages).where(eq(schoolPackages.id, pkg14.id));
			expect(m2.remindedRemaining2At).not.toBeNull();
			expect(m3.reminded3At).not.toBeNull();
			expect(m3.reminded14At).toBeNull();
			expect(m14.reminded14At).not.toBeNull();
			expect(m14.reminded3At).toBeNull();

			const again = await runSchoolDaily(tx, { send, siteUrl: SITE, now: NOW });
			expect(again.reminded).toBe(0);
			expect(sent).toHaveLength(3);
		});
	});
});
