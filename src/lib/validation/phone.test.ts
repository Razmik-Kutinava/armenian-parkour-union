import { describe, expect, it } from 'vitest';
import { normalizePhone } from './phone';

/* docs/10 § 6.1 / 11.15a: E.164 with +; AM local → +374. */

describe('normalizePhone', () => {
	it('keeps E.164 and strips separators', () => {
		expect(normalizePhone('+374 91 123456')).toBe('+37491123456');
		expect(normalizePhone('+374(91)123-456')).toBe('+37491123456');
		expect(normalizePhone('+37491123456')).toBe('+37491123456');
	});

	it('prefixes AM local numbers with +374', () => {
		expect(normalizePhone('091123456')).toBe('+37491123456');
		expect(normalizePhone('91123456')).toBe('+37491123456');
		expect(normalizePhone('37491123456')).toBe('+37491123456');
	});

	it('rejects empty or garbage', () => {
		expect(normalizePhone('')).toBeNull();
		expect(normalizePhone('   ')).toBeNull();
		expect(normalizePhone('call me')).toBeNull();
		expect(normalizePhone('+123')).toBeNull();
	});
});
