import { eq } from 'drizzle-orm';
import { isMinor } from '#lib/validation/auth.ts';
import type { NewUserInput, ProfileInput } from '#lib/validation/admin-users.ts';
import { normalizePhone } from '#lib/validation/phone.ts';
import type { LimitDb } from '../../auth/rate-limit';
import { users } from '../../db/schema/users';
import { writeAudit } from '../audit';
import { isPhoneTaken } from './phone-taken';
import { isUuid, type Actor } from './target';

/** Form input → columns. Parent data only for minors (docs/03 section 13); blank fields → null. */
function profileColumns(data: ProfileInput, today: Date) {
	const minor = isMinor(data.birthDate, today);
	const phone = data.phone ? (normalizePhone(data.phone) ?? data.phone) : null;
	const guardianPhone =
		minor && data.guardianPhone ? (normalizePhone(data.guardianPhone) ?? data.guardianPhone) : null;
	return {
		name: `${data.firstName} ${data.lastName}`,
		firstName: data.firstName,
		lastName: data.lastName,
		birthDate: data.birthDate,
		phone,
		city: data.city ?? null,
		guardianName: minor ? (data.guardianName ?? null) : null,
		guardianPhone: minor ? guardianPhone : null,
		guardianEmail: minor ? (data.guardianEmail ?? null) : null
	};
}
type Columns = ReturnType<typeof profileColumns>;

export type CreateResult =
	{ ok: true; id: string } | { ok: false; error: 'exists' | 'phone_taken' | 'not_admin' };

/** Manual creation (docs/05 section 6): no password; the user sets it from the mailed link. */
export async function createUser(
	db: LimitDb,
	actor: Actor,
	data: NewUserInput,
	ip: string | null,
	today = new Date()
): Promise<CreateResult> {
	if (actor.role !== 'admin') return { ok: false, error: 'not_admin' };
	return db.transaction(async (tx) => {
		const values = { email: data.email, ...profileColumns(data, today) };
		if (values.phone && (await isPhoneTaken(tx, values.phone))) {
			return { ok: false, error: 'phone_taken' } as const;
		}
		const [row] = await tx
			.insert(users)
			.values(values)
			.onConflictDoNothing({ target: users.email })
			.returning({ id: users.id });
		if (!row) return { ok: false, error: 'exists' } as const;
		await writeAudit(tx, {
			actorId: actor.id,
			action: 'user.create',
			entityType: 'user',
			entityId: row.id,
			after: values,
			ip
		});
		return { ok: true, id: row.id } as const;
	});
}

/** Saves the profile; the audit entry holds only the fields that changed. */
export async function updateProfile(
	db: LimitDb,
	actor: Actor,
	id: string,
	data: ProfileInput,
	ip: string | null,
	today = new Date()
): Promise<'ok' | 'not_found' | 'not_admin' | 'phone_taken'> {
	if (actor.role !== 'admin') return 'not_admin';
	if (!isUuid(id)) return 'not_found';
	return db.transaction(async (tx) => {
		const next = profileColumns(data, today);
		const [current] = await tx
			.select({
				name: users.name,
				firstName: users.firstName,
				lastName: users.lastName,
				birthDate: users.birthDate,
				phone: users.phone,
				city: users.city,
				guardianName: users.guardianName,
				guardianPhone: users.guardianPhone,
				guardianEmail: users.guardianEmail,
				deletedAt: users.deletedAt
			})
			.from(users)
			.where(eq(users.id, id))
			.for('update');
		if (!current || current.deletedAt) return 'not_found';
		if (next.phone && (await isPhoneTaken(tx, next.phone, id))) return 'phone_taken';
		const keys = (Object.keys(next) as (keyof Columns)[]).filter((k) => current[k] !== next[k]);
		if (keys.length === 0) return 'ok';
		await tx.update(users).set(next).where(eq(users.id, id));
		await writeAudit(tx, {
			actorId: actor.id,
			action: 'user.update',
			entityType: 'user',
			entityId: id,
			before: Object.fromEntries(keys.map((k) => [k, current[k]])),
			after: Object.fromEntries(keys.map((k) => [k, next[k]])),
			ip
		});
		return 'ok';
	});
}
