import { eq } from 'drizzle-orm';
import { afterAll, describe, expect, it } from 'vitest';
import { insertUser, testDb, testDbUrl } from '../../db/test-db';
import { schoolGroups, schoolProducts, trainingPlaces } from '../../db/schema/school';
import { schoolLedger, schoolPackages } from '../../db/schema/school-packages';
import { schoolSlots } from '../../db/schema/school-schedule';
import { bornYearsAgo } from '../consents/test-support';
import { insertCertificate } from '../exams/test-support';
import { checkInManual } from './check-in';
import { setAttendIntent } from './attend-intent';
import {
	extendPackageManual,
	findPackageByEmail,
	freezePackage,
	returnSessions,
	unfreezePackage
} from './package-admin';

/* 11.12: freeze / unfreeze / manual extend / session_return. */

const NOW = new Date('2026-12-04T10:00:00Z');
const DAY = 86_400_000;

type Tx = Parameters<Parameters<ReturnType<typeof testDb>['inRollback']>[0]>[0];

async function activePkg(
	tx: Tx,
	userId: string,
	opts: { remaining?: number; endsAt?: Date | null; sessions?: number } = {}
) {
	const [prod] = await tx
		.insert(schoolProducts)
		.values({
			code: `p_${crypto.randomUUID().slice(0, 8)}`,
			kind: 'package',
			title: { en: '6' },
			sessionsCount: opts.sessions ?? 6,
			durationDays: 30,
			amountMinor: 15_000,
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
			sessionsCount: prod.sessionsCount,
			durationDays: 30,
			amountMinor: 15_000,
			currency: 'AMD',
			status: 'active',
			remainingSessions: opts.remaining ?? 4,
			startsAt: new Date('2026-11-01T00:00:00Z'),
			endsAt: opts.endsAt === undefined ? new Date('2026-12-20T00:00:00Z') : opts.endsAt
		})
		.returning();
	return pkg;
}

async function slotFixture(tx: Tx, coachId: string) {
	const [place] = await tx
		.insert(trainingPlaces)
		.values({ title: { en: 'Hall' }, status: 'published' })
		.returning();
	const [group] = await tx
		.insert(schoolGroups)
		.values({
			title: { en: 'G' },
			trainerUserId: coachId,
			defaultPlaceId: place.id,
			status: 'published'
		})
		.returning();
	const [slot] = await tx
		.insert(schoolSlots)
		.values({
			groupId: group.id,
			placeId: place.id,
			trainerUserId: coachId,
			startsAt: new Date('2026-12-05T12:00:00Z'),
			endsAt: new Date('2026-12-05T13:30:00Z'),
			kind: 'regular'
		})
		.returning();
	return slot;
}

describe.skipIf(!testDbUrl)('school: package admin exceptions', () => {
	const { inRollback, close } = testDb();
	afterAll(close);

	it('admin freezes once, blocks check-in/attend, unfreeze shifts ends_at', async () => {
		await inRollback(async (tx) => {
			const admin = await insertUser(tx, { role: 'admin', emailVerified: true });
			const pupil = await insertUser(tx, {
				emailVerified: true,
				birthDate: bornYearsAgo(16, NOW),
				email: `f-${crypto.randomUUID().slice(0, 8)}@example.com`
			});
			const endsAt = new Date('2026-12-20T00:00:00Z');
			const pkg = await activePkg(tx, pupil.id, { endsAt });
			const coach = await insertUser(tx, { role: 'member', emailVerified: true });
			await insertCertificate(tx, {
				userId: coach.id,
				kind: 'trainer',
				issuedBy: admin.id,
				status: 'active',
				expiresAt: new Date('2027-06-01T00:00:00Z')
			});
			const slot = await slotFixture(tx, coach.id);

			const frozen = await freezePackage(
				tx,
				{ id: admin.id, role: 'admin' },
				pkg.id,
				7,
				{ now: NOW, ip: null }
			);
			expect(frozen).toEqual({ ok: true });

			const again = await freezePackage(
				tx,
				{ id: admin.id, role: 'admin' },
				pkg.id,
				3,
				{ now: NOW, ip: null }
			);
			expect(again).toEqual({ ok: false, reason: 'already_frozen' });

			const member = await insertUser(tx, { role: 'member', emailVerified: true });
			expect(
				await freezePackage(tx, { id: member.id, role: 'member' }, pkg.id, 3, {
					now: NOW,
					ip: null
				})
			).toEqual({ ok: false, reason: 'forbidden' });

			expect(await setAttendIntent(tx, pupil.id, slot.id, NOW)).toEqual({
				ok: false,
				reason: 'frozen'
			});
			expect(
				await checkInManual(
					tx,
					{ id: coach.id, role: 'member' },
					slot.id,
					pupil.id,
					'qr_failed',
					NOW
				)
			).toEqual({ ok: false, reason: 'frozen' });

			const mid = new Date(NOW.getTime() + 3 * DAY);
			const thawed = await unfreezePackage(
				tx,
				{ id: admin.id, role: 'admin' },
				pkg.id,
				{ now: mid, ip: null }
			);
			expect(thawed).toEqual({ ok: true });
			const [row] = await tx.select().from(schoolPackages).where(eq(schoolPackages.id, pkg.id));
			expect(row.frozenUntil).toBeNull();
			expect(row.frozenAt).not.toBeNull();
			expect(row.endsAt?.getTime()).toBe(endsAt.getTime() + 3 * DAY);

			const ledger = await tx
				.select({ entryType: schoolLedger.entryType })
				.from(schoolLedger)
				.where(eq(schoolLedger.packageId, pkg.id));
			expect(ledger.map((l) => l.entryType).sort()).toEqual(
				['package_freeze', 'package_unfreeze'].sort()
			);
		});
	});

	it('manual extend + session_return revive exhausted; find by email', async () => {
		await inRollback(async (tx) => {
			const admin = await insertUser(tx, { role: 'admin', emailVerified: true });
			const email = `r-${crypto.randomUUID().slice(0, 8)}@example.com`;
			const pupil = await insertUser(tx, { emailVerified: true, email });
			const endsAt = new Date('2026-12-15T00:00:00Z');
			const pkg = await activePkg(tx, pupil.id, { remaining: 0, endsAt, sessions: 6 });
			await tx
				.update(schoolPackages)
				.set({ status: 'exhausted', remainingSessions: 0 })
				.where(eq(schoolPackages.id, pkg.id));

			const found = await findPackageByEmail(tx, email);
			expect(found?.id).toBe(pkg.id);

			const returned = await returnSessions(
				tx,
				{ id: admin.id, role: 'admin' },
				pkg.id,
				2,
				{ now: NOW, ip: null, reason: 'coach error' }
			);
			expect(returned).toEqual({ ok: true });
			const [revived] = await tx
				.select()
				.from(schoolPackages)
				.where(eq(schoolPackages.id, pkg.id));
			expect(revived).toMatchObject({ status: 'active', remainingSessions: 2 });

			const extended = await extendPackageManual(
				tx,
				{ id: admin.id, role: 'admin' },
				pkg.id,
				{ days: 5, reason: 'injury' },
				{ now: NOW, ip: null }
			);
			expect(extended).toEqual({ ok: true });
			const [after] = await tx.select().from(schoolPackages).where(eq(schoolPackages.id, pkg.id));
			expect(after.endsAt?.getTime()).toBe(endsAt.getTime() + 5 * DAY);

			expect(
				await returnSessions(tx, { id: admin.id, role: 'admin' }, pkg.id, 10, {
					now: NOW,
					ip: null
				})
			).toEqual({ ok: false, reason: 'over_cap' });
		});
	});
});
