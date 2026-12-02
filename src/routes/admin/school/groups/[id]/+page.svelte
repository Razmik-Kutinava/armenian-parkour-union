<script lang="ts">
	import { t } from '#lib/i18n/index.svelte.ts';
	import GroupForm from '../GroupForm.svelte';
	import { groupFormValues } from '../form';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const values = $derived<Record<string, string | undefined>>(
		form?.values ?? groupFormValues(data.group)
	);
</script>

<svelte:head><title>{data.group.title.en} — {t('admin.title')}</title></svelte:head>

<h1 class="mb-6 text-2xl font-bold">{data.group.title.en}</h1>
{#if form?.saved}
	<p role="status" class="mb-4 rounded-md bg-success-bg p-3 text-sm text-success-fg">
		{t('school.saved')}
	</p>
{/if}
<GroupForm
	action="?/update"
	{values}
	errors={form?.errors}
	trainers={data.trainers}
	places={data.places}
/>
