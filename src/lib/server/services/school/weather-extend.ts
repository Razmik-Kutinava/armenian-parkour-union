import { and, eq, isNull, like, sql } from 'drizzle-orm';
import { roleCan } from '../../auth/permissions';
import type { UserRole } from '../../auth/session';
import type { LimitDb } from '../../auth/rate-limit';
import { schoolLedger, schoolPackages } from '../../db/schema/school-packages';
import { schoolAttendIntents, schoolSlots } from '../../db/schema/school-schedule';
import { writeAudit } from '../audit';
import { isUuid } from '../users/target';
import { assertCoachSlot } from './coach-access';
import { DAY_MS } from './package-admin';
import { schoolCabinetSettings } from './school-settings';

/* docs/10 § 7.3 / 11.12: cancel slot + weather package extend. */

export type CancelReason = 'weather' | 'other';

export type CancelSlotResult =
	| { ok: true; extended: number }
	| { ok: false; reason: 'forbidden' | 'not_found' | 'already' | 'bad_reason' };

async function hadManualWeather(db: LimitDb, packageId: string) {
	const [row] = await db
		.select({ id: schoolLedger.id })
		.from(schoolLedger)
		.where(
			and(
				eq(schoolLedger.packageId, packageId),
				eq(schoolLedger.entryType, 'package_extend_manual'),
				like(schoolLedger.comment, 'weather:%')
			)
		)
		.limit(1);
	return Boolean(row);
}

async function alreadyWeatherForSlot(db: LimitDb, packageId: string, slotId: string) {
	const [row] = await db
		.select({ id: schoolLedger.id })
		.from(schoolLedger)
		.where(
			and(
				eq(schoolLedger.packageId, packageId),
				eq(schoolLedger.slotId, slotId),
				eq(schoolLedger.entryType, 'package_extend_weather')
			)
		)
		.limit(1);
	return Boolean(row);
}

async function extendForWeather(db: LimitDb, slotId: string, days: number, actorId: string) {
	const intents = await db
		.select({
			userId: schoolAttendIntents.userId,
			packageId: schoolPackages.id,
			endsAt: schoolPackages.endsAt
		})
		.from(schoolAttendIntents)
		.innerJoin(
			schoolPackages,
			and(
				eq(schoolPackages.userId, schoolAttendIntents.userId),
				eq(schoolPackages.status, 'active'),
				sql`${schoolPackages.endsAt} IS NOT NULL`
			)
		)
		.where(and(eq(schoolAttendIntents.slotId, slotId), isNull(schoolAttendIntents.cancelledAt)));

	let extended = 0;
	for (const row of intents) {
		if (!row.endsAt || !row.packageId) continue;
		if (await hadManualWeather(db, row.packageId)) continue;
		if (await alreadyWeatherForSlot(db, row.packageId, slotId)) continue;
		const endsAt = new Date(row.endsAt.getTime() + days * DAY_MS);
		const [claimed] = await db
			.update(schoolPackages)
			.set({ endsAt })
			.where(
				and(
					eq(schoolPackages.id, row.packageId),
					eq(schoolPackages.status, 'active'),
					sql`${schoolPackages.endsAt} IS NOT NULL`
				)
			)
			.returning({ id: schoolPackages.id });
		if (!claimed) continue;
		await db.insert(schoolLedger).values({
			userId: row.userId,
			entryType: 'package_extend_weather',
			deltaSessions: 0,
			packageId: row.packageId,
			slotId,
			createdBy: actorId,
			comment: `days:${days}`
		});
		extended += 1;
	}
	return extended;
}

export async function cancelSchoolSlot(
	db: LimitDb,
	actor: { id: string; role: UserRole },
	slotId: string,
	reason: CancelReason,
	deps: { now?: Date; ip: string | null }
): Promise<CancelSlotResult> {
	if (reason !== 'weather' && reason !== 'other') return { ok: false, reason: 'bad_reason' };
	if (!isUuid(slotId)) return { ok: false, reason: 'not_found' };
	const now = deps.now ?? new Date();

	const access = await assertCoachSlot(db, actor, slotId, now);
	if (!access.ok && !roleCan(actor.role, 'school.manage')) {
		return { ok: false, reason: access.reason === 'not_found' ? 'not_found' : 'forbidden' };
	}

	return db.transaction(async (tx) => {
		const [slot] = await tx
			.select()
			.from(schoolSlots)
			.where(eq(schoolSlots.id, slotId))
			.for('update');
		if (!slot) return { ok: false, reason: 'not_found' };
		if (slot.cancelledAt) return { ok: false, reason: 'already' };

		await tx
			.update(schoolSlots)
			.set({ cancelledAt: now, cancelReason: reason })
			.where(eq(schoolSlots.id, slotId));

		let extended = 0;
		if (reason === 'weather') {
			const settings = await schoolCabinetSettings(tx);
			extended = await extendForWeather(tx, slotId, settings.weatherExtendDays, actor.id);
		}

		await writeAudit(tx, {
			actorId: actor.id,
			action: 'school_slot.cancel',
			entityType: 'school_slot',
			entityId: slotId,
			after: { reason, extended },
			ip: deps.ip
		});
		return { ok: true, extended };
	});
}
