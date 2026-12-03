import { describe, expect, it } from 'vitest';
import { addBusinessDays, yerevanWeekday } from './cash-days';

/* 11.10: due = +2 Mon–Fri Asia/Yerevan after pupil confirm. */

describe('school: cash business days', () => {
	it('skips Saturday and Sunday when adding two weekdays', () => {
		// Thursday 2026-12-03 12:00 Yerevan = 08:00Z
		const thu = new Date('2026-12-03T08:00:00Z');
		expect(yerevanWeekday(thu)).toBe(4);
		const due = addBusinessDays(thu, 2);
		// Fri + Mon → Monday 2026-12-07 08:00Z
		expect(due.toISOString()).toBe('2026-12-07T08:00:00.000Z');
		expect(yerevanWeekday(due)).toBe(1);
	});

	it('from Friday lands on Tuesday', () => {
		const fri = new Date('2026-12-04T08:00:00Z');
		expect(yerevanWeekday(fri)).toBe(5);
		const due = addBusinessDays(fri, 2);
		expect(due.toISOString()).toBe('2026-12-08T08:00:00.000Z');
		expect(yerevanWeekday(due)).toBe(2);
	});
});
