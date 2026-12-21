import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { Bank, CategoriesByBank, CustomMerchant } from '../types';
import {
  sanitizeBanksListWithMeta,
  sanitizeCategoriesByBankWithMeta,
  sanitizeCustomMerchantsListWithMeta,
  sanitizeStringArray,
} from '../utils/storage';

const APP_STATE_TABLE = 'app_state';
const APP_STATE_ROW_ID = 'main';

export interface CloudAppPayload {
  banks: Bank[];
  customMerchants?: CustomMerchant[];
  pinnedCategoryIds?: string[];
  nextMonthCategoriesByBank?: CategoriesByBank;
  nextMonthPinnedIds?: string[];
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
): Promise<{
  exists: boolean;
  banks: Bank[] | null;
  customMerchants: CustomMerchant[];
  pinnedCategoryIds: string[];
  nextMonthCategoriesByBank: CategoriesByBank;
  nextMonthPinnedIds: string[];
  updatedAt: string | null;
  migrated: boolean;
}> {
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
    return {
      exists: false,
      banks: null,
      customMerchants: [],
      pinnedCategoryIds: [],
      nextMonthCategoriesByBank: {},
      nextMonthPinnedIds: [],
      updatedAt: null,
      migrated: false,
    };
  }

  const rawPayload = (data as { payload?: unknown }).payload;
  if (Array.isArray(rawPayload)) {
    const banksRes = sanitizeBanksListWithMeta(rawPayload);
    return {
      exists: true,
      banks: banksRes.banks,
      customMerchants: [],
      pinnedCategoryIds: [],
      nextMonthCategoriesByBank: {},
      nextMonthPinnedIds: [],
      updatedAt: null,
      migrated: banksRes.migrated,
    };
  }

  if (rawPayload && typeof rawPayload === 'object') {
    const obj = rawPayload as {
      banks?: unknown;
      customMerchants?: unknown;
      pinnedCategoryIds?: unknown;
      nextMonthCategoriesByBank?: unknown;
      nextMonthPinnedIds?: unknown;
      updatedAt?: unknown;
    };
    const banksRes = sanitizeBanksListWithMeta(obj.banks);
    const merchantsRes = sanitizeCustomMerchantsListWithMeta(obj.customMerchants);
    const validBankIds =
      banksRes.banks !== null
        ? new Set(banksRes.banks.map((b) => b.id))
        : undefined;
    const nextMonthRes = sanitizeCategoriesByBankWithMeta(
      obj.nextMonthCategoriesByBank,
      validBankIds
    );
    const pinnedCategoryIds = sanitizeStringArray(obj.pinnedCategoryIds);
    const nextMonthPinnedIds = sanitizeStringArray(obj.nextMonthPinnedIds);
    const updatedAt =
      typeof obj.updatedAt === 'string' && obj.updatedAt.trim()
        ? obj.updatedAt.trim()
        : null;

    return {
      exists: true,
      banks: banksRes.banks,
      customMerchants: merchantsRes.merchants,
      pinnedCategoryIds,
      nextMonthCategoriesByBank: nextMonthRes.map,
      nextMonthPinnedIds,
      updatedAt,
      migrated:
        banksRes.migrated || merchantsRes.migrated || nextMonthRes.migrated,
    };
  }

  return {
    exists: true,
    banks: null,
    customMerchants: [],
    pinnedCategoryIds: [],
    nextMonthCategoriesByBank: {},
    nextMonthPinnedIds: [],
    updatedAt: null,
    migrated: false,
  };
}

export async function saveCloudBanks(
  url: string,
  anonKey: string,
  banks: Bank[],
  customMerchants: CustomMerchant[] = [],
  pinnedCategoryIds: string[] = [],
  nextMonthCategoriesByBank: CategoriesByBank = {},
  nextMonthPinnedIds: string[] = [],
  updatedAt?: string
): Promise<void> {
  const client = getSupabaseClient(url, anonKey);
  if (!client) {
    throw new Error('Некорректный Supabase URL или Anon Key');
  }

  const payload: CloudAppPayload = {
    banks,
    customMerchants,
    pinnedCategoryIds,
    nextMonthCategoriesByBank,
    nextMonthPinnedIds,
    updatedAt: updatedAt ?? new Date().toISOString(),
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
