import { asc, eq } from 'drizzle-orm';
import type { TemplateValues } from '#lib/validation/school.ts';
import { roleCan } from '../../auth/permissions';
import type { LimitDb } from '../../auth/rate-limit';
import { schoolGroups, trainingPlaces } from '../../db/schema/school';
import { schoolSlotTemplates } from '../../db/schema/school-schedule';
import { writeAudit } from '../audit';
import { liveCertificateOf } from '../staff/profile';
import { certificates } from '../../db/schema/certification';
import { isUuid, type Actor } from '../users/target';
import { expandTemplate, type ExpandOptions } from './expand-slots';

/* docs/10 § 7.3; published templates expand slots on save (todo 11.2). */

export type AdminTemplate = TemplateValues & { id: string };
type Refusal = 'not_allowed' | 'not_found' | 'no_live_certificate' | 'bad_group' | 'bad_place';

const columns = {
	id: schoolSlotTemplates.id,
	groupId: schoolSlotTemplates.groupId,
	placeId: schoolSlotTemplates.placeId,
	trainerUserId: schoolSlotTemplates.trainerUserId,
	weekday: schoolSlotTemplates.weekday,
	startTime: schoolSlotTemplates.startTime,
	durationMinutes: schoolSlotTemplates.durationMinutes,
	kind: schoolSlotTemplates.kind,
	capacity: schoolSlotTemplates.capacity,
	status: schoolSlotTemplates.status
};

const canManage = (actor: Actor) => roleCan(actor.role, 'school.manage');

async function requireLiveTrainer(tx: LimitDb, trainerUserId: string, now = new Date()) {
	const [live] = await tx
		.select({ id: certificates.id })
		.from(certificates)
		.where(liveCertificateOf(trainerUserId, 'trainer', now))
		.limit(1);
	return !!live;
}

async function refsOk(
	tx: LimitDb,
	values: TemplateValues
): Promise<Exclude<Refusal, 'not_allowed' | 'not_found' | 'no_live_certificate'> | null> {
	const [group] = await tx
		.select({ id: schoolGroups.id })
		.from(schoolGroups)
		.where(eq(schoolGroups.id, values.groupId));
	if (!group) return 'bad_group';
	const [place] = await tx
		.select({ id: trainingPlaces.id })
		.from(trainingPlaces)
		.where(eq(trainingPlaces.id, values.placeId));
	if (!place) return 'bad_place';
	return null;
}

const asTemplate = (
	row: { startTime: unknown } & Omit<AdminTemplate, 'startTime'>
): AdminTemplate => ({
	...row,
	startTime: String(row.startTime).slice(0, 8)
});

export async function listTemplatesAdmin(db: LimitDb): Promise<AdminTemplate[]> {
	const rows = await db
		.select(columns)
		.from(schoolSlotTemplates)
		.orderBy(asc(schoolSlotTemplates.weekday), asc(schoolSlotTemplates.startTime));
	return rows.map(asTemplate);
}

export async function getTemplate(db: LimitDb, id: string): Promise<AdminTemplate | null> {
	if (!isUuid(id)) return null;
	const [row] = await db
		.select(columns)
		.from(schoolSlotTemplates)
		.where(eq(schoolSlotTemplates.id, id));
	return row ? asTemplate(row) : null;
}

export async function createTemplate(
	db: LimitDb,
	actor: Actor,
	values: TemplateValues,
	ip: string | null,
	expand: ExpandOptions = {}
): Promise<{ id: string } | Exclude<Refusal, 'not_found'>> {
	if (!canManage(actor)) return 'not_allowed';
	return db.transaction(async (tx) => {
		if (!(await requireLiveTrainer(tx, values.trainerUserId))) return 'no_live_certificate';
		const bad = await refsOk(tx, values);
		if (bad) return bad;
		const [row] = await tx
			.insert(schoolSlotTemplates)
			.values(values)
			.returning({ id: schoolSlotTemplates.id });
		await writeAudit(tx, {
			actorId: actor.id,
			action: 'school_slot_template.create',
			entityType: 'school_slot_template',
			entityId: row.id,
			after: values,
			ip
		});
		if (values.status === 'published') await expandTemplate(tx, row.id, expand);
		return row;
	});
}

export async function updateTemplate(
	db: LimitDb,
	actor: Actor,
	id: string,
	values: TemplateValues,
	ip: string | null,
	expand: ExpandOptions = {}
): Promise<'ok' | Refusal> {
	if (!canManage(actor)) return 'not_allowed';
	if (!isUuid(id)) return 'not_found';
	return db.transaction(async (tx) => {
		const [before] = await tx
			.select(columns)
			.from(schoolSlotTemplates)
			.where(eq(schoolSlotTemplates.id, id))
			.for('update');
		if (!before) return 'not_found';
		if (!(await requireLiveTrainer(tx, values.trainerUserId))) return 'no_live_certificate';
		const bad = await refsOk(tx, values);
		if (bad) return bad;
		await tx.update(schoolSlotTemplates).set(values).where(eq(schoolSlotTemplates.id, id));
		await writeAudit(tx, {
			actorId: actor.id,
			action: 'school_slot_template.update',
			entityType: 'school_slot_template',
			entityId: id,
			before: asTemplate(before),
			after: values,
			ip
		});
		if (values.status === 'published') await expandTemplate(tx, id, expand);
		return 'ok';
	});
}
