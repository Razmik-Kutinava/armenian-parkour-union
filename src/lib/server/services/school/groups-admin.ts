import { asc, eq } from 'drizzle-orm';
import type { LocalizedText } from '#lib/i18n/localized.ts';
import type { GroupValues } from '#lib/validation/school.ts';
import { roleCan } from '../../auth/permissions';
import type { LimitDb } from '../../auth/rate-limit';
import { certificates } from '../../db/schema/certification';
import { schoolGroups, trainingPlaces } from '../../db/schema/school';
import { writeAudit } from '../audit';
import { liveCertificateOf } from '../staff/profile';
import { isUuid, type Actor } from '../users/target';

/* docs/10 § 7.2: trainer must hold a live certificate kind=trainer. */

export type AdminGroup = GroupValues & { id: string };
type Refusal = 'not_allowed' | 'not_found' | 'no_live_certificate' | 'bad_place';

const columns = {
	id: schoolGroups.id,
	title: schoolGroups.title,
	trainerUserId: schoolGroups.trainerUserId,
	defaultPlaceId: schoolGroups.defaultPlaceId,
	status: schoolGroups.status
};
const asGroup = (row: { title: unknown } & Omit<AdminGroup, 'title'>): AdminGroup => ({
	...row,
	title: row.title as LocalizedText
});
const canManage = (actor: Actor) => roleCan(actor.role, 'school.manage');

async function requireLiveTrainer(tx: LimitDb, trainerUserId: string, now = new Date()) {
	const [live] = await tx
		.select({ id: certificates.id })
		.from(certificates)
		.where(liveCertificateOf(trainerUserId, 'trainer', now))
		.limit(1);
	return !!live;
}

async function placeOk(tx: LimitDb, placeId: string | null) {
	if (!placeId) return true;
	const [row] = await tx
		.select({ id: trainingPlaces.id })
		.from(trainingPlaces)
		.where(eq(trainingPlaces.id, placeId));
	return !!row;
}

export async function listGroupsAdmin(db: LimitDb): Promise<AdminGroup[]> {
	const rows = await db.select(columns).from(schoolGroups).orderBy(asc(schoolGroups.createdAt));
	return rows.map(asGroup);
}

export async function getGroup(db: LimitDb, id: string): Promise<AdminGroup | null> {
	if (!isUuid(id)) return null;
	const [row] = await db.select(columns).from(schoolGroups).where(eq(schoolGroups.id, id));
	return row ? asGroup(row) : null;
}

export async function createGroup(
	db: LimitDb,
	actor: Actor,
	values: GroupValues,
	ip: string | null
): Promise<{ id: string } | Exclude<Refusal, 'not_found'>> {
	if (!canManage(actor)) return 'not_allowed';
	return db.transaction(async (tx) => {
		if (!(await requireLiveTrainer(tx, values.trainerUserId))) return 'no_live_certificate';
		if (!(await placeOk(tx, values.defaultPlaceId))) return 'bad_place';
		const [row] = await tx.insert(schoolGroups).values(values).returning({ id: schoolGroups.id });
		await writeAudit(tx, {
			actorId: actor.id,
			action: 'school_group.create',
			entityType: 'school_group',
			entityId: row.id,
			after: values,
			ip
		});
		return row;
	});
}

export async function updateGroup(
	db: LimitDb,
	actor: Actor,
	id: string,
	values: GroupValues,
	ip: string | null
): Promise<'ok' | Refusal> {
	if (!canManage(actor)) return 'not_allowed';
	if (!isUuid(id)) return 'not_found';
	return db.transaction(async (tx) => {
		const [before] = await tx
			.select(columns)
			.from(schoolGroups)
			.where(eq(schoolGroups.id, id))
			.for('update');
		if (!before) return 'not_found';
		if (!(await requireLiveTrainer(tx, values.trainerUserId))) return 'no_live_certificate';
		if (!(await placeOk(tx, values.defaultPlaceId))) return 'bad_place';
		await tx.update(schoolGroups).set(values).where(eq(schoolGroups.id, id));
		await writeAudit(tx, {
			actorId: actor.id,
			action: 'school_group.update',
			entityType: 'school_group',
			entityId: id,
			before: asGroup(before),
			after: values,
			ip
		});
		return 'ok';
	});
}
