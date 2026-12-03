import { count, eq, sql } from 'drizzle-orm';
import { afterAll, describe, expect, it } from 'vitest';
import { insertUser, testDb, testDbUrl } from '../../db/test-db';
import { memberships } from '../../db/schema/payments';
import { schoolGroups, schoolProducts, trainingPlaces } from '../../db/schema/school';
import { schoolLedger } from '../../db/schema/school-packages';
import { schoolSlots } from '../../db/schema/school-schedule';
import { bornYearsAgo } from '../consents/test-support';
import { setAttendIntent } from './attend-intent';
import { schoolReady } from './eligibility';
import { orderSchoolPackage } from './purchase';
import { ensureSchoolTrial } from './trial';

/* docs/10 § 2, § 16 п.8–9: school without federation membership; ledger append-only. */

const now = new Date('2026-12-02T12:00:00Z');

type Tx = Parameters<Parameters<ReturnType<typeof testDb>['inRollback']>[0]>[0];

async function pupilWithoutMembership(tx: Tx) {
	const user = await insertUser(tx, {
		emailVerified: true,
		birthDate: bornYearsAgo(15, now),
		firstName: 'Ani',
		lastName: 'NoMember'
	});
	const [{ n }] = await tx
		.select({ n: count() })
		.from(memberships)
		.where(eq(memberships.userId, user.id));
	expect(Number(n)).toBe(0);
	return user;
}

async function upcomingSlot(tx: Tx) {
	const trainer = await insertUser(tx, { emailVerified: true });
	const [place] = await tx
		.insert(trainingPlaces)
		.values({ title: { en: 'Hall' }, status: 'published' })
		.returning();
	const [group] = await tx
		.insert(schoolGroups)
		.values({
			title: { en: 'G' },
			trainerUserId: trainer.id,
			defaultPlaceId: place.id,
			status: 'published'
		})
		.returning();
	const [row] = await tx
		.insert(schoolSlots)
		.values({
			groupId: group.id,
			placeId: place.id,
			trainerUserId: trainer.id,
			startsAt: new Date('2026-12-03T14:00:00Z'),
			endsAt: new Date('2026-12-03T15:30:00Z'),
			kind: 'regular',
			capacity: 10
		})
		.returning();
	return row;
}

describe.skipIf(!testDbUrl)('school: zone rights', () => {
	const { inRollback, close } = testDb();
	afterAll(close);

	it('allows trial, attend intent and package order with zero memberships', async () => {
		await inRollback(async (tx) => {
			const user = await pupilWithoutMembership(tx);
			expect(await schoolReady(tx, user.id, now)).toBe('ok');
			expect(await ensureSchoolTrial(tx, user.id, now)).toBe('issued');

			const s = await upcomingSlot(tx);
			const attend = await setAttendIntent(tx, user.id, s.id, now);
			expect(attend).toMatchObject({ ok: true, reused: false });

			const [product] = await tx
				.insert(schoolProducts)
				.values({
					code: `z_${crypto.randomUUID().slice(0, 8)}`,
					kind: 'package',
					title: { en: '6' },
					sessionsCount: 6,
					durationDays: 30,
					amountMinor: 15000,
					currency: 'AMD',
					status: 'published'
				})
				.returning();
			const order = await orderSchoolPackage(tx, user.id, product.id, 'en', {
				waitMinutes: 60,
				now
			});
			expect(order).toMatchObject({ ok: true, reused: false });

			const [{ n }] = await tx
				.select({ n: count() })
				.from(memberships)
				.where(eq(memberships.userId, user.id));
			expect(Number(n)).toBe(0);
		});
	});

	it('school_ledger rejects update and delete (append-only)', async () => {
		await inRollback(async (tx) => {
			const user = await pupilWithoutMembership(tx);
			const [entry] = await tx
				.insert(schoolLedger)
				.values({
					userId: user.id,
					entryType: 'package_purchase',
					deltaSessions: 0
				})
				.returning();

			const updateErr = await tx
				.transaction(async (sp) => {
					await sp.execute(sql`update school_ledger set delta_sessions = 1 where id = ${entry.id}`);
				})
				.then(() => null)
				.catch((e: unknown) => e);
			expect(pgCode(updateErr)).toBe('23001');
			expect(pgMessages(updateErr).some((m) => m.includes('append-only'))).toBe(true);

			const deleteErr = await tx
				.transaction(async (sp) => {
					await sp.execute(sql`delete from school_ledger where id = ${entry.id}`);
				})
				.then(() => null)
				.catch((e: unknown) => e);
			expect(pgCode(deleteErr)).toBe('23001');
			expect(pgMessages(deleteErr).some((m) => m.includes('append-only'))).toBe(true);
		});
	});
});

function pgChain(err: unknown): unknown[] {
	const out: unknown[] = [];
	let cur: unknown = err;
	for (let i = 0; i < 4 && cur; i++) {
		out.push(cur);
		cur = (cur as { cause?: unknown }).cause;
	}
	return out;
}

function pgCode(err: unknown) {
	for (const x of pgChain(err)) {
		const code = (x as { code?: string }).code;
		if (code) return code;
	}
	return undefined;
}

function pgMessages(err: unknown) {
	return pgChain(err)
		.map((x) => (x as { message?: string }).message)
		.filter((m): m is string => Boolean(m));
}
