<script lang="ts">
	import { t } from '#lib/i18n/index.svelte.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head><title>{t('admin.nav.schoolFunnel')} — {t('admin.title')}</title></svelte:head>

<div class="flex flex-col gap-8">
	<h1 class="text-2xl font-bold">{t('admin.nav.schoolFunnel')}</h1>
	<p>{t('school.funnel.lead')}</p>

	<ul class="flex flex-wrap gap-3">
		<li>
			<a
				href="/admin/school/funnel"
				class="rounded-md border border-line px-3 py-2 {!data.segment
					? 'bg-ink-900 text-surface'
					: ''}"
			>
				{t('school.funnel.all')}
			</a>
		</li>
		{#each data.segments as seg (seg)}
			<li>
				<a
					href="/admin/school/funnel?segment={seg}"
					class="rounded-md border border-line px-3 py-2 {data.segment === seg
						? 'bg-ink-900 text-surface'
						: ''}"
				>
					{t(`school.funnel.seg.${seg}`)} ({data.counts[seg]})
				</a>
			</li>
		{/each}
	</ul>

	{#if data.rows.length === 0}
		<p>{t('school.funnel.empty')}</p>
	{:else}
		<ul class="flex flex-col gap-2">
			{#each data.rows as row (row.id)}
				<li class="flex flex-wrap items-baseline gap-3 rounded-md border border-line p-3">
					<a class="font-bold underline" href="/admin/users/{row.id}">{row.name}</a>
					<span>{row.email}</span>
					<span>{row.phone ?? '—'}</span>
					<span class="text-ink-600">{t(`school.funnel.seg.${row.segment}`)}</span>
				</li>
			{/each}
		</ul>
	{/if}
</div>
