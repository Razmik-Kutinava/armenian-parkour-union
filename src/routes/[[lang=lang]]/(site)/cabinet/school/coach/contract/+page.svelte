<script lang="ts">
	import { t } from '#lib/i18n/index.svelte.ts';
</script>

<svelte:head>
	<title>{t('cabinet.school.contractTitle')} — {t('site.name')}</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<div class="flex max-w-3xl flex-col gap-4">
	<h1 class="text-3xl font-bold text-ink-900">{t('cabinet.school.contractTitle')}</h1>
	<p class="text-ink-700">{t('cabinet.school.legalStub')}</p>
</div>
