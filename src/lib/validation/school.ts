import { z } from 'zod';
import { intField } from './int-field';
import { schoolProductKinds, schoolSlotKinds, schoolStatuses } from './school-enums';
import { localizedText } from './site-settings';

export { schoolProductKinds, schoolSlotKinds, schoolStatuses } from './school-enums';

/* Admin school forms (docs/10 § 5.1, § 7; todo 11.2). */

const blankToNull = (v: unknown) => (typeof v === 'string' && v.trim() === '' ? null : v);

const timeOfDay = z
	.string({ error: 'auth.error.required' })
	.trim()
	.regex(/^\d{2}:\d{2}(?::\d{2})?$/, { error: 'school.error.time' })
	.transform((v) => (v.length === 5 ? `${v}:00` : v));

export const placeFormSchema = z.object({
	title: localizedText(200),
	address: z.preprocess(
		blankToNull,
		z
			.string()
			.trim()
			.max(300, { error: 'auth.error.tooLong' })
			.nullish()
			.transform((v) => v ?? null)
	),
	status: z.enum(schoolStatuses, { error: 'pages.error.status' }),
	sortOrder: intField(0, 9999, 'shop.error.sortOrder').default(0)
});
export type PlaceValues = z.output<typeof placeFormSchema>;

export const productFormSchema = z
	.object({
		code: z
			.string({ error: 'auth.error.required' })
			.trim()
			.min(1, { error: 'auth.error.required' })
			.max(40, { error: 'auth.error.tooLong' })
			.regex(/^[a-z0-9_]+$/, { error: 'school.error.code' }),
		kind: z.enum(schoolProductKinds, { error: 'school.error.kind' }),
		title: localizedText(200),
		sessionsCount: intField(1, 365, 'school.error.sessions'),
		durationDays: z.preprocess(
			blankToNull,
			intField(1, 3650, 'school.error.duration')
				.nullish()
				.transform((v) => v ?? null)
		),
		amountMinor: intField(1, 10_000_000, 'school.error.price'),
		status: z.enum(schoolStatuses, { error: 'pages.error.status' }),
		sortOrder: intField(0, 9999, 'shop.error.sortOrder').default(0)
	})
	.superRefine((v, ctx) => {
		if (v.kind === 'single' && v.durationDays !== null) {
			ctx.addIssue({
				code: 'custom',
				path: ['durationDays'],
				message: 'school.error.singleDuration'
			});
		}
		if (v.kind === 'package' && v.durationDays === null) {
			ctx.addIssue({
				code: 'custom',
				path: ['durationDays'],
				message: 'school.error.packageDuration'
			});
		}
	});
export type ProductValues = z.output<typeof productFormSchema>;

export const groupFormSchema = z.object({
	title: localizedText(200),
	trainerUserId: z.uuid({ error: 'school.error.trainer' }),
	defaultPlaceId: z.preprocess(
		blankToNull,
		z
			.uuid({ error: 'school.error.place' })
			.nullish()
			.transform((v) => v ?? null)
	),
	status: z.enum(schoolStatuses, { error: 'pages.error.status' })
});
export type GroupValues = z.output<typeof groupFormSchema>;

export const templateFormSchema = z.object({
	groupId: z.uuid({ error: 'school.error.group' }),
	placeId: z.uuid({ error: 'school.error.place' }),
	trainerUserId: z.uuid({ error: 'school.error.trainer' }),
	weekday: intField(0, 6, 'school.error.weekday'),
	startTime: timeOfDay,
	durationMinutes: intField(1, 24 * 60, 'school.error.durationMinutes'),
	kind: z.enum(schoolSlotKinds, { error: 'school.error.slotKind' }),
	capacity: z.preprocess(
		blankToNull,
		intField(1, 500, 'school.error.capacity')
			.nullish()
			.transform((v) => v ?? null)
	),
	status: z.enum(schoolStatuses, { error: 'pages.error.status' })
});
export type TemplateValues = z.output<typeof templateFormSchema>;
