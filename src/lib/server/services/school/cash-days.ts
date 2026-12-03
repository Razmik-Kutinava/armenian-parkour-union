/* docs/10 § 9.2 / 11.10: deposit due = +N Mon–Fri in Asia/Yerevan (no holiday calendar). */

const TZ = 'Asia/Yerevan';

/** Weekday in Yerevan: 0 = Sun … 6 = Sat (Date.getDay style). */
export function yerevanWeekday(at: Date): number {
	const label = new Intl.DateTimeFormat('en-US', { timeZone: TZ, weekday: 'short' }).format(at);
	const map: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
	return map[label] ?? at.getUTCDay();
}

/** Add `count` Yerevan weekdays after `from` (Sat/Sun skipped). */
export function addBusinessDays(from: Date, count: number): Date {
	if (count <= 0) return new Date(from.getTime());
	let left = count;
	let cursor = new Date(from.getTime());
	while (left > 0) {
		cursor = new Date(cursor.getTime() + 86_400_000);
		const day = yerevanWeekday(cursor);
		if (day !== 0 && day !== 6) left -= 1;
	}
	return cursor;
}
