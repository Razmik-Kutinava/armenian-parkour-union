<script lang="ts">
	import { currentLocale, t } from '#lib/i18n/index.svelte.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const when = (iso: string) =>
		new Date(iso).toLocaleString(currentLocale(), {
			dateStyle: 'medium',
			timeStyle: 'short',
			timeZone: 'Asia/Yerevan'
		});
</script>

<svelte:head><title>{t('admin.nav.schoolCash')} — {t('admin.title')}</title></svelte:head>

<div class="flex flex-col gap-8">
	<h1 class="text-2xl font-bold">{t('admin.nav.schoolCash')}</h1>
	{#if form?.settled}
		<p role="status">{t('school.cash.settled')}</p>
	{/if}
	{#if form?.error}
		<p role="alert">{t('school.cash.error')}</p>
	{/if}

	<section class="flex flex-col gap-3">
		<h2 class="text-xl font-bold">{t('school.cash.overdueTitle')}</h2>
		{#if data.open.length === 0}
			<p>{t('school.cash.openEmpty')}</p>
		{:else}
			<ul class="flex flex-col gap-3">
				{#each data.open as row (row.id)}
					<li class="flex flex-col gap-1 rounded-md border border-line bg-surface p-4">
						<p class="font-bold">
							{t('school.cash.col.coach')}: {row.coach}
							{#if row.overdue}
								— {t('school.cash.overdueBadge')}
							{/if}
						</p>
						<p>{t('school.cash.col.pupil')}: {row.pupil}</p>
						<p>{t('school.cash.col.amount')}: {row.amount}</p>
						{#if row.dueAt}
							<p class="text-sm">{t('school.cash.col.due')}: {when(row.dueAt)}</p>
						{/if}
					</li>
				{/each}
			</ul>
		{/if}
	</section>

	<section class="flex flex-col gap-3">
		<h2 class="text-xl font-bold">{t('admin.nav.schoolCash')}</h2>
		{#if data.rows.length === 0}
			<p>{t('school.cash.empty')}</p>
		{:else}
			<ul class="flex flex-col gap-3">
				{#each data.rows as row (row.id)}
					<li
						class="flex flex-col gap-2 rounded-md border border-line bg-surface p-4 sm:flex-row sm:items-center sm:justify-between"
					>
						<div class="flex flex-col gap-1">
							<p class="font-bold">
								{t('school.cash.col.pupil')}: {row.pupil}
							</p>
							<p>{t('school.cash.col.amount')}: {row.amount}</p>
							{#if row.depositedAt}
								<p class="text-sm">
									{t('school.cash.col.deposited')}: {when(row.depositedAt)}
								</p>
							{/if}
							{#if row.dueAt}
								<p class="text-sm">{t('school.cash.col.due')}: {when(row.dueAt)}</p>
							{/if}
						</div>
						<form method="POST" action="?/settle">
							<input type="hidden" name="saleId" value={row.id} />
							<button
								type="submit"
								class="min-h-11 rounded-md bg-navy-900 px-4 font-bold text-surface"
							>
								{t('school.cash.settle')}
							</button>
						</form>
					</li>
				{/each}
			</ul>
		{/if}
	</section>
</div>
