<script lang="ts">
	import { t } from '#lib/i18n/index.svelte.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<svelte:head><title>{t('admin.nav.schoolPayouts')} — {t('admin.title')}</title></svelte:head>

<div class="flex flex-col gap-8">
	<h1 class="text-2xl font-bold">{t('admin.nav.schoolPayouts')}</h1>
	{#if form?.saved || form?.drafted}
		<p role="status">{t('school.saved')}</p>
	{/if}
	{#if form?.error === 'cash_hold'}
		<p role="alert">{t('school.payout.errorCashHold')}</p>
	{:else if form?.error}
		<p role="alert">{t('school.payout.error')}</p>
	{/if}

	<section class="flex flex-col gap-3">
		<h2 class="text-xl font-bold">{t('school.payout.rateTitle')}</h2>
		<form method="POST" action="?/setRate" class="flex max-w-xl flex-col gap-3">
			<label class="flex flex-col gap-1">
				<span>{t('school.payout.coach')}</span>
				<select name="coachUserId" required class="min-h-11 rounded-md border border-line px-3">
					<option value="">{t('school.template.pick')}</option>
					{#each data.coaches as c (c.id)}
						<option value={c.id}>{c.name} ({c.email})</option>
					{/each}
				</select>
			</label>
			<label class="flex flex-col gap-1">
				<span>{t('school.payout.rateAmount')}</span>
				<input
					name="amountMinor"
					type="number"
					min="1"
					required
					class="min-h-11 rounded-md border border-line px-3"
				/>
			</label>
			<label class="flex flex-col gap-1">
				<span>{t('school.tax.validFrom')}</span>
				<input
					name="validFrom"
					type="date"
					required
					class="min-h-11 rounded-md border border-line px-3"
				/>
			</label>
			<button type="submit" class="min-h-11 rounded-md bg-navy-900 px-4 font-bold text-surface">
				{t('school.payout.setRate')}
			</button>
		</form>
		{#if data.rates.length}
			<ul class="flex flex-col gap-1 text-sm">
				{#each data.rates as r (r.id)}
					<li>{r.coachUserId.slice(0, 8)}… — {r.amountMinor} {r.currency} from {r.validFrom}</li>
				{/each}
			</ul>
		{/if}
	</section>

	<section class="flex flex-col gap-3">
		<h2 class="text-xl font-bold">{t('school.payout.draftTitle')}</h2>
		<form method="POST" action="?/draft" class="flex max-w-xl flex-col gap-3">
			<label class="flex flex-col gap-1">
				<span>{t('school.payout.coach')}</span>
				<select name="coachUserId" required class="min-h-11 rounded-md border border-line px-3">
					<option value="">{t('school.template.pick')}</option>
					{#each data.coaches as c (c.id)}
						<option value={c.id}>{c.name} ({c.email})</option>
					{/each}
				</select>
			</label>
			<label class="flex flex-col gap-1">
				<span>{t('school.payout.periodFrom')}</span>
				<input
					name="periodFrom"
					type="date"
					required
					class="min-h-11 rounded-md border border-line px-3"
				/>
			</label>
			<label class="flex flex-col gap-1">
				<span>{t('school.payout.periodTo')}</span>
				<input
					name="periodTo"
					type="date"
					required
					class="min-h-11 rounded-md border border-line px-3"
				/>
			</label>
			<button type="submit" class="min-h-11 rounded-md bg-navy-900 px-4 font-bold text-surface">
				{t('school.payout.draft')}
			</button>
		</form>
	</section>

	<section class="flex flex-col gap-3">
		<h2 class="text-xl font-bold">{t('school.payout.list')}</h2>
		{#if data.payouts.length === 0}
			<p>{t('school.payout.empty')}</p>
		{:else}
			<ul class="flex flex-col gap-3">
				{#each data.payouts as p (p.id)}
					<li class="flex flex-col gap-2 rounded-md border border-line bg-surface p-4">
						<p class="font-bold">{p.periodFrom} — {p.periodTo} ({p.status})</p>
						<p>
							{t('school.payout.sessions')}: {p.sessionsCount}; gross {p.gross}; tax {p.tax};
							withhold
							{p.withhold}; net {p.net}
						</p>
						<div class="flex flex-wrap gap-2">
							{#if p.status === 'draft'}
								<form method="POST" action="?/confirm">
									<input type="hidden" name="payoutId" value={p.id} />
									<button type="submit" class="min-h-11 rounded-md border border-line px-3">
										{t('school.payout.confirm')}
									</button>
								</form>
							{/if}
							{#if p.status === 'confirmed'}
								<form method="POST" action="?/paid">
									<input type="hidden" name="payoutId" value={p.id} />
									<button type="submit" class="min-h-11 rounded-md bg-navy-900 px-3 text-surface">
										{t('school.payout.paid')}
									</button>
								</form>
							{/if}
							{#if p.status === 'draft' || p.status === 'confirmed'}
								<form method="POST" action="?/cancel">
									<input type="hidden" name="payoutId" value={p.id} />
									<button type="submit" class="min-h-11 rounded-md border border-line px-3">
										{t('school.payout.cancel')}
									</button>
								</form>
							{/if}
						</div>
					</li>
				{/each}
			</ul>
		{/if}
	</section>
</div>
