<script lang="ts">
	import Package from '@lucide/svelte/icons/package';
	import DataTable, { type Column } from '#lib/components/admin/DataTable.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import { currentLocale, t } from '#lib/i18n/index.svelte.ts';
	import { pickLocalized } from '#lib/i18n/localized.ts';
	import { formatPrice } from '#lib/money.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const columns = $derived<Column[]>([
		{ key: 'title', label: t('school.product.col.title') },
		{ key: 'code', label: t('school.product.col.code') },
		{ key: 'kind', label: t('school.product.col.kind') },
		{ key: 'price', label: t('school.product.col.price'), class: 'text-right' },
		{ key: 'status', label: t('school.product.col.status') }
	]);
</script>

<svelte:head><title>{t('admin.nav.schoolProducts')} — {t('admin.title')}</title></svelte:head>

<div class="mb-6 flex flex-wrap items-center justify-between gap-3">
	<h1 class="text-2xl font-bold">{t('admin.nav.schoolProducts')}</h1>
	<a
		href="/admin/school/products/new"
		class="inline-flex min-h-11 items-center rounded-md bg-navy-700 px-4 font-bold text-surface hover:bg-navy-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600 sm:min-h-10"
		>{t('school.product.create')}</a
	>
</div>

<DataTable rows={data.products} {columns} caption={t('admin.nav.schoolProducts')}>
	{#snippet cell(row, column)}
		{#if column.key === 'title'}
			<a
				class="font-bold text-navy-700 underline-offset-2 hover:underline"
				href="/admin/school/products/{row.id}">{pickLocalized(row.title, currentLocale())}</a
			>
		{:else if column.key === 'code'}{row.code}
		{:else if column.key === 'kind'}{t(`school.productKind.${row.kind}`)}
		{:else if column.key === 'price'}
			{formatPrice(row.amountMinor, row.currency, currentLocale())}
		{:else if column.key === 'status'}{t(`pages.status.${row.status}`)}
		{/if}
	{/snippet}
	{#snippet empty()}
		<EmptyState icon={Package} title={t('school.product.empty')} />
	{/snippet}
</DataTable>
