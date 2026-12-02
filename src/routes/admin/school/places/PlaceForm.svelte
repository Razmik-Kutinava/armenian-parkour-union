<script lang="ts">
	import FormLayout from '#lib/components/admin/FormLayout.svelte';
	import FormSection from '#lib/components/admin/FormSection.svelte';
	import LocalizedInput from '#lib/components/admin/LocalizedInput.svelte';
	import Input from '#lib/components/ui/Input.svelte';
	import Select from '#lib/components/ui/Select.svelte';
	import { t, type MessageKey } from '#lib/i18n/index.svelte.ts';
	import { schoolStatuses } from '#lib/validation/school-enums.ts';

	type Props = {
		action?: string;
		values: Record<string, string | undefined>;
		errors?: Partial<Record<string, MessageKey>>;
	};
	let { action, values, errors = {} }: Props = $props();
	const shown = $derived(
		Object.fromEntries(Object.entries(errors).map(([k, v]) => [k, v && t(v)]))
	);
</script>

<FormLayout {action} cancelHref="/admin/school/places" novalidate>
	<FormSection title={t('school.place.section')}>
		<LocalizedInput name="title" label={t('school.place.title')} {values} errors={shown} required />
		<Input
			label={t('school.place.address')}
			name="address"
			value={values.address ?? ''}
			error={shown.address}
		/>
		<Select
			label={t('pages.status')}
			name="status"
			value={values.status ?? 'draft'}
			options={schoolStatuses.map((s) => ({ value: s, label: t(`pages.status.${s}`) }))}
			error={shown.status}
		/>
		<Input
			label={t('school.place.order')}
			name="sortOrder"
			inputmode="numeric"
			hint={t('school.place.orderHint')}
			value={values.sortOrder ?? '0'}
			error={shown.sortOrder}
		/>
	</FormSection>
</FormLayout>
