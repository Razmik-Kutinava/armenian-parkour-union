import { error, fail } from '@sveltejs/kit';
import type { MessageKey } from '#lib/i18n/translate.ts';
import type { AdminGroup } from '#lib/server/services/school/groups-admin.ts';
import { groupFormSchema, type GroupValues } from '#lib/validation/school.ts';
import { flattenValues, formToObject, settingsErrors } from '#lib/validation/site-settings-form.ts';

/** Group form: trainer must hold a live trainer certificate. */
export async function readGroupForm(request: Request) {
	const raw = formToObject(await request.formData());
	const parsed = groupFormSchema.safeParse(raw);
	if (parsed.success) return { values: parsed.data as GroupValues, raw };
	return {
		failure: fail(400, { values: flattenValues(raw), errors: settingsErrors(parsed.error) })
	};
}

const refusalField: Record<string, [string, MessageKey]> = {
	no_live_certificate: ['trainerUserId', 'school.error.noLiveCertificate'],
	bad_place: ['defaultPlaceId', 'school.error.badPlace']
};

export function refusedGroup(result: string, raw: Record<string, unknown>) {
	if (result === 'not_found') error(404, 'Not found');
	if (result === 'not_allowed') error(403, 'Forbidden');
	const [field, message] = refusalField[result] ?? [
		'trainerUserId',
		'school.error.noLiveCertificate' as MessageKey
	];
	return fail(400, { values: flattenValues(raw), errors: { [field]: message } });
}

export function groupFormValues(group: AdminGroup): Record<string, string> {
	return {
		...flattenValues({ title: group.title }),
		trainerUserId: group.trainerUserId,
		defaultPlaceId: group.defaultPlaceId ?? '',
		status: group.status
	};
}
