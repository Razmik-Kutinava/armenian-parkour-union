<script lang="ts">
	import { t } from '#lib/i18n/index.svelte.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<svelte:head><title>{t('admin.nav.schoolTaxRates')} — {t('admin.title')}</title></svelte:head>

<div class="flex flex-col gap-8">
	<h1 class="text-2xl font-bold">{t('admin.nav.schoolTaxRates')}</h1>
	<p>{t('school.tax.lead')}</p>
	{#if form?.saved}
		<p role="status">{t('school.saved')}</p>
	{/if}
	{#if form?.error}
		<p role="alert">{t('school.tax.error')}</p>
	{/if}

	<form method="POST" action="?/add" class="flex max-w-xl flex-col gap-3">
		<label class="flex flex-col gap-1">
			<span>{t('school.tax.code')}</span>
			<input name="code" required class="min-h-11 rounded-md border border-line px-3" />
		</label>
		<label class="flex flex-col gap-1">
			<span>{t('school.tax.nameEn')}</span>
			<input name="nameEn" required class="min-h-11 rounded-md border border-line px-3" />
		</label>
		<label class="flex flex-col gap-1">
			<span>{t('school.tax.rateBps')}</span>
			<input
				name="rateBps"
				type="number"
				min="0"
				max="10000"
				required
				class="min-h-11 rounded-md border border-line px-3"
			/>
		</label>
		<label class="flex flex-col gap-1">
			<span>{t('school.tax.validFrom')}</span>
			<input
				name="validFrom"
				type="date"
				required
				class="min-h-11 rounded-md border border-line px-3"
			/>
		</label>
		<button type="submit" class="min-h-11 rounded-md bg-navy-900 px-4 font-bold text-surface">
			{t('school.tax.add')}
		</button>
	</form>

	<section class="flex flex-col gap-3">
		<h2 class="text-xl font-bold">{t('school.tax.list')}</h2>
		{#if data.rows.length === 0}
			<p>{t('school.tax.empty')}</p>
		{:else}
			<ul class="flex flex-col gap-2">
				{#each data.rows as row (row.code + row.validFrom)}
					<li class="rounded-md border border-line bg-surface p-3">
						{row.code} — {row.rateBps} bps — {row.validFrom}
						{#if row.validTo}
							→ {row.validTo}
						{/if}
					</li>
				{/each}
			</ul>
		{/if}
	</section>
</div>
