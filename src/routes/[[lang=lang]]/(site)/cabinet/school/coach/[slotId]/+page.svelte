<script lang="ts">
	import { enhance } from '$app/forms';
	import { currentLocale, localizePath, t } from '#lib/i18n/index.svelte.ts';
	import type { PageProps } from './$types';
	import CoachScanner from './CoachScanner.svelte';

	let { data, form }: PageProps = $props();

	const when = (iso: string) =>
		new Date(iso).toLocaleString(currentLocale(), {
			dateStyle: 'medium',
			timeStyle: 'short',
			timeZone: 'Asia/Yerevan'
		});
</script>

<svelte:head>
	<title>{t('cabinet.school.coachSlotTitle')} — {t('site.name')}</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<div class="flex max-w-3xl flex-col gap-8">
	<div class="flex flex-col gap-2">
		<p>
			<a
				href={localizePath('/cabinet/school/coach', currentLocale())}
				class="font-bold text-navy-700 underline underline-offset-2"
			>
				{t('cabinet.school.coachBack')}
			</a>
		</p>
		<h1 class="text-3xl font-bold text-ink-900">{t('cabinet.school.coachSlotTitle')}</h1>
		<p class="text-ink-700">
			{when(data.slot.startsAt)} · {data.slot.groupTitle} · {data.slot.placeTitle}
		</p>
		{#if data.slot.cancelledAt}
			<p role="status" class="font-bold text-ink-900">{t('cabinet.school.coach.cancelled')}</p>
		{:else}
			<div class="flex flex-wrap gap-3">
				<form method="POST" action="?/cancel">
					<input type="hidden" name="reason" value="weather" />
					<button
						type="submit"
						class="min-h-11 rounded-md border border-line bg-surface px-4 font-bold text-ink-900"
					>
						{t('cabinet.school.coach.cancelWeather')}
					</button>
				</form>
				<form method="POST" action="?/cancel">
					<input type="hidden" name="reason" value="other" />
					<button
						type="submit"
						class="min-h-11 rounded-md border border-line bg-surface px-4 font-bold text-ink-900"
					>
						{t('cabinet.school.coach.cancelOther')}
					</button>
				</form>
			</div>
		{/if}
		{#if form?.cancelled}
			<p role="status">{t('cabinet.school.coach.cancelled')}</p>
		{/if}
		{#if form?.cancelError}
			<p role="alert">{t('cabinet.school.coach.cancelError')}</p>
		{/if}
	</div>

	<section class="flex flex-col gap-3">
		<h2 class="text-xl font-bold text-ink-900">{t('cabinet.school.coachComing')}</h2>
		{#if data.intents.length === 0}
			<p class="text-ink-700">{t('cabinet.school.coachComingEmpty')}</p>
		{:else}
			<ul class="flex flex-col gap-2">
				{#each data.intents as intent (intent.userId)}
					<li class="rounded-md border border-line bg-surface px-4 py-3 text-ink-900">
						{intent.name}
						<span class="text-sm text-ink-700">({intent.email})</span>
					</li>
				{/each}
			</ul>
		{/if}
	</section>

	<CoachScanner
		slotId={data.slot.id}
		scanError={form?.scanError}
		result={form?.scanned
			? {
					scanned: true,
					kind: form.kind,
					remainingSessions: form.remainingSessions,
					repeated: form.repeated
				}
			: undefined}
	/>

	<section class="flex flex-col gap-3 rounded-md border border-line bg-surface p-4">
		<h2 class="text-xl font-bold text-ink-900">{t('cabinet.school.coachManual')}</h2>
		<p class="text-ink-700">{t('cabinet.school.coachManualLead')}</p>
		{#if form?.manualOk}
			<p class="rounded-md bg-navy-100 px-3 py-2 text-ink-900" role="status">
				{form.repeated
					? t('cabinet.school.coachResult.repeat')
					: t('cabinet.school.coachResult.manualOk', {
							name: form.pupilName ?? '',
							remaining: form.remainingSessions == null ? '—' : String(form.remainingSessions)
						})}
			</p>
		{/if}
		{#if form?.manualError}
			<p class="text-error-fg" role="alert">{t(form.manualError)}</p>
		{/if}
		<form method="POST" action="?/manual" class="flex flex-col gap-3" use:enhance>
			<label class="flex flex-col gap-1">
				<span class="font-bold text-ink-900">{t('cabinet.school.coachPupil')}</span>
				<input
					name="pupil"
					list="coming-pupils"
					class="min-h-11 rounded-md border border-line px-3 text-ink-900"
					required
				/>
				<datalist id="coming-pupils">
					{#each data.intents as intent (intent.userId)}
						<option value={intent.email}>{intent.name}</option>
					{/each}
				</datalist>
			</label>
			<label class="flex flex-col gap-1">
				<span class="font-bold text-ink-900">{t('cabinet.school.coachReason')}</span>
				<select
					name="reason"
					class="min-h-11 rounded-md border border-line px-3 text-ink-900"
					required
				>
					<option value="qr_failed">{t('cabinet.school.coachReason.qr_failed')}</option>
					<option value="network">{t('cabinet.school.coachReason.network')}</option>
					<option value="other">{t('cabinet.school.coachReason.other')}</option>
				</select>
			</label>
			<button type="submit" class="min-h-11 rounded-md bg-navy-900 px-4 font-bold text-surface">
				{t('cabinet.school.coachSubmitManual')}
			</button>
		</form>
	</section>
</div>
