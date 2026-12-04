<script lang="ts">
	import { enhance } from '$app/forms';
	import { page } from '$app/state';
	import { formatPrice } from '#lib/money.ts';
	import { currentLocale, t } from '#lib/i18n/index.svelte.ts';
	import type { PageProps } from './$types';
	import SchoolLedger from './SchoolLedger.svelte';
	import SchoolQr from './SchoolQr.svelte';
	import SchoolSlots from './SchoolSlots.svelte';

	let { data, form }: PageProps = $props();
	const canBuy = $derived(data.ready === 'ok' && data.live?.status !== 'active');
	const canAct = $derived(data.ready === 'ok');
	const focusProduct = $derived(page.url.searchParams.get('product'));
	const buyDisabled = (productId: string) =>
		!canBuy || (data.live?.status === 'pending' && data.live.productId !== productId);
</script>

<svelte:head>
	<title>{t('cabinet.school.title')} — {t('site.name')}</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<div class="flex max-w-3xl flex-col gap-8">
	<div class="flex flex-col gap-2">
		<h1 class="text-3xl font-bold text-ink-900">{t('cabinet.school.title')}</h1>
		<p class="text-ink-700">{t('cabinet.school.lead')}</p>
	</div>

	{#if form?.ordered}
		<p class="rounded-md bg-navy-100 px-3 py-2 text-ink-900" role="status">
			{t('cabinet.school.ordered')}
		</p>
	{/if}
	{#if form?.cashConfirmed}
		<p class="rounded-md bg-navy-100 px-3 py-2 text-ink-900" role="status">
			{t('cabinet.school.cashConfirmed')}
		</p>
	{/if}
	{#if form?.orderError}
		<p class="text-error-fg" role="alert">{t(form.orderError)}</p>
	{/if}
	{#if form?.cashError}
		<p class="text-error-fg" role="alert">{t('cabinet.school.cashError')}</p>
	{/if}

	{#if data.openCash}
		<section class="flex flex-col gap-3 rounded-md border border-line bg-surface p-4">
			<h2 class="text-xl font-bold text-ink-900">{t('cabinet.school.cashTitle')}</h2>
			<p class="text-ink-700">{t('cabinet.school.cashLead')}</p>
			<form method="POST" action="?/confirmCash">
				<button
					type="submit"
					class="inline-flex min-h-11 items-center justify-center rounded-md bg-navy-900 px-4 font-bold text-surface"
				>
					{t('cabinet.school.cashConfirm')}
				</button>
			</form>
		</section>
	{/if}

	{#if data.live}
		<section class="flex flex-col gap-3 rounded-md border border-line bg-surface p-4">
			<h2 class="text-xl font-bold text-ink-900">
				{data.live.status === 'active'
					? t('cabinet.school.activeTitle')
					: t('cabinet.school.pendingTitle')}
			</h2>
			<p class="text-ink-900">{data.live.title}</p>
			<p class="text-ink-700">
				{formatPrice(data.live.amountMinor, data.live.currency, currentLocale())}
				· {t('cabinet.school.remaining', { count: String(data.live.remainingSessions) })}
			</p>
			{#if data.live.status === 'pending'}
				<div class="flex flex-col gap-2">
					<h3 class="font-bold text-ink-900">{t('cabinet.school.requisites')}</h3>
					{#if data.requisites}
						<pre class="text-ink-800 text-sm whitespace-pre-wrap">{data.requisites}</pre>
					{:else}
						<p class="text-ink-700">{t('cabinet.school.noRequisites')}</p>
					{/if}
					<p class="text-sm text-ink-700">
						<span class="font-bold">{t('cabinet.school.purpose')}:</span>
						{t('cabinet.school.purposeValue', { name: data.payerName, ref: data.live.ref })}
					</p>
				</div>
			{/if}
		</section>
	{/if}

	{#if data.trial?.status === 'active'}
		<section class="rounded-md border border-line bg-surface p-4">
			<h2 class="text-xl font-bold text-ink-900">{t('cabinet.school.trialTitle')}</h2>
			<p class="text-ink-700">
				{t('cabinet.school.trialUntil', {
					date: new Date(data.trial.expiresAt).toLocaleDateString(currentLocale(), {
						dateStyle: 'long',
						timeZone: 'Asia/Yerevan'
					})
				})}
			</p>
		</section>
	{/if}

	<SchoolQr qr={data.qr} />
	<SchoolSlots slots={data.slots} {canAct} intentError={form?.intentError} />
	<SchoolLedger rows={data.ledger} />

	<section class="flex flex-col gap-4">
		<h2 class="text-xl font-bold text-ink-900">{t('cabinet.school.catalog')}</h2>
		{#if data.ready !== 'ok'}
			<p class="text-ink-700">{t('cabinet.school.blocked')}</p>
		{:else if data.products.length === 0}
			<p class="text-ink-700">{t('cabinet.school.empty')}</p>
		{:else}
			<ul class="flex flex-col gap-3">
				{#each data.products as product (product.id)}
					<li
						id="product-{product.code}"
						class="flex flex-col gap-3 rounded-md border bg-surface p-4 sm:flex-row sm:items-center sm:justify-between {focusProduct ===
						product.code
							? 'border-accent-500 ring-2 ring-accent-500/40'
							: 'border-line'}"
					>
						<div class="flex flex-col gap-1">
							<p class="font-bold text-ink-900">{product.title}</p>
							<p class="text-sm text-ink-700">
								{t('cabinet.school.sessions', { count: String(product.sessionsCount) })}
								·
								{product.durationDays
									? t('cabinet.school.duration', { days: String(product.durationDays) })
									: t('cabinet.school.noExpiry')}
							</p>
							<p class="text-ink-900">
								{formatPrice(product.amountMinor, product.currency, currentLocale())}
							</p>
						</div>
						<div class="flex flex-col gap-2 sm:items-end">
							<form method="POST" action="?/order" use:enhance>
								<input type="hidden" name="productId" value={product.id} />
								<button
									type="submit"
									class="min-h-11 rounded-md bg-navy-900 px-4 font-bold text-surface disabled:opacity-50"
									disabled={buyDisabled(product.id)}
								>
									{t('cabinet.school.buyTransfer')}
								</button>
							</form>
							<button
								type="button"
								class="min-h-11 rounded-md border border-line px-4 font-bold text-ink-500"
								disabled
							>
								{t('cabinet.school.cardSoon')}
							</button>
						</div>
					</li>
				{/each}
			</ul>
		{/if}
	</section>
</div>
