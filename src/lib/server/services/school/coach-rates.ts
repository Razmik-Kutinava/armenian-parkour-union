import { and, asc, desc, eq, isNull, sql } from 'drizzle-orm';
import { roleCan } from '../../auth/permissions';
import type { LimitDb } from '../../auth/rate-limit';
import { schoolCoachRateVersions } from '../../db/schema/school-payouts';
import { writeAudit } from '../audit';
import { isUuid, type Actor } from '../users/target';
import { isYmd } from './yerevan-period';

/* 11.13: coach rate per session with valid_from versions. */

export type CoachRateInput = {
	coachUserId: string;
	amountMinor: number;
	currency: string;
	validFrom: string;
};

export type CoachRateResult =
	| { ok: true; id: string }
	| { ok: false; reason: 'forbidden' | 'invalid' | 'overlap' | 'not_found' };

const canManage = (actor: Actor) => roleCan(actor.role, 'school.manage');

export async function listCoachRates(db: LimitDb, coachUserId?: string) {
	const base = {
		id: schoolCoachRateVersions.id,
		coachUserId: schoolCoachRateVersions.coachUserId,
		amountMinor: schoolCoachRateVersions.amountMinor,
		currency: schoolCoachRateVersions.currency,
		validFrom: schoolCoachRateVersions.validFrom,
		validTo: schoolCoachRateVersions.validTo
	};
	if (coachUserId && isUuid(coachUserId)) {
		return db
			.select(base)
			.from(schoolCoachRateVersions)
			.where(eq(schoolCoachRateVersions.coachUserId, coachUserId))
			.orderBy(desc(schoolCoachRateVersions.validFrom));
	}
	return db
		.select(base)
		.from(schoolCoachRateVersions)
		.orderBy(asc(schoolCoachRateVersions.coachUserId), desc(schoolCoachRateVersions.validFrom));
}

export async function coachRateOnDate(db: LimitDb, coachUserId: string, onDate: string) {
	const [row] = await db
		.select()
		.from(schoolCoachRateVersions)
		.where(
			and(
				eq(schoolCoachRateVersions.coachUserId, coachUserId),
				sql`${schoolCoachRateVersions.validFrom} <= ${onDate}`,
				sql`(${schoolCoachRateVersions.validTo} IS NULL OR ${schoolCoachRateVersions.validTo} > ${onDate})`
			)
		)
		.orderBy(desc(schoolCoachRateVersions.validFrom))
		.limit(1);
	return row ?? null;
}

export async function setCoachRateVersion(
	db: LimitDb,
	actor: Actor,
	input: CoachRateInput,
	deps: { ip: string | null }
): Promise<CoachRateResult> {
	if (!canManage(actor) || !isUuid(actor.id)) return { ok: false, reason: 'forbidden' };
	if (!isUuid(input.coachUserId) || !isYmd(input.validFrom))
		return { ok: false, reason: 'invalid' };
	if (!Number.isInteger(input.amountMinor) || input.amountMinor <= 0) {
		return { ok: false, reason: 'invalid' };
	}
	if (!/^[A-Z]{3}$/.test(input.currency)) return { ok: false, reason: 'invalid' };

	return db.transaction(async (tx): Promise<CoachRateResult> => {
		const [open] = await tx
			.select()
			.from(schoolCoachRateVersions)
			.where(
				and(
					eq(schoolCoachRateVersions.coachUserId, input.coachUserId),
					isNull(schoolCoachRateVersions.validTo)
				)
			)
			.for('update');
		if (open) {
			if (input.validFrom <= open.validFrom) return { ok: false, reason: 'overlap' };
			await tx
				.update(schoolCoachRateVersions)
				.set({ validTo: input.validFrom })
				.where(eq(schoolCoachRateVersions.id, open.id));
		}
		const [row] = await tx
			.insert(schoolCoachRateVersions)
			.values({
				coachUserId: input.coachUserId,
				amountMinor: input.amountMinor,
				currency: input.currency,
				validFrom: input.validFrom,
				createdBy: actor.id
			})
			.returning({ id: schoolCoachRateVersions.id });
		await writeAudit(tx, {
			actorId: actor.id,
			action: 'school_coach_rate.set',
			entityType: 'school_coach_rate_version',
			entityId: row.id,
			after: {
				coachUserId: input.coachUserId,
				amountMinor: input.amountMinor,
				validFrom: input.validFrom
			},
			ip: deps.ip
		});
		return { ok: true, id: row.id };
	});
}
