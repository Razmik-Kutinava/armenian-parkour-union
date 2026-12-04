/**
 * Temporary school walkthrough fixtures on DATABASE_URL (dev).
 * Prefix: apu-school-walk-* / WALK *
 *
 *   npx tsx scripts/school-manual-fixtures.ts up
 *   npx tsx scripts/school-manual-fixtures.ts down
 */
import { existsSync } from 'node:fs';
import { hashPassword } from 'better-auth/crypto';
import { and, eq, like, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { account } from '../src/lib/server/db/schema/auth';
import { certificates } from '../src/lib/server/db/schema/certification';
import { schoolGroups, schoolProducts, trainingPlaces } from '../src/lib/server/db/schema/school';
import { schoolSlots } from '../src/lib/server/db/schema/school-schedule';
import { users } from '../src/lib/server/db/schema/users';

if (!process.env.DATABASE_URL && existsSync('.env')) process.loadEnvFile('.env');
if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not set');

const TAG = 'apu-school-walk';
const PASSWORD = 'WalkTest-2026!';
const mode = process.argv[2] === 'down' ? 'down' : 'up';
const client = postgres(process.env.DATABASE_URL, { max: 1, onnotice: () => {} });
const db = drizzle(client);

async function ensureUser(email: string, name: string, role: 'admin' | 'member' = 'member') {
	const phone = `+37477${String(Date.now()).slice(-6)}`;
	const [existing] = await db.select({ id: users.id }).from(users).where(eq(users.email, email));
	const hash = await hashPassword(PASSWORD);
	if (existing) {
		await db
			.update(users)
			.set({
				name,
				role,
				status: 'active',
				deletedAt: null,
				emailVerified: true,
				birthDate: '2000-01-15',
				phone
			})
			.where(eq(users.id, existing.id));
		const [cred] = await db
			.select({ id: account.id })
			.from(account)
			.where(and(eq(account.userId, existing.id), eq(account.providerId, 'credential')));
		if (cred) await db.update(account).set({ password: hash }).where(eq(account.id, cred.id));
		else
			await db.insert(account).values({
				userId: existing.id,
				accountId: existing.id,
				providerId: 'credential',
				password: hash
			});
		return existing.id;
	}
	const [user] = await db
		.insert(users)
		.values({
			email,
			name,
			role,
			emailVerified: true,
			birthDate: '2000-01-15',
			phone,
			status: 'active'
		})
		.returning({ id: users.id });
	await db.insert(account).values({
		userId: user.id,
		accountId: user.id,
		providerId: 'credential',
		password: hash
	});
	return user.id;
}

async function up() {
	const adminId = await ensureUser(`${TAG}-admin@example.com`, 'WALK Admin', 'admin');
	const coachId = await ensureUser(`${TAG}-coach@example.com`, 'WALK Coach');
	await ensureUser(`${TAG}-pupil-a@example.com`, 'WALK Pupil A');
	await ensureUser(`${TAG}-pupil-b@example.com`, 'WALK Pupil B');

	const [liveCert] = await db
		.select({ id: certificates.id })
		.from(certificates)
		.where(
			and(
				eq(certificates.userId, coachId),
				eq(certificates.kind, 'trainer'),
				eq(certificates.status, 'active')
			)
		);
	if (!liveCert) {
		const tag = crypto.randomUUID().slice(0, 8);
		await db.insert(certificates).values({
			userId: coachId,
			kind: 'trainer',
			status: 'active',
			issuedBy: adminId,
			issuedAt: new Date(),
			expiresAt: new Date('2028-01-01T00:00:00Z'),
			number: `WALK-${tag}`,
			publicToken: `walk-${tag}`
		});
	}

	const [existingProd] = await db
		.select({ id: schoolProducts.id })
		.from(schoolProducts)
		.where(eq(schoolProducts.code, `${TAG}_single`));
	if (!existingProd) {
		await db.insert(schoolProducts).values({
			code: `${TAG}_single`,
			kind: 'single',
			title: { en: 'WALK Single', ru: 'WALK Разовое', hy: 'WALK' },
			sessionsCount: 1,
			durationDays: null,
			amountMinor: 3000,
			currency: 'AMD',
			status: 'draft',
			sortOrder: 90
		});
	} else {
		await db
			.update(schoolProducts)
			.set({ status: 'draft' })
			.where(eq(schoolProducts.id, existingProd.id));
	}

	const [place] = await db
		.insert(trainingPlaces)
		.values({ title: { en: 'WALK Hall', ru: 'WALK Зал', hy: 'WALK' }, status: 'published' })
		.returning();
	const [group] = await db
		.insert(schoolGroups)
		.values({
			title: { en: 'WALK Group', ru: 'WALK Группа', hy: 'WALK' },
			trainerUserId: coachId,
			defaultPlaceId: place.id,
			status: 'published'
		})
		.returning();

	const starts = new Date(Date.now() + 26 * 3600_000);
	starts.setMinutes(0, 0, 0);
	await db.insert(schoolSlots).values({
		groupId: group.id,
		placeId: place.id,
		trainerUserId: coachId,
		startsAt: starts,
		endsAt: new Date(starts.getTime() + 90 * 60_000),
		kind: 'regular',
		capacity: 12
	});

	console.log(
		JSON.stringify(
			{
				password: PASSWORD,
				admin: `${TAG}-admin@example.com`,
				coach: `${TAG}-coach@example.com`,
				pupilA: `${TAG}-pupil-a@example.com`,
				pupilB: `${TAG}-pupil-b@example.com`,
				placeId: place.id,
				groupId: group.id
			},
			null,
			2
		)
	);
}

async function down() {
	await db
		.update(users)
		.set({ deletedAt: new Date(), status: 'blocked' })
		.where(like(users.email, `${TAG}%`));
	await db
		.update(schoolGroups)
		.set({ status: 'archived' })
		.where(sql`${schoolGroups.title}->>'en' like 'WALK%'`);
	await db
		.update(trainingPlaces)
		.set({ status: 'archived' })
		.where(sql`${trainingPlaces.title}->>'en' like 'WALK%'`);
	await db
		.update(schoolProducts)
		.set({ status: 'archived' })
		.where(like(schoolProducts.code, `${TAG}%`));
	await db.execute(sql`
		update school_slots
		set cancelled_at = now(), cancel_reason = 'other'
		where cancelled_at is null
		  and group_id in (
		    select id from school_groups where title->>'en' like 'WALK%'
		  )
	`);
	await db.execute(sql`
		update certificates
		set status = 'revoked', revoked_at = now(), revoke_reason = 'walk cleanup'
		where kind = 'trainer'
		  and user_id in (select id from users where email like ${TAG + '%'})
		  and status = 'active'
	`);
	console.log('cleaned walk fixtures (soft)');
}

try {
	if (mode === 'down') await down();
	else await up();
} finally {
	await client.end();
}
