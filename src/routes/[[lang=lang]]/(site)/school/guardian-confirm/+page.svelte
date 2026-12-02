<script lang="ts">
	import { currentLocale, localizePath, t } from '#lib/i18n/index.svelte.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const key = $derived(
		data.result === 'ok'
			? 'school.guardian.ok'
			: data.result === 'already'
				? 'school.guardian.already'
				: data.result === 'expired'
					? 'school.guardian.expired'
					: 'school.guardian.invalid'
	);
</script>

<svelte:head>
	<title>{t('school.guardian.title')} — {t('site.name')}</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<article class="mx-auto flex max-w-xl flex-col gap-4 px-4 py-10 sm:py-14">
	<h1 class="text-3xl font-bold text-ink-900">{t('school.guardian.title')}</h1>
	<p role="status" class="text-ink-900">{t(key)}</p>
	<p class="text-sm">
		<a class="text-navy-700 underline" href={localizePath('/', currentLocale())}>{t('site.name')}</a
		>
	</p>
</article>
