<script lang="ts">
	import { t } from '#lib/i18n/index.svelte.ts';
	import TemplateForm from '../TemplateForm.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<svelte:head><title>{t('school.template.create')} — {t('admin.title')}</title></svelte:head>

<h1 class="mb-6 text-2xl font-bold">{t('school.template.create')}</h1>
<TemplateForm
	values={form?.values ?? {
		weekday: '1',
		kind: 'regular',
		durationMinutes: '60',
		status: 'draft'
	}}
	errors={form?.errors}
	groups={data.groups}
	places={data.places}
	trainers={data.trainers}
/>
