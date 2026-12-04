import { afterAll, describe, expect, it } from 'vitest';
import { insertUser, testDb, testDbUrl } from '../../db/test-db';
import { sanitizeMarketingHtml, sendSchoolMarketing } from './marketing-mail';

const NOW = new Date('2026-12-04T12:00:00Z');

describe('sanitizeMarketingHtml', () => {
	it('strips script and inline handlers', () => {
		expect(sanitizeMarketingHtml('<p onclick="x">Hi</p><script>alert(1)</script>')).toBe(
			'<p>Hi</p>'
		);
	});
});

describe.skipIf(!testDbUrl)('sendSchoolMarketing', () => {
	const { inRollback, close } = testDb();
	afterAll(close);

	it('dry-run counts no_phone; member forbidden; bad segment invalid', async () => {
		await inRollback(async (tx) => {
			const admin = await insertUser(tx, { role: 'admin', emailVerified: true });
			const member = await insertUser(tx, { role: 'member', emailVerified: true, phone: null });

			const dry = await sendSchoolMarketing(
				tx,
				{ id: admin.id, role: 'admin' },
				{
					segment: 'no_phone',
					subject: 'Hello',
					html: '<p>Hi</p>',
					text: 'Hi',
					dryRun: true
				},
				{ ip: null, send: async () => undefined, now: NOW }
			);
			expect(dry.ok).toBe(true);
			if (dry.ok) expect(dry.count).toBeGreaterThanOrEqual(1);

			expect(
				await sendSchoolMarketing(
					tx,
					{ id: member.id, role: 'member' },
					{
						segment: 'no_phone',
						subject: 'Hello',
						html: '<p>Hi</p>',
						text: 'Hi',
						dryRun: false
					},
					{ ip: null, send: async () => undefined, now: NOW }
				)
			).toEqual({ ok: false, reason: 'forbidden' });

			expect(
				await sendSchoolMarketing(
					tx,
					{ id: admin.id, role: 'admin' },
					{
						segment: 'nope',
						subject: 'Hello',
						html: '<p>Hi</p>',
						text: 'Hi',
						dryRun: true
					},
					{ ip: null, send: async () => undefined, now: NOW }
				)
			).toEqual({ ok: false, reason: 'invalid' });
		});
	});
});
