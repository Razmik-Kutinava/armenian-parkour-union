import type postgres from 'postgres';
import type { AdminAction } from './admin-audit-map';

type SchoolAction = Extract<AdminAction, `/admin/school${string}`>;
type Post = (path: string, form?: Record<string, string>) => Promise<void>;

/** School place/product/group/template actions for admin-audit.spec.ts. */
export function schoolActions(
	sql: postgres.Sql,
	post: Post,
	postRedirect: Post
): Record<SchoolAction, () => Promise<void>> {
	const tag = () => crypto.randomUUID().slice(0, 8);
	const placeTitle = `E2e audit place ${tag()}`;
	const productCode = `e2e_p_${tag().replace(/-/g, '').slice(0, 8)}`;
	const groupTitle = `E2e audit group ${tag()}`;
	const placeId = async () =>
		(await sql`select id from training_places where title->>'en' = ${placeTitle}`)[0].id as string;
	const productId = async () =>
		(await sql`select id from school_products where code = ${productCode}`)[0].id as string;
	const groupId = async () =>
		(await sql`select id from school_groups where title->>'en' = ${groupTitle}`)[0].id as string;

	const trainer = async () => {
		const [user] = await sql`
			insert into users (email, name, first_name, last_name, birth_date, email_verified)
			values (${`e2e-audit-trainer-${crypto.randomUUID()}@example.com`}, 'Audit Trainer', 'Audit',
				'Trainer', '1990-01-01', true)
			returning id`;
		await sql`
			insert into certificates (user_id, kind, number, public_token, issued_at, expires_at, issued_by)
			values (${user.id}, 'trainer', ${`E2E-T-${crypto.randomUUID()}`}, ${crypto.randomUUID()},
				now(), now() + interval '300 days', ${user.id})`;
		return user.id as string;
	};

	let trainerId: string | undefined;
	const trainerOnce = async () => (trainerId ??= await trainer());

	const placeForm = {
		'title.en': placeTitle,
		status: 'draft',
		sortOrder: '0'
	};
	const productForm = {
		code: productCode,
		kind: 'single',
		'title.en': 'Audit product',
		sessionsCount: '1',
		amountMinor: '3000',
		status: 'draft',
		sortOrder: '0'
	};

	return {
		'/admin/school/places/new?/default': () => postRedirect('/admin/school/places/new', placeForm),
		'/admin/school/places/[id]?/update': async () =>
			post(`/admin/school/places/${await placeId()}?/update`, {
				...placeForm,
				address: 'Audit street'
			}),
		'/admin/school/products/new?/default': () =>
			postRedirect('/admin/school/products/new', productForm),
		'/admin/school/products/[id]?/update': async () =>
			post(`/admin/school/products/${await productId()}?/update`, {
				...productForm,
				'title.en': 'Audit product updated'
			}),
		'/admin/school/groups/new?/default': async () =>
			postRedirect('/admin/school/groups/new', {
				'title.en': groupTitle,
				trainerUserId: await trainerOnce(),
				status: 'draft'
			}),
		'/admin/school/groups/[id]?/update': async () =>
			post(`/admin/school/groups/${await groupId()}?/update`, {
				'title.en': groupTitle,
				trainerUserId: await trainerOnce(),
				status: 'draft'
			}),
		'/admin/school/templates/new?/default': async () => {
			const tid = await trainerOnce();
			const [place] = await sql`
				insert into training_places (title, status)
				values (${sql.json({ en: `E2e tpl place ${tag()}` })}, 'draft') returning id`;
			const [group] = await sql`
				insert into school_groups (title, trainer_user_id, status)
				values (${sql.json({ en: `E2e tpl group ${tag()}` })}, ${tid}, 'draft') returning id`;
			await postRedirect('/admin/school/templates/new', {
				groupId: group.id,
				placeId: place.id,
				trainerUserId: tid,
				weekday: '1',
				startTime: '18:00',
				durationMinutes: '60',
				kind: 'regular',
				status: 'draft'
			});
		},
		'/admin/school/templates/[id]?/update': async () => {
			const tid = await trainerOnce();
			const [place] = await sql`
				insert into training_places (title, status)
				values (${sql.json({ en: `E2e tpl2 place ${tag()}` })}, 'draft') returning id`;
			const [group] = await sql`
				insert into school_groups (title, trainer_user_id, status)
				values (${sql.json({ en: `E2e tpl2 group ${tag()}` })}, ${tid}, 'draft') returning id`;
			const [tpl] = await sql`
				insert into school_slot_templates
					(group_id, place_id, trainer_user_id, weekday, start_time, duration_minutes, kind, status)
				values (${group.id}, ${place.id}, ${tid}, 2, '17:00', 60, 'regular', 'draft')
				returning id`;
			await post(`/admin/school/templates/${tpl.id}?/update`, {
				groupId: group.id,
				placeId: place.id,
				trainerUserId: tid,
				weekday: '2',
				startTime: '17:30',
				durationMinutes: '60',
				kind: 'regular',
				status: 'draft'
			});
		},
		'/admin/school/packages?/freeze': async () => {
			const [pupil] = await sql`
				insert into users (email, name, first_name, last_name, birth_date, email_verified)
				values (${`e2e-pkg-pupil-${crypto.randomUUID()}@example.com`}, 'Pkg Pupil', 'Pkg',
					'Pupil', '2010-01-01', true)
				returning id`;
			const [product] = await sql`
				insert into school_products
					(code, kind, title, sessions_count, duration_days, amount_minor, currency, status)
				values (${`e2e_f_${tag().replace(/-/g, '').slice(0, 8)}`}, 'package',
					${sql.json({ en: 'Freeze pkg' })}, 6, 30, 15000, 'AMD', 'published')
				returning id, code, kind, title, sessions_count, duration_days, amount_minor, currency`;
			const [pkg] = await sql`
				insert into school_packages
					(user_id, product_id, product_code, product_kind, product_title, sessions_count,
					 duration_days, amount_minor, currency, status, remaining_sessions, starts_at, ends_at)
				values (${pupil.id}, ${product.id}, ${product.code}, ${product.kind}, ${product.title},
					${product.sessions_count}, ${product.duration_days}, ${product.amount_minor},
					${product.currency}, 'active', 4, now(), now() + interval '20 days')
				returning id`;
			await post('/admin/school/packages?/freeze', { packageId: pkg.id, days: '3' });
		},
		'/admin/school/packages?/unfreeze': async () => {
			const [pupil] = await sql`
				insert into users (email, name, first_name, last_name, birth_date, email_verified)
				values (${`e2e-unf-pupil-${crypto.randomUUID()}@example.com`}, 'Unf Pupil', 'Unf',
					'Pupil', '2010-01-01', true)
				returning id`;
			const [product] = await sql`
				insert into school_products
					(code, kind, title, sessions_count, duration_days, amount_minor, currency, status)
				values (${`e2e_u_${tag().replace(/-/g, '').slice(0, 8)}`}, 'package',
					${sql.json({ en: 'Unfreeze pkg' })}, 6, 30, 15000, 'AMD', 'published')
				returning id, code, kind, title, sessions_count, duration_days, amount_minor, currency`;
			const [pkg] = await sql`
				insert into school_packages
					(user_id, product_id, product_code, product_kind, product_title, sessions_count,
					 duration_days, amount_minor, currency, status, remaining_sessions, starts_at, ends_at,
					 frozen_at, frozen_until)
				values (${pupil.id}, ${product.id}, ${product.code}, ${product.kind}, ${product.title},
					${product.sessions_count}, ${product.duration_days}, ${product.amount_minor},
					${product.currency}, 'active', 4, now(), now() + interval '20 days',
					now(), now() + interval '3 days')
				returning id`;
			await post('/admin/school/packages?/unfreeze', { packageId: pkg.id });
		},
		'/admin/school/packages?/extend': async () => {
			const [pupil] = await sql`
				insert into users (email, name, first_name, last_name, birth_date, email_verified)
				values (${`e2e-ext-pupil-${crypto.randomUUID()}@example.com`}, 'Ext Pupil', 'Ext',
					'Pupil', '2010-01-01', true)
				returning id`;
			const [product] = await sql`
				insert into school_products
					(code, kind, title, sessions_count, duration_days, amount_minor, currency, status)
				values (${`e2e_e_${tag().replace(/-/g, '').slice(0, 8)}`}, 'package',
					${sql.json({ en: 'Extend pkg' })}, 6, 30, 15000, 'AMD', 'published')
				returning id, code, kind, title, sessions_count, duration_days, amount_minor, currency`;
			const [pkg] = await sql`
				insert into school_packages
					(user_id, product_id, product_code, product_kind, product_title, sessions_count,
					 duration_days, amount_minor, currency, status, remaining_sessions, starts_at, ends_at)
				values (${pupil.id}, ${product.id}, ${product.code}, ${product.kind}, ${product.title},
					${product.sessions_count}, ${product.duration_days}, ${product.amount_minor},
					${product.currency}, 'active', 4, now(), now() + interval '20 days')
				returning id`;
			await post('/admin/school/packages?/extend', {
				packageId: pkg.id,
				days: '2',
				reason: 'audit extend'
			});
		},
		'/admin/school/packages?/returnSessions': async () => {
			const [pupil] = await sql`
				insert into users (email, name, first_name, last_name, birth_date, email_verified)
				values (${`e2e-ret-pupil-${crypto.randomUUID()}@example.com`}, 'Ret Pupil', 'Ret',
					'Pupil', '2010-01-01', true)
				returning id`;
			const [product] = await sql`
				insert into school_products
					(code, kind, title, sessions_count, duration_days, amount_minor, currency, status)
				values (${`e2e_r_${tag().replace(/-/g, '').slice(0, 8)}`}, 'package',
					${sql.json({ en: 'Return pkg' })}, 6, 30, 15000, 'AMD', 'published')
				returning id, code, kind, title, sessions_count, duration_days, amount_minor, currency`;
			const [pkg] = await sql`
				insert into school_packages
					(user_id, product_id, product_code, product_kind, product_title, sessions_count,
					 duration_days, amount_minor, currency, status, remaining_sessions, starts_at, ends_at)
				values (${pupil.id}, ${product.id}, ${product.code}, ${product.kind}, ${product.title},
					${product.sessions_count}, ${product.duration_days}, ${product.amount_minor},
					${product.currency}, 'active', 2, now(), now() + interval '20 days')
				returning id`;
			await post('/admin/school/packages?/returnSessions', {
				packageId: pkg.id,
				count: '1',
				reason: 'audit return'
			});
		},
		'/admin/school/cash?/settle': async () => {
			const tid = await trainerOnce();
			const [pupil] = await sql`
				insert into users (email, name, first_name, last_name, birth_date, email_verified)
				values (${`e2e-cash-pupil-${crypto.randomUUID()}@example.com`}, 'Cash Pupil', 'Cash',
					'Pupil', '2010-01-01', true)
				returning id`;
			const [product] = await sql`
				insert into school_products
					(code, kind, title, sessions_count, duration_days, amount_minor, currency, status)
				values (${`e2e_c_${tag().replace(/-/g, '').slice(0, 8)}`}, 'single',
					${sql.json({ en: 'Cash single' })}, 1, null, 3000, 'AMD', 'published')
				returning id, amount_minor, currency, code, kind, title, sessions_count, duration_days`;
			const providerPaymentId = crypto.randomUUID();
			const [pay] = await sql`
				insert into payments
					(user_id, kind, status, amount_minor, currency, provider, provider_payment_id, paid_at)
				values (${pupil.id}, 'school_package', 'paid', ${product.amount_minor}, ${product.currency},
					'cash', ${providerPaymentId}, now())
				returning id`;
			const [pkg] = await sql`
				insert into school_packages
					(user_id, product_id, product_code, product_kind, product_title, sessions_count,
					 duration_days, amount_minor, currency, status, remaining_sessions, payment_id,
					 starts_at)
				values (${pupil.id}, ${product.id}, ${product.code}, ${product.kind}, ${product.title},
					${product.sessions_count}, ${product.duration_days}, ${product.amount_minor},
					${product.currency}, 'active', ${product.sessions_count}, ${pay.id}, now())
				returning id`;
			const [sale] = await sql`
				insert into school_cash_sales
					(coach_user_id, pupil_user_id, package_id, payment_id, amount_minor, currency,
					 token_hash, token_expires_at, pupil_confirmed_at, deposit_due_at, coach_deposited_at)
				values (${tid}, ${pupil.id}, ${pkg.id}, ${pay.id}, ${product.amount_minor}, ${product.currency},
					${crypto.randomUUID()}, now() + interval '7 days', now(), now() + interval '2 days', now())
				returning id`;
			await post('/admin/school/cash?/settle', { saleId: sale.id });
		},
		'/admin/school/tax-rates?/add': () =>
			post('/admin/school/tax-rates?/add', {
				code: `t_${tag().replace(/-/g, '').slice(0, 6)}`,
				nameEn: 'Audit tax',
				rateBps: '1000',
				validFrom: '2026-01-01'
			}),
		'/admin/school/payouts?/setRate': async () =>
			post('/admin/school/payouts?/setRate', {
				coachUserId: await trainerOnce(),
				amountMinor: '1000',
				validFrom: '2026-01-01'
			}),
		'/admin/school/payouts?/draft': async () => {
			const tid = await trainerOnce();
			await sql`delete from school_coach_rate_versions where coach_user_id = ${tid}`;
			await sql`
				insert into school_coach_rate_versions
					(coach_user_id, amount_minor, currency, valid_from)
				values (${tid}, 1000, 'AMD', '2026-01-01')`;
			await post('/admin/school/payouts?/draft', {
				coachUserId: tid,
				periodFrom: '2026-11-01',
				periodTo: '2026-11-30'
			});
		},
		'/admin/school/payouts?/confirm': async () => {
			const tid = await trainerOnce();
			const [admin] =
				await sql`select id from users where role = 'admin' and deleted_at is null limit 1`;
			await sql`
				insert into school_coach_rate_versions (coach_user_id, amount_minor, currency, valid_from)
				select ${tid}, 1000, 'AMD', '2026-01-01'
				where not exists (
					select 1 from school_coach_rate_versions
					where coach_user_id = ${tid} and valid_to is null
				)`;
			const [payout] = await sql`
				insert into school_payouts
					(coach_user_id, period_from, period_to, status, sessions_count, gross_minor, tax_minor,
					 withhold_minor, net_minor, currency, rates_snapshot, created_by)
				values (${tid}, '2026-11-01', '2026-11-30', 'draft', 0, 0, 0, 0, 0, 'AMD',
					${sql.json({ cashSaleIds: [] })}, ${admin.id})
				returning id`;
			await post('/admin/school/payouts?/confirm', { payoutId: payout.id });
		},
		'/admin/school/payouts?/paid': async () => {
			const tid = await trainerOnce();
			const [admin] =
				await sql`select id from users where role = 'admin' and deleted_at is null limit 1`;
			const [payout] = await sql`
				insert into school_payouts
					(coach_user_id, period_from, period_to, status, sessions_count, gross_minor, tax_minor,
					 withhold_minor, net_minor, currency, rates_snapshot, created_by, confirmed_at, confirmed_by)
				values (${tid}, '2026-10-01', '2026-10-31', 'confirmed', 0, 0, 0, 0, 0, 'AMD',
					${sql.json({ cashSaleIds: [] })}, ${admin.id}, now(), ${admin.id})
				returning id`;
			await post('/admin/school/payouts?/paid', { payoutId: payout.id });
		},
		'/admin/school/payouts?/cancel': async () => {
			const tid = await trainerOnce();
			const [admin] =
				await sql`select id from users where role = 'admin' and deleted_at is null limit 1`;
			const [payout] = await sql`
				insert into school_payouts
					(coach_user_id, period_from, period_to, status, sessions_count, gross_minor, tax_minor,
					 withhold_minor, net_minor, currency, rates_snapshot, created_by)
				values (${tid}, '2026-09-01', '2026-09-30', 'draft', 0, 0, 0, 0, 0, 'AMD',
					${sql.json({ cashSaleIds: [] })}, ${admin.id})
				returning id`;
			await post('/admin/school/payouts?/cancel', { payoutId: payout.id });
		},
		'/admin/school/mailings?/send': async () => {
			/* Phone + no trial/package → no_trial; keeps the blast small amid parallel e2e users. */
			const phone = `+374 10 ${String(Math.floor(Math.random() * 1e6)).padStart(6, '0')}`;
			await sql`
				insert into users
					(email, name, first_name, last_name, birth_date, email_verified, role, status, phone)
				values (${`e2e-mail-pupil-${crypto.randomUUID()}@example.com`}, 'Mail Pupil', 'Mail',
					'Pupil', '2010-01-01', true, 'member', 'active', ${phone})`;
			const blast = {
				segment: 'no_trial',
				subject: 'E2e audit mailing',
				html: '<p>Audit blast</p>',
				text: 'Audit blast'
			};
			await post('/admin/school/mailings?/preview', blast);
			await post('/admin/school/mailings?/send', blast);
		}
	};
}
