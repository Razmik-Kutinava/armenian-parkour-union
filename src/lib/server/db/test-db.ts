import { existsSync } from 'node:fs';
import { and, asc, eq, ne } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import type { LimitDb } from '../auth/rate-limit';
import type { UserRole } from '../auth/session';
import { users } from './schema/users';

/* Test support only: database tests run in a transaction that is always rolled back. */

if (!process.env.DATABASE_URL && existsSync('.env')) process.loadEnvFile('.env');
export const testDbUrl = process.env.DATABASE_URL;

class Rollback extends Error {}

export function testDb() {
	const client = postgres(testDbUrl ?? '', { max: 1, onnotice: () => {} });
	const db = drizzle(client);
	async function inRollback(fn: (tx: LimitDb) => Promise<void>) {
		await db
			.transaction(async (tx) => {
				await fn(tx);
				throw new Rollback();
			})
			.catch((e) => {
				if (!(e instanceof Rollback)) throw e;
			});
	}
	return { inRollback, close: () => client.end() };
}

type NewTestUser = Partial<typeof users.$inferInsert> & { role?: UserRole };

/** Unique AM-style test phone from UUID tag (11.15a schoolReady needs phone). */
export function testPhone(tag: string): string {
	const n = Number(BigInt(`0x${tag.replace(/-/g, '').slice(0, 10)}`) % 10_000_000n);
	return `+3749${n.toString().padStart(7, '0')}`;
}

/** A user with a unique email; the tag goes into the last name so searches can find only it. */
export async function insertUser(tx: LimitDb, values: NewTestUser = {}) {
	const tag = crypto.randomUUID();
	const [row] = await tx
		.insert(users)
		.values({
			email: `t-${tag}@example.com`,
			name: `Test ${tag}`,
			firstName: 'Test',
			lastName: tag,
			birthDate: '1990-01-01',
			locale: 'en',
			phone: testPhone(tag),
			...values
		})
		.returning({ id: users.id, email: users.email, lastName: users.lastName });
	return { ...row, tag };
}

/** Leaves `keep` as the only active admin inside the rolled-back transaction. */
export async function onlyAdmin(tx: LimitDb, keepId: string) {
	const others = and(eq(users.role, 'admin'), ne(users.id, keepId));
	// the update's own lock, taken in id order first: parallel test files wait instead of deadlocking
	await tx
		.select({ id: users.id })
		.from(users)
		.where(others)
		.orderBy(asc(users.id))
		.for('no key update');
	await tx.update(users).set({ role: 'member' }).where(others);
}
