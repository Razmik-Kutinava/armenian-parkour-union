<script lang="ts">
	import MapPin from '@lucide/svelte/icons/map-pin';
	import DataTable, { type Column } from '#lib/components/admin/DataTable.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import { currentLocale, t } from '#lib/i18n/index.svelte.ts';
	import { pickLocalized } from '#lib/i18n/localized.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const columns = $derived<Column[]>([
		{ key: 'title', label: t('school.place.col.title') },
		{ key: 'address', label: t('school.place.col.address') },
		{ key: 'status', label: t('school.place.col.status') },
		{ key: 'order', label: t('school.place.col.order'), class: 'text-right' }
	]);
</script>

<svelte:head><title>{t('admin.nav.schoolPlaces')} — {t('admin.title')}</title></svelte:head>

<div class="mb-6 flex flex-wrap items-center justify-between gap-3">
	<h1 class="text-2xl font-bold">{t('admin.nav.schoolPlaces')}</h1>
	<a
		href="/admin/school/places/new"
		class="inline-flex min-h-11 items-center rounded-md bg-navy-700 px-4 font-bold text-surface hover:bg-navy-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600 sm:min-h-10"
		>{t('school.place.create')}</a
	>
</div>

<DataTable rows={data.places} {columns} caption={t('admin.nav.schoolPlaces')}>
	{#snippet cell(row, column)}
		{#if column.key === 'title'}
			<a
				class="font-bold text-navy-700 underline-offset-2 hover:underline"
				href="/admin/school/places/{row.id}">{pickLocalized(row.title, currentLocale())}</a
			>
		{:else if column.key === 'address'}{row.address || '—'}
		{:else if column.key === 'status'}{t(`pages.status.${row.status}`)}
		{:else if column.key === 'order'}{row.sortOrder}
		{/if}
	{/snippet}
	{#snippet empty()}
		<EmptyState icon={MapPin} title={t('school.place.empty')} />
	{/snippet}
</DataTable>
