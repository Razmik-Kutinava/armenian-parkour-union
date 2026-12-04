<script lang="ts">
	import { currentLocale, t } from '#lib/i18n/index.svelte.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const when = (iso: string) =>
		new Date(iso).toLocaleString(currentLocale(), {
			dateStyle: 'medium',
			timeStyle: 'short',
			timeZone: 'Asia/Yerevan'
		});
</script>

<svelte:head><title>{t('admin.nav.schoolPupilPackages')} — {t('admin.title')}</title></svelte:head>

<div class="flex flex-col gap-8">
	<h1 class="text-2xl font-bold">{t('admin.nav.schoolPupilPackages')}</h1>
	{#if form?.ok}
		<p role="status">{t('school.pkg.saved')}</p>
	{/if}
	{#if form?.error}
		<p role="alert">{t('school.pkg.error')}</p>
	{/if}

	<form method="GET" class="flex flex-col gap-3 sm:flex-row sm:items-end">
		<label class="flex flex-col gap-1">
			<span class="font-bold">{t('school.pkg.email')}</span>
			<input
				name="email"
				type="email"
				value={data.email}
				required
				class="min-h-11 rounded-md border border-line bg-surface px-3"
			/>
		</label>
		<button type="submit" class="min-h-11 rounded-md bg-navy-900 px-4 font-bold text-surface">
			{t('school.pkg.search')}
		</button>
	</form>

	{#if data.email && !data.pkg}
		<p>{t('school.pkg.notFound')}</p>
	{:else if data.pkg}
		{@const pkg = data.pkg}
		<section class="flex flex-col gap-3 rounded-md border border-line bg-surface p-4">
			<p class="font-bold">{pkg.email} · {pkg.productCode} · {pkg.status}</p>
			<p>{t('school.pkg.remaining')}: {pkg.remaining} / {pkg.sessions}</p>
			{#if pkg.endsAt}
				<p>{t('school.pkg.ends')}: {when(pkg.endsAt)}</p>
			{/if}
			{#if pkg.frozenUntil}
				<p>{t('school.pkg.frozenUntil')}: {when(pkg.frozenUntil)}</p>
			{/if}
		</section>

		<div class="grid gap-6 md:grid-cols-2">
			<form method="POST" action="?/freeze" class="flex flex-col gap-3">
				<input type="hidden" name="packageId" value={pkg.id} />
				<h2 class="text-lg font-bold">{t('school.pkg.freeze')}</h2>
				<label class="flex flex-col gap-1">
					<span>{t('school.pkg.days')}</span>
					<input
						name="days"
						type="number"
						min="1"
						max="14"
						value="7"
						required
						class="min-h-11 rounded-md border border-line px-3"
					/>
				</label>
				<button type="submit" class="min-h-11 rounded-md bg-navy-900 px-4 font-bold text-surface">
					{t('school.pkg.freeze')}
				</button>
			</form>

			<form method="POST" action="?/unfreeze" class="flex flex-col gap-3">
				<input type="hidden" name="packageId" value={pkg.id} />
				<h2 class="text-lg font-bold">{t('school.pkg.unfreeze')}</h2>
				<button type="submit" class="min-h-11 rounded-md bg-navy-900 px-4 font-bold text-surface">
					{t('school.pkg.unfreeze')}
				</button>
			</form>

			<form method="POST" action="?/extend" class="flex flex-col gap-3">
				<input type="hidden" name="packageId" value={pkg.id} />
				<h2 class="text-lg font-bold">{t('school.pkg.extend')}</h2>
				<label class="flex flex-col gap-1">
					<span>{t('school.pkg.days')}</span>
					<input
						name="days"
						type="number"
						min="1"
						max="365"
						value="3"
						required
						class="min-h-11 rounded-md border border-line px-3"
					/>
				</label>
				<label class="flex flex-col gap-1">
					<span>{t('school.pkg.reason')}</span>
					<input name="reason" required class="min-h-11 rounded-md border border-line px-3" />
				</label>
				<label class="flex items-center gap-2">
					<input type="checkbox" name="weather" />
					<span>{t('school.pkg.weatherFlag')}</span>
				</label>
				<button type="submit" class="min-h-11 rounded-md bg-navy-900 px-4 font-bold text-surface">
					{t('school.pkg.extend')}
				</button>
			</form>

			<form method="POST" action="?/returnSessions" class="flex flex-col gap-3">
				<input type="hidden" name="packageId" value={pkg.id} />
				<h2 class="text-lg font-bold">{t('school.pkg.return')}</h2>
				<label class="flex flex-col gap-1">
					<span>{t('school.pkg.count')}</span>
					<input
						name="count"
						type="number"
						min="1"
						value="1"
						required
						class="min-h-11 rounded-md border border-line px-3"
					/>
				</label>
				<label class="flex flex-col gap-1">
					<span>{t('school.pkg.reason')}</span>
					<input name="reason" class="min-h-11 rounded-md border border-line px-3" />
				</label>
				<button type="submit" class="min-h-11 rounded-md bg-navy-900 px-4 font-bold text-surface">
					{t('school.pkg.return')}
				</button>
			</form>
		</div>
	{/if}
</div>
