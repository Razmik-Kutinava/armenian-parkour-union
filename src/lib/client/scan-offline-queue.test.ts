import { describe, expect, it } from 'vitest';

/* IndexedDB is browser-only; keep a pure contract smoke for the module shape. */

describe('scan-offline-queue module', () => {
	it('exports queue helpers', async () => {
		const mod = await import('./scan-offline-queue');
		expect(typeof mod.enqueueScan).toBe('function');
		expect(typeof mod.listQueuedScans).toBe('function');
		expect(typeof mod.removeQueuedScan).toBe('function');
		expect(typeof mod.flushQueuedScans).toBe('function');
	});
});
