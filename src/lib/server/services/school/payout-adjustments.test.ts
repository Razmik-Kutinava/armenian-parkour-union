import { describe, expect, it } from 'vitest';
import { adjustmentsFromForm, parseManualAdjustments } from './payout-adjustments';

describe('school: payout manual adjustments', () => {
	it('parses valid lines and rejects bad amounts/comments', () => {
		expect(
			parseManualAdjustments([
				{ kind: 'tax', amountMinor: 100, comment: '  stamp  ' },
				{ kind: 'other', amountMinor: 1, comment: 'x' }
			])
		).toEqual([
			{ kind: 'tax', amountMinor: 100, comment: 'stamp' },
			{ kind: 'other', amountMinor: 1, comment: 'x' }
		]);
		expect(parseManualAdjustments([{ kind: 'tax', amountMinor: 0, comment: 'z' }])).toBeNull();
		expect(parseManualAdjustments([{ kind: 'tax', amountMinor: 1, comment: '' }])).toBeNull();
		expect(parseManualAdjustments(null)).toEqual([]);
	});

	it('reads parallel form fields and skips empty slots', () => {
		const form = new FormData();
		form.append('adjKind', '');
		form.append('adjAmount', '');
		form.append('adjComment', '');
		form.append('adjKind', 'withhold');
		form.append('adjAmount', '40');
		form.append('adjComment', 'cash held');
		expect(adjustmentsFromForm(form)).toEqual([
			{ kind: 'withhold', amountMinor: 40, comment: 'cash held' }
		]);
	});
});
