/**
 * One-shot: align published school tariffs with SEED_SCHOOL_PRODUCTS (docs/10 § 5.1).
 * Overwrites only codes single | package_6 | package_8 | package_12.
 * Requires owner `go` before running against any shared DB.
 *
 *   npx tsx scripts/sync-school-catalog.ts
 */
import { existsSync } from 'node:fs';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { syncSeedSchoolProducts } from '../src/lib/server/seed/school-products';

if (!process.env.DATABASE_URL && existsSync('.env')) process.loadEnvFile('.env');
if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not set');

const client = postgres(process.env.DATABASE_URL, { max: 1, onnotice: () => {} });
try {
	const codes = await syncSeedSchoolProducts(drizzle(client));
	console.log(`school catalog synced: ${codes.join(', ')}`);
} finally {
	await client.end();
}
