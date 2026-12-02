import { and, asc, eq, isNull } from 'drizzle-orm';
import type { LimitDb } from '../../auth/rate-limit';
import { certificates } from '../../db/schema/certification';
import { users } from '../../db/schema/users';
import { liveCertificateOf } from '../staff/profile';

/** Users with a live trainer certificate (group/template forms). */
export async function listLiveTrainers(db: LimitDb, now = new Date()) {
	return db
		.selectDistinctOn([users.id], {
			id: users.id,
			name: users.name,
			email: users.email
		})
		.from(users)
		.innerJoin(certificates, eq(certificates.userId, users.id))
		.where(and(isNull(users.deletedAt), liveCertificateOf(users.id, 'trainer', now)))
		.orderBy(asc(users.id), asc(users.name));
}
