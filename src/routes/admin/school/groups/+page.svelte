<script lang="ts">
	import Users from '@lucide/svelte/icons/users';
	import DataTable, { type Column } from '#lib/components/admin/DataTable.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import { currentLocale, t } from '#lib/i18n/index.svelte.ts';
	import { pickLocalized } from '#lib/i18n/localized.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const columns = $derived<Column[]>([
		{ key: 'title', label: t('school.group.col.title') },
		{ key: 'status', label: t('school.group.col.status') }
	]);
</script>

<svelte:head><title>{t('admin.nav.schoolGroups')} — {t('admin.title')}</title></svelte:head>

<div class="mb-6 flex flex-wrap items-center justify-between gap-3">
	<h1 class="text-2xl font-bold">{t('admin.nav.schoolGroups')}</h1>
	<a
		href="/admin/school/groups/new"
		class="inline-flex min-h-11 items-center rounded-md bg-navy-700 px-4 font-bold text-surface hover:bg-navy-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600 sm:min-h-10"
		>{t('school.group.create')}</a
	>
</div>

<DataTable rows={data.groups} {columns} caption={t('admin.nav.schoolGroups')}>
	{#snippet cell(row, column)}
		{#if column.key === 'title'}
			<a
				class="font-bold text-navy-700 underline-offset-2 hover:underline"
				href="/admin/school/groups/{row.id}">{pickLocalized(row.title, currentLocale())}</a
			>
		{:else if column.key === 'status'}{t(`pages.status.${row.status}`)}
		{/if}
	{/snippet}
	{#snippet empty()}
		<EmptyState icon={Users} title={t('school.group.empty')} />
	{/snippet}
</DataTable>
