import { eq, inArray } from 'drizzle-orm';
import { roleCan } from '../../auth/permissions';
import { consume, limits, type LimitDb } from '../../auth/rate-limit';
import { rateLimit } from '../../db/schema/auth';
import type { Mail } from '../../mail/resend';
import { users } from '../../db/schema/users';
import { writeAudit } from '../audit';
import { isUuid, type Actor } from '../users/target';
import {
	FUNNEL_SEGMENTS,
	funnelSegmentUserIds,
	parseFunnelSegment,
	type FunnelSegment
} from './funnel';

/* 11.15e: HTML marketing blast to a funnel segment (not transactional mail.*). */

export type MarketingInput = {
	segment: string;
	subject: string;
	html: string;
	text: string;
	dryRun: boolean;
};

export type MarketingFail = 'forbidden' | 'invalid' | 'limited' | 'empty' | 'need_preview';
export type MarketingOk = {
	ok: true;
	count: number;
	sent: number;
	emails?: string[];
	more?: number;
};
export type MarketingResult = MarketingOk | { ok: false; reason: MarketingFail };

const SUBJECT_MAX = 200;
const HTML_MAX = 50_000;
const TEXT_MAX = 20_000;
const EMAIL_SAMPLE = 50;
const PREVIEW_TTL_MS = 15 * 60_000;

export function sanitizeMarketingHtml(raw: string): string {
	return raw
		.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
		.replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '');
}

function previewKey(actorId: string, segment: FunnelSegment) {
	return `marketing:preview:${actorId}:${segment}`;
}

async function stampPreview(
	db: LimitDb,
	actorId: string,
	segment: FunnelSegment,
	count: number,
	now: Date
) {
	const key = previewKey(actorId, segment);
	const ts = now.getTime();
	await db
		.insert(rateLimit)
		.values({ key, count, lastRequest: ts })
		.onConflictDoUpdate({
			target: rateLimit.key,
			set: { count, lastRequest: ts }
		});
}

/** Returns stamped recipient count if preview is fresh; clears the stamp. */
async function takePreviewStamp(
	db: LimitDb,
	actorId: string,
	segment: FunnelSegment,
	now: Date
): Promise<number | null> {
	const key = previewKey(actorId, segment);
	const [row] = await db
		.select({ count: rateLimit.count, lastRequest: rateLimit.lastRequest })
		.from(rateLimit)
		.where(eq(rateLimit.key, key))
		.limit(1);
	if (!row) return null;
	if (row.lastRequest <= now.getTime() - PREVIEW_TTL_MS) return null;
	await db.delete(rateLimit).where(eq(rateLimit.key, key));
	return row.count;
}

export async function sendSchoolMarketing(
	db: LimitDb,
	actor: Actor,
	input: MarketingInput,
	deps: { ip: string | null; send: (mail: Mail) => Promise<void>; now?: Date }
): Promise<MarketingResult> {
	if (!roleCan(actor.role, 'school.manage') || !isUuid(actor.id)) {
		return { ok: false, reason: 'forbidden' };
	}
	const segment = parseFunnelSegment(input.segment);
	if (!segment) return { ok: false, reason: 'invalid' };
	const subject = input.subject.trim();
	const text = input.text.trim();
	const html = sanitizeMarketingHtml(input.html.trim());
	if (!subject || subject.length > SUBJECT_MAX) return { ok: false, reason: 'invalid' };
	if (!html || html.length > HTML_MAX || text.length > TEXT_MAX) {
		return { ok: false, reason: 'invalid' };
	}

	const now = deps.now ?? new Date();
	const ids = await funnelSegmentUserIds(db, segment, now);
	if (ids.length === 0) return { ok: false, reason: 'empty' };

	if (input.dryRun) {
		const recipients = await db
			.select({ email: users.email })
			.from(users)
			.where(inArray(users.id, ids));
		const emails = recipients.map((r) => r.email).slice(0, EMAIL_SAMPLE);
		await stampPreview(db, actor.id, segment, ids.length, now);
		return {
			ok: true,
			count: ids.length,
			sent: 0,
			emails,
			more: Math.max(0, ids.length - emails.length)
		};
	}

	const stamped = await takePreviewStamp(db, actor.id, segment, now);
	if (stamped === null || stamped !== ids.length) {
		return { ok: false, reason: 'need_preview' };
	}

	if (!(await consume(db, `marketing:admin:${actor.id}`, limits.marketingBlastPerAdmin))) {
		return { ok: false, reason: 'limited' };
	}

	const recipients = await db
		.select({ id: users.id, email: users.email })
		.from(users)
		.where(inArray(users.id, ids));

	let sent = 0;
	for (const r of recipients) {
		await deps.send({ to: r.email, subject, text, html });
		sent += 1;
	}

	await writeAudit(db, {
		actorId: actor.id,
		action: 'school_marketing.send',
		entityType: 'school_funnel',
		/* Segment is not a UUID; keep it in after only. */
		after: { segment, subject, count: ids.length, sent },
		ip: deps.ip
	});

	return { ok: true, count: ids.length, sent };
}

export { FUNNEL_SEGMENTS };
export type { FunnelSegment };
