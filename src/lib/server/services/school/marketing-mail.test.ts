import { and, eq } from 'drizzle-orm';
import { afterAll, describe, expect, it } from 'vitest';
import { auditLog } from '../../db/schema/service';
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

	it('dry-run counts no_phone and returns email sample; member forbidden; bad segment invalid', async () => {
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
			if (dry.ok) {
				expect(dry.count).toBeGreaterThanOrEqual(1);
				expect(dry.emails?.length).toBeGreaterThanOrEqual(1);
				expect(dry.sent).toBe(0);
			}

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

			expect(
				await sendSchoolMarketing(
					tx,
					{ id: admin.id, role: 'admin' },
					{ segment: '', subject: 'Hello', html: '<p>Hi</p>', text: 'Hi', dryRun: true },
					{ ip: null, send: async () => undefined, now: NOW }
				)
			).toEqual({ ok: false, reason: 'invalid' });
		});
	});

	it('send without preview fails need_preview; preview then send writes audit', async () => {
		await inRollback(async (tx) => {
			const admin = await insertUser(tx, { role: 'admin', emailVerified: true });
			await insertUser(tx, { role: 'member', emailVerified: true, phone: null });
			const sent: string[] = [];

			expect(
				await sendSchoolMarketing(
					tx,
					{ id: admin.id, role: 'admin' },
					{
						segment: 'no_phone',
						subject: 'Blast',
						html: '<p>Hi</p>',
						text: 'Hi',
						dryRun: false
					},
					{ ip: '127.0.0.1', send: async () => undefined, now: NOW }
				)
			).toEqual({ ok: false, reason: 'need_preview' });

			const dry = await sendSchoolMarketing(
				tx,
				{ id: admin.id, role: 'admin' },
				{
					segment: 'no_phone',
					subject: 'Blast',
					html: '<p>Hi</p>',
					text: 'Hi',
					dryRun: true
				},
				{ ip: null, send: async () => undefined, now: NOW }
			);
			expect(dry.ok).toBe(true);

			const result = await sendSchoolMarketing(
				tx,
				{ id: admin.id, role: 'admin' },
				{
					segment: 'no_phone',
					subject: 'Blast',
					html: '<p>Hi</p>',
					text: 'Hi',
					dryRun: false
				},
				{
					ip: '127.0.0.1',
					send: async (mail) => {
						sent.push(mail.to);
					},
					now: NOW
				}
			);
			expect(result.ok).toBe(true);
			if (result.ok) expect(result.sent).toBeGreaterThanOrEqual(1);
			expect(sent.length).toBeGreaterThanOrEqual(1);

			const [entry] = await tx
				.select()
				.from(auditLog)
				.where(and(eq(auditLog.actorId, admin.id), eq(auditLog.action, 'school_marketing.send')));
			expect(entry).toMatchObject({
				entityType: 'school_funnel',
				entityId: null,
				after: expect.objectContaining({ segment: 'no_phone', subject: 'Blast' })
			});

			/* Stamp consumed — second send needs a new preview. */
			expect(
				await sendSchoolMarketing(
					tx,
					{ id: admin.id, role: 'admin' },
					{
						segment: 'no_phone',
						subject: 'Again',
						html: '<p>Hi</p>',
						text: 'Hi',
						dryRun: false
					},
					{ ip: '127.0.0.1', send: async () => undefined, now: NOW }
				)
			).toEqual({ ok: false, reason: 'need_preview' });
		});
	});
});
