import { createHmac, timingSafeEqual } from 'node:crypto';
import { qrSvg, type QrSvg } from '../certificates/qr-svg';

/* docs/10 § 8.2: dynamic pupil QR — HMAC token, no DB row; scan in 11.6. */

export type IssueQrOpts = { secret: string; ttlSeconds: number; now?: Date };
export type VerifyQrOpts = { secret: string; now?: Date };
export type VerifyQr = { ok: true; userId: string } | { ok: false; reason: 'invalid' | 'expired' };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function sign(payload: string, secret: string) {
	return createHmac('sha256', secret).update(payload).digest('base64url');
}

/** Opaque token for the pupil QR; payload is `userId.expMs`. */
export function issuePupilQr(userId: string, opts: IssueQrOpts) {
	const now = opts.now ?? new Date();
	const exp = now.getTime() + Math.max(1, opts.ttlSeconds) * 1000;
	const payload = `${userId}.${exp}`;
	const token = `${payload}.${sign(payload, opts.secret)}`;
	return { token, expiresAt: new Date(exp), svg: qrSvg(token) satisfies QrSvg };
}

export function verifyPupilQr(token: string, opts: VerifyQrOpts): VerifyQr {
	const now = opts.now ?? new Date();
	const parts = token.split('.');
	if (parts.length !== 3) return { ok: false, reason: 'invalid' };
	const [userId, expRaw, sig] = parts;
	if (!UUID.test(userId) || !/^\d+$/.test(expRaw) || !sig) return { ok: false, reason: 'invalid' };
	const payload = `${userId}.${expRaw}`;
	const expected = sign(payload, opts.secret);
	try {
		const a = Buffer.from(sig);
		const b = Buffer.from(expected);
		if (a.length !== b.length || !timingSafeEqual(a, b)) return { ok: false, reason: 'invalid' };
	} catch {
		return { ok: false, reason: 'invalid' };
	}
	if (Number(expRaw) <= now.getTime()) return { ok: false, reason: 'expired' };
	return { ok: true, userId };
}
