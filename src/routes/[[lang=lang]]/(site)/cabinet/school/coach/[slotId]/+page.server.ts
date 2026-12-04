import { error, fail } from '@sveltejs/kit';
import { BETTER_AUTH_SECRET, PUBLIC_SITE_URL } from '$app/env/private';
import { pickLocalized, type LocalizedText } from '#lib/i18n/localized.ts';
import type { MessageKey } from '#lib/i18n/translate.ts';
import { requireUser } from '#lib/server/auth/guard.ts';
import { db } from '#lib/server/db/index.ts';
import { sendMail } from '#lib/server/mail/index.ts';
import {
	assertCoachSlot,
	findCheckInPupil,
	listSlotIntents
} from '#lib/server/services/school/coach-access.ts';
import {
	checkInByToken,
	checkInManual,
	MANUAL_REASONS,
	type ManualReason
} from '#lib/server/services/school/check-in.ts';
import { cancelSchoolSlot } from '#lib/server/services/school/weather-extend.ts';
import { schoolSlots } from '#lib/server/db/schema/school-schedule.ts';
import { schoolGroups, trainingPlaces } from '#lib/server/db/schema/school.ts';
import { eq } from 'drizzle-orm';
import type { Actions, PageServerLoad } from './$types';

/* docs/10 § 8.3–8.4: slot check-in — QR scan + manual; camera allowed only here. */

const REFUSED: Record<string, MessageKey> = {
	forbidden: 'cabinet.school.coach.error.forbidden',
	deposit_hold: 'cabinet.school.coach.error.deposit_hold',
	not_found: 'cabinet.school.coach.error.notFound',
	slot_unavailable: 'cabinet.school.coach.error.slot',
	invalid_token: 'cabinet.school.coach.error.token',
	expired_token: 'cabinet.school.coach.error.tokenExpired',
	no_balance: 'cabinet.school.coach.error.noBalance',
	bad_reason: 'cabinet.school.coach.error.reason',
	pupil_not_found: 'cabinet.school.coach.error.pupil',
	frozen: 'cabinet.school.coach.error.frozen'
};

export const load: PageServerLoad = async ({ locals, params, setHeaders }) => {
	const user = requireUser(locals.user);
	setHeaders({
		'cache-control': 'no-store',
		'permissions-policy': 'camera=(self)'
	});
	const access = await assertCoachSlot(
		db,
		{ id: user.id, role: user.role },
		params.slotId,
		new Date(),
		true
	);
	if (!access.ok) error(access.reason === 'not_found' ? 404 : 403, 'Forbidden');

	const [slot] = await db
		.select({
			id: schoolSlots.id,
			startsAt: schoolSlots.startsAt,
			kind: schoolSlots.kind,
			cancelledAt: schoolSlots.cancelledAt,
			cancelReason: schoolSlots.cancelReason,
			groupTitle: schoolGroups.title,
			placeTitle: trainingPlaces.title
		})
		.from(schoolSlots)
		.innerJoin(schoolGroups, eq(schoolGroups.id, schoolSlots.groupId))
		.innerJoin(trainingPlaces, eq(trainingPlaces.id, schoolSlots.placeId))
		.where(eq(schoolSlots.id, params.slotId))
		.limit(1);
	if (!slot) error(404, 'Not found');

	const intents = await listSlotIntents(db, params.slotId);
	return {
		slot: {
			id: slot.id,
			startsAt: slot.startsAt.toISOString(),
			kind: slot.kind,
			cancelledAt: slot.cancelledAt?.toISOString() ?? null,
			cancelReason: slot.cancelReason,
			groupTitle: pickLocalized(slot.groupTitle as LocalizedText, locals.locale),
			placeTitle: pickLocalized(slot.placeTitle as LocalizedText, locals.locale)
		},
		intents: intents.map((i) => ({
			userId: i.userId,
			name: i.name,
			email: i.email
		}))
	};
};

export const actions: Actions = {
	scan: async ({ request, locals, params }) => {
		const user = requireUser(locals.user);
		if (!BETTER_AUTH_SECRET) return fail(500, { scanError: REFUSED.invalid_token });
		const token = String((await request.formData()).get('token') ?? '');
		const result = await checkInByToken(
			db,
			{ id: user.id, role: user.role },
			params.slotId,
			token,
			{ secret: BETTER_AUTH_SECRET, send: sendMail, siteUrl: PUBLIC_SITE_URL }
		);
		if (!result.ok) return fail(400, { scanError: REFUSED[result.reason] ?? REFUSED.not_found });
		return {
			scanned: true as const,
			kind: result.kind,
			remainingSessions: result.remainingSessions,
			repeated: result.repeated
		};
	},
	manual: async ({ request, locals, params }) => {
		const user = requireUser(locals.user);
		const form = await request.formData();
		const pupilQuery = String(form.get('pupil') ?? '');
		const reason = String(form.get('reason') ?? '') as ManualReason;
		if (!MANUAL_REASONS.includes(reason)) {
			return fail(400, { manualError: REFUSED.bad_reason });
		}
		const pupil = await findCheckInPupil(db, pupilQuery);
		if (!pupil) return fail(400, { manualError: REFUSED.pupil_not_found });
		const result = await checkInManual(
			db,
			{ id: user.id, role: user.role },
			params.slotId,
			pupil.id,
			reason,
			new Date(),
			{ send: sendMail, siteUrl: PUBLIC_SITE_URL }
		);
		if (!result.ok) return fail(400, { manualError: REFUSED[result.reason] ?? REFUSED.not_found });
		return {
			manualOk: true as const,
			kind: result.kind,
			remainingSessions: result.remainingSessions,
			repeated: result.repeated,
			pupilName: pupil.name
		};
	},
	cancel: async ({ request, locals, params, getClientAddress }) => {
		const user = requireUser(locals.user);
		const reason = String((await request.formData()).get('reason') ?? '');
		if (reason !== 'weather' && reason !== 'other') {
			return fail(400, { cancelError: true as const });
		}
		const result = await cancelSchoolSlot(
			db,
			{ id: user.id, role: user.role },
			params.slotId,
			reason,
			{ ip: getClientAddress() }
		);
		if (!result.ok) return fail(400, { cancelError: true as const });
		return { cancelled: true as const, extended: result.extended };
	}
};
