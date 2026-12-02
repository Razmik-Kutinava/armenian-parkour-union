<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import { t } from '#lib/i18n/index.svelte.ts';
	import type { QrSvg } from '#lib/server/services/certificates/qr-svg.ts';

	/* docs/10 § 8.2: rotating pupil QR; refresh before TTL ends. */

	let {
		qr
	}: {
		qr: { svg: QrSvg; expiresAt: string; ttlSeconds: number } | null;
	} = $props();

	$effect(() => {
		if (!qr) return;
		const ms = Math.max(1_000, new Date(qr.expiresAt).getTime() - Date.now() - 2_000);
		const id = setTimeout(() => void invalidateAll(), ms);
		return () => clearTimeout(id);
	});
</script>

<section class="flex flex-col gap-3 rounded-md border border-line bg-surface p-4">
	<h2 class="text-xl font-bold text-ink-900">{t('cabinet.school.qrTitle')}</h2>
	<p class="text-ink-700">{t('cabinet.school.qrLead')}</p>
	{#if qr}
		<svg
			role="img"
			aria-label={t('cabinet.school.qrLabel')}
			viewBox="-4 -4 {qr.svg.size + 8} {qr.svg.size + 8}"
			shape-rendering="crispEdges"
			class="h-40 w-40 self-start bg-surface text-ink-900"
		>
			<path d={qr.svg.d} fill="currentColor" />
		</svg>
		<p class="text-sm text-ink-700">
			{t('cabinet.school.qrTtl', { seconds: String(qr.ttlSeconds) })}
		</p>
	{:else}
		<p class="text-ink-700">{t('cabinet.school.qrBlocked')}</p>
	{/if}
</section>
