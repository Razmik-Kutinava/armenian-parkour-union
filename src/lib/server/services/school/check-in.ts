import { and, eq, inArray, isNull } from 'drizzle-orm';
import type { LimitDb } from '../../auth/rate-limit';
import { schoolLedger, schoolPackages, schoolTrials } from '../../db/schema/school-packages';
import { schoolSlots } from '../../db/schema/school-schedule';
import { isUuid } from '../users/target';
import { assertCoachSlot, type CoachActor } from './coach-access';
import { isPackageFrozen } from './package-admin';
import { verifyPupilQr } from './pupil-qr';
import { mailTrialOffer, type TrialOfferMailDeps } from './trial-offer';

/* docs/10 § 8.3–8.4: one debit per pupil/slot; repeat → attend_repeat. */

export const MANUAL_REASONS = ['qr_failed', 'network', 'other'] as const;
export type ManualReason = (typeof MANUAL_REASONS)[number];

const DEBIT_KINDS = [
	'session_scan',
	'session_manual',
	'trial_consumed',
	'open_free_attend'
] as const;

export type CheckInOk = {
	ok: true;
	kind: (typeof DEBIT_KINDS)[number] | 'attend_repeat';
	remainingSessions: number | null;
	repeated: boolean;
};

export type CheckInFail = {
	ok: false;
	reason:
		| 'forbidden'
		| 'deposit_hold'
		| 'not_found'
		| 'slot_unavailable'
		| 'invalid_token'
		| 'expired_token'
		| 'no_balance'
		| 'bad_reason'
		| 'frozen';
};

async function alreadyDebited(db: LimitDb, pupilId: string, slotId: string) {
	const [row] = await db
		.select({ id: schoolLedger.id })
		.from(schoolLedger)
		.where(
			and(
				eq(schoolLedger.userId, pupilId),
				eq(schoolLedger.slotId, slotId),
				inArray(schoolLedger.entryType, [...DEBIT_KINDS])
			)
		)
		.limit(1);
	return Boolean(row);
}

async function debitPupil(
	db: LimitDb,
	actor: CoachActor,
	slotId: string,
	pupilId: string,
	mode: 'scan' | 'manual',
	reason: ManualReason | null,
	now: Date,
	mail?: TrialOfferMailDeps
): Promise<CheckInOk | CheckInFail> {
	const access = await assertCoachSlot(db, actor, slotId, now);
	if (!access.ok) return access;
	if (!isUuid(pupilId)) return { ok: false, reason: 'not_found' };
	if (mode === 'manual' && (!reason || !MANUAL_REASONS.includes(reason))) {
		return { ok: false, reason: 'bad_reason' };
	}

	const [slot] = await db
		.select({ id: schoolSlots.id, kind: schoolSlots.kind })
		.from(schoolSlots)
		.where(eq(schoolSlots.id, slotId))
		.limit(1);
	if (!slot) return { ok: false, reason: 'not_found' };

	if (await alreadyDebited(db, pupilId, slotId)) {
		await db.insert(schoolLedger).values({
			userId: pupilId,
			entryType: 'attend_repeat',
			deltaSessions: 0,
			slotId,
			createdBy: actor.id,
			comment: mode === 'manual' ? reason : null
		});
		return { ok: true, kind: 'attend_repeat', remainingSessions: null, repeated: true };
	}

	const [activePkg] = await db
		.select()
		.from(schoolPackages)
		.where(and(eq(schoolPackages.userId, pupilId), eq(schoolPackages.status, 'active')))
		.limit(1);

	if (activePkg && isPackageFrozen(activePkg, now)) {
		return { ok: false, reason: 'frozen' };
	}

	if (activePkg && activePkg.remainingSessions > 0) {
		const remaining = activePkg.remainingSessions - 1;
		await db
			.update(schoolPackages)
			.set({
				remainingSessions: remaining,
				status: remaining === 0 ? 'exhausted' : 'active'
			})
			.where(eq(schoolPackages.id, activePkg.id));
		const kind = mode === 'scan' ? 'session_scan' : 'session_manual';
		await db.insert(schoolLedger).values({
			userId: pupilId,
			entryType: kind,
			deltaSessions: -1,
			packageId: activePkg.id,
			slotId,
			createdBy: actor.id,
			comment: mode === 'manual' ? reason : null
		});
		return { ok: true, kind, remainingSessions: remaining, repeated: false };
	}

	const [trial] = await db
		.select()
		.from(schoolTrials)
		.where(and(eq(schoolTrials.userId, pupilId), isNull(schoolTrials.consumedAt)))
		.limit(1);
	if (trial && trial.expiresAt.getTime() > now.getTime()) {
		await db
			.update(schoolTrials)
			.set({ consumedAt: now, consumedSlotId: slotId })
			.where(eq(schoolTrials.id, trial.id));
		await db.insert(schoolLedger).values({
			userId: pupilId,
			entryType: 'trial_consumed',
			deltaSessions: -1,
			trialId: trial.id,
			slotId,
			createdBy: actor.id,
			comment: mode === 'manual' ? reason : null
		});
		await mailTrialOffer(db, trial.id, pupilId, now, mail);
		return { ok: true, kind: 'trial_consumed', remainingSessions: 0, repeated: false };
	}

	if (slot.kind === 'open_free') {
		await db.insert(schoolLedger).values({
			userId: pupilId,
			entryType: 'open_free_attend',
			deltaSessions: 0,
			slotId,
			createdBy: actor.id,
			comment: mode === 'manual' ? reason : null
		});
		return { ok: true, kind: 'open_free_attend', remainingSessions: null, repeated: false };
	}

	return { ok: false, reason: 'no_balance' };
}

export type CheckInMailDeps = TrialOfferMailDeps;

export async function checkInByToken(
	db: LimitDb,
	actor: CoachActor,
	slotId: string,
	token: string,
	opts: { secret: string; now?: Date } & Partial<CheckInMailDeps>
): Promise<CheckInOk | CheckInFail> {
	const now = opts.now ?? new Date();
	const verified = verifyPupilQr(token, { secret: opts.secret, now });
	if (!verified.ok) {
		return { ok: false, reason: verified.reason === 'expired' ? 'expired_token' : 'invalid_token' };
	}
	const mail = opts.send ? { send: opts.send, siteUrl: opts.siteUrl } : undefined;
	return debitPupil(db, actor, slotId, verified.userId, 'scan', null, now, mail);
}

export async function checkInManual(
	db: LimitDb,
	actor: CoachActor,
	slotId: string,
	pupilId: string,
	reason: ManualReason,
	now = new Date(),
	mail?: CheckInMailDeps
): Promise<CheckInOk | CheckInFail> {
	return debitPupil(db, actor, slotId, pupilId, 'manual', reason, now, mail);
}
