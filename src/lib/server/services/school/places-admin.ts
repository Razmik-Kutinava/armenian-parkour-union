import { asc, eq } from 'drizzle-orm';
import type { LocalizedText } from '#lib/i18n/localized.ts';
import type { PlaceValues } from '#lib/validation/school.ts';
import { roleCan } from '../../auth/permissions';
import type { LimitDb } from '../../auth/rate-limit';
import { trainingPlaces } from '../../db/schema/school';
import { writeAudit } from '../audit';
import { isUuid, type Actor } from '../users/target';

/* docs/10 § 7.1; todo 11.2. Places are archived, never hard-deleted. */

export type AdminPlace = PlaceValues & { id: string };
const columns = {
	id: trainingPlaces.id,
	title: trainingPlaces.title,
	address: trainingPlaces.address,
	status: trainingPlaces.status,
	sortOrder: trainingPlaces.sortOrder
};
const asPlace = (row: { title: unknown } & Omit<AdminPlace, 'title'>): AdminPlace => ({
	...row,
	title: row.title as LocalizedText
});
const canManage = (actor: Actor) => roleCan(actor.role, 'school.manage');

export async function listPlacesAdmin(db: LimitDb): Promise<AdminPlace[]> {
	const rows = await db
		.select(columns)
		.from(trainingPlaces)
		.orderBy(asc(trainingPlaces.sortOrder), asc(trainingPlaces.createdAt));
	return rows.map(asPlace);
}

export async function getPlace(db: LimitDb, id: string): Promise<AdminPlace | null> {
	if (!isUuid(id)) return null;
	const [row] = await db.select(columns).from(trainingPlaces).where(eq(trainingPlaces.id, id));
	return row ? asPlace(row) : null;
}

export async function createPlace(
	db: LimitDb,
	actor: Actor,
	values: PlaceValues,
	ip: string | null
): Promise<{ id: string } | 'not_allowed'> {
	if (!canManage(actor)) return 'not_allowed';
	return db.transaction(async (tx) => {
		const [row] = await tx
			.insert(trainingPlaces)
			.values(values)
			.returning({ id: trainingPlaces.id });
		await writeAudit(tx, {
			actorId: actor.id,
			action: 'school_place.create',
			entityType: 'school_place',
			entityId: row.id,
			after: values,
			ip
		});
		return row;
	});
}

export async function updatePlace(
	db: LimitDb,
	actor: Actor,
	id: string,
	values: PlaceValues,
	ip: string | null
): Promise<'ok' | 'not_found' | 'not_allowed'> {
	if (!canManage(actor)) return 'not_allowed';
	if (!isUuid(id)) return 'not_found';
	return db.transaction(async (tx) => {
		const [before] = await tx
			.select(columns)
			.from(trainingPlaces)
			.where(eq(trainingPlaces.id, id))
			.for('update');
		if (!before) return 'not_found';
		await tx.update(trainingPlaces).set(values).where(eq(trainingPlaces.id, id));
		await writeAudit(tx, {
			actorId: actor.id,
			action: 'school_place.update',
			entityType: 'school_place',
			entityId: id,
			before: asPlace(before),
			after: values,
			ip
		});
		return 'ok';
	});
}
