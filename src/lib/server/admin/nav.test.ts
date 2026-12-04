import { describe, expect, it } from 'vitest';
import type { LocalsUser, UserRole } from '../auth/session';
import { adminNav } from './nav';

const user = (role: UserRole): LocalsUser => ({
	id: 'u1',
	email: 'u@example.com',
	name: 'U',
	emailVerified: true,
	role,
	locale: 'en',
	level: null
});

const hrefs = (role: UserRole) => adminNav(user(role)).flatMap((g) => g.items.map((i) => i.href));
const groups = (role: UserRole) => adminNav(user(role)).map((g) => g.key);

/* docs/05 section 2 filtered by the matrix of docs/04 section 5.1. */
describe('adminNav', () => {
	it('editor: dashboard and content, training lessons, plus shop items', () => {
		expect(hrefs('editor')).toEqual([
			'/admin',
			'/admin/hero',
			'/admin/news',
			'/admin/pages',
			'/admin/events',
			'/admin/media',
			'/admin/training',
			'/admin/products'
		]);
		expect(groups('editor')).toEqual([
			'admin.group.overview',
			'admin.group.content',
			'admin.group.training',
			'admin.group.shop'
		]);
	});

	it('moderator: dashboard, members, practice review and attempts, moderation, points, point rules (read) and orders', () => {
		expect(hrefs('moderator')).toEqual([
			'/admin',
			'/admin/users',
			'/admin/exams',
			'/admin/certificates',
			'/admin/staff',
			'/admin/consents',
			'/admin/training/practice',
			'/admin/training/attempts',
			'/admin/videos',
			'/admin/registrations',
			'/admin/points',
			'/admin/point-rules',
			'/admin/orders'
		]);
	});

	it('admin: every section, system group last', () => {
		const all = hrefs('admin');
		expect(all).toHaveLength(41);
		expect(all).toContain('/admin/training/access');
		expect(all).toContain('/admin/training/practice');
		expect(all).toContain('/admin/training/attempts');
		expect(all).toContain('/admin/volunteer/cards');
		expect(all).toContain('/admin/volunteer/partners');
		expect(all).toContain('/admin/volunteer/requests');
		expect(all).toContain('/admin/volunteer/reports');
		expect(all).toContain('/admin/volunteer/redemptions');
		expect(all).toContain('/admin/school/places');
		expect(all).toContain('/admin/school/products');
		expect(all).toContain('/admin/school/groups');
		expect(all).toContain('/admin/school/templates');
		expect(all).toContain('/admin/school/cash');
		expect(all).toContain('/admin/school/packages');
		expect(all).toContain('/admin/school/tax-rates');
		expect(all).toContain('/admin/school/payouts');
		expect(all).toContain('/admin/school/funnel');
		expect(all).toContain('/admin/school/mailings');
		expect(all.slice(-3)).toEqual(['/admin/settings', '/admin/audit', '/admin/roles']);
		expect(groups('admin')).toEqual([
			'admin.group.overview',
			'admin.group.content',
			'admin.group.members',
			'admin.group.training',
			'admin.group.moderation',
			'admin.group.shop',
			'admin.group.volunteer',
			'admin.group.school',
			'admin.group.money',
			'admin.group.system'
		]);
	});

	it('no section of money or system for non-admins', () => {
		for (const role of ['editor', 'moderator'] as const) {
			expect(
				hrefs(role).some((h) => /payments|donation|settings|audit|roles|volunteer/.test(h))
			).toBe(false);
		}
	});

	it('member gets an empty menu', () => {
		expect(adminNav(user('member'))).toEqual([]);
	});
});
