<script lang="ts">
	import { currentLocale, localizePath, t } from '#lib/i18n/index.svelte.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title>{t('cabinet.school.payoutsTitle')} — {t('site.name')}</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<div class="flex max-w-3xl flex-col gap-8">
	<div class="flex flex-col gap-2">
		<h1 class="text-3xl font-bold text-ink-900">{t('cabinet.school.payoutsTitle')}</h1>
		<p class="text-ink-700">{t('cabinet.school.payoutsLead')}</p>
	</div>

	<section class="flex flex-col gap-2">
		<h2 class="text-xl font-bold text-ink-900">{t('cabinet.school.legalTitle')}</h2>
		<p class="text-ink-700">{t('cabinet.school.legalLead')}</p>
		<ul class="flex flex-col gap-2">
			<li>
				<a class="underline" href={localizePath('/cabinet/school/coach/contract', currentLocale())}>
					{t('cabinet.school.contractLink')}
				</a>
			</li>
			<li>
				<a class="underline" href={localizePath('/cabinet/school/coach/act', currentLocale())}>
					{t('cabinet.school.actLink')}
				</a>
			</li>
		</ul>
	</section>

	<section class="flex flex-col gap-3">
		<h2 class="text-xl font-bold text-ink-900">{t('cabinet.school.payoutsList')}</h2>
		{#if data.rows.length === 0}
			<p class="text-ink-700">{t('cabinet.school.payoutsEmpty')}</p>
		{:else}
			<ul class="flex flex-col gap-3">
				{#each data.rows as row (row.id)}
					<li class="rounded-md border border-line bg-surface p-4 text-ink-900">
						<p class="font-bold">{row.periodFrom} — {row.periodTo} ({row.status})</p>
						<p>
							{t('cabinet.school.payoutsSessions')}: {row.sessionsCount}; net {row.net} (gross
							{row.gross}, tax {row.tax}, withhold {row.withhold}, other {row.other})
						</p>
					</li>
				{/each}
			</ul>
		{/if}
	</section>
</div>
