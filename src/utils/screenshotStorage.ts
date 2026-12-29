import { PeriodMode } from '../types';
import { createId } from '../data/defaultBanks';

const DB_NAME = 'family-cashback-screenshots-db';
const DB_VERSION = 2;
const STORE_NAME = 'screenshots';
const PENDING_DELETES_STORE_NAME = 'pending_deletes';
const INDEX_BY_BANK_PERIOD = 'by_bank_period';
const INDEX_BY_PERIOD = 'by_period';
const INDEX_BY_BANK = 'by_bank';

export const SCREENSHOT_ROW_PREFIX = 'shot|';
export const MAX_SAVED_SCREENSHOTS_PER_BANK = 15;

export interface SavedScreenshotRecord {
  id: string;
  bankId: string;
  period: PeriodMode;
  blob: Blob;
  fileName: string;
  createdAt: number;
  synced?: boolean;
}

export interface CloudScreenshotMeta {
  rowId: string;
  id: string;
  bankId: string;
  period: PeriodMode;
  createdAt: number;
}

export interface SaveScreenshotsResult {
  records: SavedScreenshotRecord[];
  added: SavedScreenshotRecord[];
  evicted: SavedScreenshotRecord[];
}

const memoryStore = new Map<string, SavedScreenshotRecord>();
const memoryPendingDeletes = new Set<string>();
let dbPromise: Promise<IDBDatabase | null> | null = null;

export function buildScreenshotRowId(
  rec: Pick<SavedScreenshotRecord, 'id' | 'bankId' | 'period' | 'createdAt'>
): string {
  const ts = String(Math.max(0, Math.floor(rec.createdAt))).padStart(13, '0');
  return `${SCREENSHOT_ROW_PREFIX}${rec.period}|${encodeURIComponent(
    rec.bankId
  )}|${ts}|${rec.id}`;
}

export function parseScreenshotRowId(rowId: string): CloudScreenshotMeta | null {
  if (typeof rowId !== 'string' || !rowId.startsWith(SCREENSHOT_ROW_PREFIX)) {
    return null;
  }
  const parts = rowId.split('|');
  if (parts.length !== 5) return null;
  const [, period, encodedBankId, tsRaw, id] = parts;
  if (period !== 'current' && period !== 'next') return null;
  if (!encodedBankId || !tsRaw || !id) return null;

  let bankId = '';
  try {
    bankId = decodeURIComponent(encodedBankId);
  } catch {
    return null;
  }
  if (!bankId) return null;

  const createdAt = Number(tsRaw);
  if (!Number.isFinite(createdAt) || createdAt < 0) return null;

  return {
    rowId,
    id,
    bankId,
    period,
    createdAt,
  };
}

function isIndexedDbSupported(): boolean {
  return typeof indexedDB !== 'undefined' && indexedDB !== null;
}

function openDb(): Promise<IDBDatabase | null> {
  if (!isIndexedDbSupported()) {
    return Promise.resolve(null);
  }

  if (dbPromise) {
    return dbPromise;
  }

  dbPromise = new Promise<IDBDatabase | null>((resolve) => {
    try {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
          store.createIndex(INDEX_BY_BANK_PERIOD, ['bankId', 'period'], {
            unique: false,
          });
          store.createIndex(INDEX_BY_PERIOD, 'period', { unique: false });
          store.createIndex(INDEX_BY_BANK, 'bankId', { unique: false });
        }
        if (!db.objectStoreNames.contains(PENDING_DELETES_STORE_NAME)) {
          db.createObjectStore(PENDING_DELETES_STORE_NAME, {
            keyPath: 'rowId',
          });
        }
      };

      request.onsuccess = () => {
        const db = request.result;
        db.onclose = () => {
          dbPromise = null;
        };
        db.onversionchange = () => {
          db.close();
          dbPromise = null;
        };
        resolve(db);
      };

      request.onerror = () => {
        dbPromise = null;
        resolve(null);
      };

      request.onblocked = () => {
        dbPromise = null;
        resolve(null);
      };
    } catch {
      dbPromise = null;
      resolve(null);
    }
  });

  return dbPromise;
}

function requestToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error('IndexedDB error'));
  });
}

function transactionDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onabort = () =>
      reject(tx.error ?? new Error('IndexedDB transaction aborted'));
    tx.onerror = () =>
      reject(tx.error ?? new Error('IndexedDB transaction error'));
  });
}

function sortByCreatedAtAsc(
  records: SavedScreenshotRecord[]
): SavedScreenshotRecord[] {
  return [...records].sort((a, b) => {
    if (a.createdAt !== b.createdAt) return a.createdAt - b.createdAt;
    return a.id.localeCompare(b.id);
  });
}

function getMemoryByBankPeriod(
  bankId: string,
  period: PeriodMode
): SavedScreenshotRecord[] {
  const result: SavedScreenshotRecord[] = [];
  for (const record of memoryStore.values()) {
    if (record.bankId === bankId && record.period === period) {
      result.push(record);
    }
  }
  return sortByCreatedAtAsc(result);
}

export async function getScreenshotsForBank(
  bankId: string,
  period: PeriodMode
): Promise<SavedScreenshotRecord[]> {
  const db = await openDb();
  if (!db) {
    return getMemoryByBankPeriod(bankId, period);
  }

  try {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const index = tx.objectStore(STORE_NAME).index(INDEX_BY_BANK_PERIOD);
    const records = (await requestToPromise(
      index.getAll([bankId, period])
    )) as SavedScreenshotRecord[];
    await transactionDone(tx);
    return sortByCreatedAtAsc(records ?? []);
  } catch {
    return getMemoryByBankPeriod(bankId, period);
  }
}

export async function saveRecognizedScreenshots(
  bankId: string,
  period: PeriodMode,
  items: Array<{ blob: Blob; fileName: string }>
): Promise<SaveScreenshotsResult> {
  if (items.length === 0) {
    return {
      records: await getScreenshotsForBank(bankId, period),
      added: [],
      evicted: [],
    };
  }

  const now = Date.now();
  const newRecords: SavedScreenshotRecord[] = items.map((item, idx) => ({
    id: createId(),
    bankId,
    period,
    blob: item.blob,
    fileName: item.fileName,
    createdAt: now + idx,
    synced: false,
  }));

  const saveInMemory = (): SaveScreenshotsResult => {
    for (const rec of newRecords) {
      memoryStore.set(rec.id, rec);
    }
    const existing = getMemoryByBankPeriod(bankId, period);
    if (existing.length > MAX_SAVED_SCREENSHOTS_PER_BANK) {
      const overflowCount = existing.length - MAX_SAVED_SCREENSHOTS_PER_BANK;
      const evicted = existing.slice(0, overflowCount);
      for (const rec of evicted) {
        memoryStore.delete(rec.id);
      }
      return {
        records: existing.slice(overflowCount),
        added: newRecords,
        evicted,
      };
    }
    return {
      records: existing,
      added: newRecords,
      evicted: [],
    };
  };

  const db = await openDb();
  if (!db) {
    return saveInMemory();
  }

  try {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const index = store.index(INDEX_BY_BANK_PERIOD);

    const existing = sortByCreatedAtAsc(
      ((await requestToPromise(
        index.getAll([bankId, period])
      )) as SavedScreenshotRecord[]) ?? []
    );

    for (const rec of newRecords) {
      store.put(rec);
    }

    const combined = sortByCreatedAtAsc([...existing, ...newRecords]);
    if (combined.length > MAX_SAVED_SCREENSHOTS_PER_BANK) {
      const overflowCount = combined.length - MAX_SAVED_SCREENSHOTS_PER_BANK;
      const evicted = combined.slice(0, overflowCount);
      for (const rec of evicted) {
        store.delete(rec.id);
      }
      await transactionDone(tx);
      return {
        records: combined.slice(overflowCount),
        added: newRecords,
        evicted,
      };
    }

    await transactionDone(tx);
    return {
      records: combined,
      added: newRecords,
      evicted: [],
    };
  } catch {
    return saveInMemory();
  }
}

export async function upsertSyncedScreenshots(
  records: SavedScreenshotRecord[]
): Promise<void> {
  if (records.length === 0) return;

  const normalized = records.map((rec) => ({ ...rec, synced: true }));
  for (const rec of normalized) {
    const existing = memoryStore.get(rec.id);
    if (!existing || existing.synced === true) {
      memoryStore.set(rec.id, rec);
    }
  }

  const db = await openDb();
  if (!db) return;

  try {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);

    for (const rec of normalized) {
      const existing = (await requestToPromise(
        store.get(rec.id)
      )) as SavedScreenshotRecord | undefined;
      if (!existing || existing.synced === true) {
        store.put(rec);
      }
    }

    await transactionDone(tx);
  } catch {
    // ignore storage errors
  }
}

export async function markScreenshotSynced(id: string): Promise<void> {
  const mem = memoryStore.get(id);
  if (mem) {
    memoryStore.set(id, { ...mem, synced: true });
  }

  const db = await openDb();
  if (!db) return;

  try {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const existing = (await requestToPromise(
      store.get(id)
    )) as SavedScreenshotRecord | undefined;
    if (existing) {
      store.put({ ...existing, synced: true });
    }
    await transactionDone(tx);
  } catch {
    // ignore storage errors
  }
}

export async function getUnsyncedScreenshots(): Promise<
  SavedScreenshotRecord[]
> {
  const db = await openDb();
  if (!db) {
    return sortByCreatedAtAsc(
      Array.from(memoryStore.values()).filter((rec) => rec.synced !== true)
    );
  }

  try {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const all = (await requestToPromise(
      tx.objectStore(STORE_NAME).getAll()
    )) as SavedScreenshotRecord[];
    await transactionDone(tx);
    return sortByCreatedAtAsc(
      (all ?? []).filter((rec) => rec.synced !== true)
    );
  } catch {
    return sortByCreatedAtAsc(
      Array.from(memoryStore.values()).filter((rec) => rec.synced !== true)
    );
  }
}

export async function pruneDeletedSyncedScreenshots(
  bankId: string,
  period: PeriodMode,
  validCloudIds: Set<string>
): Promise<SavedScreenshotRecord[]> {
  for (const [id, rec] of memoryStore.entries()) {
    if (
      rec.bankId === bankId &&
      rec.period === period &&
      rec.synced === true &&
      !validCloudIds.has(id)
    ) {
      memoryStore.delete(id);
    }
  }

  const db = await openDb();
  if (!db) {
    return getMemoryByBankPeriod(bankId, period);
  }

  try {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const records = (await requestToPromise(
      store.index(INDEX_BY_BANK_PERIOD).getAll([bankId, period])
    )) as SavedScreenshotRecord[];

    const kept: SavedScreenshotRecord[] = [];
    for (const rec of records ?? []) {
      if (rec.synced === true && !validCloudIds.has(rec.id)) {
        store.delete(rec.id);
      } else {
        kept.push(rec);
      }
    }

    await transactionDone(tx);
    return sortByCreatedAtAsc(kept);
  } catch {
    return getMemoryByBankPeriod(bankId, period);
  }
}

export async function addPendingCloudDeletes(rowIds: string[]): Promise<void> {
  const unique = Array.from(
    new Set(rowIds.filter((id) => id.startsWith(SCREENSHOT_ROW_PREFIX)))
  );
  if (unique.length === 0) return;

  for (const rowId of unique) {
    memoryPendingDeletes.add(rowId);
  }

  const db = await openDb();
  if (!db) return;

  try {
    const tx = db.transaction(PENDING_DELETES_STORE_NAME, 'readwrite');
    const store = tx.objectStore(PENDING_DELETES_STORE_NAME);
    for (const rowId of unique) {
      store.put({ rowId });
    }
    await transactionDone(tx);
  } catch {
    // ignore storage errors
  }
}

export async function getPendingCloudDeletes(): Promise<string[]> {
  const db = await openDb();
  if (!db) {
    return Array.from(memoryPendingDeletes);
  }

  try {
    const tx = db.transaction(PENDING_DELETES_STORE_NAME, 'readonly');
    const records = (await requestToPromise(
      tx.objectStore(PENDING_DELETES_STORE_NAME).getAll()
    )) as Array<{ rowId: string }>;
    await transactionDone(tx);
    const ids = (records ?? [])
      .map((item) => item?.rowId)
      .filter(
        (id): id is string =>
          typeof id === 'string' && id.startsWith(SCREENSHOT_ROW_PREFIX)
      );
    return Array.from(new Set([...memoryPendingDeletes, ...ids]));
  } catch {
    return Array.from(memoryPendingDeletes);
  }
}

export async function removePendingCloudDeletes(
  rowIds: string[]
): Promise<void> {
  if (rowIds.length === 0) return;

  for (const rowId of rowIds) {
    memoryPendingDeletes.delete(rowId);
  }

  const db = await openDb();
  if (!db) return;

  try {
    const tx = db.transaction(PENDING_DELETES_STORE_NAME, 'readwrite');
    const store = tx.objectStore(PENDING_DELETES_STORE_NAME);
    for (const rowId of rowIds) {
      store.delete(rowId);
    }
    await transactionDone(tx);
  } catch {
    // ignore storage errors
  }
}

export async function deleteSavedScreenshot(id: string): Promise<void> {
  memoryStore.delete(id);
  const db = await openDb();
  if (!db) return;

  try {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(id);
    await transactionDone(tx);
  } catch {
    // ignore storage errors
  }
}

export async function deleteScreenshotsForBank(
  bankId: string,
  period?: PeriodMode
): Promise<void> {
  for (const [id, record] of memoryStore.entries()) {
    if (record.bankId === bankId && (!period || record.period === period)) {
      memoryStore.delete(id);
    }
  }

  const db = await openDb();
  if (!db) return;

  try {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const records = (await requestToPromise(
      period
        ? store.index(INDEX_BY_BANK_PERIOD).getAll([bankId, period])
        : store.index(INDEX_BY_BANK).getAll(bankId)
    )) as SavedScreenshotRecord[];

    for (const rec of records ?? []) {
      store.delete(rec.id);
    }
    await transactionDone(tx);
  } catch {
    // ignore storage errors
  }
}

export async function deleteScreenshotsForPeriod(
  period: PeriodMode
): Promise<void> {
  for (const [id, record] of memoryStore.entries()) {
    if (record.period === period) {
      memoryStore.delete(id);
    }
  }

  const db = await openDb();
  if (!db) return;

  try {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const records = (await requestToPromise(
      store.index(INDEX_BY_PERIOD).getAll(period)
    )) as SavedScreenshotRecord[];

    for (const rec of records ?? []) {
      store.delete(rec.id);
    }
    await transactionDone(tx);
  } catch {
    // ignore storage errors
  }
}

export async function promoteNextMonthScreenshots(): Promise<void> {
  for (const [id, record] of memoryStore.entries()) {
    if (record.period === 'current') {
      memoryStore.delete(id);
    }
  }
  for (const [id, record] of memoryStore.entries()) {
    if (record.period === 'next') {
      memoryStore.set(id, { ...record, period: 'current' });
    }
  }

  const db = await openDb();
  if (!db) return;

  try {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const periodIndex = store.index(INDEX_BY_PERIOD);

    const currentRecords = (await requestToPromise(
      periodIndex.getAll('current')
    )) as SavedScreenshotRecord[];
    for (const rec of currentRecords ?? []) {
      store.delete(rec.id);
    }

    const nextRecords = (await requestToPromise(
      periodIndex.getAll('next')
    )) as SavedScreenshotRecord[];
    for (const rec of nextRecords ?? []) {
      store.put({ ...rec, period: 'current' });
    }

    await transactionDone(tx);
  } catch {
    // ignore storage errors
  }
}

export async function clearAllScreenshots(): Promise<void> {
  memoryStore.clear();
  memoryPendingDeletes.clear();
  const db = await openDb();
  if (!db) return;

  try {
    const tx = db.transaction(
      [STORE_NAME, PENDING_DELETES_STORE_NAME],
      'readwrite'
    );
    tx.objectStore(STORE_NAME).clear();
    tx.objectStore(PENDING_DELETES_STORE_NAME).clear();
    await transactionDone(tx);
  } catch {
    // ignore storage errors
  }
}
