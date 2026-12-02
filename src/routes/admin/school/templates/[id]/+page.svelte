<script lang="ts">
	import CalendarClock from '@lucide/svelte/icons/calendar-clock';
	import DataTable, { type Column } from '#lib/components/admin/DataTable.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import { currentLocale, t, type MessageKey } from '#lib/i18n/index.svelte.ts';
	import TemplateForm from '../TemplateForm.svelte';
	import { templateFormValues } from '../form';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const values = $derived<Record<string, string | undefined>>(
		form?.values ?? templateFormValues(data.template)
	);
	const weekday = (d: number) => `school.weekday.${d}` as MessageKey;
	const when = (d: Date) =>
		d.toLocaleString(currentLocale(), { dateStyle: 'medium', timeStyle: 'short' });
	const columns = $derived<Column[]>([
		{ key: 'starts', label: t('school.slots.col.starts') },
		{ key: 'ends', label: t('school.slots.col.ends') },
		{ key: 'kind', label: t('school.slots.col.kind') },
		{ key: 'capacity', label: t('school.slots.col.capacity') }
	]);
</script>

<svelte:head>
	<title>{t(weekday(data.template.weekday))} — {t('admin.title')}</title>
</svelte:head>

<h1 class="mb-6 text-2xl font-bold">
	{t(weekday(data.template.weekday))} · {data.template.startTime.slice(0, 5)}
</h1>
{#if form?.saved}
	<p role="status" class="mb-4 rounded-md bg-success-bg p-3 text-sm text-success-fg">
		{t('school.saved')}
	</p>
{/if}
<TemplateForm
	action="?/update"
	{values}
	errors={form?.errors}
	groups={data.groups}
	places={data.places}
	trainers={data.trainers}
/>

<h2 class="mt-10 mb-4 text-lg font-bold">{t('school.slots.title')}</h2>
<p class="mb-4 text-sm text-ink-700">{t('school.slots.hint')}</p>
<DataTable rows={data.slots} {columns} caption={t('school.slots.title')}>
	{#snippet cell(row, column)}
		{#if column.key === 'starts'}{when(row.startsAt)}
		{:else if column.key === 'ends'}{when(row.endsAt)}
		{:else if column.key === 'kind'}{t(`school.slotKind.${row.kind}`)}
		{:else if column.key === 'capacity'}{row.capacity ?? '—'}
		{/if}
	{/snippet}
	{#snippet empty()}
		<EmptyState icon={CalendarClock} title={t('school.slots.empty')} />
	{/snippet}
</DataTable>
