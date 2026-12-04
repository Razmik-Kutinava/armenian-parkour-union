<script lang="ts">
	import { currentLocale, t } from '#lib/i18n/index.svelte.ts';
	import { localizePath } from '#lib/i18n/locales.ts';
	import { formatPrice } from '#lib/money.ts';

	type Product = {
		id: string;
		code: string;
		kind: 'single' | 'package';
		title: string;
		sessionsCount: number;
		durationDays: number | null;
		amountMinor: number;
		currency: string;
	};

	/* docs/10 § 12: school + tariffs above the rest of the home page. */
	let { products }: { products: Product[] } = $props();
	const href = (path: string) => localizePath(path, currentLocale());
	const productHref = (code: string) => href(`/cabinet/school?product=${encodeURIComponent(code)}`);
</script>

<section class="relative isolate overflow-hidden bg-navy-950 text-surface">
	<div
		class="absolute inset-0 -z-10 bg-gradient-to-br from-navy-950 via-navy-900 to-navy-800"
	></div>
	<div class="mx-auto flex max-w-page flex-col gap-8 px-6 py-16 md:px-12 md:py-20">
		<div class="flex max-w-2xl flex-col gap-3">
			<p class="text-sm font-bold tracking-widest text-accent-500 uppercase">
				{t('home.school.kicker')}
			</p>
			<h1 class="text-4xl font-bold md:text-5xl">{t('home.school.title')}</h1>
			<p class="text-lg text-navy-100">{t('home.school.lead')}</p>
		</div>

		{#if products.length}
			<ul class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
				{#each products as product (product.id)}
					<li>
						<a
							class="flex h-full flex-col gap-2 rounded-md border border-navy-700/60 bg-navy-900/50 p-5 transition-colors hover:border-accent-500 hover:bg-navy-900"
							href={productHref(product.code)}
						>
							<p class="text-lg font-bold">{product.title}</p>
							<p class="text-navy-200 text-sm">
								{t('home.school.sessions', { count: String(product.sessionsCount) })}
								·
								{product.durationDays
									? t('home.school.duration', { days: String(product.durationDays) })
									: t('home.school.noExpiry')}
							</p>
							<p class="mt-auto text-xl font-bold text-accent-500">
								{formatPrice(product.amountMinor, product.currency, currentLocale())}
							</p>
						</a>
					</li>
				{/each}
			</ul>
		{/if}

		<div>
			<a
				class="hover:bg-accent-400 inline-flex min-h-11 items-center rounded-md bg-accent-500 px-5 font-bold text-navy-950"
				href={href('/cabinet/school')}>{t('home.school.cta')}</a
			>
		</div>
	</div>
</section>
