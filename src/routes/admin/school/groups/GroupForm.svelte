<script lang="ts">
	import FormLayout from '#lib/components/admin/FormLayout.svelte';
	import FormSection from '#lib/components/admin/FormSection.svelte';
	import LocalizedInput from '#lib/components/admin/LocalizedInput.svelte';
	import Select from '#lib/components/ui/Select.svelte';
	import { currentLocale, t, type MessageKey } from '#lib/i18n/index.svelte.ts';
	import { pickLocalized, type LocalizedText } from '#lib/i18n/localized.ts';
	import { schoolStatuses } from '#lib/validation/school-enums.ts';

	type Props = {
		action?: string;
		values: Record<string, string | undefined>;
		errors?: Partial<Record<string, MessageKey>>;
		trainers: { id: string; name: string | null; email: string }[];
		places: { id: string; title: LocalizedText }[];
	};
	let { action, values, errors = {}, trainers, places }: Props = $props();
	const shown = $derived(
		Object.fromEntries(Object.entries(errors).map(([k, v]) => [k, v && t(v)]))
	);
	const loc = $derived(currentLocale());
</script>

<FormLayout {action} cancelHref="/admin/school/groups" novalidate>
	<FormSection title={t('school.group.section')}>
		<LocalizedInput name="title" label={t('school.group.title')} {values} errors={shown} required />
		<Select
			label={t('school.group.trainer')}
			name="trainerUserId"
			placeholder={t('school.group.trainerPick')}
			value={values.trainerUserId ?? ''}
			options={trainers.map((u) => ({
				value: u.id,
				label: u.name?.trim() || u.email
			}))}
			error={shown.trainerUserId}
		/>
		<Select
			label={t('school.group.place')}
			name="defaultPlaceId"
			value={values.defaultPlaceId ?? ''}
			options={[
				{ value: '', label: t('school.group.placeNone') },
				...places.map((p) => ({ value: p.id, label: pickLocalized(p.title, loc) }))
			]}
			error={shown.defaultPlaceId}
		/>
		<Select
			label={t('pages.status')}
			name="status"
			value={values.status ?? 'draft'}
			options={schoolStatuses.map((s) => ({ value: s, label: t(`pages.status.${s}`) }))}
			error={shown.status}
		/>
	</FormSection>
</FormLayout>
