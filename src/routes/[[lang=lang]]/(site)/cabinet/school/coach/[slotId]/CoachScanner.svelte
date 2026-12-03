<script lang="ts">
	import { enhance } from '$app/forms';
	import { t, type MessageKey } from '#lib/i18n/index.svelte.ts';

	/* docs/10 § 8.3: BarcodeDetector when available; token field as fallback. */

	let {
		scanError,
		result
	}: {
		scanError?: MessageKey;
		result?: {
			scanned?: true;
			kind?: string;
			remainingSessions?: number | null;
			repeated?: boolean;
		};
	} = $props();

	let videoEl = $state<HTMLVideoElement | null>(null);
	let token = $state('');
	let cameraError = $state(false);
	let stream: MediaStream | null = null;

	$effect(() => {
		let cancelled = false;
		let timer: ReturnType<typeof setInterval> | undefined;
		const start = async () => {
			if (!videoEl || !('BarcodeDetector' in globalThis)) {
				cameraError = true;
				return;
			}
			try {
				stream = await navigator.mediaDevices.getUserMedia({
					video: { facingMode: 'environment' },
					audio: false
				});
				if (cancelled) {
					stream.getTracks().forEach((tr) => tr.stop());
					return;
				}
				videoEl.srcObject = stream;
				await videoEl.play();
				// @ts-expect-error BarcodeDetector is not in all TS libs
				const detector = new BarcodeDetector({ formats: ['qr_code'] });
				timer = setInterval(async () => {
					if (!videoEl || videoEl.readyState < 2) return;
					try {
						const codes = await detector.detect(videoEl);
						const value = codes[0]?.rawValue;
						if (value) token = value;
					} catch {
						/* frame skipped */
					}
				}, 500);
			} catch {
				cameraError = true;
			}
		};
		void start();
		return () => {
			cancelled = true;
			if (timer) clearInterval(timer);
			stream?.getTracks().forEach((tr) => tr.stop());
		};
	});
</script>

<section class="flex flex-col gap-3 rounded-md border border-line bg-surface p-4">
	<h2 class="text-xl font-bold text-ink-900">{t('cabinet.school.coachScan')}</h2>
	<p class="text-ink-700">{t('cabinet.school.coachScanLead')}</p>
	{#if cameraError}
		<p class="text-sm text-ink-700">{t('cabinet.school.coachCameraFallback')}</p>
	{:else}
		<video
			bind:this={videoEl}
			class="aspect-square w-full max-w-xs rounded-md bg-ink-900 object-cover"
			muted
			playsinline
		></video>
	{/if}
	{#if result?.scanned}
		<p class="rounded-md bg-navy-100 px-3 py-2 text-ink-900" role="status">
			{result.repeated
				? t('cabinet.school.coachResult.repeat')
				: t('cabinet.school.coachResult.ok', {
						remaining: result.remainingSessions == null ? '—' : String(result.remainingSessions)
					})}
		</p>
	{/if}
	{#if scanError}
		<p class="text-error-fg" role="alert">{t(scanError)}</p>
	{/if}
	<form method="POST" action="?/scan" class="flex flex-col gap-3" use:enhance>
		<label class="flex flex-col gap-1">
			<span class="font-bold text-ink-900">{t('cabinet.school.coachToken')}</span>
			<input
				name="token"
				bind:value={token}
				class="min-h-11 rounded-md border border-line px-3 text-ink-900"
				autocomplete="off"
				required
			/>
		</label>
		<button type="submit" class="min-h-11 rounded-md bg-navy-900 px-4 font-bold text-surface">
			{t('cabinet.school.coachSubmitScan')}
		</button>
	</form>
</section>
