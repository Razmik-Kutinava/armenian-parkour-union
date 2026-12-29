import { describe, expect, it, vi } from 'vitest';
import type { Sql } from 'postgres';
import { isReadQuery, isTransientDbError, withReadRetry } from './retry.ts';

const fakeClient = (unsafe: ReturnType<typeof vi.fn>) => ({
	unsafe: unsafe as unknown as Sql['unsafe']
});

const shuttingDown = () =>
	Object.assign(new Error('Failed query: select 1\nparams: secret-token'), {
		cause: Object.assign(new Error('server shutting down'), { code: '57P01' })
	});

describe('isTransientDbError', () => {
	it('sees Neon shutdown and a closed pooler socket, not a unique violation', () => {
		expect(isTransientDbError(shuttingDown())).toBe(true);
		expect(isTransientDbError(new Error('write CONNECTION_CLOSED ep-example.neon.tech:5432'))).toBe(
			true
		);
		expect(isTransientDbError(Object.assign(new Error('duplicate'), { code: '23505' }))).toBe(
			false
		);
	});
});

describe('isReadQuery', () => {
	it('retries reads and leaves writes alone', () => {
		expect(isReadQuery('select "id" from "session" where "token" = $1')).toBe(true);
		expect(isReadQuery('  WITH x AS (select 1) select * from x')).toBe(true);
		expect(isReadQuery('insert into "payments" ("id") values ($1)')).toBe(false);
		expect(isReadQuery('update "session" set "updated_at" = $1')).toBe(false);
	});
});

describe('withReadRetry', () => {
	it('repeats a failed SELECT and returns the second result', async () => {
		const unsafe = vi
			.fn()
			.mockRejectedValueOnce(shuttingDown())
			.mockResolvedValueOnce([{ id: 1 }]);
		const client = fakeClient(unsafe);
		withReadRetry(client, [0]);

		await expect(client.unsafe('select 1', [])).resolves.toEqual([{ id: 1 }]);
		expect(unsafe).toHaveBeenCalledTimes(2);
	});

	it('does not repeat INSERT after a dropped connection', async () => {
		const unsafe = vi.fn().mockRejectedValue(shuttingDown());
		const client = fakeClient(unsafe);
		withReadRetry(client, [0]);

		await expect(client.unsafe('insert into t values (1)', [])).rejects.toThrow(/Failed query/);
		expect(unsafe).toHaveBeenCalledTimes(1);
	});
});
