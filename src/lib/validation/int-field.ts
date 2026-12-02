import { z } from 'zod';
import type { MessageKey } from '#lib/i18n/translate.ts';

/** Whole number typed in a field, within limits. Safe for browser forms (no `$lib/server`). */
export const intField = (min: number, max: number, error: MessageKey) =>
	z
		.union([
			z.number(),
			z
				.string()
				.trim()
				.regex(/^-?\d{1,9}$/, { error })
		])
		.transform(Number)
		.pipe(z.number({ error }).int({ error }).min(min, { error }).max(max, { error }));
