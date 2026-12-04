import { eq } from 'drizzle-orm';
import { afterAll, describe, expect, it } from 'vitest';
import { insertUser, testDb, testDbUrl } from '../../db/test-db';
import { schoolGroups, schoolProducts, trainingPlaces } from '../../db/schema/school';
import { schoolLedger, schoolPackages } from '../../db/schema/school-packages';
import { schoolAttendIntents, schoolSlots } from '../../db/schema/school-schedule';
import { bornYearsAgo } from '../consents/test-support';
import { insertCertificate } from '../exams/test-support';
import { extendPackageManual } from './package-admin';
import { cancelSchoolSlot } from './weather-extend';

/* 11.12: weather cancel → auto-extend packages with «приду». */

const NOW = new Date('2026-12-04T10:00:00Z');
const DAY = 86_400_000;

type Tx = Parameters<Parameters<ReturnType<typeof testDb>['inRollback']>[0]>[0];

async function activePkg(tx: Tx, userId: string, endsAt: Date) {
	const [prod] = await tx
		.insert(schoolProducts)
		.values({
			code: `w_${crypto.randomUUID().slice(0, 8)}`,
			kind: 'package',
			title: { en: '6' },
			sessionsCount: 6,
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
			sessionsCount: 6,
			durationDays: 30,
			amountMinor: 15_000,
			currency: 'AMD',
			status: 'active',
			remainingSessions: 4,
			startsAt: new Date('2026-11-01T00:00:00Z'),
			endsAt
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

describe.skipIf(!testDbUrl)('school: weather cancel extend', () => {
	const { inRollback, close } = testDb();
	afterAll(close);

	it('weather cancel extends packages with attend intent once; skips manual weather', async () => {
		await inRollback(async (tx) => {
			const admin = await insertUser(tx, { role: 'admin', emailVerified: true });
			const coach = await insertUser(tx, { role: 'member', emailVerified: true });
			await insertCertificate(tx, {
				userId: coach.id,
				kind: 'trainer',
				issuedBy: admin.id,
				status: 'active',
				expiresAt: new Date('2027-06-01T00:00:00Z')
			});
			const slot = await slotFixture(tx, coach.id);
			const pupil = await insertUser(tx, {
				emailVerified: true,
				birthDate: bornYearsAgo(16, NOW)
			});
			const endsAt = new Date('2026-12-20T00:00:00Z');
			const pkg = await activePkg(tx, pupil.id, endsAt);
			await tx.insert(schoolAttendIntents).values({ userId: pupil.id, slotId: slot.id });

			const skipped = await insertUser(tx, {
				emailVerified: true,
				birthDate: bornYearsAgo(17, NOW)
			});
			const skipPkg = await activePkg(tx, skipped.id, endsAt);
			await tx.insert(schoolAttendIntents).values({ userId: skipped.id, slotId: slot.id });
			await extendPackageManual(
				tx,
				{ id: admin.id, role: 'admin' },
				skipPkg.id,
				{ days: 2, reason: 'already handled', weather: true },
				{ now: NOW, ip: null }
			);
			const skipEnds = (
				await tx.select().from(schoolPackages).where(eq(schoolPackages.id, skipPkg.id))
			)[0].endsAt!;

			const cancelled = await cancelSchoolSlot(
				tx,
				{ id: coach.id, role: 'member' },
				slot.id,
				'weather',
				{ now: NOW, ip: null }
			);
			expect(cancelled).toEqual({ ok: true, extended: 1 });

			const [extended] = await tx
				.select()
				.from(schoolPackages)
				.where(eq(schoolPackages.id, pkg.id));
			expect(extended.endsAt?.getTime()).toBe(endsAt.getTime() + 3 * DAY);

			const [still] = await tx
				.select()
				.from(schoolPackages)
				.where(eq(schoolPackages.id, skipPkg.id));
			expect(still.endsAt?.getTime()).toBe(skipEnds.getTime());

			const again = await cancelSchoolSlot(
				tx,
				{ id: admin.id, role: 'admin' },
				slot.id,
				'weather',
				{ now: NOW, ip: null }
			);
			expect(again).toEqual({ ok: false, reason: 'already' });

			const weatherRows = await tx
				.select()
				.from(schoolLedger)
				.where(eq(schoolLedger.entryType, 'package_extend_weather'));
			expect(weatherRows).toHaveLength(1);
			expect(weatherRows[0].slotId).toBe(slot.id);
		});
	});
});
