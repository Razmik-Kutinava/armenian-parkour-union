import { and, asc, desc, eq, isNull, sql } from 'drizzle-orm';
import type { LocalizedText } from '#lib/i18n/localized.ts';
import { roleCan } from '../../auth/permissions';
import type { LimitDb } from '../../auth/rate-limit';
import { schoolTaxRateVersions } from '../../db/schema/school-payouts';
import { writeAudit } from '../audit';
import { isUuid, type Actor } from '../users/target';
import { isYmd } from './yerevan-period';

/* 11.13: named tax rates with date versions; empty seed. */

export type TaxRateInput = {
	code: string;
	name: LocalizedText;
	rateBps: number;
	validFrom: string;
};

export type TaxRateResult =
	{ ok: true; id: string } | { ok: false; reason: 'forbidden' | 'invalid' | 'overlap' };

const codeOk = (code: string) => /^[a-z][a-z0-9_]{0,31}$/.test(code);

const canManage = (actor: Actor) => roleCan(actor.role, 'school.manage');

export async function listTaxRateCodes(db: LimitDb) {
	const rows = await db
		.select({
			code: schoolTaxRateVersions.code,
			name: schoolTaxRateVersions.name,
			rateBps: schoolTaxRateVersions.rateBps,
			validFrom: schoolTaxRateVersions.validFrom,
			validTo: schoolTaxRateVersions.validTo
		})
		.from(schoolTaxRateVersions)
		.orderBy(asc(schoolTaxRateVersions.code), desc(schoolTaxRateVersions.validFrom));
	return rows.map((r) => ({
		...r,
		name: r.name as LocalizedText
	}));
}

/** Active tax versions on `onDate` (YYYY-MM-DD): one row per code. */
export async function taxesOnDate(db: LimitDb, onDate: string) {
	return db
		.select({
			code: schoolTaxRateVersions.code,
			name: schoolTaxRateVersions.name,
			rateBps: schoolTaxRateVersions.rateBps,
			validFrom: schoolTaxRateVersions.validFrom
		})
		.from(schoolTaxRateVersions)
		.where(
			and(
				sql`${schoolTaxRateVersions.validFrom} <= ${onDate}`,
				sql`(${schoolTaxRateVersions.validTo} IS NULL OR ${schoolTaxRateVersions.validTo} > ${onDate})`
			)
		);
}

export async function addTaxRateVersion(
	db: LimitDb,
	actor: Actor,
	input: TaxRateInput,
	deps: { ip: string | null }
): Promise<TaxRateResult> {
	if (!canManage(actor) || !isUuid(actor.id)) return { ok: false, reason: 'forbidden' };
	if (!codeOk(input.code) || !isYmd(input.validFrom)) return { ok: false, reason: 'invalid' };
	if (!Number.isInteger(input.rateBps) || input.rateBps < 0 || input.rateBps > 10_000) {
		return { ok: false, reason: 'invalid' };
	}
	if (!input.name.en?.trim()) return { ok: false, reason: 'invalid' };

	return db.transaction(async (tx): Promise<TaxRateResult> => {
		const [open] = await tx
			.select()
			.from(schoolTaxRateVersions)
			.where(and(eq(schoolTaxRateVersions.code, input.code), isNull(schoolTaxRateVersions.validTo)))
			.for('update');
		if (open) {
			if (input.validFrom <= open.validFrom) return { ok: false, reason: 'overlap' };
			await tx
				.update(schoolTaxRateVersions)
				.set({ validTo: input.validFrom })
				.where(eq(schoolTaxRateVersions.id, open.id));
		}
		const [row] = await tx
			.insert(schoolTaxRateVersions)
			.values({
				code: input.code,
				name: input.name,
				rateBps: input.rateBps,
				validFrom: input.validFrom,
				createdBy: actor.id
			})
			.returning({ id: schoolTaxRateVersions.id });
		await writeAudit(tx, {
			actorId: actor.id,
			action: 'school_tax_rate.add',
			entityType: 'school_tax_rate_version',
			entityId: row.id,
			after: {
				code: input.code,
				rateBps: input.rateBps,
				validFrom: input.validFrom
			},
			ip: deps.ip
		});
		return { ok: true, id: row.id };
	});
}
