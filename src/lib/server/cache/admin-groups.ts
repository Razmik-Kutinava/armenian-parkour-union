import type { CacheGroup } from './memory';

export const ALL_GROUPS: CacheGroup[] = [
	'settings',
	'pages',
	'posts',
	'events',
	'hero',
	'staff',
	'shop'
];

/* Media: alt texts and covers show up everywhere. A section not listed resets everything. */
const BY_SECTION: Record<string, CacheGroup[]> = {
	pages: ['pages'],
	news: ['posts'],
	events: ['events'],
	hero: ['hero'],
	settings: ['settings'],
	/* names and blocks: a hero person, a coach or judge card */
	users: ['hero', 'staff'],
	/* /donate: purposes and the recent donations list */
	'donation-purposes': ['settings'],
	payments: ['settings'],
	'point-rules': [],
	/* no video is shown on the site yet (7.2) */
	videos: [],
	products: ['shop'],
	/* a cancel returns stock (7.6) */
	orders: ['shop'],
	/* the portal is behind a sign-in and not cached (9.2) */
	training: [],
	/* the check page, the card PDF and the cabinet are not cached (10.2) */
	volunteer: [],
	/* school catalogue/slots are not on the public cache path yet (11.2) */
	school: [],
	media: ALL_GROUPS,
	audit: [],
	roles: [],
	locale: []
};

/**
 * Groups to reset after a request; only admin writes change public data (2.10).
 * Non-staff writes are refused by the admin routes, so they must not cost everyone a cold cache.
 */
export function groupsToInvalidate(method: string, pathname: string, staff: boolean): CacheGroup[] {
	if (!staff || method === 'GET' || method === 'HEAD') return [];
	if (pathname !== '/admin' && !pathname.startsWith('/admin/')) return [];
	const section = pathname.split('/')[2] ?? '';
	return Object.hasOwn(BY_SECTION, section) ? BY_SECTION[section] : ALL_GROUPS;
}
