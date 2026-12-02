<script lang="ts">
	import { currentLocale, t, type MessageKey } from '#lib/i18n/index.svelte.ts';

	/* docs/10 § 10: own session debit history. */

	type Row = {
		id: string;
		entryType: string;
		deltaSessions: number;
		createdAt: Date | string;
	};

	const LABELS: Record<string, MessageKey> = {
		session_scan: 'cabinet.school.ledger.session_scan',
		session_manual: 'cabinet.school.ledger.session_manual',
		trial_consumed: 'cabinet.school.ledger.trial_consumed',
		open_free_attend: 'cabinet.school.ledger.open_free_attend',
		attend_repeat: 'cabinet.school.ledger.attend_repeat',
		session_return: 'cabinet.school.ledger.session_return',
		package_burn: 'cabinet.school.ledger.package_burn',
		reversal: 'cabinet.school.ledger.reversal'
	};

	let { rows }: { rows: Row[] } = $props();

	const when = (d: Date | string) =>
		new Date(d).toLocaleString(currentLocale(), {
			dateStyle: 'medium',
			timeStyle: 'short',
			timeZone: 'Asia/Yerevan'
		});
</script>

<section class="flex flex-col gap-4">
	<h2 class="text-xl font-bold text-ink-900">{t('cabinet.school.ledgerTitle')}</h2>
	{#if rows.length === 0}
		<p class="text-ink-700">{t('cabinet.school.ledgerEmpty')}</p>
	{:else}
		<ul class="flex flex-col gap-2">
			{#each rows as row (row.id)}
				<li class="flex flex-col gap-0.5 border-b border-line py-2 sm:flex-row sm:justify-between">
					<span class="text-ink-900"
						>{t(LABELS[row.entryType] ?? 'cabinet.school.ledger.reversal')}</span
					>
					<span class="text-sm text-ink-700">
						{row.deltaSessions > 0 ? '+' : ''}{row.deltaSessions}
						· {when(row.createdAt)}
					</span>
				</li>
			{/each}
		</ul>
	{/if}
</section>
