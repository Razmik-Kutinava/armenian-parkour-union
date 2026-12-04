import { eq } from 'drizzle-orm';
import type { LimitDb } from '../../auth/rate-limit';
import { siteSettings } from '../../db/schema/service';

/* site_settings.school — seed in 11.2 (horizon + QR TTL). */

const DEFAULTS = { slotHorizonDays: 14, qrTtlSeconds: 60, weatherExtendDays: 3 };

function positiveInt(value: unknown, fallback: number) {
	return typeof value === 'number' && Number.isInteger(value) && value >= 1 ? value : fallback;
}

export async function schoolCabinetSettings(db: LimitDb) {
	const [row] = await db
		.select({ value: siteSettings.value })
		.from(siteSettings)
		.where(eq(siteSettings.key, 'school'));
	const value = row?.value;
	if (!value || typeof value !== 'object' || Array.isArray(value)) return DEFAULTS;
	const obj = value as Record<string, unknown>;
	return {
		slotHorizonDays: positiveInt(obj.slot_horizon_days, DEFAULTS.slotHorizonDays),
		qrTtlSeconds: positiveInt(obj.qr_ttl_seconds, DEFAULTS.qrTtlSeconds),
		weatherExtendDays: positiveInt(obj.weather_extend_days, DEFAULTS.weatherExtendDays)
	};
}
