import { error } from '@sveltejs/kit';
import { pickLocalized, type LocalizedText } from '#lib/i18n/localized.ts';
import { requireUser } from '#lib/server/auth/guard.ts';
import { db } from '#lib/server/db/index.ts';
import {
	isSchoolCoach,
	listCoachGroups,
	listVisibleCoachSlots
} from '#lib/server/services/school/coach-access.ts';
import { schoolCabinetSettings } from '#lib/server/services/school/school-settings.ts';
import type { PageServerLoad } from './$types';

/* docs/10 § 11: coach home — own groups and upcoming slots. */

export const load: PageServerLoad = async ({ locals, setHeaders }) => {
	const user = requireUser(locals.user);
	setHeaders({ 'cache-control': 'no-store' });
	if (!(await isSchoolCoach(db, user.id, user.role))) error(403, 'Forbidden');
	const settings = await schoolCabinetSettings(db);
	const actor = { id: user.id, role: user.role };
	const [groups, slots] = await Promise.all([
		listCoachGroups(db, user.id),
		listVisibleCoachSlots(db, actor, { horizonDays: settings.slotHorizonDays })
	]);
	return {
		groups: groups.map((g) => ({
			id: g.id,
			title: pickLocalized(g.title as LocalizedText, locals.locale)
		})),
		slots: slots.map((s) => ({
			id: s.id,
			startsAt: s.startsAt.toISOString(),
			kind: s.kind,
			groupTitle: pickLocalized(s.groupTitle as LocalizedText, locals.locale),
			placeTitle: pickLocalized(s.placeTitle as LocalizedText, locals.locale)
		}))
	};
};
