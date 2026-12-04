<script lang="ts">
	import { t } from '#lib/i18n/index.svelte.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<svelte:head><title>{t('admin.nav.schoolMailings')} — {t('admin.title')}</title></svelte:head>

<div class="flex flex-col gap-8">
	<h1 class="text-2xl font-bold">{t('admin.nav.schoolMailings')}</h1>
	<p>{t('school.mailings.lead')}</p>

	{#if form?.previewCount != null}
		<p role="status">{t('school.mailings.preview', { count: String(form.previewCount) })}</p>
	{/if}
	{#if form?.sent != null}
		<p role="status">
			{t('school.mailings.sent', { sent: String(form.sent), count: String(form.count) })}
		</p>
	{/if}
	{#if form?.error}
		<p role="alert">{t(`school.mailings.error.${form.error}`)}</p>
	{/if}

	<form method="POST" action="?/preview" class="flex max-w-2xl flex-col gap-3">
		<label class="flex flex-col gap-1">
			<span>{t('school.mailings.segment')}</span>
			<select name="segment" required class="min-h-11 rounded-md border border-line px-3">
				{#each data.segments as seg (seg)}
					<option value={seg}>{t(`school.funnel.seg.${seg}`)}</option>
				{/each}
			</select>
		</label>
		<label class="flex flex-col gap-1">
			<span>{t('school.mailings.subject')}</span>
			<input
				name="subject"
				required
				maxlength="200"
				class="min-h-11 rounded-md border border-line px-3"
			/>
		</label>
		<label class="flex flex-col gap-1">
			<span>{t('school.mailings.text')}</span>
			<textarea name="text" required rows="4" class="rounded-md border border-line px-3 py-2"
			></textarea>
		</label>
		<label class="flex flex-col gap-1">
			<span>{t('school.mailings.html')}</span>
			<textarea
				name="html"
				required
				rows="10"
				class="font-mono rounded-md border border-line px-3 py-2 text-sm"></textarea>
		</label>
		<div class="flex flex-wrap gap-3">
			<button
				type="submit"
				formaction="?/preview"
				class="min-h-11 rounded-md border border-line px-4 font-bold"
			>
				{t('school.mailings.previewBtn')}
			</button>
			<button
				type="submit"
				formaction="?/send"
				class="min-h-11 rounded-md bg-ink-900 px-4 font-bold text-surface"
			>
				{t('school.mailings.sendBtn')}
			</button>
		</div>
	</form>
</div>
