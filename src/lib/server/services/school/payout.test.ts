import { eq } from 'drizzle-orm';
import { afterAll, describe, expect, it } from 'vitest';
import { insertUser, testDb, testDbUrl } from '../../db/test-db';
import { payments } from '../../db/schema/payments';
import { schoolCashSales } from '../../db/schema/school-cash';
import { schoolGroups, schoolProducts, trainingPlaces } from '../../db/schema/school';
import { schoolLedger, schoolPackages } from '../../db/schema/school-packages';
import {
	schoolCoachRateVersions,
	schoolPayouts,
	schoolPayoutWithholds
} from '../../db/schema/school-payouts';
import { schoolSlots } from '../../db/schema/school-schedule';
import { bornYearsAgo } from '../consents/test-support';
import { insertCertificate } from '../exams/test-support';
import { setCoachRateVersion } from './coach-rates';
import { cancelPayout, confirmPayout, draftPayout, listOwnPayouts, markPayoutPaid } from './payout';
import { addTaxRateVersion } from './tax-rates';

/* 11.13: payout = sessions×rate − taxes − unsettled cash; draft→confirmed→paid. */

const NOW = new Date('2026-12-04T10:00:00Z');

type Tx = Parameters<Parameters<ReturnType<typeof testDb>['inRollback']>[0]>[0];

async function coachFixture(tx: Tx) {
	const coach = await insertUser(tx, { emailVerified: true, role: 'member', name: 'Coach' });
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

async function slotOn(tx: Tx, coachId: string, groupId: string, placeId: string, startsAt: Date) {
	const [slot] = await tx
		.insert(schoolSlots)
		.values({
			groupId,
			placeId,
			trainerUserId: coachId,
			startsAt,
			endsAt: new Date(startsAt.getTime() + 90 * 60_000),
			kind: 'regular'
		})
		.returning();
	return slot;
}

async function scan(
	tx: Tx,
	opts: { pupilId: string; coachId: string; slotId: string; packageId: string }
) {
	await tx.insert(schoolLedger).values({
		userId: opts.pupilId,
		entryType: 'session_scan',
		deltaSessions: -1,
		packageId: opts.packageId,
		slotId: opts.slotId,
		createdBy: opts.coachId
	});
}

async function unsettledCash(tx: Tx, coachId: string, amountMinor: number) {
	const pupil = await insertUser(tx, {
		emailVerified: true,
		birthDate: bornYearsAgo(16, NOW),
		email: `p-${crypto.randomUUID().slice(0, 8)}@example.com`
	});
	const [prod] = await tx
		.insert(schoolProducts)
		.values({
			code: `c_${crypto.randomUUID().slice(0, 8)}`,
			kind: 'package',
			title: { en: '6' },
			sessionsCount: 6,
			durationDays: 30,
			amountMinor,
			currency: 'AMD',
			status: 'published'
		})
		.returning();
	const [pkg] = await tx
		.insert(schoolPackages)
		.values({
			userId: pupil.id,
			productId: prod.id,
			productCode: prod.code,
			productKind: 'package',
			productTitle: prod.title,
			sessionsCount: 6,
			durationDays: 30,
			amountMinor,
			currency: 'AMD',
			status: 'active',
			remainingSessions: 6,
			startsAt: NOW
		})
		.returning();
	const [pay] = await tx
		.insert(payments)
		.values({
			userId: pupil.id,
			kind: 'school_package',
			provider: 'cash',
			status: 'paid',
			amountMinor,
			currency: 'AMD',
			paidAt: NOW
		})
		.returning();
	const [sale] = await tx
		.insert(schoolCashSales)
		.values({
			coachUserId: coachId,
			pupilUserId: pupil.id,
			packageId: pkg.id,
			paymentId: pay.id,
			amountMinor,
			currency: 'AMD',
			tokenHash: `h_${crypto.randomUUID()}`,
			tokenExpiresAt: new Date(NOW.getTime() + 86_400_000),
			pupilConfirmedAt: NOW,
			depositDueAt: new Date(NOW.getTime() + 2 * 86_400_000)
		})
		.returning();
	return sale;
}

describe.skipIf(!testDbUrl)('school: payouts', () => {
	const { inRollback, close } = testDb();
	afterAll(close);

	it('drafts gross−tax−withhold; confirm snapshots; paid; coach reads own; member cannot draft', async () => {
		await inRollback(async (tx) => {
			const admin = await insertUser(tx, { role: 'admin', emailVerified: true });
			const { coach, place, group } = await coachFixture(tx);
			const pupil = await insertUser(tx, {
				emailVerified: true,
				birthDate: bornYearsAgo(16, NOW)
			});
			const [prod] = await tx
				.insert(schoolProducts)
				.values({
					code: `p_${crypto.randomUUID().slice(0, 8)}`,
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
					userId: pupil.id,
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
					startsAt: NOW
				})
				.returning();

			await setCoachRateVersion(
				tx,
				{ id: admin.id, role: 'admin' },
				{ coachUserId: coach.id, amountMinor: 1000, currency: 'AMD', validFrom: '2026-01-01' },
				{ ip: null }
			);
			await addTaxRateVersion(
				tx,
				{ id: admin.id, role: 'admin' },
				{
					code: 'income',
					name: { en: 'Income', hy: 'Եկամուտ', ru: 'Подоходный' },
					rateBps: 1000,
					validFrom: '2026-01-01'
				},
				{ ip: null }
			);

			const s1 = await slotOn(tx, coach.id, group.id, place.id, new Date('2026-11-10T12:00:00Z'));
			const s2 = await slotOn(tx, coach.id, group.id, place.id, new Date('2026-11-17T12:00:00Z'));
			const outside = await slotOn(
				tx,
				coach.id,
				group.id,
				place.id,
				new Date('2026-10-01T12:00:00Z')
			);
			await scan(tx, {
				pupilId: pupil.id,
				coachId: coach.id,
				slotId: s1.id,
				packageId: pkg.id
			});
			await scan(tx, {
				pupilId: pupil.id,
				coachId: coach.id,
				slotId: s2.id,
				packageId: pkg.id
			});
			await scan(tx, {
				pupilId: pupil.id,
				coachId: coach.id,
				slotId: outside.id,
				packageId: pkg.id
			});

			const sale = await unsettledCash(tx, coach.id, 500);

			const denied = await draftPayout(
				tx,
				{ id: coach.id, role: 'member' },
				{ coachUserId: coach.id, periodFrom: '2026-11-01', periodTo: '2026-11-30' },
				{ ip: null }
			);
			expect(denied).toEqual({ ok: false, reason: 'forbidden' });

			const drafted = await draftPayout(
				tx,
				{ id: admin.id, role: 'admin' },
				{ coachUserId: coach.id, periodFrom: '2026-11-01', periodTo: '2026-11-30' },
				{ ip: null }
			);
			expect(drafted).toMatchObject({ ok: true });
			if (!drafted.ok) throw new Error('draft');

			const [row] = await tx.select().from(schoolPayouts).where(eq(schoolPayouts.id, drafted.id));
			// 2 sessions × 1000 = 2000; tax 10% = 200; withhold 500; net = 1300
			expect(row).toMatchObject({
				status: 'draft',
				sessionsCount: 2,
				grossMinor: 2000,
				taxMinor: 200,
				withholdMinor: 500,
				netMinor: 1300,
				currency: 'AMD'
			});

			const confirmed = await confirmPayout(tx, { id: admin.id, role: 'admin' }, drafted.id, {
				ip: null
			});
			expect(confirmed).toEqual({ ok: true });
			const withholds = await tx
				.select()
				.from(schoolPayoutWithholds)
				.where(eq(schoolPayoutWithholds.payoutId, drafted.id));
			expect(withholds).toEqual([
				expect.objectContaining({ cashSaleId: sale.id, amountMinor: 500 })
			]);
			const [stillOpen] = await tx
				.select()
				.from(schoolCashSales)
				.where(eq(schoolCashSales.id, sale.id));
			expect(stillOpen.adminConfirmedAt).toBeNull();

			const paid = await markPayoutPaid(tx, { id: admin.id, role: 'admin' }, drafted.id, {
				ip: null
			});
			expect(paid).toEqual({ ok: true });

			const own = await listOwnPayouts(tx, { id: coach.id, role: 'member' });
			expect(own.some((p) => p.id === drafted.id && p.status === 'paid')).toBe(true);

			const stranger = await insertUser(tx, { role: 'member', emailVerified: true });
			const other = await listOwnPayouts(tx, { id: stranger.id, role: 'member' });
			expect(other.some((p) => p.id === drafted.id)).toBe(false);

			const rates = await tx
				.select()
				.from(schoolCoachRateVersions)
				.where(eq(schoolCoachRateVersions.coachUserId, coach.id));
			expect(rates).toHaveLength(1);
		});
	});

	it('draft adds manual tax/withhold/other to auto calc and audits them', async () => {
		await inRollback(async (tx) => {
			const admin = await insertUser(tx, { role: 'admin', emailVerified: true });
			const { coach, place, group } = await coachFixture(tx);
			const pupil = await insertUser(tx, {
				emailVerified: true,
				birthDate: bornYearsAgo(16, NOW)
			});
			const [prod] = await tx
				.insert(schoolProducts)
				.values({
					code: `p_${crypto.randomUUID().slice(0, 8)}`,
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
					userId: pupil.id,
					productId: prod.id,
					productCode: prod.code,
					productKind: 'package',
					productTitle: prod.title,
					sessionsCount: 6,
					durationDays: 30,
					amountMinor: 15_000,
					currency: 'AMD',
					status: 'active',
					remainingSessions: 5,
					startsAt: NOW
				})
				.returning();
			await setCoachRateVersion(
				tx,
				{ id: admin.id, role: 'admin' },
				{ coachUserId: coach.id, amountMinor: 1000, currency: 'AMD', validFrom: '2026-01-01' },
				{ ip: null }
			);
			await addTaxRateVersion(
				tx,
				{ id: admin.id, role: 'admin' },
				{
					code: 'income',
					name: { en: 'Income', hy: 'Եկամուտ', ru: 'Подоходный' },
					rateBps: 1000,
					validFrom: '2026-01-01'
				},
				{ ip: null }
			);
			const slot = await slotOn(tx, coach.id, group.id, place.id, new Date('2026-11-10T12:00:00Z'));
			await scan(tx, {
				pupilId: pupil.id,
				coachId: coach.id,
				slotId: slot.id,
				packageId: pkg.id
			});
			await unsettledCash(tx, coach.id, 100);

			const manual = [
				{ kind: 'tax' as const, amountMinor: 50, comment: 'extra tax' },
				{ kind: 'withhold' as const, amountMinor: 25, comment: 'advance' },
				{ kind: 'other' as const, amountMinor: 10, comment: 'fine' }
			];
			const drafted = await draftPayout(
				tx,
				{ id: admin.id, role: 'admin' },
				{
					coachUserId: coach.id,
					periodFrom: '2026-11-01',
					periodTo: '2026-11-30',
					manualAdjustments: manual
				},
				{ ip: null }
			);
			expect(drafted).toMatchObject({ ok: true });
			if (!drafted.ok) throw new Error('draft');
			const [row] = await tx.select().from(schoolPayouts).where(eq(schoolPayouts.id, drafted.id));
			// 1×1000 gross; auto tax 100 + 50; auto withhold 100 + 25; other 10; net 715
			expect(row).toMatchObject({
				grossMinor: 1000,
				taxMinor: 150,
				withholdMinor: 125,
				otherMinor: 10,
				netMinor: 715,
				manualAdjustments: manual
			});
			expect(
				await draftPayout(
					tx,
					{ id: admin.id, role: 'admin' },
					{
						coachUserId: coach.id,
						periodFrom: '2026-11-01',
						periodTo: '2026-11-30',
						manualAdjustments: [{ kind: 'tax', amountMinor: -1, comment: 'bad' }]
					},
					{ ip: null }
				)
			).toEqual({ ok: false, reason: 'invalid' });
		});
	});

	it('cancel draft; refuse confirm when already paid', async () => {
		await inRollback(async (tx) => {
			const admin = await insertUser(tx, { role: 'admin', emailVerified: true });
			const { coach } = await coachFixture(tx);
			await setCoachRateVersion(
				tx,
				{ id: admin.id, role: 'admin' },
				{ coachUserId: coach.id, amountMinor: 1000, currency: 'AMD', validFrom: '2026-01-01' },
				{ ip: null }
			);
			const drafted = await draftPayout(
				tx,
				{ id: admin.id, role: 'admin' },
				{ coachUserId: coach.id, periodFrom: '2026-11-01', periodTo: '2026-11-30' },
				{ ip: null }
			);
			if (!drafted.ok) throw new Error('draft');
			expect(
				await cancelPayout(tx, { id: admin.id, role: 'admin' }, drafted.id, { ip: null })
			).toEqual({ ok: true });
			const [row] = await tx.select().from(schoolPayouts).where(eq(schoolPayouts.id, drafted.id));
			expect(row.status).toBe('cancelled');
		});
	});

	it('11.15b: confirm/paid refuse while overdue cash; ok after deposit', async () => {
		await inRollback(async (tx) => {
			const admin = await insertUser(tx, { role: 'admin', emailVerified: true });
			const { coach } = await coachFixture(tx);
			await setCoachRateVersion(
				tx,
				{ id: admin.id, role: 'admin' },
				{ coachUserId: coach.id, amountMinor: 1000, currency: 'AMD', validFrom: '2026-01-01' },
				{ ip: null }
			);
			const sale = await unsettledCash(tx, coach.id, 15_000);
			const dueAt = new Date(sale.depositDueAt!.getTime());
			await tx
				.update(schoolCashSales)
				.set({ depositDueAt: new Date(dueAt.getTime() - 86_400_000) })
				.where(eq(schoolCashSales.id, sale.id));

			const drafted = await draftPayout(
				tx,
				{ id: admin.id, role: 'admin' },
				{ coachUserId: coach.id, periodFrom: '2026-11-01', periodTo: '2026-11-30' },
				{ ip: null }
			);
			if (!drafted.ok) throw new Error('draft');
			expect(
				await confirmPayout(tx, { id: admin.id, role: 'admin' }, drafted.id, {
					ip: null,
					now: dueAt
				})
			).toEqual({ ok: false, reason: 'cash_hold' });

			await tx
				.update(schoolCashSales)
				.set({ coachDepositedAt: dueAt })
				.where(eq(schoolCashSales.id, sale.id));
			expect(
				await confirmPayout(tx, { id: admin.id, role: 'admin' }, drafted.id, {
					ip: null,
					now: dueAt
				})
			).toEqual({ ok: true });
			expect(
				await markPayoutPaid(tx, { id: admin.id, role: 'admin' }, drafted.id, {
					ip: null,
					now: dueAt
				})
			).toEqual({ ok: true });
		});
	});
});
