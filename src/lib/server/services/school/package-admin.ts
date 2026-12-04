import type { UserRole } from '../../auth/session';
import type { LimitDb } from '../../auth/rate-limit';

/* docs/10 wave C / 11.12: admin freeze, extend, session return. [RED stub] */

export type AdminActor = { id: string; role: UserRole };

export type PackageAdminFail =
	| 'forbidden'
	| 'not_found'
	| 'bad_status'
	| 'no_expiry'
	| 'already_frozen'
	| 'not_frozen'
	| 'bad_days'
	| 'bad_reason'
	| 'bad_count'
	| 'over_cap';

export type PackageAdminOk = { ok: true };
export type PackageAdminResult = PackageAdminOk | { ok: false; reason: PackageAdminFail };

export async function freezePackage(
	_db: LimitDb,
	_admin: AdminActor,
	_packageId: string,
	_days: number,
	_deps: { now?: Date; ip: string | null }
): Promise<PackageAdminResult> {
	return { ok: false, reason: 'forbidden' };
}

export async function unfreezePackage(
	_db: LimitDb,
	_admin: AdminActor,
	_packageId: string,
	_deps: { now?: Date; ip: string | null }
): Promise<PackageAdminResult> {
	return { ok: false, reason: 'forbidden' };
}

export async function extendPackageManual(
	_db: LimitDb,
	_admin: AdminActor,
	_packageId: string,
	_input: { days: number; reason: string; weather?: boolean },
	_deps: { now?: Date; ip: string | null }
): Promise<PackageAdminResult> {
	return { ok: false, reason: 'forbidden' };
}

export async function returnSessions(
	_db: LimitDb,
	_admin: AdminActor,
	_packageId: string,
	_count: number,
	_deps: { now?: Date; ip: string | null; reason?: string }
): Promise<PackageAdminResult> {
	return { ok: false, reason: 'forbidden' };
}

export async function findPackageByEmail(_db: LimitDb, _email: string) {
	return null as null | {
		id: string;
		userId: string;
		email: string;
		status: string;
		remainingSessions: number;
		sessionsCount: number;
		endsAt: Date | null;
		frozenAt: Date | null;
		frozenUntil: Date | null;
		productCode: string;
	};
}

export function isPackageFrozen(
	_pkg: { frozenUntil: Date | null },
	_now = new Date()
): boolean {
	return false;
}
