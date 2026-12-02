import { asc, eq } from 'drizzle-orm';
import type { LocalizedText } from '#lib/i18n/localized.ts';
import type { ProductValues } from '#lib/validation/school.ts';
import { roleCan } from '../../auth/permissions';
import type { LimitDb } from '../../auth/rate-limit';
import { schoolProducts } from '../../db/schema/school';
import { writeAudit } from '../audit';
import { isUuid, type Actor } from '../users/target';

/* docs/10 § 5.1; price edits do not rewrite bought packages. */

export type AdminProduct = ProductValues & { id: string; currency: string };
type Refusal = 'not_allowed' | 'not_found' | 'code_taken';

const columns = {
	id: schoolProducts.id,
	code: schoolProducts.code,
	kind: schoolProducts.kind,
	title: schoolProducts.title,
	sessionsCount: schoolProducts.sessionsCount,
	durationDays: schoolProducts.durationDays,
	amountMinor: schoolProducts.amountMinor,
	currency: schoolProducts.currency,
	status: schoolProducts.status,
	sortOrder: schoolProducts.sortOrder
};
const asProduct = (row: { title: unknown } & Omit<AdminProduct, 'title'>): AdminProduct => ({
	...row,
	title: row.title as LocalizedText
});
const canManage = (actor: Actor) => roleCan(actor.role, 'school.manage');

export async function listProductsAdmin(db: LimitDb): Promise<AdminProduct[]> {
	const rows = await db
		.select(columns)
		.from(schoolProducts)
		.orderBy(asc(schoolProducts.sortOrder), asc(schoolProducts.createdAt));
	return rows.map(asProduct);
}

export async function getProduct(db: LimitDb, id: string): Promise<AdminProduct | null> {
	if (!isUuid(id)) return null;
	const [row] = await db.select(columns).from(schoolProducts).where(eq(schoolProducts.id, id));
	return row ? asProduct(row) : null;
}

export async function createProduct(
	db: LimitDb,
	actor: Actor,
	values: ProductValues,
	ip: string | null
): Promise<{ id: string } | Exclude<Refusal, 'not_found'>> {
	if (!canManage(actor)) return 'not_allowed';
	return db.transaction(async (tx) => {
		try {
			const [row] = await tx
				.insert(schoolProducts)
				.values({ ...values, currency: 'AMD' })
				.returning({ id: schoolProducts.id });
			await writeAudit(tx, {
				actorId: actor.id,
				action: 'school_product.create',
				entityType: 'school_product',
				entityId: row.id,
				after: values,
				ip
			});
			return row;
		} catch (e) {
			if ((e as { code?: string }).code === '23505') return 'code_taken';
			throw e;
		}
	});
}

export async function updateProduct(
	db: LimitDb,
	actor: Actor,
	id: string,
	values: ProductValues,
	ip: string | null
): Promise<'ok' | Refusal> {
	if (!canManage(actor)) return 'not_allowed';
	if (!isUuid(id)) return 'not_found';
	return db.transaction(async (tx) => {
		const [before] = await tx
			.select(columns)
			.from(schoolProducts)
			.where(eq(schoolProducts.id, id))
			.for('update');
		if (!before) return 'not_found';
		try {
			await tx
				.update(schoolProducts)
				.set({ ...values, currency: 'AMD' })
				.where(eq(schoolProducts.id, id));
		} catch (e) {
			if ((e as { code?: string }).code === '23505') return 'code_taken';
			throw e;
		}
		await writeAudit(tx, {
			actorId: actor.id,
			action: 'school_product.update',
			entityType: 'school_product',
			entityId: id,
			before: asProduct(before),
			after: values,
			ip
		});
		return 'ok';
	});
}
