import { and, eq, isNull, sql } from 'drizzle-orm';
import type { LimitDb } from '../../auth/rate-limit';
import { schoolTrials } from '../../db/schema/school-packages';
import { users } from '../../db/schema/users';

/* 11.15c: school pupil funnel segments from live tables (no CRM entity). */

export const FUNNEL_SEGMENTS = [
	'active_package',
	'churned',
	'trial_consumed',
	'trial_active',
	'no_phone',
	'no_trial'
] as const;

export type FunnelSegment = (typeof FUNNEL_SEGMENTS)[number];

export type FunnelRow = {
	id: string;
	email: string;
	name: string;
	phone: string | null;
	segment: FunnelSegment;
};

export function classifyFunnel(input: {
	phone: string | null;
	hasLivePackage: boolean;
	hadEndedPackage: boolean;
	trialConsumedAt: Date | null;
	trialExpiresAt: Date | null;
	now: Date;
}): FunnelSegment {
	if (input.hasLivePackage) return 'active_package';
	if (input.hadEndedPackage) return 'churned';
	if (input.trialExpiresAt) {
		const done =
			input.trialConsumedAt !== null || input.trialExpiresAt.getTime() <= input.now.getTime();
		return done ? 'trial_consumed' : 'trial_active';
	}
	if (!input.phone) return 'no_phone';
	return 'no_trial';
}

export function emptyCounts(): Record<FunnelSegment, number> {
	return {
		active_package: 0,
		churned: 0,
		trial_consumed: 0,
		trial_active: 0,
		no_phone: 0,
		no_trial: 0
	};
}

export function parseFunnelSegment(raw: string | null | undefined): FunnelSegment | undefined {
	if (!raw) return undefined;
	return (FUNNEL_SEGMENTS as readonly string[]).includes(raw) ? (raw as FunnelSegment) : undefined;
}

export async function schoolFunnel(
	db: LimitDb,
	opts?: { segment?: FunnelSegment; now?: Date; limit?: number }
): Promise<{ counts: Record<FunnelSegment, number>; rows: FunnelRow[] }> {
	const now = opts?.now ?? new Date();
	const limit = opts?.limit ?? 100;
	const live = sql<boolean>`exists (
		select 1 from school_packages p
		where p.user_id = ${users.id} and p.status in ('pending', 'active')
	)`.mapWith(Boolean);
	const ended = sql<boolean>`exists (
		select 1 from school_packages p
		where p.user_id = ${users.id} and p.status in ('expired', 'exhausted')
	)`.mapWith(Boolean);

	const raw = await db
		.select({
			id: users.id,
			email: users.email,
			name: users.name,
			phone: users.phone,
			trialConsumedAt: schoolTrials.consumedAt,
			trialExpiresAt: schoolTrials.expiresAt,
			hasLivePackage: live,
			hadEndedPackage: ended
		})
		.from(users)
		.leftJoin(schoolTrials, eq(schoolTrials.userId, users.id))
		.where(and(isNull(users.deletedAt), eq(users.status, 'active'), eq(users.role, 'member')));

	const counts = emptyCounts();
	const all: FunnelRow[] = [];
	for (const r of raw) {
		const segment = classifyFunnel({
			phone: r.phone,
			hasLivePackage: r.hasLivePackage,
			hadEndedPackage: r.hadEndedPackage,
			trialConsumedAt: r.trialConsumedAt,
			trialExpiresAt: r.trialExpiresAt,
			now
		});
		counts[segment] += 1;
		all.push({ id: r.id, email: r.email, name: r.name, phone: r.phone, segment });
	}
	const filtered = opts?.segment ? all.filter((r) => r.segment === opts.segment) : all;
	return { counts, rows: filtered.slice(0, limit) };
}

export async function funnelSegmentUserIds(
	db: LimitDb,
	segment: FunnelSegment,
	now = new Date()
): Promise<string[]> {
	const { rows } = await schoolFunnel(db, { segment, now, limit: 10_000 });
	return rows.map((r) => r.id);
}
