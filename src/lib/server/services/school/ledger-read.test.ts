import { afterAll, describe, expect, it } from 'vitest';
import { insertUser, testDb, testDbUrl } from '../../db/test-db';
import { schoolLedger } from '../../db/schema/school-packages';
import { bornYearsAgo } from '../consents/test-support';
import { listOwnSessionLedger } from './ledger-read';

/* docs/10 § 8 / § 10: pupil debit history from school_ledger. */

const now = new Date('2026-12-02T12:00:00Z');

describe.skipIf(!testDbUrl)('school: listOwnSessionLedger', () => {
	const { inRollback, close } = testDb();
	afterAll(close);

	it('returns only own debit-related entries newest first', async () => {
		await inRollback(async (tx) => {
			const me = await insertUser(tx, {
				emailVerified: true,
				birthDate: bornYearsAgo(15, now)
			});
			const other = await insertUser(tx, {
				emailVerified: true,
				birthDate: bornYearsAgo(15, now)
			});

			await tx.insert(schoolLedger).values([
				{
					userId: me.id,
					entryType: 'package_purchase',
					deltaSessions: 0,
					createdAt: new Date('2026-12-01T10:00:00Z')
				},
				{
					userId: me.id,
					entryType: 'session_scan',
					deltaSessions: -1,
					createdAt: new Date('2026-12-02T10:00:00Z')
				},
				{
					userId: me.id,
					entryType: 'trial_consumed',
					deltaSessions: -1,
					createdAt: new Date('2026-12-02T11:00:00Z')
				},
				{
					userId: other.id,
					entryType: 'session_manual',
					deltaSessions: -1,
					createdAt: new Date('2026-12-02T12:00:00Z')
				}
			]);

			const rows = await listOwnSessionLedger(tx, me.id);
			expect(rows.map((r) => r.entryType)).toEqual(['trial_consumed', 'session_scan']);
			expect(rows.every((r) => r.userId === me.id)).toBe(true);
		});
	});
});
