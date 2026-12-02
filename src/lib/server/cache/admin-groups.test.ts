import { describe, expect, it } from 'vitest';
import { ALL_GROUPS, groupsToInvalidate } from './admin-groups';

const staffWrite = (path: string, method = 'POST') => groupsToInvalidate(method, path, true);

describe('groupsToInvalidate (2.10: admin writes reset the public cache)', () => {
	it('reads never reset anything', () => {
		expect(staffWrite('/admin/news/1', 'GET')).toEqual([]);
		expect(staffWrite('/admin/news', 'HEAD')).toEqual([]);
	});

	it('only admin writes reset', () => {
		expect(staffWrite('/login')).toEqual([]);
		expect(staffWrite('/administrator')).toEqual([]);
	});

	it('a guest or member posting to /admin cannot flush the cache', () => {
		expect(groupsToInvalidate('POST', '/admin/media/1', false)).toEqual([]);
		expect(groupsToInvalidate('POST', '/admin/unknown', false)).toEqual([]);
	});

	it('each section resets its group', () => {
		expect(staffWrite('/admin/pages/1')).toEqual(['pages']);
		expect(staffWrite('/admin/news/new')).toEqual(['posts']);
		expect(staffWrite('/admin/events/1')).toEqual(['events']);
		expect(staffWrite('/admin/hero')).toEqual(['hero']);
		expect(staffWrite('/admin/settings')).toEqual(['settings']);
		expect(staffWrite('/admin/users/1')).toEqual(['hero', 'staff']);
	});

	it('coaches and judges (6.6): certificates and staff sections reset the team page', () => {
		expect(staffWrite('/admin/certificates/1')).toContain('staff');
		expect(staffWrite('/admin/staff/1')).toContain('staff');
		expect(ALL_GROUPS).toContain('staff');
	});

	it('donation purposes and payments reset /donate (settings group: purposes, recent donations)', () => {
		expect(staffWrite('/admin/donation-purposes/1')).toEqual(['settings']);
		expect(staffWrite('/admin/payments/new')).toEqual(['settings']);
	});

	it('media (alt and covers everywhere) and unknown sections reset everything', () => {
		expect(staffWrite('/admin/media/1')).toEqual(ALL_GROUPS);
		expect(staffWrite('/admin/something-new', 'DELETE')).toEqual(ALL_GROUPS);
		expect(staffWrite('/admin')).toEqual(ALL_GROUPS);
	});

	it('sections that show nothing on the site reset nothing', () => {
		/* 7.2: no video is shown on the site yet. */
		/* 9.2: the training portal is behind a sign-in and not cached. */
		for (const path of [
			'/admin/audit',
			'/admin/roles',
			'/admin/locale',
			'/admin/videos',
			'/admin/training/1/lessons',
			'/admin/school/places/1'
		]) {
			expect(staffWrite(path)).toEqual([]);
		}
	});

	it('shop (7.5): products and orders (a cancel returns stock) reset the catalog', () => {
		expect(staffWrite('/admin/products/1')).toEqual(['shop']);
		expect(staffWrite('/admin/orders/1')).toEqual(['shop']);
		expect(ALL_GROUPS).toContain('shop');
	});
});
