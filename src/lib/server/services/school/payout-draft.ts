import { roleCan } from '../../auth/permissions';
import type { LimitDb } from '../../auth/rate-limit';
import { schoolPayouts } from '../../db/schema/school-payouts';
import { writeAudit } from '../audit';
import { isUuid, type Actor } from '../users/target';
import { parseManualAdjustments, type ManualAdjustment } from './payout-adjustments';
import { computePayoutAmounts } from './payout-calc';
import { isYmd } from './yerevan-period';

/* Draft payout = auto calc + optional manual tax/withhold/other lines. */

type PayoutResult =
	| { ok: true; id: string }
	| {
			ok: false;
			reason:
				'forbidden' | 'invalid' | 'not_found' | 'no_rate' | 'bad_status' | 'exists' | 'cash_hold';
	  };

export type DraftInput = {
	coachUserId: string;
	periodFrom: string;
	periodTo: string;
	manualAdjustments?: ManualAdjustment[];
};

export async function draftPayout(
	db: LimitDb,
	actor: Actor,
	input: DraftInput,
	deps: { ip: string | null }
): Promise<PayoutResult> {
	if (!roleCan(actor.role, 'school.manage') || !isUuid(actor.id)) {
		return { ok: false, reason: 'forbidden' };
	}
	if (!isUuid(input.coachUserId) || !isYmd(input.periodFrom) || !isYmd(input.periodTo)) {
		return { ok: false, reason: 'invalid' };
	}
	if (input.periodTo < input.periodFrom) return { ok: false, reason: 'invalid' };
	const manual = parseManualAdjustments(input.manualAdjustments ?? []);
	if (!manual) return { ok: false, reason: 'invalid' };

	const calc = await computePayoutAmounts(
		db,
		input.coachUserId,
		input.periodFrom,
		input.periodTo,
		manual
	);
	if (!calc) return { ok: false, reason: 'no_rate' };

	return db.transaction(async (tx): Promise<PayoutResult> => {
		const [row] = await tx
			.insert(schoolPayouts)
			.values({
				coachUserId: input.coachUserId,
				periodFrom: input.periodFrom,
				periodTo: input.periodTo,
				status: 'draft',
				sessionsCount: calc.sessionsCount,
				grossMinor: calc.grossMinor,
				taxMinor: calc.taxMinor,
				withholdMinor: calc.withholdMinor,
				otherMinor: calc.otherMinor,
				netMinor: calc.netMinor,
				currency: calc.rate.currency,
				ratesSnapshot: calc.ratesSnapshot,
				manualAdjustments: calc.manualAdjustments,
				createdBy: actor.id
			})
			.returning({ id: schoolPayouts.id });
		await writeAudit(tx, {
			actorId: actor.id,
			action: 'school_payout.draft',
			entityType: 'school_payout',
			entityId: row.id,
			after: {
				sessionsCount: calc.sessionsCount,
				grossMinor: calc.grossMinor,
				taxMinor: calc.taxMinor,
				withholdMinor: calc.withholdMinor,
				otherMinor: calc.otherMinor,
				netMinor: calc.netMinor,
				manualAdjustments: calc.manualAdjustments
			},
			ip: deps.ip
		});
		return { ok: true, id: row.id };
	});
}
