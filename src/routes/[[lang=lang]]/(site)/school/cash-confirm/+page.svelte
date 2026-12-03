<script lang="ts">
	import { currentLocale, localizePath, t } from '#lib/i18n/index.svelte.ts';
	import type { MessageKey } from '#lib/i18n/translate.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const key = $derived(
		(
			{
				ok: 'school.cashConfirm.ok',
				already: 'school.cashConfirm.already',
				expired: 'school.cashConfirm.expired',
				wrong_status: 'school.cashConfirm.wrong_status'
			} as Record<string, MessageKey>
		)[data.result] ?? 'school.cashConfirm.invalid'
	);
</script>

<svelte:head>
	<title>{t('school.cashConfirm.title')} — {t('site.name')}</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<article class="mx-auto flex max-w-xl flex-col gap-4 px-4 py-10 sm:py-14">
	<h1 class="text-3xl font-bold text-ink-900">{t('school.cashConfirm.title')}</h1>
	<p role="status" class="text-ink-900">{t(key)}</p>
	<p class="text-sm">
		<a class="text-navy-700 underline" href={localizePath('/cabinet/school', currentLocale())}
			>{t('cabinet.school.title')}</a
		>
	</p>
</article>
