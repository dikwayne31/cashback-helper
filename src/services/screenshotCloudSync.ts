import { PeriodMode } from '../types';
import { base64ToBlob, blobToBase64 } from '../utils/imageCompression';
import {
  CloudScreenshotMeta,
  SCREENSHOT_ROW_PREFIX,
  SavedScreenshotRecord,
  buildScreenshotRowId,
  getPendingCloudDeletes,
  getUnsyncedScreenshots,
  markScreenshotSynced,
  parseScreenshotRowId,
  removePendingCloudDeletes,
} from '../utils/screenshotStorage';
import { getSupabaseClient, hasSupabaseConfig } from './supabaseSync';

const APP_STATE_TABLE = 'app_state';
const DOWNLOAD_BATCH_SIZE = 3;
const DELETE_BATCH_SIZE = 50;

export interface CloudScreenshotRowPayload {
  bankId: string;
  period: PeriodMode;
  fileName: string;
  createdAt: number;
  mimeType: string;
  data: string;
}

function chunkArray<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

export async function fetchCloudScreenshotsIndex(
  url: string,
  anonKey: string,
  period?: PeriodMode
): Promise<CloudScreenshotMeta[]> {
  if (!hasSupabaseConfig(url, anonKey)) {
    return [];
  }
  const client = await getSupabaseClient(url, anonKey);
  if (!client) {
    return [];
  }

  const pattern = period
    ? `${SCREENSHOT_ROW_PREFIX}${period}|%`
    : `${SCREENSHOT_ROW_PREFIX}%`;

  const { data, error } = await client
    .from(APP_STATE_TABLE)
    .select('id')
    .like('id', pattern);

  if (error) {
    throw new Error(error.message);
  }

  const parsed: CloudScreenshotMeta[] = [];
  for (const row of (data ?? []) as Array<{ id?: unknown }>) {
    if (typeof row.id !== 'string') continue;
    const meta = parseScreenshotRowId(row.id);
    if (meta) {
      parsed.push(meta);
    }
  }

  return parsed.sort((a, b) => {
    if (a.createdAt !== b.createdAt) return a.createdAt - b.createdAt;
    return a.id.localeCompare(b.id);
  });
}

export async function fetchCloudScreenshotsByRowIds(
  url: string,
  anonKey: string,
  rowIds: string[]
): Promise<SavedScreenshotRecord[]> {
  const safeRowIds = Array.from(
    new Set(rowIds.filter((id) => id.startsWith(SCREENSHOT_ROW_PREFIX)))
  );
  if (safeRowIds.length === 0 || !hasSupabaseConfig(url, anonKey)) {
    return [];
  }

  const client = await getSupabaseClient(url, anonKey);
  if (!client) {
    return [];
  }

  const results: SavedScreenshotRecord[] = [];
  for (const batch of chunkArray(safeRowIds, DOWNLOAD_BATCH_SIZE)) {
    const { data, error } = await client
      .from(APP_STATE_TABLE)
      .select('id, payload')
      .in('id', batch);

    if (error) {
      throw new Error(error.message);
    }

    for (const row of (data ?? []) as Array<{
      id?: unknown;
      payload?: unknown;
    }>) {
      if (typeof row.id !== 'string') continue;
      const meta = parseScreenshotRowId(row.id);
      if (!meta) continue;
      if (!row.payload || typeof row.payload !== 'object') continue;

      const payload = row.payload as Partial<CloudScreenshotRowPayload>;
      if (typeof payload.data !== 'string' || !payload.data) continue;

      const mimeType =
        typeof payload.mimeType === 'string' && payload.mimeType.trim()
          ? payload.mimeType.trim()
          : 'image/jpeg';

      let blob: Blob;
      try {
        blob = base64ToBlob(payload.data, mimeType);
      } catch {
        continue;
      }

      const fileName =
        typeof payload.fileName === 'string' && payload.fileName.trim()
          ? payload.fileName.trim()
          : `screenshot-${meta.id}.jpg`;
      const createdAt =
        typeof payload.createdAt === 'number' &&
        Number.isFinite(payload.createdAt)
          ? payload.createdAt
          : meta.createdAt;

      results.push({
        id: meta.id,
        bankId: meta.bankId,
        period: meta.period,
        blob,
        fileName,
        createdAt,
        synced: true,
      });
    }
  }

  return results.sort((a, b) => {
    if (a.createdAt !== b.createdAt) return a.createdAt - b.createdAt;
    return a.id.localeCompare(b.id);
  });
}

export async function uploadCloudScreenshot(
  url: string,
  anonKey: string,
  record: SavedScreenshotRecord
): Promise<void> {
  const client = await getSupabaseClient(url, anonKey);
  if (!client) {
    throw new Error('Некорректный Supabase URL или Anon Key');
  }

  const base64Data = await blobToBase64(record.blob, record.fileName);
  const payload: CloudScreenshotRowPayload = {
    bankId: record.bankId,
    period: record.period,
    fileName: record.fileName,
    createdAt: record.createdAt,
    mimeType: record.blob.type || 'image/jpeg',
    data: base64Data,
  };

  const rowId = buildScreenshotRowId(record);
  const { error } = await client
    .from(APP_STATE_TABLE)
    .upsert(
      {
        id: rowId,
        payload,
      },
      { onConflict: 'id' }
    );

  if (error) {
    throw new Error(error.message);
  }
}

export async function deleteCloudScreenshotRowIds(
  url: string,
  anonKey: string,
  rowIds: string[]
): Promise<void> {
  const safeRowIds = Array.from(
    new Set(rowIds.filter((id) => id.startsWith(SCREENSHOT_ROW_PREFIX)))
  );
  if (safeRowIds.length === 0 || !hasSupabaseConfig(url, anonKey)) {
    return;
  }

  const client = await getSupabaseClient(url, anonKey);
  if (!client) {
    return;
  }

  for (const batch of chunkArray(safeRowIds, DELETE_BATCH_SIZE)) {
    const { error } = await client
      .from(APP_STATE_TABLE)
      .delete()
      .in('id', batch);

    if (error) {
      throw new Error(error.message);
    }
  }
}

export async function deleteCloudScreenshotsForBank(
  url: string,
  anonKey: string,
  bankId: string,
  period?: PeriodMode
): Promise<void> {
  if (!hasSupabaseConfig(url, anonKey)) return;
  const index = await fetchCloudScreenshotsIndex(url, anonKey, period);
  const rowIds = index
    .filter((meta) => meta.bankId === bankId)
    .map((meta) => meta.rowId);
  await deleteCloudScreenshotRowIds(url, anonKey, rowIds);
}

export async function deleteCloudScreenshotsForPeriod(
  url: string,
  anonKey: string,
  period: PeriodMode
): Promise<void> {
  if (!hasSupabaseConfig(url, anonKey)) return;
  const index = await fetchCloudScreenshotsIndex(url, anonKey, period);
  await deleteCloudScreenshotRowIds(
    url,
    anonKey,
    index.map((meta) => meta.rowId)
  );
}

export async function clearAllCloudScreenshots(
  url: string,
  anonKey: string
): Promise<void> {
  if (!hasSupabaseConfig(url, anonKey)) return;
  const index = await fetchCloudScreenshotsIndex(url, anonKey);
  await deleteCloudScreenshotRowIds(
    url,
    anonKey,
    index.map((meta) => meta.rowId)
  );
}

export async function promoteCloudNextMonthScreenshots(
  url: string,
  anonKey: string
): Promise<void> {
  if (!hasSupabaseConfig(url, anonKey)) return;

  const [currentIndex, nextIndex] = await Promise.all([
    fetchCloudScreenshotsIndex(url, anonKey, 'current'),
    fetchCloudScreenshotsIndex(url, anonKey, 'next'),
  ]);

  const nextRecords = await fetchCloudScreenshotsByRowIds(
    url,
    anonKey,
    nextIndex.map((meta) => meta.rowId)
  );

  if (currentIndex.length > 0) {
    await deleteCloudScreenshotRowIds(
      url,
      anonKey,
      currentIndex.map((meta) => meta.rowId)
    );
  }

  for (const rec of nextRecords) {
    await uploadCloudScreenshot(url, anonKey, {
      ...rec,
      period: 'current',
      synced: true,
    });
  }

  if (nextIndex.length > 0) {
    await deleteCloudScreenshotRowIds(
      url,
      anonKey,
      nextIndex.map((meta) => meta.rowId)
    );
  }
}

export async function syncPendingScreenshotsWithCloud(
  url: string,
  anonKey: string
): Promise<void> {
  if (!hasSupabaseConfig(url, anonKey)) return;
  if (typeof navigator !== 'undefined' && !navigator.onLine) return;

  const pendingDeletes = await getPendingCloudDeletes();
  if (pendingDeletes.length > 0) {
    await deleteCloudScreenshotRowIds(url, anonKey, pendingDeletes);
    await removePendingCloudDeletes(pendingDeletes);
  }

  const unsynced = await getUnsyncedScreenshots();
  for (const rec of unsynced) {
    await uploadCloudScreenshot(url, anonKey, rec);
    await markScreenshotSynced(rec.id);
  }
}
