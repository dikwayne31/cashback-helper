import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { Bank } from '../types';
import { sanitizeBanksList } from '../utils/storage';

const APP_STATE_TABLE = 'app_state';
const APP_STATE_ROW_ID = 'main';

export interface CloudAppPayload {
  banks: Bank[];
  updatedAt: string;
}

let cachedUrl = '';
let cachedKey = '';
let cachedClient: SupabaseClient | null = null;

export function hasSupabaseConfig(url: string, anonKey: string): boolean {
  const trimmedUrl = url.trim();
  const trimmedKey = anonKey.trim();
  if (!trimmedUrl || !trimmedKey) return false;
  try {
    const parsed = new URL(trimmedUrl);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function getSupabaseClient(
  url: string,
  anonKey: string
): SupabaseClient | null {
  const trimmedUrl = url.trim();
  const trimmedKey = anonKey.trim();
  if (!hasSupabaseConfig(trimmedUrl, trimmedKey)) {
    return null;
  }

  if (cachedClient && cachedUrl === trimmedUrl && cachedKey === trimmedKey) {
    return cachedClient;
  }

  cachedUrl = trimmedUrl;
  cachedKey = trimmedKey;
  cachedClient = createClient(trimmedUrl, trimmedKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
  return cachedClient;
}

export async function fetchCloudBanks(
  url: string,
  anonKey: string
): Promise<{ exists: boolean; banks: Bank[] | null }> {
  const client = getSupabaseClient(url, anonKey);
  if (!client) {
    throw new Error('Некорректный Supabase URL или Anon Key');
  }

  const { data, error } = await client
    .from(APP_STATE_TABLE)
    .select('payload')
    .eq('id', APP_STATE_ROW_ID)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  if (!data) {
    return { exists: false, banks: null };
  }

  const rawPayload = (data as { payload?: unknown }).payload;
  if (Array.isArray(rawPayload)) {
    return { exists: true, banks: sanitizeBanksList(rawPayload) };
  }

  if (rawPayload && typeof rawPayload === 'object') {
    const obj = rawPayload as { banks?: unknown };
    return { exists: true, banks: sanitizeBanksList(obj.banks) };
  }

  return { exists: true, banks: null };
}

export async function saveCloudBanks(
  url: string,
  anonKey: string,
  banks: Bank[]
): Promise<void> {
  const client = getSupabaseClient(url, anonKey);
  if (!client) {
    throw new Error('Некорректный Supabase URL или Anon Key');
  }

  const payload: CloudAppPayload = {
    banks,
    updatedAt: new Date().toISOString(),
  };

  const { error } = await client
    .from(APP_STATE_TABLE)
    .upsert(
      {
        id: APP_STATE_ROW_ID,
        payload,
      },
      { onConflict: 'id' }
    );

  if (error) {
    throw new Error(error.message);
  }
}
