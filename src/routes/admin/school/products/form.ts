import { error, fail } from '@sveltejs/kit';
import type { MessageKey } from '#lib/i18n/translate.ts';
import type { AdminProduct } from '#lib/server/services/school/products-admin.ts';
import { productFormSchema, type ProductValues } from '#lib/validation/school.ts';
import { flattenValues, formToObject, settingsErrors } from '#lib/validation/site-settings-form.ts';

/** School product form (code, kind, price in AMD minor units). */
export async function readProductForm(request: Request) {
	const raw = formToObject(await request.formData());
	const parsed = productFormSchema.safeParse(raw);
	if (parsed.success) return { values: parsed.data as ProductValues, raw };
	return {
		failure: fail(400, { values: flattenValues(raw), errors: settingsErrors(parsed.error) })
	};
}

const refusalField: Record<string, [string, MessageKey]> = {
	code_taken: ['code', 'school.error.codeTaken']
};

export function refusedProduct(result: string, raw: Record<string, unknown>) {
	if (result === 'not_found') error(404, 'Not found');
	if (result === 'not_allowed') error(403, 'Forbidden');
	const [field, message] = refusalField[result] ?? ['code', 'school.error.codeTaken' as MessageKey];
	return fail(400, { values: flattenValues(raw), errors: { [field]: message } });
}

export function productFormValues(product: AdminProduct): Record<string, string> {
	return {
		...flattenValues({ title: product.title }),
		code: product.code,
		kind: product.kind,
		sessionsCount: String(product.sessionsCount),
		durationDays: product.durationDays === null ? '' : String(product.durationDays),
		amountMinor: String(product.amountMinor),
		status: product.status,
		sortOrder: String(product.sortOrder)
	};
}
