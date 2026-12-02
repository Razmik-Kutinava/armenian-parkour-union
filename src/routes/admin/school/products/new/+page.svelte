<script lang="ts">
	import { t } from '#lib/i18n/index.svelte.ts';
	import ProductForm from '../ProductForm.svelte';
	import type { PageProps } from './$types';

	let { form }: PageProps = $props();
</script>

<svelte:head><title>{t('school.product.create')} — {t('admin.title')}</title></svelte:head>

<h1 class="mb-6 text-2xl font-bold">{t('school.product.create')}</h1>
<ProductForm
	values={form?.values ?? {
		kind: 'single',
		sessionsCount: '1',
		status: 'draft',
		sortOrder: '0'
	}}
	errors={form?.errors}
/>
