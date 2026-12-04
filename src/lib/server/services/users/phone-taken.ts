import { and, eq, isNull, ne } from 'drizzle-orm';
import type { LimitDb } from '../../auth/rate-limit';
import { users } from '../../db/schema/users';

/* docs/02 § 1 / 11.15a: one live phone per account. */

export async function isPhoneTaken(
	db: LimitDb,
	phone: string,
	exceptUserId?: string
): Promise<boolean> {
	const [row] = await db
		.select({ id: users.id })
		.from(users)
		.where(
			and(
				eq(users.phone, phone),
				isNull(users.deletedAt),
				exceptUserId ? ne(users.id, exceptUserId) : undefined
			)
		)
		.limit(1);
	return Boolean(row);
}
