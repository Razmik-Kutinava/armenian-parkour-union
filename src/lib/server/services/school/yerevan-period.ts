/* Period bounds as Asia/Yerevan calendar days (fixed UTC+4, no DST). */

const ymd = /^\d{4}-\d{2}-\d{2}$/;

export function isYmd(value: string): boolean {
	if (!ymd.test(value)) return false;
	const [y, m, d] = value.split('-').map(Number);
	const dt = new Date(Date.UTC(y!, m! - 1, d!));
	return dt.getUTCFullYear() === y && dt.getUTCMonth() === m! - 1 && dt.getUTCDate() === d;
}

/** Instant of 00:00 Yerevan on `ymd` (inclusive lower bound). */
export function yerevanStart(ymd: string): Date {
	return new Date(`${ymd}T00:00:00+04:00`);
}

/** Exclusive upper bound: start of the day after `ymd` in Yerevan. */
export function yerevanEndExclusive(ymd: string): Date {
	const start = yerevanStart(ymd);
	return new Date(start.getTime() + 86_400_000);
}
