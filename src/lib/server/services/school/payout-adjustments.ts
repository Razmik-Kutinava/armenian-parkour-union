/* Manual tax / withhold / other lines on a payout draft (not a formula builder). */

export const ADJUSTMENT_KINDS = ['tax', 'withhold', 'other'] as const;
export type AdjustmentKind = (typeof ADJUSTMENT_KINDS)[number];

export type ManualAdjustment = {
	kind: AdjustmentKind;
	amountMinor: number;
	comment: string;
};

const COMMENT_MAX = 500;
const MAX_LINES = 20;

export function parseManualAdjustments(input: unknown): ManualAdjustment[] | null {
	if (input == null) return [];
	if (!Array.isArray(input)) return null;
	if (input.length > MAX_LINES) return null;
	const out: ManualAdjustment[] = [];
	for (const row of input) {
		if (!row || typeof row !== 'object') return null;
		const kind = (row as { kind?: unknown }).kind;
		const amountMinor = (row as { amountMinor?: unknown }).amountMinor;
		const comment = (row as { comment?: unknown }).comment;
		if (typeof kind !== 'string' || !ADJUSTMENT_KINDS.includes(kind as AdjustmentKind)) {
			return null;
		}
		if (typeof amountMinor !== 'number' || !Number.isInteger(amountMinor) || amountMinor <= 0) {
			return null;
		}
		if (typeof comment !== 'string') return null;
		const trimmed = comment.trim();
		if (trimmed.length < 1 || trimmed.length > COMMENT_MAX) return null;
		out.push({ kind: kind as AdjustmentKind, amountMinor, comment: trimmed });
	}
	return out;
}

/** Form: parallel adjKind / adjAmount / adjComment (empty slots skipped). */
export function adjustmentsFromForm(form: FormData): ManualAdjustment[] | null {
	const kinds = form.getAll('adjKind').map(String);
	const amounts = form.getAll('adjAmount').map(String);
	const comments = form.getAll('adjComment').map(String);
	const n = Math.max(kinds.length, amounts.length, comments.length);
	const rows: unknown[] = [];
	for (let i = 0; i < n; i++) {
		const kind = (kinds[i] ?? '').trim();
		const amountRaw = (amounts[i] ?? '').trim();
		const comment = (comments[i] ?? '').trim();
		if (!kind && !amountRaw && !comment) continue;
		const amountMinor = Number(amountRaw);
		rows.push({ kind, amountMinor, comment });
	}
	return parseManualAdjustments(rows);
}

export function sumAdjustments(rows: ManualAdjustment[]) {
	let tax = 0;
	let withhold = 0;
	let other = 0;
	for (const r of rows) {
		if (r.kind === 'tax') tax += r.amountMinor;
		else if (r.kind === 'withhold') withhold += r.amountMinor;
		else other += r.amountMinor;
	}
	return { tax, withhold, other };
}
