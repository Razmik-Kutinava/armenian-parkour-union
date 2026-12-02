import { existsSync } from 'node:fs';
import postgres from 'postgres';
import { afterAll, describe, expect, it } from 'vitest';

if (!process.env.DATABASE_URL && existsSync('.env')) process.loadEnvFile('.env');
const url = process.env.DATABASE_URL;

class Rollback extends Error {}

/* docs/10 § 5–10, 14; docs/02 § 13 (after 11.1). Every test rolls back. */
describe.skipIf(!url)('school schema (migration 0020)', () => {
	const sql = postgres(url ?? '', { max: 1, onnotice: () => {} });
	afterAll(() => sql.end());

	async function inRollback(fn: (tx: postgres.TransactionSql) => Promise<void>) {
		await sql
			.begin(async (tx) => {
				await fn(tx);
				throw new Rollback();
			})
			.catch((e) => {
				if (!(e instanceof Rollback)) throw e;
			});
	}

	async function expectCode(
		tx: postgres.TransactionSql,
		code: string,
		query: () => Promise<unknown>
	) {
		const error = await tx.savepoint(() => query()).catch((e: unknown) => e);
		expect((error as postgres.PostgresError).code).toBe(code);
		return error as postgres.PostgresError;
	}

	const uid = () => crypto.randomUUID();
	const insert = (tx: postgres.TransactionSql, table: string, values: Record<string, unknown>) =>
		tx`insert into ${tx(table)} ${tx(values)} returning *`.then((r) => r[0]);
	const newUser = (tx: postgres.TransactionSql) =>
		insert(tx, 'users', { email: `t-${uid()}@example.com`, name: 'Test' });

	const place = (tx: postgres.TransactionSql, values: Record<string, unknown> = {}) =>
		insert(tx, 'training_places', {
			title: tx.json({ en: 'Hall A' }),
			address: 'Yerevan',
			...values
		});
	const product = (tx: postgres.TransactionSql, values: Record<string, unknown> = {}) =>
		insert(tx, 'school_products', {
			code: `p-${uid().slice(0, 8)}`,
			kind: 'package',
			title: tx.json({ en: '6 sessions' }),
			sessions_count: 6,
			duration_days: 30,
			amount_minor: 15000,
			currency: 'AMD',
			...values
		});
	const group = (
		tx: postgres.TransactionSql,
		trainerId: string,
		values: Record<string, unknown> = {}
	) =>
		insert(tx, 'school_groups', {
			title: tx.json({ en: 'Kids' }),
			trainer_user_id: trainerId,
			...values
		});
	const template = (
		tx: postgres.TransactionSql,
		g: string,
		p: string,
		trainerId: string,
		values: Record<string, unknown> = {}
	) =>
		insert(tx, 'school_slot_templates', {
			group_id: g,
			place_id: p,
			trainer_user_id: trainerId,
			weekday: 1,
			start_time: '18:00',
			duration_minutes: 90,
			kind: 'regular',
			...values
		});
	const slot = (
		tx: postgres.TransactionSql,
		g: string,
		p: string,
		trainerId: string,
		values: Record<string, unknown> = {}
	) =>
		insert(tx, 'school_slots', {
			group_id: g,
			place_id: p,
			trainer_user_id: trainerId,
			starts_at: new Date('2026-12-10T14:00:00Z'),
			ends_at: new Date('2026-12-10T15:30:00Z'),
			kind: 'regular',
			...values
		});
	const pkg = (
		tx: postgres.TransactionSql,
		userId: string,
		productId: string,
		values: Record<string, unknown> = {}
	) =>
		insert(tx, 'school_packages', {
			user_id: userId,
			product_id: productId,
			product_code: 'package_6',
			product_kind: 'package',
			product_title: tx.json({ en: '6 sessions' }),
			sessions_count: 6,
			duration_days: 30,
			amount_minor: 15000,
			currency: 'AMD',
			status: 'pending',
			remaining_sessions: 6,
			...values
		});
	const payment = (
		tx: postgres.TransactionSql,
		userId: string,
		values: Record<string, unknown> = {}
	) =>
		insert(tx, 'payments', {
			user_id: userId,
			kind: 'school_package',
			amount_minor: 15000,
			currency: 'AMD',
			provider: 'manual',
			...values
		});
	const ledger = (
		tx: postgres.TransactionSql,
		userId: string,
		values: Record<string, unknown> = {}
	) =>
		insert(tx, 'school_ledger', {
			user_id: userId,
			entry_type: 'package_purchase',
			delta_sessions: 0,
			...values
		});

	it('places and products: drafts by default; product code unique; money and sessions checked', async () => {
		await inRollback(async (tx) => {
			const row = await place(tx);
			expect(row).toMatchObject({ status: 'draft', sort_order: 0, address: 'Yerevan' });
			for (const key of ['created_at', 'updated_at']) expect(row[key]).toBeInstanceOf(Date);
			await expectCode(tx, '23502', () => place(tx, { title: null }));

			const prod = await product(tx, { code: 'package_6' });
			expect(prod).toMatchObject({
				kind: 'package',
				sessions_count: 6,
				duration_days: 30,
				amount_minor: 15000,
				currency: 'AMD',
				status: 'draft',
				sort_order: 0
			});
			await expectCode(tx, '23505', () => product(tx, { code: 'package_6' }));
			await product(tx, {
				kind: 'single',
				sessions_count: 1,
				duration_days: null,
				amount_minor: 3000
			});
			await expectCode(tx, '23514', () => product(tx, { sessions_count: 0 }));
			await expectCode(tx, '23514', () => product(tx, { amount_minor: 0 }));
			await expectCode(tx, '23514', () => product(tx, { duration_days: 0 }));
			await expectCode(tx, '22P02', () => product(tx, { kind: 'unlimited' }));
			await expectCode(tx, '22P02', () => place(tx, { status: 'hidden' }));
		});
	});

	it('groups need a trainer; templates check weekday and duration; slots end after start', async () => {
		await inRollback(async (tx) => {
			const [trainer, p] = [await newUser(tx), await place(tx)];
			const g = await group(tx, trainer.id, { default_place_id: p.id });
			expect(g).toMatchObject({
				trainer_user_id: trainer.id,
				default_place_id: p.id,
				status: 'draft'
			});
			await expectCode(tx, '23502', () => group(tx, trainer.id, { trainer_user_id: null }));
			await expectCode(tx, '23503', () => group(tx, uid()));

			const tmpl = await template(tx, g.id, p.id, trainer.id, { capacity: 12 });
			expect(tmpl).toMatchObject({
				weekday: 1,
				kind: 'regular',
				capacity: 12,
				status: 'draft',
				duration_minutes: 90
			});
			await template(tx, g.id, p.id, trainer.id, { kind: 'open_free', capacity: null });
			for (const values of [
				{ weekday: -1 },
				{ weekday: 7 },
				{ duration_minutes: 0 },
				{ capacity: 0 }
			]) {
				await expectCode(tx, '23514', () => template(tx, g.id, p.id, trainer.id, values));
			}

			const s = await slot(tx, g.id, p.id, trainer.id, { template_id: tmpl.id });
			expect(s.template_id).toBe(tmpl.id);
			expect(s.cancelled_at).toBeNull();
			await expectCode(tx, '23514', () =>
				slot(tx, g.id, p.id, trainer.id, {
					starts_at: new Date('2026-12-10T16:00:00Z'),
					ends_at: new Date('2026-12-10T15:00:00Z')
				})
			);
		});
	});

	it('one live attend-intent per user+slot; one pending|active package; one trial per user', async () => {
		await inRollback(async (tx) => {
			const [u, trainer] = [await newUser(tx), await newUser(tx)];
			const p = await place(tx);
			const g = await group(tx, trainer.id);
			const s = await slot(tx, g.id, p.id, trainer.id);
			const intent = await insert(tx, 'school_attend_intents', { user_id: u.id, slot_id: s.id });
			expect(intent.cancelled_at).toBeNull();
			await expectCode(tx, '23505', () =>
				insert(tx, 'school_attend_intents', { user_id: u.id, slot_id: s.id })
			);
			await insert(tx, 'school_attend_intents', {
				user_id: u.id,
				slot_id: s.id,
				cancelled_at: new Date()
			});

			const prod = await product(tx);
			const row = await pkg(tx, u.id, prod.id);
			expect(row).toMatchObject({ status: 'pending', remaining_sessions: 6, payment_id: null });
			await expectCode(tx, '23505', () => pkg(tx, u.id, prod.id, { status: 'active' }));
			await pkg(tx, u.id, prod.id, { status: 'cancelled', remaining_sessions: 0 });
			await expectCode(tx, '23514', () => pkg(tx, u.id, prod.id, { remaining_sessions: -1 }));

			const trial = await insert(tx, 'school_trials', {
				user_id: u.id,
				issued_at: new Date(),
				expires_at: new Date('2027-01-01T00:00:00Z')
			});
			expect(trial.consumed_at).toBeNull();
			await expectCode(tx, '23505', () =>
				insert(tx, 'school_trials', {
					user_id: u.id,
					issued_at: new Date(),
					expires_at: new Date('2027-02-01T00:00:00Z')
				})
			);
			await expectCode(tx, '23514', async () =>
				insert(tx, 'school_trials', {
					user_id: (await newUser(tx)).id,
					issued_at: new Date('2027-01-02T00:00:00Z'),
					expires_at: new Date('2027-01-01T00:00:00Z')
				})
			);
		});
	});

	it('payment_kind school_package works; ledger is append-only; reversal once; guardian token unique', async () => {
		await inRollback(async (tx) => {
			const u = await newUser(tx);
			const pay = await payment(tx, u.id);
			expect(pay.kind).toBe('school_package');
			await expectCode(tx, '22P02', () => payment(tx, u.id, { kind: 'school_cash' }));

			const entry = await ledger(tx, u.id, { payment_id: pay.id });
			expect(entry).toMatchObject({
				entry_type: 'package_purchase',
				delta_sessions: 0,
				reversal_of_id: null
			});
			const errUpdate = await expectCode(
				tx,
				'23001',
				() => tx`update school_ledger set delta_sessions = 1 where id = ${entry.id}`
			);
			expect(errUpdate.message).toContain('append-only');
			const errDelete = await expectCode(
				tx,
				'23001',
				() => tx`delete from school_ledger where id = ${entry.id}`
			);
			expect(errDelete.message).toContain('append-only');

			await ledger(tx, u.id, {
				entry_type: 'reversal',
				delta_sessions: 0,
				reversal_of_id: entry.id,
				comment: 'fix'
			});
			await expectCode(tx, '23505', () =>
				ledger(tx, u.id, {
					entry_type: 'reversal',
					delta_sessions: 0,
					reversal_of_id: entry.id,
					comment: 'again'
				})
			);
			await expectCode(tx, '23514', () =>
				ledger(tx, u.id, { entry_type: 'reversal', delta_sessions: 0, comment: 'orphan' })
			);
			await expectCode(tx, '23514', () =>
				ledger(tx, u.id, {
					entry_type: 'session_scan',
					delta_sessions: -1,
					reversal_of_id: entry.id
				})
			);

			const guard = await insert(tx, 'school_guardian_confirmations', {
				user_id: u.id,
				guardian_name: 'Parent',
				guardian_email: 'parent@example.com',
				token_hash: `h-${uid()}`,
				token_expires_at: new Date('2027-01-01T00:00:00Z')
			});
			expect(guard.confirmed_at).toBeNull();
			await expectCode(tx, '23505', async () =>
				insert(tx, 'school_guardian_confirmations', {
					user_id: (await newUser(tx)).id,
					guardian_name: 'Other',
					guardian_email: 'o@example.com',
					token_hash: guard.token_hash,
					token_expires_at: new Date('2027-01-01T00:00:00Z')
				})
			);
			await expectCode(tx, '23502', async () =>
				insert(tx, 'school_guardian_confirmations', {
					user_id: (await newUser(tx)).id,
					guardian_name: 'X',
					guardian_email: null,
					token_hash: `h-${uid()}`,
					token_expires_at: new Date('2027-01-01T00:00:00Z')
				})
			);
		});
	});
});
