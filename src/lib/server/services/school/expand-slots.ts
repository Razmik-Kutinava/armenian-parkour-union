import { and, asc, eq, gte, isNull, lte } from 'drizzle-orm';
import { yerevanDay } from '#lib/validation/admin-payments.ts';
import type { LimitDb } from '../../auth/rate-limit';
import { schoolSlotTemplates, schoolSlots } from '../../db/schema/school-schedule';

/* docs/10 § 7.3: materialize nearest slots from published templates (Yerevan wall clock). */

export type ExpandOptions = { now?: Date; horizonDays?: number };

export type AdminSlot = {
	id: string;
	templateId: string | null;
	groupId: string;
	placeId: string;
	trainerUserId: string;
	startsAt: Date;
	endsAt: Date;
	kind: 'regular' | 'open_free';
	capacity: number | null;
};

const slotColumns = {
	id: schoolSlots.id,
	templateId: schoolSlots.templateId,
	groupId: schoolSlots.groupId,
	placeId: schoolSlots.placeId,
	trainerUserId: schoolSlots.trainerUserId,
	startsAt: schoolSlots.startsAt,
	endsAt: schoolSlots.endsAt,
	kind: schoolSlots.kind,
	capacity: schoolSlots.capacity
};

/** Occurrences of weekday+HH:MM:SS in Yerevan within [now, now+horizonDays]. */
export function occurrenceStarts(
	weekday: number,
	startTime: string,
	now: Date,
	horizonDays: number
): Date[] {
	const out: Date[] = [];
	const end = new Date(now.getTime() + horizonDays * 86_400_000);
	const time = startTime.length === 5 ? `${startTime}:00` : startTime;
	const origin = yerevanDay(now);
	for (let i = 0; i <= horizonDays + 1; i++) {
		const base = new Date(`${origin}T12:00:00+04:00`);
		base.setUTCDate(base.getUTCDate() + i);
		const day = yerevanDay(base);
		const starts = new Date(`${day}T${time}+04:00`);
		if (starts.getDay() !== weekday) continue;
		if (starts < now || starts > end) continue;
		out.push(starts);
	}
	return out;
}

export async function slotsOfTemplate(db: LimitDb, templateId: string): Promise<AdminSlot[]> {
	return db
		.select(slotColumns)
		.from(schoolSlots)
		.where(and(eq(schoolSlots.templateId, templateId), isNull(schoolSlots.cancelledAt)))
		.orderBy(asc(schoolSlots.startsAt));
}

async function expandOne(
	tx: LimitDb,
	template: typeof schoolSlotTemplates.$inferSelect,
	now: Date,
	horizonDays: number
): Promise<number> {
	const starts = occurrenceStarts(template.weekday, String(template.startTime), now, horizonDays);
	if (!starts.length) return 0;
	const existing = await tx
		.select({ startsAt: schoolSlots.startsAt })
		.from(schoolSlots)
		.where(
			and(
				eq(schoolSlots.templateId, template.id),
				gte(schoolSlots.startsAt, starts[0]),
				lte(schoolSlots.startsAt, starts[starts.length - 1])
			)
		);
	const have = new Set(existing.map((r) => r.startsAt.toISOString()));
	const rows = starts
		.filter((s) => !have.has(s.toISOString()))
		.map((startsAt) => ({
			templateId: template.id,
			groupId: template.groupId,
			placeId: template.placeId,
			trainerUserId: template.trainerUserId,
			startsAt,
			endsAt: new Date(startsAt.getTime() + template.durationMinutes * 60_000),
			kind: template.kind,
			capacity: template.capacity
		}));
	if (!rows.length) return 0;
	await tx.insert(schoolSlots).values(rows);
	return rows.length;
}

export async function expandTemplate(
	db: LimitDb,
	templateId: string,
	options: ExpandOptions = {}
): Promise<number> {
	const now = options.now ?? new Date();
	const horizonDays = options.horizonDays ?? 14;
	const [template] = await db
		.select()
		.from(schoolSlotTemplates)
		.where(eq(schoolSlotTemplates.id, templateId));
	if (!template || template.status !== 'published') return 0;
	return expandOne(db, template, now, horizonDays);
}

export async function expandPublishedTemplates(
	db: LimitDb,
	options: ExpandOptions = {}
): Promise<{ created: number }> {
	const now = options.now ?? new Date();
	const horizonDays = options.horizonDays ?? 14;
	const templates = await db
		.select()
		.from(schoolSlotTemplates)
		.where(eq(schoolSlotTemplates.status, 'published'));
	let created = 0;
	for (const template of templates) created += await expandOne(db, template, now, horizonDays);
	return { created };
}
