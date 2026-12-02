<script lang="ts">
	import CalendarClock from '@lucide/svelte/icons/calendar-clock';
	import DataTable, { type Column } from '#lib/components/admin/DataTable.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import { t, type MessageKey } from '#lib/i18n/index.svelte.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const weekday = (d: number) => `school.weekday.${d}` as MessageKey;
	const columns = $derived<Column[]>([
		{ key: 'weekday', label: t('school.template.col.weekday') },
		{ key: 'time', label: t('school.template.col.time') },
		{ key: 'kind', label: t('school.template.col.kind') },
		{ key: 'status', label: t('school.template.col.status') }
	]);
</script>

<svelte:head><title>{t('admin.nav.schoolTemplates')} — {t('admin.title')}</title></svelte:head>

<div class="mb-6 flex flex-wrap items-center justify-between gap-3">
	<h1 class="text-2xl font-bold">{t('admin.nav.schoolTemplates')}</h1>
	<a
		href="/admin/school/templates/new"
		class="inline-flex min-h-11 items-center rounded-md bg-navy-700 px-4 font-bold text-surface hover:bg-navy-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600 sm:min-h-10"
		>{t('school.template.create')}</a
	>
</div>

<DataTable rows={data.templates} {columns} caption={t('admin.nav.schoolTemplates')}>
	{#snippet cell(row, column)}
		{#if column.key === 'weekday'}
			<a
				class="font-bold text-navy-700 underline-offset-2 hover:underline"
				href="/admin/school/templates/{row.id}">{t(weekday(row.weekday))}</a
			>
		{:else if column.key === 'time'}{row.startTime.slice(0, 5)} · {row.durationMinutes}′
		{:else if column.key === 'kind'}{t(`school.slotKind.${row.kind}`)}
		{:else if column.key === 'status'}{t(`pages.status.${row.status}`)}
		{/if}
	{/snippet}
	{#snippet empty()}
		<EmptyState icon={CalendarClock} title={t('school.template.empty')} />
	{/snippet}
</DataTable>
