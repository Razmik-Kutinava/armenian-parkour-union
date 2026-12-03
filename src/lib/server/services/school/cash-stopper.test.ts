import { eq } from 'drizzle-orm';
import { afterAll, describe, expect, it } from 'vitest';
import { insertUser, testDb, testDbUrl } from '../../db/test-db';
import { schoolCashSales } from '../../db/schema/school-cash';
import { schoolGroups, schoolProducts, trainingPlaces } from '../../db/schema/school';
import { schoolSlots } from '../../db/schema/school-schedule';
import { bornYearsAgo } from '../consents/test-support';
import { insertCertificate } from '../exams/test-support';
import { assertCoachSlot } from './coach-access';
import { confirmCashSale } from './cash-confirm';
import { receiveCashSale } from './cash-receive';
import {
	PACKAGE_UNIT_MINOR,
	SCAN_OVERDUE_DAYS,
	coachCashLevels,
	getCoachCashRestriction,
	runCashStopperDaily
} from './cash-stopper';

/* 11.11: overdue cash → remind/escalate once; ladder blocks cash then scan. */

const DAY = 86_400_000;
const confirmAt = new Date('2026-12-03T08:00:00Z'); // Thu; due Mon 2026-12-07

type Tx = Parameters<Parameters<ReturnType<typeof testDb>['inRollback']>[0]>[0];

describe('school: coachCashLevels', () => {
	const due = new Date('2026-12-07T08:00:00Z');

	it('any overdue stops cash; week or 3× package stops scan', () => {
		expect(coachCashLevels({ debtMinor: 0, oldestOverdueAt: null, now: due })).toEqual({
			stopper: false,
			cashBlocked: false,
			scanBlocked: false
		});
		expect(
			coachCashLevels({ debtMinor: 3_000, oldestOverdueAt: due, now: due })
		).toEqual({ stopper: true, cashBlocked: true, scanBlocked: false });
		expect(
			coachCashLevels({
				debtMinor: PACKAGE_UNIT_MINOR * 3,
				oldestOverdueAt: due,
				now: due
			})
		).toEqual({ stopper: true, cashBlocked: true, scanBlocked: true });
		expect(
			coachCashLevels({
				debtMinor: 3_000,
				oldestOverdueAt: due,
				now: new Date(due.getTime() + SCAN_OVERDUE_DAYS * DAY)
			})
		).toEqual({ stopper: true, cashBlocked: true, scanBlocked: true });
	});
});

async function coachReady(tx: Tx) {
	const coach = await insertUser(tx, {
		emailVerified: true,
		role: 'member',
		email: `c-${crypto.randomUUID().slice(0, 8)}@example.com`,
		name: 'Coach'
	});
	await insertCertificate(tx, {
		userId: coach.id,
		kind: 'trainer',
		issuedBy: coach.id,
		status: 'active',
		expiresAt: new Date('2027-06-01T00:00:00Z')
	});
	const [place] = await tx
		.insert(trainingPlaces)
		.values({ title: { en: 'Hall' }, status: 'published' })
		.returning();
	const [group] = await tx
		.insert(schoolGroups)
		.values({
			title: { en: 'G' },
			trainerUserId: coach.id,
			defaultPlaceId: place.id,
			status: 'published'
		})
		.returning();
	return { coach, place, group };
}

async function matchedSale(
	tx: Tx,
	coachId: string,
	amountMinor: number,
	pupilEmail: string
) {
	const pupil = await insertUser(tx, {
		emailVerified: true,
		birthDate: bornYearsAgo(16, confirmAt),
		email: pupilEmail
	});
	const [product] = await tx
		.insert(schoolProducts)
		.values({
			code: `s_${crypto.randomUUID().slice(0, 8)}`,
			kind: amountMinor >= 15_000 ? 'package' : 'single',
			title: { en: 'P' },
			sessionsCount: amountMinor >= 15_000 ? 6 : 1,
			durationDays: amountMinor >= 15_000 ? 30 : null,
			amountMinor,
			currency: 'AMD',
			status: 'published'
		})
		.returning();
	let token = '';
	const received = await receiveCashSale(
		tx,
		{ id: coachId, role: 'member' },
		{ pupilQuery: pupil.email, productId: product.id },
		{
			now: confirmAt,
			siteUrl: 'https://parkour.am',
			locale: 'en',
			send: async (m) => {
				token = decodeURIComponent(/token=([^&\s]+)/.exec(m.text)?.[1] ?? '');
			}
		}
	);
	if (!received.ok) throw new Error(received.reason);
	await confirmCashSale(tx, { token }, { now: confirmAt });
	return { saleId: received.saleId, pupil, product };
}

describe.skipIf(!testDbUrl)('school: cash stopper daily + ladder', () => {
	const { inRollback, close } = testDb();
	afterAll(close);

	it('reminds coach and admins once; blocks cash then scan by ladder', async () => {
		await inRollback(async (tx) => {
			const { coach, place, group } = await coachReady(tx);
			const admin = await insertUser(tx, {
				emailVerified: true,
				role: 'admin',
				email: `a-${crypto.randomUUID().slice(0, 8)}@example.com`
			});
			const { saleId, product } = await matchedSale(
				tx,
				coach.id,
				3_000,
				`p1-${crypto.randomUUID().slice(0, 8)}@example.com`
			);

			const dueAt = new Date('2026-12-07T08:00:00Z');
			const mails: { to: string; subject: string }[] = [];
			const send = async (m: { to: string; subject: string }) => {
				mails.push({ to: m.to, subject: m.subject });
			};

			const first = await runCashStopperDaily(tx, {
				now: dueAt,
				siteUrl: 'https://parkour.am',
				send
			});
			expect(first.reminded).toBe(1);
			expect(first.escalated).toBe(1);
			expect(mails.some((m) => m.to === coach.email)).toBe(true);
			expect(mails.some((m) => m.to === admin.email)).toBe(true);

			const [stamped] = await tx
				.select()
				.from(schoolCashSales)
				.where(eq(schoolCashSales.id, saleId));
			expect(stamped.coachDepositRemindedAt).toBeTruthy();
			expect(stamped.adminEscalatedAt).toBeTruthy();

			mails.length = 0;
			const again = await runCashStopperDaily(tx, {
				now: dueAt,
				siteUrl: 'https://parkour.am',
				send
			});
			expect(again).toEqual({ reminded: 0, escalated: 0 });
			expect(mails).toHaveLength(0);

			const level = await getCoachCashRestriction(tx, coach.id, dueAt);
			expect(level.cashBlocked).toBe(true);
			expect(level.scanBlocked).toBe(false);

			const pupil2 = await insertUser(tx, {
				emailVerified: true,
				birthDate: bornYearsAgo(16, confirmAt),
				email: `p2-${crypto.randomUUID().slice(0, 8)}@example.com`
			});
			expect(
				await receiveCashSale(
					tx,
					{ id: coach.id, role: 'member' },
					{ pupilQuery: pupil2.email, productId: product.id },
					{
						now: dueAt,
						siteUrl: 'https://parkour.am',
						locale: 'en',
						send: async () => undefined
					}
				)
			).toEqual({ ok: false, reason: 'deposit_hold' });

			const weekLater = new Date(dueAt.getTime() + SCAN_OVERDUE_DAYS * DAY);
			const hard = await getCoachCashRestriction(tx, coach.id, weekLater);
			expect(hard.scanBlocked).toBe(true);

			const [slot] = await tx
				.insert(schoolSlots)
				.values({
					groupId: group.id,
					placeId: place.id,
					trainerUserId: coach.id,
					kind: 'regular',
					startsAt: new Date(weekLater.getTime() + DAY),
					endsAt: new Date(weekLater.getTime() + DAY + 3_600_000),
					capacity: 10
				})
				.returning();
			expect(await assertCoachSlot(tx, { id: coach.id, role: 'member' }, slot.id, weekLater)).toEqual(
				{ ok: false, reason: 'deposit_hold' }
			);
			expect(
				await assertCoachSlot(tx, { id: admin.id, role: 'admin' }, slot.id, weekLater)
			).toEqual({ ok: true });
		});
	});
});
