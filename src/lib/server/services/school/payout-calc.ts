import { and, eq, gte, inArray, isNotNull, isNull, lt, notExists, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import type { LimitDb } from '../../auth/rate-limit';
import { schoolCashSales } from '../../db/schema/school-cash';
import { schoolLedger } from '../../db/schema/school-packages';
import { schoolSlots } from '../../db/schema/school-schedule';
import { coachRateOnDate } from './coach-rates';
import { sumAdjustments, type ManualAdjustment } from './payout-adjustments';
import { taxesOnDate } from './tax-rates';
import { yerevanEndExclusive, yerevanStart } from './yerevan-period';

/* 11.13: sessions × rate − taxes − unsettled cash (+ optional manual lines). */

const SESSION_TYPES = ['session_scan', 'session_manual'] as const;
const ledgerRev = alias(schoolLedger, 'school_ledger_rev');

export async function countCoachSessions(
	db: LimitDb,
	coachUserId: string,
	periodFrom: string,
	periodTo: string
) {
	const start = yerevanStart(periodFrom);
	const end = yerevanEndExclusive(periodTo);
	const rows = await db
		.select({ id: schoolLedger.id })
		.from(schoolLedger)
		.innerJoin(schoolSlots, eq(schoolSlots.id, schoolLedger.slotId))
		.where(
			and(
				eq(schoolSlots.trainerUserId, coachUserId),
				inArray(schoolLedger.entryType, [...SESSION_TYPES]),
				gte(schoolSlots.startsAt, start),
				lt(schoolSlots.startsAt, end),
				notExists(
					db
						.select({ x: sql`1` })
						.from(ledgerRev)
						.where(eq(ledgerRev.reversalOfId, schoolLedger.id))
				)
			)
		);
	return rows.length;
}

export async function unsettledCashSales(db: LimitDb, coachUserId: string) {
	return db
		.select({
			id: schoolCashSales.id,
			amountMinor: schoolCashSales.amountMinor,
			currency: schoolCashSales.currency
		})
		.from(schoolCashSales)
		.where(
			and(
				eq(schoolCashSales.coachUserId, coachUserId),
				isNotNull(schoolCashSales.pupilConfirmedAt),
				isNull(schoolCashSales.adminConfirmedAt)
			)
		);
}

export async function computePayoutAmounts(
	db: LimitDb,
	coachUserId: string,
	periodFrom: string,
	periodTo: string,
	manual: ManualAdjustment[] = []
) {
	const rate = await coachRateOnDate(db, coachUserId, periodTo);
	if (!rate) return null;
	const sessionsCount = await countCoachSessions(db, coachUserId, periodFrom, periodTo);
	const grossMinor = sessionsCount * rate.amountMinor;
	const taxes = await taxesOnDate(db, periodTo);
	const autoTax = taxes.reduce((sum, t) => sum + Math.floor((grossMinor * t.rateBps) / 10_000), 0);
	const cash = await unsettledCashSales(db, coachUserId);
	const autoWithhold = cash.reduce((s, c) => s + c.amountMinor, 0);
	const manualSums = sumAdjustments(manual);
	const taxMinor = autoTax + manualSums.tax;
	const withholdMinor = autoWithhold + manualSums.withhold;
	const otherMinor = manualSums.other;
	const netMinor = Math.max(0, grossMinor - taxMinor - withholdMinor - otherMinor);
	return {
		rate,
		sessionsCount,
		grossMinor,
		taxMinor,
		withholdMinor,
		otherMinor,
		netMinor,
		manualAdjustments: manual,
		taxes,
		cash,
		ratesSnapshot: {
			coachRate: {
				id: rate.id,
				amountMinor: rate.amountMinor,
				currency: rate.currency,
				validFrom: rate.validFrom
			},
			taxes: taxes.map((t) => ({
				code: t.code,
				rateBps: t.rateBps,
				validFrom: t.validFrom
			})),
			cashSaleIds: cash.map((c) => c.id),
			manualAdjustments: manual
		}
	};
}
