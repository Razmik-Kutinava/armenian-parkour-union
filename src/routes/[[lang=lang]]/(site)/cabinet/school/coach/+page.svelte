<script lang="ts">
	import { currentLocale, localizePath, t } from '#lib/i18n/index.svelte.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const when = (iso: string) =>
		new Date(iso).toLocaleString(currentLocale(), {
			dateStyle: 'medium',
			timeStyle: 'short',
			timeZone: 'Asia/Yerevan'
		});
</script>

<svelte:head>
	<title>{t('cabinet.school.coachTitle')} — {t('site.name')}</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<div class="flex max-w-3xl flex-col gap-8">
	<div class="flex flex-col gap-2">
		<h1 class="text-3xl font-bold text-ink-900">{t('cabinet.school.coachTitle')}</h1>
		<p class="text-ink-700">{t('cabinet.school.coachLead')}</p>
		<p>
			<a class="underline" href={localizePath('/cabinet/school/coach/payouts', currentLocale())}>
				{t('cabinet.school.payoutsNav')}
			</a>
		</p>
	</div>

	<section class="flex flex-col gap-3">
		<h2 class="text-xl font-bold text-ink-900">{t('cabinet.school.coachGroups')}</h2>
		{#if data.groups.length === 0}
			<p class="text-ink-700">{t('cabinet.school.coachGroupsEmpty')}</p>
		{:else}
			<ul class="flex flex-col gap-2">
				{#each data.groups as group (group.id)}
					<li class="rounded-md border border-line bg-surface px-4 py-3 text-ink-900">
						{group.title}
					</li>
				{/each}
			</ul>
		{/if}
	</section>

	<section class="flex flex-col gap-3">
		<h2 class="text-xl font-bold text-ink-900">{t('cabinet.school.coachCashTitle')}</h2>
		<p class="text-ink-700">{t('cabinet.school.coachCashLead')}</p>
		{#if data.hold.cashBlocked}
			<p role="status" class="text-ink-900">{t('cabinet.school.coachCashHoldCash')}</p>
		{/if}
		{#if data.hold.scanBlocked}
			<p role="status" class="text-ink-900">{t('cabinet.school.coachCashHoldScan')}</p>
		{/if}
		{#if form?.cashReceived}
			<p role="status" class="text-ink-900">{t('cabinet.school.coachCashOk')}</p>
		{/if}
		{#if form?.cashDeposited}
			<p role="status" class="text-ink-900">{t('cabinet.school.coachCashDeposited')}</p>
		{/if}
		{#if form?.cashError}
			<p role="alert" class="text-ink-900">{t(form.cashError)}</p>
		{/if}
		<form
			method="POST"
			action="?/receiveCash"
			class="flex flex-col gap-3 rounded-md border border-line bg-surface p-4"
		>
			<label class="flex flex-col gap-1 text-sm text-ink-900">
				<span class="font-bold">{t('cabinet.school.coachCashPupil')}</span>
				<input
					name="pupilQuery"
					type="email"
					required
					class="min-h-11 rounded-md border border-line bg-bg px-3 text-ink-900"
				/>
			</label>
			<label class="flex flex-col gap-1 text-sm text-ink-900">
				<span class="font-bold">{t('cabinet.school.coachCashProduct')}</span>
				<select
					name="productId"
					required
					class="min-h-11 rounded-md border border-line bg-bg px-3 text-ink-900"
				>
					{#each data.products as product (product.id)}
						<option value={product.id}>{product.title} — {product.price}</option>
					{/each}
				</select>
			</label>
			<button
				type="submit"
				class="inline-flex min-h-11 items-center justify-center rounded-md bg-navy-900 px-4 font-bold text-surface"
			>
				{t('cabinet.school.coachCashSubmit')}
			</button>
		</form>
		{#if data.sales.length > 0}
			<h3 class="text-lg font-bold text-ink-900">{t('cabinet.school.coachCashList')}</h3>
			<ul class="flex flex-col gap-3">
				{#each data.sales as sale (sale.id)}
					<li class="flex flex-col gap-2 rounded-md border border-line bg-surface p-4">
						<p class="font-bold text-ink-900">{sale.pupil} · {sale.amount}</p>
						{#if sale.awaitingPupil}
							<p class="text-sm text-ink-700">{t('cabinet.school.coachCashAwaitConfirm')}</p>
						{:else if sale.canDeposit}
							{#if sale.overdue}
								<p class="text-sm font-bold text-ink-900">
									{t('cabinet.school.coachCashOverdue')}
								</p>
							{/if}
							{#if sale.dueAt}
								<p class="text-sm text-ink-700">
									{t('cabinet.school.coachCashDue', { date: when(sale.dueAt) })}
								</p>
							{/if}
							<form method="POST" action="?/depositCash">
								<input type="hidden" name="saleId" value={sale.id} />
								<button
									type="submit"
									class="inline-flex min-h-11 items-center justify-center rounded-md border border-navy-900 px-4 font-bold text-navy-900"
								>
									{t('cabinet.school.coachCashDeposit')}
								</button>
							</form>
						{:else if sale.deposited}
							<p class="text-sm text-ink-700">{t('cabinet.school.coachCashDeposited')}</p>
						{:else if sale.settled}
							<p class="text-sm text-ink-700">{t('cabinet.school.coachCashSettled')}</p>
						{/if}
					</li>
				{/each}
			</ul>
		{/if}
	</section>

	<section class="flex flex-col gap-3">
		<h2 class="text-xl font-bold text-ink-900">{t('cabinet.school.coachSlots')}</h2>
		{#if data.slots.length === 0}
			<p class="text-ink-700">{t('cabinet.school.coachSlotsEmpty')}</p>
		{:else}
			<ul class="flex flex-col gap-3">
				{#each data.slots as slot (slot.id)}
					<li
						class="flex flex-col gap-2 rounded-md border border-line bg-surface p-4 sm:flex-row sm:items-center sm:justify-between"
					>
						<div class="flex flex-col gap-1">
							<p class="font-bold text-ink-900">{when(slot.startsAt)}</p>
							<p class="text-sm text-ink-700">
								{slot.groupTitle} · {slot.placeTitle} · {t(
									slot.kind === 'open_free'
										? 'cabinet.school.slotKind.open_free'
										: 'cabinet.school.slotKind.regular'
								)}
							</p>
						</div>
						<a
							href={localizePath(`/cabinet/school/coach/${slot.id}`, currentLocale())}
							class="inline-flex min-h-11 items-center justify-center rounded-md bg-navy-900 px-4 font-bold text-surface"
						>
							{t('cabinet.school.coachOpenSlot')}
						</a>
					</li>
				{/each}
			</ul>
		{/if}
	</section>
</div>
