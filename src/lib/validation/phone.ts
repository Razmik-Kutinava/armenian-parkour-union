/* docs/10 § 6.1 / 11.15a: store users.phone as E.164 with leading +. */

const E164 = /^\+[1-9]\d{7,14}$/;

/** Strip separators; bare AM local → +374…; invalid → null. */
export function normalizePhone(raw: string, defaultCountry = 'AM'): string | null {
	const trimmed = raw.trim();
	if (!trimmed) return null;
	const compact = trimmed.replace(/[^\d+]/g, '');
	const digits = compact.replace(/\D/g, '');
	if (!digits) return null;

	let e164: string;
	if (compact.startsWith('+')) {
		e164 = `+${digits}`;
	} else if (digits.startsWith('374')) {
		e164 = `+${digits}`;
	} else if (defaultCountry === 'AM') {
		const local = digits.startsWith('0') ? digits.slice(1) : digits;
		e164 = `+374${local}`;
	} else {
		return null;
	}

	return E164.test(e164) ? e164 : null;
}
