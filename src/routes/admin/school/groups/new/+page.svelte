<script lang="ts">
	import { t } from '#lib/i18n/index.svelte.ts';
	import GroupForm from '../GroupForm.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<svelte:head><title>{t('school.group.create')} — {t('admin.title')}</title></svelte:head>

<h1 class="mb-6 text-2xl font-bold">{t('school.group.create')}</h1>
<GroupForm
	values={form?.values ?? { status: 'draft' }}
	errors={form?.errors}
	trainers={data.trainers}
	places={data.places}
/>
