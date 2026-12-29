import type { Sql } from 'postgres';

const TRANSIENT_CODES = new Set(['57P01', '57P02', '57P03', '08000', '08001', '08003', '08006']);
const TRANSIENT_TEXT =
	/server shutting down|CONNECTION_CLOSED|ECONNRESET|ECONNREFUSED|CONNECT_TIMEOUT|connection terminated|socket hang up/i;

const DEFAULT_DELAYS = [80, 240, 720];

function chain(error: unknown): unknown[] {
	const out: unknown[] = [];
	let current = error;
	for (let i = 0; i < 6 && current; i++) {
		out.push(current);
		current = current instanceof Error ? current.cause : undefined;
	}
	return out;
}

export function isTransientDbError(error: unknown) {
	return chain(error).some((item) => {
		if (!item || typeof item !== 'object') return TRANSIENT_TEXT.test(String(item));
		const code = 'code' in item ? String(item.code) : '';
		const message = item instanceof Error ? item.message : String(item);
		return TRANSIENT_CODES.has(code) || TRANSIENT_TEXT.test(message);
	});
}

export function isReadQuery(query: string) {
	return /^\s*(with|select|show|values)\b/i.test(query);
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function withDbRetry<T>(run: () => PromiseLike<T>, delays: number[]): Promise<T> {
	let last: unknown;
	for (let attempt = 0; attempt <= delays.length; attempt++) {
		try {
			return await run();
		} catch (error) {
			last = error;
			if (!isTransientDbError(error) || attempt === delays.length) throw error;
			await sleep(delays[attempt] ?? 0);
		}
	}
	throw last;
}

/** Repeat a dropped SELECT: Neon suspend and Fly wake close idle sockets. Writes stay once. */
export function withReadRetry<T extends { unsafe: Sql['unsafe'] }>(
	client: T,
	delays = DEFAULT_DELAYS
): T {
	const unsafe = client.unsafe.bind(client);
	client.unsafe = ((query: string, params?: never, options?: never) => {
		const start = () => unsafe(query, params, options);
		if (!isReadQuery(query)) return start();
		const retrying = () => withDbRetry(() => Promise.resolve(start()), delays);
		return {
			then: (resolve, reject) => retrying().then(resolve, reject),
			catch: (reject) => retrying().catch(reject),
			finally: (fn) => retrying().finally(fn),
			values: () => withDbRetry(() => Promise.resolve(start().values()), delays)
		} as ReturnType<Sql['unsafe']>;
	}) as Sql['unsafe'];
	return client;
}
