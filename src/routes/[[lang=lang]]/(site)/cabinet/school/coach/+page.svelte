<script lang="ts">
	import { currentLocale, localizePath, t } from '#lib/i18n/index.svelte.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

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
