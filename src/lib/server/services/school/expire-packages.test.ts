import { eq } from 'drizzle-orm';
import { afterAll, describe, expect, it } from 'vitest';
import { insertUser, testDb, testDbUrl } from '../../db/test-db';
import { schoolProducts } from '../../db/schema/school';
import { schoolLedger, schoolPackages } from '../../db/schema/school-packages';
import { runSchoolDaily } from './expire-packages';

/* docs/10 § 5.2–5.4, § 16 п.7: burn past ends_at → expired + package_burn + letter. */

const NOW = new Date('2026-12-03T09:00:00Z');
const SITE = 'https://parkour.am';

type Tx = Parameters<Parameters<ReturnType<typeof testDb>['inRollback']>[0]>[0];

async function product(tx: Tx) {
	const [row] = await tx
		.insert(schoolProducts)
		.values({
			code: `p_${crypto.randomUUID().slice(0, 8)}`,
			kind: 'package',
			title: { en: '6' },
			sessionsCount: 6,
			durationDays: 30,
			amountMinor: 15000,
			currency: 'AMD',
			status: 'published'
		})
		.returning();
	return row;
}

async function activePackage(
	tx: Tx,
	userId: string,
	opts: { remaining: number; endsAt: Date | null; startsAt?: Date }
) {
	const prod = await product(tx);
	const [pkg] = await tx
		.insert(schoolPackages)
		.values({
			userId,
			productId: prod.id,
			productCode: prod.code,
			productKind: 'package',
			productTitle: prod.title,
			sessionsCount: prod.sessionsCount,
			durationDays: prod.durationDays,
			amountMinor: prod.amountMinor,
			currency: 'AMD',
			status: 'active',
			remainingSessions: opts.remaining,
			startsAt: opts.startsAt ?? new Date('2026-11-01T00:00:00Z'),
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

describe.skipIf(!testDbUrl)('school: expire packages', () => {
	const { inRollback, close } = testDb();
	afterAll(close);

	it('burns active past ends_at once: expired, package_burn, letter; skips single without ends_at', async () => {
		await inRollback(async (tx) => {
			const pupil = await insertUser(tx, { emailVerified: true, locale: 'en' });
			const due = await activePackage(tx, pupil.id, {
				remaining: 3,
				endsAt: new Date('2026-12-02T00:00:00Z')
			});
			const singleUser = await insertUser(tx, { emailVerified: true });
			const single = await activePackage(tx, singleUser.id, { remaining: 1, endsAt: null });

			const { sent, send } = mailbox();
			const first = await runSchoolDaily(tx, { send, siteUrl: SITE, now: NOW });
			expect(first.burned).toBe(1);

			const [burned] = await tx.select().from(schoolPackages).where(eq(schoolPackages.id, due.id));
			expect(burned.status).toBe('expired');
			expect(burned.remainingSessions).toBe(0);

			const ledger = await tx.select().from(schoolLedger).where(eq(schoolLedger.packageId, due.id));
			expect(ledger).toEqual([
				expect.objectContaining({
					entryType: 'package_burn',
					deltaSessions: -3,
					userId: pupil.id
				})
			]);
			expect(sent).toHaveLength(1);
			expect(sent[0].to).toBe(pupil.email);
			expect(sent[0].text).toContain('/cabinet/school');

			const [untouched] = await tx
				.select()
				.from(schoolPackages)
				.where(eq(schoolPackages.id, single.id));
			expect(untouched.status).toBe('active');
			expect(untouched.remainingSessions).toBe(1);

			const again = await runSchoolDaily(tx, { send, siteUrl: SITE, now: NOW });
			expect(again.burned).toBe(0);
			expect(sent).toHaveLength(1);
		});
	});
});
