import { error, fail } from '@sveltejs/kit';
import type { MessageKey } from '#lib/i18n/translate.ts';
import type { AdminTemplate } from '#lib/server/services/school/templates-admin.ts';
import { templateFormSchema, type TemplateValues } from '#lib/validation/school.ts';
import { flattenValues, formToObject, settingsErrors } from '#lib/validation/site-settings-form.ts';

/** Slot template form; published templates expand slots on save. */
export async function readTemplateForm(request: Request) {
	const raw = formToObject(await request.formData());
	const parsed = templateFormSchema.safeParse(raw);
	if (parsed.success) return { values: parsed.data as TemplateValues, raw };
	return {
		failure: fail(400, { values: flattenValues(raw), errors: settingsErrors(parsed.error) })
	};
}

const refusalField: Record<string, [string, MessageKey]> = {
	no_live_certificate: ['trainerUserId', 'school.error.noLiveCertificate'],
	bad_place: ['placeId', 'school.error.badPlace'],
	bad_group: ['groupId', 'school.error.badGroup']
};

export function refusedTemplate(result: string, raw: Record<string, unknown>) {
	if (result === 'not_found') error(404, 'Not found');
	if (result === 'not_allowed') error(403, 'Forbidden');
	const [field, message] = refusalField[result] ?? [
		'trainerUserId',
		'school.error.noLiveCertificate' as MessageKey
	];
	return fail(400, { values: flattenValues(raw), errors: { [field]: message } });
}

export function templateFormValues(template: AdminTemplate): Record<string, string> {
	return {
		groupId: template.groupId,
		placeId: template.placeId,
		trainerUserId: template.trainerUserId,
		weekday: String(template.weekday),
		startTime: template.startTime.slice(0, 5),
		durationMinutes: String(template.durationMinutes),
		kind: template.kind,
		capacity: template.capacity === null ? '' : String(template.capacity),
		status: template.status
	};
}
