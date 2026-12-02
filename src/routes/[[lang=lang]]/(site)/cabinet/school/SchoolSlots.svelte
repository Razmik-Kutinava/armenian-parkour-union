<script lang="ts">
	import { enhance } from '$app/forms';
	import { currentLocale, t, type MessageKey } from '#lib/i18n/index.svelte.ts';

	/* docs/10 § 7.4 / § 8.1: calendar + «приду» / cancel. */

	type Slot = {
		id: string;
		startsAt: string;
		endsAt: string;
		kind: 'regular' | 'open_free';
		placeTitle: string;
		groupTitle: string;
		trainerName: string;
		coming: boolean;
	};

	let {
		slots,
		canAct,
		intentError
	}: {
		slots: Slot[];
		canAct: boolean;
		intentError?: MessageKey;
	} = $props();

	const when = (iso: string) =>
		new Date(iso).toLocaleString(currentLocale(), {
			dateStyle: 'medium',
			timeStyle: 'short',
			timeZone: 'Asia/Yerevan'
		});
</script>

<section class="flex flex-col gap-4">
	<h2 class="text-xl font-bold text-ink-900">{t('cabinet.school.slotsTitle')}</h2>
	{#if intentError}
		<p class="text-error-fg" role="alert">{t(intentError)}</p>
	{/if}
	{#if !canAct}
		<p class="text-ink-700">{t('cabinet.school.blocked')}</p>
	{:else if slots.length === 0}
		<p class="text-ink-700">{t('cabinet.school.slotsEmpty')}</p>
	{:else}
		<ul class="flex flex-col gap-3">
			{#each slots as slot (slot.id)}
				<li
					class="flex flex-col gap-3 rounded-md border border-line bg-surface p-4 sm:flex-row sm:items-center sm:justify-between"
				>
					<div class="flex flex-col gap-1">
						<p class="font-bold text-ink-900">{when(slot.startsAt)}</p>
						<p class="text-sm text-ink-700">
							{slot.groupTitle} · {slot.placeTitle} · {slot.trainerName}
						</p>
						<p class="text-sm text-ink-700">
							{t(
								slot.kind === 'open_free'
									? 'cabinet.school.slotKind.open_free'
									: 'cabinet.school.slotKind.regular'
							)}
						</p>
					</div>
					{#if slot.coming}
						<form method="POST" action="?/cancelCome" use:enhance>
							<input type="hidden" name="slotId" value={slot.id} />
							<button
								type="submit"
								class="min-h-11 rounded-md border border-line px-4 font-bold text-ink-900"
							>
								{t('cabinet.school.cancelCome')}
							</button>
						</form>
					{:else}
						<form method="POST" action="?/come" use:enhance>
							<input type="hidden" name="slotId" value={slot.id} />
							<button
								type="submit"
								class="min-h-11 rounded-md bg-navy-900 px-4 font-bold text-surface"
							>
								{t('cabinet.school.come')}
							</button>
						</form>
					{/if}
				</li>
			{/each}
		</ul>
	{/if}
</section>
