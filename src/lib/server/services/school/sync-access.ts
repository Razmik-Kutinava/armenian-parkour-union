import { PUBLIC_SITE_URL } from '$app/env/private';
import type { LimitDb } from '../../auth/rate-limit';
import { sendMail } from '../../mail';
import { schoolReady } from './eligibility';
import { requestSchoolGuardian, type GuardianMailSend } from './guardian';
import { ensureSchoolTrial } from './trial';

/* After email verify / profile: issue trial or mail school guardian (docs/10 § 4, § 6.1). */

export async function syncSchoolAccess(
	db: LimitDb,
	userId: string,
	opts?: { siteUrl?: string; now?: Date; send?: GuardianMailSend }
): Promise<void> {
	const now = opts?.now ?? new Date();
	const siteUrl = opts?.siteUrl ?? PUBLIC_SITE_URL ?? 'https://parkour.am';
	const send = opts?.send ?? ((mail) => sendMail(mail));
	const ready = await schoolReady(db, userId, now);
	if (ready === 'ok') {
		await ensureSchoolTrial(db, userId, now);
		return;
	}
	if (ready === 'guardian_required') {
		await requestSchoolGuardian(db, userId, { siteUrl, now, send });
	}
}
