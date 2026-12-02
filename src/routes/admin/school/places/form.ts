import { error, fail } from '@sveltejs/kit';
import type { AdminPlace } from '#lib/server/services/school/places-admin.ts';
import { placeFormSchema, type PlaceValues } from '#lib/validation/school.ts';
import { flattenValues, formToObject, settingsErrors } from '#lib/validation/site-settings-form.ts';

/** Place form; unchecked fields are not sent. */
export async function readPlaceForm(request: Request) {
	const raw = formToObject(await request.formData());
	const parsed = placeFormSchema.safeParse(raw);
	if (parsed.success) return { values: parsed.data as PlaceValues, raw };
	return {
		failure: fail(400, { values: flattenValues(raw), errors: settingsErrors(parsed.error) })
	};
}

export function refusedPlace(result: string, raw: Record<string, unknown>) {
	if (result === 'not_found') error(404, 'Not found');
	if (result === 'not_allowed') error(403, 'Forbidden');
	return fail(400, { values: flattenValues(raw), errors: {} });
}

export function placeFormValues(place: AdminPlace): Record<string, string> {
	return {
		...flattenValues({ title: place.title }),
		address: place.address ?? '',
		status: place.status,
		sortOrder: String(place.sortOrder)
	};
}
