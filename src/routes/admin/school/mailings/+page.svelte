<script lang="ts">
	import Button from '#lib/components/ui/Button.svelte';
	import Modal from '#lib/components/ui/Modal.svelte';
	import { t } from '#lib/i18n/index.svelte.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const emptyValues = { segment: '', subject: '', text: '', html: '' };
	const values = $derived(form && 'values' in form && form.values ? form.values : emptyValues);
	const previewCount = $derived(
		form && 'previewCount' in form ? (form.previewCount ?? null) : null
	);
	const previewSegment = $derived(values.segment);
	const segmentLabel = $derived(data.segments.find((seg) => seg === values.segment) ?? null);
	const emails = $derived(form?.emails ?? []);
	const more = $derived(form?.more ?? 0);
	let segment = $state('');
	let confirmOpen = $state(false);
	$effect(() => {
		if (values.segment != null) segment = values.segment;
	});
	const canSend = $derived(
		previewCount != null && previewCount > 0 && segment !== '' && segment === previewSegment
	);
</script>

<svelte:head><title>{t('admin.nav.schoolMailings')} — {t('admin.title')}</title></svelte:head>

<div class="flex flex-col gap-8">
	<h1 class="text-2xl font-bold">{t('admin.nav.schoolMailings')}</h1>
	<p>{t('school.mailings.lead')}</p>

	{#if form?.previewCount != null}
		<p role="status">{t('school.mailings.preview', { count: String(form.previewCount) })}</p>
		{#if emails.length}
			<ul class="max-h-48 overflow-auto rounded-md border border-line bg-surface px-4 py-2 text-sm">
				{#each emails as email (email)}
					<li>{email}</li>
				{/each}
			</ul>
			{#if more > 0}
				<p class="text-sm text-ink-700">{t('school.mailings.more', { count: String(more) })}</p>
			{/if}
		{/if}
	{/if}
	{#if form?.sent != null}
		<p role="status">
			{t('school.mailings.sent', { sent: String(form.sent), count: String(form.count) })}
		</p>
	{/if}
	{#if form?.error}
		<p role="alert">{t(`school.mailings.error.${form.error}`)}</p>
	{/if}

	<form id="mailings-form" method="POST" action="?/preview" class="flex max-w-2xl flex-col gap-3">
		<label class="flex flex-col gap-1">
			<span>{t('school.mailings.segment')}</span>
			<select
				name="segment"
				required
				class="min-h-11 rounded-md border border-line px-3"
				bind:value={segment}
			>
				<option value="">{t('school.mailings.segmentPlaceholder')}</option>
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
				value={values.subject ?? ''}
				class="min-h-11 rounded-md border border-line px-3"
			/>
		</label>
		<label class="flex flex-col gap-1">
			<span>{t('school.mailings.text')}</span>
			<textarea name="text" required rows="4" class="rounded-md border border-line px-3 py-2"
				>{values.text ?? ''}</textarea
			>
		</label>
		<label class="flex flex-col gap-1">
			<span>{t('school.mailings.html')}</span>
			<textarea
				name="html"
				required
				rows="10"
				class="font-mono rounded-md border border-line px-3 py-2 text-sm"
				>{values.html ?? ''}</textarea
			>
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
				type="button"
				disabled={!canSend}
				class="min-h-11 rounded-md bg-error-fg px-4 font-bold text-surface disabled:opacity-40"
				onclick={() => (confirmOpen = true)}
			>
				{t('school.mailings.sendBtn')}
			</button>
		</div>
	</form>

	<Modal bind:open={confirmOpen} title={t('school.mailings.confirmTitle')}>
		<p>
			{t('school.mailings.confirmText', {
				count: String(previewCount ?? 0),
				segment: segmentLabel
					? t(`school.funnel.seg.${segmentLabel}`)
					: t('school.mailings.segmentPlaceholder')
			})}
		</p>
		{#snippet footer()}
			<Button variant="ghost" onclick={() => (confirmOpen = false)}>{t('form.cancel')}</Button>
			<Button type="submit" form="mailings-form" formaction="?/send" variant="danger">
				{t('school.mailings.sendBtn')}
			</Button>
		{/snippet}
	</Modal>
</div>
