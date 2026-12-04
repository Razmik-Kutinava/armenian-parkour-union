import { and, desc, eq, ilike, inArray, sql } from 'drizzle-orm';
import { roleCan } from '../../auth/permissions';
import type { UserRole } from '../../auth/session';
import type { LimitDb } from '../../auth/rate-limit';
import { schoolLedger, schoolPackages } from '../../db/schema/school-packages';
import { users } from '../../db/schema/users';
import { writeAudit } from '../audit';
import { isUuid } from '../users/target';

/* docs/10 wave C / 11.12: admin freeze, extend, session return. */

export type AdminActor = { id: string; role: UserRole };
export const DAY_MS = 86_400_000;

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

export type PackageAdminResult = { ok: true } | { ok: false; reason: PackageAdminFail };

export function isPackageFrozen(pkg: { frozenUntil: Date | null }, now = new Date()) {
	return pkg.frozenUntil != null && pkg.frozenUntil.getTime() > now.getTime();
}

function canManage(actor: AdminActor) {
	return roleCan(actor.role, 'school.manage');
}

async function lockPackage(db: LimitDb, packageId: string) {
	if (!isUuid(packageId)) return null;
	const [row] = await db
		.select()
		.from(schoolPackages)
		.where(eq(schoolPackages.id, packageId))
		.for('update');
	return row ?? null;
}

/** Shift ends_at by freeze duration; clear frozen_until; keep frozen_at as used marker. */
async function applyUnfreeze(
	tx: LimitDb,
	pkg: typeof schoolPackages.$inferSelect,
	now: Date,
	actorId: string
) {
	if (!pkg.frozenAt || !pkg.frozenUntil) return;
	const until = Math.min(now.getTime(), pkg.frozenUntil.getTime());
	const shift = Math.max(0, until - pkg.frozenAt.getTime());
	const endsAt = pkg.endsAt == null ? null : new Date(pkg.endsAt.getTime() + shift);
	await tx
		.update(schoolPackages)
		.set({ frozenUntil: null, endsAt })
		.where(eq(schoolPackages.id, pkg.id));
	await tx.insert(schoolLedger).values({
		userId: pkg.userId,
		entryType: 'package_unfreeze',
		deltaSessions: 0,
		packageId: pkg.id,
		createdBy: actorId,
		comment: `days:${Math.round(shift / DAY_MS)}`
	});
}

export async function freezePackage(
	db: LimitDb,
	admin: AdminActor,
	packageId: string,
	days: number,
	deps: { now?: Date; ip: string | null }
): Promise<PackageAdminResult> {
	if (!canManage(admin)) return { ok: false, reason: 'forbidden' };
	if (!Number.isInteger(days) || days < 1 || days > 14) return { ok: false, reason: 'bad_days' };
	const now = deps.now ?? new Date();
	return db.transaction(async (tx) => {
		const pkg = await lockPackage(tx, packageId);
		if (!pkg) return { ok: false, reason: 'not_found' };
		if (pkg.status !== 'active') return { ok: false, reason: 'bad_status' };
		if (pkg.endsAt == null) return { ok: false, reason: 'no_expiry' };
		if (pkg.frozenAt != null) return { ok: false, reason: 'already_frozen' };
		const frozenUntil = new Date(now.getTime() + days * DAY_MS);
		await tx
			.update(schoolPackages)
			.set({ frozenAt: now, frozenUntil })
			.where(eq(schoolPackages.id, pkg.id));
		await tx.insert(schoolLedger).values({
			userId: pkg.userId,
			entryType: 'package_freeze',
			deltaSessions: 0,
			packageId: pkg.id,
			createdBy: admin.id,
			comment: `days:${days}`
		});
		await writeAudit(tx, {
			actorId: admin.id,
			action: 'school_package.freeze',
			entityType: 'school_package',
			entityId: pkg.id,
			after: { frozenUntil: frozenUntil.toISOString(), days },
			ip: deps.ip
		});
		return { ok: true };
	});
}

export async function unfreezePackage(
	db: LimitDb,
	admin: AdminActor,
	packageId: string,
	deps: { now?: Date; ip: string | null }
): Promise<PackageAdminResult> {
	if (!canManage(admin)) return { ok: false, reason: 'forbidden' };
	const now = deps.now ?? new Date();
	return db.transaction(async (tx) => {
		const pkg = await lockPackage(tx, packageId);
		if (!pkg) return { ok: false, reason: 'not_found' };
		if (!isPackageFrozen(pkg, now)) return { ok: false, reason: 'not_frozen' };
		await applyUnfreeze(tx, pkg, now, admin.id);
		await writeAudit(tx, {
			actorId: admin.id,
			action: 'school_package.unfreeze',
			entityType: 'school_package',
			entityId: pkg.id,
			ip: deps.ip
		});
		return { ok: true };
	});
}

export async function extendPackageManual(
	db: LimitDb,
	admin: AdminActor,
	packageId: string,
	input: { days: number; reason: string; weather?: boolean },
	deps: { now?: Date; ip: string | null }
): Promise<PackageAdminResult> {
	if (!canManage(admin)) return { ok: false, reason: 'forbidden' };
	if (!Number.isInteger(input.days) || input.days < 1 || input.days > 365) {
		return { ok: false, reason: 'bad_days' };
	}
	const reason = input.reason.trim();
	if (!reason || reason.length > 500) return { ok: false, reason: 'bad_reason' };
	return db.transaction(async (tx) => {
		const pkg = await lockPackage(tx, packageId);
		if (!pkg) return { ok: false, reason: 'not_found' };
		if (pkg.status !== 'active' && pkg.status !== 'exhausted') {
			return { ok: false, reason: 'bad_status' };
		}
		if (pkg.endsAt == null) return { ok: false, reason: 'no_expiry' };
		const endsAt = new Date(pkg.endsAt.getTime() + input.days * DAY_MS);
		await tx.update(schoolPackages).set({ endsAt }).where(eq(schoolPackages.id, pkg.id));
		const comment = input.weather ? `weather:${reason}` : reason;
		await tx.insert(schoolLedger).values({
			userId: pkg.userId,
			entryType: 'package_extend_manual',
			deltaSessions: 0,
			packageId: pkg.id,
			createdBy: admin.id,
			comment
		});
		await writeAudit(tx, {
			actorId: admin.id,
			action: 'school_package.extend',
			entityType: 'school_package',
			entityId: pkg.id,
			after: { days: input.days, weather: Boolean(input.weather) },
			ip: deps.ip
		});
		return { ok: true };
	});
}

export async function returnSessions(
	db: LimitDb,
	admin: AdminActor,
	packageId: string,
	count: number,
	deps: { now?: Date; ip: string | null; reason?: string }
): Promise<PackageAdminResult> {
	if (!canManage(admin)) return { ok: false, reason: 'forbidden' };
	if (!Number.isInteger(count) || count < 1) return { ok: false, reason: 'bad_count' };
	return db.transaction(async (tx) => {
		const pkg = await lockPackage(tx, packageId);
		if (!pkg) return { ok: false, reason: 'not_found' };
		if (pkg.status !== 'active' && pkg.status !== 'exhausted') {
			return { ok: false, reason: 'bad_status' };
		}
		const next = pkg.remainingSessions + count;
		if (next > pkg.sessionsCount) return { ok: false, reason: 'over_cap' };
		await tx
			.update(schoolPackages)
			.set({ remainingSessions: next, status: 'active' })
			.where(eq(schoolPackages.id, pkg.id));
		await tx.insert(schoolLedger).values({
			userId: pkg.userId,
			entryType: 'session_return',
			deltaSessions: count,
			packageId: pkg.id,
			createdBy: admin.id,
			comment: deps.reason?.trim() || null
		});
		await writeAudit(tx, {
			actorId: admin.id,
			action: 'school_package.session_return',
			entityType: 'school_package',
			entityId: pkg.id,
			after: { count, remaining: next },
			ip: deps.ip
		});
		return { ok: true };
	});
}

export async function findPackageByEmail(db: LimitDb, email: string) {
	const q = email.trim().toLowerCase();
	if (!q) return null;
	const [row] = await db
		.select({
			id: schoolPackages.id,
			userId: schoolPackages.userId,
			email: users.email,
			status: schoolPackages.status,
			remainingSessions: schoolPackages.remainingSessions,
			sessionsCount: schoolPackages.sessionsCount,
			endsAt: schoolPackages.endsAt,
			frozenAt: schoolPackages.frozenAt,
			frozenUntil: schoolPackages.frozenUntil,
			productCode: schoolPackages.productCode
		})
		.from(schoolPackages)
		.innerJoin(users, eq(users.id, schoolPackages.userId))
		.where(
			and(ilike(users.email, q), inArray(schoolPackages.status, ['pending', 'active', 'exhausted']))
		)
		.orderBy(desc(schoolPackages.createdAt))
		.limit(1);
	return row ?? null;
}

/** Release freezes whose window ended (shift ends_at). Called from daily job. */
export async function releaseExpiredFreezes(db: LimitDb, now = new Date()) {
	const due = await db
		.select()
		.from(schoolPackages)
		.where(
			and(
				eq(schoolPackages.status, 'active'),
				sql`${schoolPackages.frozenUntil} IS NOT NULL`,
				sql`${schoolPackages.frozenUntil} <= ${now}`
			)
		);
	let n = 0;
	for (const pkg of due) {
		await db.transaction(async (tx) => {
			const locked = await lockPackage(tx, pkg.id);
			if (!locked?.frozenUntil || locked.frozenUntil.getTime() > now.getTime()) return;
			await applyUnfreeze(tx, locked, now, locked.userId);
			n += 1;
		});
	}
	return n;
}
