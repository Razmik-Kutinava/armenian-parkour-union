import { eq } from 'drizzle-orm';
import { afterAll, describe, expect, it } from 'vitest';
import { insertUser, testDb, testDbUrl } from '../../db/test-db';
import { schoolGroups, schoolProducts, trainingPlaces } from '../../db/schema/school';
import { schoolLedger, schoolPackages, schoolTrials } from '../../db/schema/school-packages';
import { schoolSlots } from '../../db/schema/school-schedule';
import { bornYearsAgo } from '../consents/test-support';
import { insertCertificate } from '../exams/test-support';
import { checkInByToken, checkInManual } from './check-in';
import { issuePupilQr } from './pupil-qr';

/* docs/10 § 8.3–8.4: scan/manual debit once; repeat → attend_repeat; trial on regular+open_free. */

const now = new Date('2026-12-02T12:00:00Z');
const SECRET = 'test-school-qr-secret-32chars!!';

type Tx = Parameters<Parameters<ReturnType<typeof testDb>['inRollback']>[0]>[0];

async function coach(tx: Tx) {
	const user = await insertUser(tx, { emailVerified: true, role: 'member' });
	await insertCertificate(tx, {
		userId: user.id,
		kind: 'trainer',
		issuedBy: user.id,
		status: 'active',
		expiresAt: new Date('2027-06-01T00:00:00Z')
	});
	return user;
}

async function pupil(tx: Tx) {
	return insertUser(tx, {
		emailVerified: true,
		birthDate: bornYearsAgo(15, now)
	});
}

async function slot(tx: Tx, trainerId: string, kind: 'regular' | 'open_free' = 'regular') {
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
	const [row] = await tx
		.insert(schoolSlots)
		.values({
			groupId: group.id,
			placeId: place.id,
			trainerUserId: trainerId,
			startsAt: new Date('2026-12-03T14:00:00Z'),
			endsAt: new Date('2026-12-03T15:30:00Z'),
			kind,
			capacity: 10
		})
		.returning();
	return row;
}

describe.skipIf(!testDbUrl)('school: check-in', () => {
	const { inRollback, close } = testDb();
	afterAll(close);

	it('scans package once, repeats without debit; manual trial; open_free without package', async () => {
		await inRollback(async (tx) => {
			const trainer = await coach(tx);
			const actor = { id: trainer.id, role: 'member' as const };
			const s = await slot(tx, trainer.id);
			const p = await pupil(tx);

			const [product] = await tx
				.insert(schoolProducts)
				.values({
					code: `c_${crypto.randomUUID().slice(0, 8)}`,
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
					userId: p.id,
					productId: product.id,
					productCode: product.code,
					productKind: 'package',
					productTitle: product.title,
					sessionsCount: 6,
					durationDays: 30,
					amountMinor: 15000,
					currency: 'AMD',
					status: 'active',
					remainingSessions: 2,
					startsAt: now,
					endsAt: new Date('2027-01-01T00:00:00Z')
				})
				.returning();

			const token = issuePupilQr(p.id, { secret: SECRET, ttlSeconds: 60, now }).token;
			const first = await checkInByToken(tx, actor, s.id, token, { secret: SECRET, now });
			expect(first).toMatchObject({
				ok: true,
				kind: 'session_scan',
				remainingSessions: 1,
				repeated: false
			});
			const [after] = await tx.select().from(schoolPackages).where(eq(schoolPackages.id, pkg.id));
			expect(after.remainingSessions).toBe(1);

			const again = await checkInByToken(tx, actor, s.id, token, { secret: SECRET, now });
			expect(again).toMatchObject({ ok: true, kind: 'attend_repeat', repeated: true });
			const [still] = await tx.select().from(schoolPackages).where(eq(schoolPackages.id, pkg.id));
			expect(still.remainingSessions).toBe(1);

			const entries = await tx.select().from(schoolLedger).where(eq(schoolLedger.slotId, s.id));
			expect(entries.map((e) => e.entryType).sort()).toEqual(['attend_repeat', 'session_scan']);

			const p2 = await pupil(tx);
			await tx.insert(schoolTrials).values({
				userId: p2.id,
				issuedAt: now,
				expiresAt: new Date('2027-01-01T00:00:00Z')
			});
			const manual = await checkInManual(tx, actor, s.id, p2.id, 'qr_failed', now);
			expect(manual).toMatchObject({
				ok: true,
				kind: 'trial_consumed',
				repeated: false
			});
			const [trial] = await tx.select().from(schoolTrials).where(eq(schoolTrials.userId, p2.id));
			expect(trial.consumedAt).not.toBeNull();
			expect(trial.consumedSlotId).toBe(s.id);

			const open = await slot(tx, trainer.id, 'open_free');
			const p3 = await pupil(tx);
			const openRes = await checkInManual(tx, actor, open.id, p3.id, 'other', now);
			expect(openRes).toMatchObject({ ok: true, kind: 'open_free_attend' });
		});
	});

	it('refuses scan/manual without live cert or on another trainer slot', async () => {
		await inRollback(async (tx) => {
			const trainer = await coach(tx);
			const s = await slot(tx, trainer.id);
			const p = await pupil(tx);
			await tx.insert(schoolTrials).values({
				userId: p.id,
				issuedAt: now,
				expiresAt: new Date('2027-01-01T00:00:00Z')
			});
			const token = issuePupilQr(p.id, { secret: SECRET, ttlSeconds: 60, now }).token;

			const noCert = await insertUser(tx, { emailVerified: true, role: 'member' });
			const orphan = await slot(tx, noCert.id);
			expect(
				await checkInByToken(tx, { id: noCert.id, role: 'member' }, orphan.id, token, {
					secret: SECRET,
					now
				})
			).toEqual({ ok: false, reason: 'forbidden' });
			expect(
				await checkInManual(
					tx,
					{ id: noCert.id, role: 'member' },
					orphan.id,
					p.id,
					'qr_failed',
					now
				)
			).toEqual({ ok: false, reason: 'forbidden' });

			const other = await coach(tx);
			expect(
				await checkInByToken(tx, { id: other.id, role: 'member' }, s.id, token, {
					secret: SECRET,
					now
				})
			).toEqual({ ok: false, reason: 'forbidden' });
			expect(
				await checkInManual(tx, { id: other.id, role: 'member' }, s.id, p.id, 'other', now)
			).toEqual({ ok: false, reason: 'forbidden' });

			const entries = await tx.select().from(schoolLedger).where(eq(schoolLedger.userId, p.id));
			expect(entries).toHaveLength(0);
		});
	});

	it('after trial_consumed mails package offer once (claim offer_mailed_at)', async () => {
		await inRollback(async (tx) => {
			const trainer = await coach(tx);
			const actor = { id: trainer.id, role: 'member' as const };
			const s = await slot(tx, trainer.id);
			const p = await insertUser(tx, {
				emailVerified: true,
				birthDate: bornYearsAgo(15, now),
				locale: 'en'
			});
			await tx.insert(schoolTrials).values({
				userId: p.id,
				issuedAt: now,
				expiresAt: new Date('2027-01-01T00:00:00Z')
			});

			const sent: { to: string; text: string }[] = [];
			const mail = {
				siteUrl: 'https://parkour.am',
				send: async (m: { to: string; text: string }) => {
					sent.push(m);
				}
			};
			const first = await checkInManual(tx, actor, s.id, p.id, 'qr_failed', now, mail);
			expect(first).toMatchObject({ ok: true, kind: 'trial_consumed' });
			expect(sent).toHaveLength(1);
			expect(sent[0].to).toBe(p.email);
			expect(sent[0].text).toContain('/cabinet/school');

			const [trial] = await tx.select().from(schoolTrials).where(eq(schoolTrials.userId, p.id));
			expect(trial.offerMailedAt).not.toBeNull();

			const other = await slot(tx, trainer.id);
			await checkInManual(tx, actor, other.id, p.id, 'other', now, mail);
			expect(sent).toHaveLength(1);
		});
	});
});
