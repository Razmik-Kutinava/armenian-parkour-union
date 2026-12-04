/* 11.15d: IndexedDB queue for coach QR scans when offline. */

const DB_NAME = 'apu-coach-scan';
const STORE = 'queue';
const VERSION = 1;

export type QueuedScan = {
	id: string;
	slotId: string;
	token: string;
	queuedAt: number;
};

function openDb(): Promise<IDBDatabase> {
	return new Promise((resolve, reject) => {
		const req = indexedDB.open(DB_NAME, VERSION);
		req.onupgradeneeded = () => {
			const db = req.result;
			if (!db.objectStoreNames.contains(STORE)) {
				db.createObjectStore(STORE, { keyPath: 'id' });
			}
		};
		req.onsuccess = () => resolve(req.result);
		req.onerror = () => reject(req.error);
	});
}

function txDone(tx: IDBTransaction): Promise<void> {
	return new Promise((resolve, reject) => {
		tx.oncomplete = () => resolve();
		tx.onerror = () => reject(tx.error);
		tx.onabort = () => reject(tx.error);
	});
}

export async function enqueueScan(input: {
	slotId: string;
	token: string;
}): Promise<QueuedScan> {
	const row: QueuedScan = {
		id: crypto.randomUUID(),
		slotId: input.slotId,
		token: input.token,
		queuedAt: Date.now()
	};
	const db = await openDb();
	const tx = db.transaction(STORE, 'readwrite');
	tx.objectStore(STORE).put(row);
	await txDone(tx);
	db.close();
	return row;
}

export async function listQueuedScans(slotId: string): Promise<QueuedScan[]> {
	const db = await openDb();
	const tx = db.transaction(STORE, 'readonly');
	const req = tx.objectStore(STORE).getAll();
	const rows = await new Promise<QueuedScan[]>((resolve, reject) => {
		req.onsuccess = () => resolve((req.result as QueuedScan[]) ?? []);
		req.onerror = () => reject(req.error);
	});
	await txDone(tx);
	db.close();
	return rows.filter((r) => r.slotId === slotId).sort((a, b) => a.queuedAt - b.queuedAt);
}

export async function removeQueuedScan(id: string): Promise<void> {
	const db = await openDb();
	const tx = db.transaction(STORE, 'readwrite');
	tx.objectStore(STORE).delete(id);
	await txDone(tx);
	db.close();
}

/** Post each queued token; `post` returns true when the server accepted the attempt. */
export async function flushQueuedScans(
	slotId: string,
	post: (token: string) => Promise<boolean>
): Promise<{ sent: number; left: number }> {
	const items = await listQueuedScans(slotId);
	let sent = 0;
	for (const item of items) {
		try {
			const ok = await post(item.token);
			if (ok) {
				await removeQueuedScan(item.id);
				sent += 1;
			}
		} catch {
			break;
		}
	}
	const left = (await listQueuedScans(slotId)).length;
	return { sent, left };
}
