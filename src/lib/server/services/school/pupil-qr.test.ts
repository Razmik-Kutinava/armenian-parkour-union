import { describe, expect, it } from 'vitest';
import { issuePupilQr, verifyPupilQr } from './pupil-qr';

/* docs/10 § 8.2: dynamic pupil QR token (TTL); no static codes. */

const SECRET = 'test-school-qr-secret-32chars!!';
const userId = '11111111-1111-4111-8111-111111111111';
const now = new Date('2026-12-02T12:00:00.000Z');

describe('school: pupil QR', () => {
	it('issues signed token with TTL and verifies within window', () => {
		const issued = issuePupilQr(userId, { secret: SECRET, ttlSeconds: 60, now });
		expect(issued.expiresAt.getTime()).toBe(now.getTime() + 60_000);
		expect(issued.token.length).toBeGreaterThan(20);
		expect(issued.svg.size).toBeGreaterThan(0);
		expect(issued.svg.d.length).toBeGreaterThan(0);

		expect(verifyPupilQr(issued.token, { secret: SECRET, now })).toEqual({
			ok: true,
			userId
		});
		expect(
			verifyPupilQr(issued.token, {
				secret: SECRET,
				now: new Date(now.getTime() + 61_000)
			})
		).toEqual({ ok: false, reason: 'expired' });
		expect(verifyPupilQr(issued.token, { secret: 'wrong-secret-32-characters!!!!', now })).toEqual({
			ok: false,
			reason: 'invalid'
		});
		expect(verifyPupilQr('not-a-token', { secret: SECRET, now })).toEqual({
			ok: false,
			reason: 'invalid'
		});
	});
});
