import type { UserRole } from '../../auth/session';
import type { LimitDb } from '../../auth/rate-limit';

/* docs/10 § 7.3 / 11.12: cancel slot + weather package extend. [RED stub] */

export type CancelReason = 'weather' | 'other';

export type CancelSlotResult =
	| { ok: true; extended: number }
	| { ok: false; reason: 'forbidden' | 'not_found' | 'already' | 'bad_reason' };

export async function cancelSchoolSlot(
	_db: LimitDb,
	_actor: { id: string; role: UserRole },
	_slotId: string,
	_reason: CancelReason,
	_deps: { now?: Date; ip: string | null }
): Promise<CancelSlotResult> {
	return { ok: false, reason: 'forbidden' };
}
