import type { LimitDb } from '../auth/rate-limit';
import { siteSettings } from '../db/schema/service';

/*
 * docs/02 section 10 keys plus site_name (decisions.md, 1.10b). Empty blocks stay hidden on the
 * site until the owner fills them in the admin panel. The fee amount is "to be set" (docs/03
 * section 16): 0 until the owner sets it before stage 3.
 */
export const SEED_SETTINGS = {
	site_name: {
		en: 'Armenian Parkour Federation',
		hy: 'Հայաստանի պարկուրի ֆեդերացիա',
		ru: 'Федерация паркура Армении'
	},
	contacts: {},
	socials: {},
	footer: {},
	requisites: {},
	feature_flags: {},
	/** docs/03 section 11: active hero blocks at most (decisions.md 2026-10-08, 2.6). */
	hero_max_active: 5,
	membership_fee: { amount_minor: 0, currency: 'AMD', period_months: 12 },
	/** How long a fee or donation payment waits at the provider (decisions.md 2026-10-19, 3.6). */
	payment_wait_minutes: 30,
	/** Donation range in minor units (decisions.md 2026-10-19, 3.7). */
	donation_limits: { currency: 'AMD', min_minor: 1000, max_minor: 1_000_000 },
	/** Event seat hold, time to pay after the waitlist, cancel deadline (docs/03 section 16, 5.3). */
	event_registration: { hold_minutes: 30, offer_hours: 48, cancel_hours: 0 },
	/** Wait before a retake, minimum time on a level before its exam; 0 — no limit (docs/03 section 16, 6.2). */
	exams: { retake_days: 0, min_days_on_level: 0 },
	/** Coach and judge certificates valid by default (docs/03 section 4.6, 16; 6.3); Russian in the
	 * PDF (docs/08 section 10; 6.4); letters before the end, in days (questions.md stage 6, 6.9);
	 * who signs the PDF (questions.md stage 6; in Latin script only "Razmik Giurdzian", docs/00). */
	certificates: {
		staff_valid_months: 36,
		pdf_russian: true,
		staff_remind_days: [30, 7],
		signer: {
			name: { hy: 'Ռազմիկ Գյուրջյան', en: 'Razmik Giurdzian', ru: 'Размик Гюрджян' },
			title: {
				hy: 'ֆեդերացիայի ղեկավար',
				en: 'Head of the Federation',
				ru: 'руководитель федерации'
			}
		}
	},
	/** "Suspicious" in the points ledger (docs/03 section 6.4, decisions.md 2026-10-21). */
	points_suspicious: { manual: true, min_amount: 100, burst_count: 5, burst_hours: 24 },
	/** Volunteer card cashier invite and decline streak (docs/03 section 19, stage 10). */
	volunteer: { decline_threshold: 3, cashier_invite_hours: 72 },
	/** School slot horizon, open_free default capacity, QR TTL (docs/10 § 7.3; todo 11.2). */
	school: {
		slot_horizon_days: 14,
		open_free_default_capacity: null,
		qr_ttl_seconds: 60,
		weather_extend_days: 3
	}
};

/** Adds missing keys only: values changed in the admin panel are never overwritten. */
export async function seedSettings(db: LimitDb): Promise<string[]> {
	const rows = await db
		.insert(siteSettings)
		.values(Object.entries(SEED_SETTINGS).map(([key, value]) => ({ key, value })))
		.onConflictDoNothing({ target: siteSettings.key })
		.returning({ key: siteSettings.key });
	return rows.map((r) => r.key);
}
