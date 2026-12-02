<script lang="ts">
	import FormLayout from '#lib/components/admin/FormLayout.svelte';
	import FormSection from '#lib/components/admin/FormSection.svelte';
	import LocalizedInput from '#lib/components/admin/LocalizedInput.svelte';
	import Input from '#lib/components/ui/Input.svelte';
	import Select from '#lib/components/ui/Select.svelte';
	import { t, type MessageKey } from '#lib/i18n/index.svelte.ts';
	import { pageStatuses } from '#lib/validation/pages.ts';
	import { schoolProductKinds } from '#lib/validation/school.ts';

	type Props = {
		action?: string;
		values: Record<string, string | undefined>;
		errors?: Partial<Record<string, MessageKey>>;
	};
	let { action, values, errors = {} }: Props = $props();
	const shown = $derived(
		Object.fromEntries(Object.entries(errors).map(([k, v]) => [k, v && t(v)]))
	);
	const field = (name: string) => ({ name, value: values[name] ?? '', error: shown[name] });
</script>

<FormLayout {action} cancelHref="/admin/school/products" novalidate>
	<FormSection title={t('school.product.section')}>
		<Input
			label={t('school.product.code')}
			hint={t('school.product.codeHint')}
			required
			{...field('code')}
		/>
		<Select
			label={t('school.product.kind')}
			name="kind"
			value={values.kind ?? 'single'}
			options={schoolProductKinds.map((k) => ({
				value: k,
				label: t(`school.productKind.${k}`)
			}))}
			error={shown.kind}
		/>
		<LocalizedInput
			name="title"
			label={t('school.product.title')}
			{values}
			errors={shown}
			required
		/>
		<div class="grid gap-4 sm:grid-cols-2">
			<Input
				label={t('school.product.sessions')}
				inputmode="numeric"
				required
				{...field('sessionsCount')}
			/>
			<Input
				label={t('school.product.duration')}
				hint={t('school.product.durationHint')}
				inputmode="numeric"
				{...field('durationDays')}
			/>
		</div>
		<Input
			label={t('school.product.price')}
			hint={t('school.product.priceHint')}
			inputmode="numeric"
			required
			{...field('amountMinor')}
		/>
		<Select
			label={t('pages.status')}
			name="status"
			value={values.status ?? 'draft'}
			options={pageStatuses.map((s) => ({ value: s, label: t(`pages.status.${s}`) }))}
			error={shown.status}
		/>
		<Input
			label={t('school.product.order')}
			name="sortOrder"
			inputmode="numeric"
			hint={t('school.product.orderHint')}
			value={values.sortOrder ?? '0'}
			error={shown.sortOrder}
		/>
	</FormSection>
</FormLayout>
