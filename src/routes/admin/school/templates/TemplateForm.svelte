<script lang="ts">
	import FormLayout from '#lib/components/admin/FormLayout.svelte';
	import FormSection from '#lib/components/admin/FormSection.svelte';
	import Input from '#lib/components/ui/Input.svelte';
	import Select from '#lib/components/ui/Select.svelte';
	import { currentLocale, t, type MessageKey } from '#lib/i18n/index.svelte.ts';
	import { pickLocalized, type LocalizedText } from '#lib/i18n/localized.ts';
	import { pageStatuses } from '#lib/validation/pages.ts';
	import { schoolSlotKinds } from '#lib/validation/school.ts';

	type Props = {
		action?: string;
		values: Record<string, string | undefined>;
		errors?: Partial<Record<string, MessageKey>>;
		groups: { id: string; title: LocalizedText }[];
		places: { id: string; title: LocalizedText }[];
		trainers: { id: string; name: string | null; email: string }[];
	};
	let { action, values, errors = {}, groups, places, trainers }: Props = $props();
	const shown = $derived(
		Object.fromEntries(Object.entries(errors).map(([k, v]) => [k, v && t(v)]))
	);
	const field = (name: string) => ({ name, value: values[name] ?? '', error: shown[name] });
	const weekdays = [0, 1, 2, 3, 4, 5, 6] as const;
	const loc = $derived(currentLocale());
</script>

<FormLayout {action} cancelHref="/admin/school/templates" novalidate>
	<FormSection title={t('school.template.section')}>
		<Select
			label={t('school.template.group')}
			name="groupId"
			placeholder={t('school.template.pick')}
			value={values.groupId ?? ''}
			options={groups.map((g) => ({ value: g.id, label: pickLocalized(g.title, loc) }))}
			error={shown.groupId}
		/>
		<Select
			label={t('school.template.place')}
			name="placeId"
			placeholder={t('school.template.pick')}
			value={values.placeId ?? ''}
			options={places.map((p) => ({ value: p.id, label: pickLocalized(p.title, loc) }))}
			error={shown.placeId}
		/>
		<Select
			label={t('school.template.trainer')}
			name="trainerUserId"
			placeholder={t('school.template.pick')}
			value={values.trainerUserId ?? ''}
			options={trainers.map((u) => ({
				value: u.id,
				label: u.name?.trim() || u.email
			}))}
			error={shown.trainerUserId}
		/>
		<div class="grid gap-4 sm:grid-cols-2">
			<Select
				label={t('school.template.weekday')}
				name="weekday"
				value={values.weekday ?? '1'}
				options={weekdays.map((d) => ({ value: String(d), label: t(`school.weekday.${d}`) }))}
				error={shown.weekday}
			/>
			<Input label={t('school.template.startTime')} type="time" required {...field('startTime')} />
		</div>
		<div class="grid gap-4 sm:grid-cols-2">
			<Input
				label={t('school.template.duration')}
				inputmode="numeric"
				required
				{...field('durationMinutes')}
			/>
			<Input
				label={t('school.template.capacity')}
				hint={t('school.template.capacityHint')}
				inputmode="numeric"
				{...field('capacity')}
			/>
		</div>
		<Select
			label={t('school.template.kind')}
			name="kind"
			value={values.kind ?? 'regular'}
			options={schoolSlotKinds.map((k) => ({ value: k, label: t(`school.slotKind.${k}`) }))}
			error={shown.kind}
		/>
		<Select
			label={t('pages.status')}
			name="status"
			hint={t('school.template.statusHint')}
			value={values.status ?? 'draft'}
			options={pageStatuses.map((s) => ({ value: s, label: t(`pages.status.${s}`) }))}
			error={shown.status}
		/>
	</FormSection>
</FormLayout>
