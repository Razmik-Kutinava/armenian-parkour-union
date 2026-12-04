import { existsSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import postgres from 'postgres';

if (!process.env.DATABASE_URL && existsSync('.env')) process.loadEnvFile('.env');
const sql = postgres(process.env.DATABASE_URL ?? '', { max: 1, onnotice: () => {} });
test.afterAll(() => sql.end());

test('home page leads with the school block', async ({ page }) => {
	await page.goto('/');
	await expect(page.getByRole('heading', { level: 1, name: 'Parkour school' })).toBeVisible();
	await expect(
		page.getByText('Regular classes in Yerevan: packages, single sessions and a free trial', {
			exact: false
		})
	).toBeVisible();
	await expect(page.getByRole('link', { name: 'Go to school cabinet' })).toHaveAttribute(
		'href',
		'/cabinet/school'
	);
	const tariff = page.locator('a[href^="/cabinet/school?product="]').first();
	if ((await page.locator('a[href^="/cabinet/school?product="]').count()) > 0) {
		await expect(tariff).toHaveAttribute('href', /\/cabinet\/school\?product=/);
	}
	await expect(page.getByRole('heading', { name: 'Yerevan Parkour Fest 2027' })).toHaveCount(0);
});

test('school block is translated', async ({ page }) => {
	await page.goto('/hy');
	await expect(page.getByRole('heading', { level: 1, name: 'Պարկուրի դպրոց' })).toBeVisible();
	await expect(page.getByRole('link', { name: 'Դպրոցի կաբինետ' })).toBeVisible();
	await page.goto('/ru');
	await expect(page.getByRole('heading', { level: 1, name: 'Школа паркура' })).toBeVisible();
	await expect(page.getByRole('link', { name: 'В кабинет школы' })).toBeVisible();
});

test('home page sections in the order of docs/06 section 4.1', async ({ page }) => {
	const tag = crypto.randomUUID().slice(0, 8);
	const eventSlug = `e2e-home-${tag}`;
	const postSlug = `e2e-home-${tag}`;
	/* Events of earlier runs are still on and would take the three places. */
	await sql`update events set deleted_at = now() where slug like 'e2e-home-%' and deleted_at is null`;
	await sql`insert into events (slug, title, status, published_at, starts_at, ends_at)
		values (${eventSlug}, ${sql.json({ en: `E2e home event ${tag}` })}, 'published',
			now() - interval '1 day', now() + interval '2 hours', now() + interval '5 hours')`;
	await sql`insert into posts (slug, title, status, published_at)
		values (${postSlug}, ${sql.json({ en: `E2e home news ${tag}` })}, 'published', now())`;
	const [about] = await sql`select status from pages where slug = 'about' and deleted_at is null`;

	await page.goto('/');
	const main = page.getByRole('main');
	await expect(main.getByRole('heading', { level: 1, name: 'Parkour school' })).toBeVisible();
	await expect(main.getByRole('region', { name: 'Featured' })).toBeVisible();
	await expect(main.getByRole('link', { name: `E2e home event ${tag}` })).toHaveAttribute(
		'href',
		`/events/${eventSlug}`
	);
	await expect(main.getByRole('link', { name: 'All events' })).toHaveAttribute('href', '/events');
	await expect(main.getByRole('link', { name: `E2e home news ${tag}` })).toHaveAttribute(
		'href',
		`/news/${postSlug}`
	);
	await expect(main.getByRole('link', { name: 'All news' })).toHaveAttribute('href', '/news');
	await expect(main.getByRole('link', { name: 'Join the federation' }).last()).toHaveAttribute(
		'href',
		'/register'
	);
	await expect(main.getByRole('link', { name: 'Log in' })).toHaveAttribute('href', '/login');

	const order = ['Upcoming events', 'About the federation', 'News', 'How it works', 'Join us'];
	const expected =
		about?.status === 'published' ? order : order.filter((h) => !h.startsWith('About'));
	const headings = await main.getByRole('heading', { level: 2 }).allTextContents();
	expect(headings.map((h) => h.trim()).filter((h) => order.includes(h))).toEqual(expected);
	await expect(main.getByRole('heading', { name: 'Shop' })).toHaveCount(0);
	await expect(main.getByRole('heading', { name: 'Support' })).toHaveCount(0);

	await page.goto('/ru');
	await expect(
		page.getByRole('main').getByRole('heading', { level: 2, name: 'Ближайшие события' })
	).toBeVisible();
});
