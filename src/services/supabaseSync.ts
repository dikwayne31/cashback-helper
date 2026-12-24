import type { SupabaseClient } from '@supabase/supabase-js';
import { Bank, CategoriesByBank, CustomMerchant } from '../types';
import {
  collectBankCategoryIds,
  collectNextMonthCategoryIds,
  prunePinnedCategoryIds,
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

export interface CloudPresentFields {
  customMerchants: boolean;
  pinnedCategoryIds: boolean;
  nextMonthCategoriesByBank: boolean;
  nextMonthPinnedIds: boolean;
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
    if (parsed.protocol === 'https:') return true;
    return (
      parsed.protocol === 'http:' &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')
    );
  } catch {
    return false;
  }
}

export async function getSupabaseClient(
  url: string,
  anonKey: string
): Promise<SupabaseClient | null> {
  const trimmedUrl = url.trim();
  const trimmedKey = anonKey.trim();
  if (!hasSupabaseConfig(trimmedUrl, trimmedKey)) {
    return null;
  }

  if (cachedClient && cachedUrl === trimmedUrl && cachedKey === trimmedKey) {
    return cachedClient;
  }

  const { createClient } = await import('@supabase/supabase-js');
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

const EMPTY_PRESENT_FIELDS: CloudPresentFields = {
  customMerchants: false,
  pinnedCategoryIds: false,
  nextMonthCategoriesByBank: false,
  nextMonthPinnedIds: false,
};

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
  presentFields: CloudPresentFields;
}> {
  const client = await getSupabaseClient(url, anonKey);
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
      presentFields: EMPTY_PRESENT_FIELDS,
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
      presentFields: EMPTY_PRESENT_FIELDS,
    };
  }

  if (rawPayload && typeof rawPayload === 'object') {
    const obj = rawPayload as Record<string, unknown>;
    const hasField = (key: string): boolean =>
      Object.prototype.hasOwnProperty.call(obj, key) && obj[key] !== undefined;

    const presentFields: CloudPresentFields = {
      customMerchants: hasField('customMerchants'),
      pinnedCategoryIds: hasField('pinnedCategoryIds'),
      nextMonthCategoriesByBank: hasField('nextMonthCategoriesByBank'),
      nextMonthPinnedIds: hasField('nextMonthPinnedIds'),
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
    const rawPinnedIds = sanitizeStringArray(obj.pinnedCategoryIds);
    const rawNextMonthPinnedIds = sanitizeStringArray(obj.nextMonthPinnedIds);

    const pinnedCategoryIds =
      banksRes.banks !== null
        ? prunePinnedCategoryIds(rawPinnedIds, collectBankCategoryIds(banksRes.banks))
        : rawPinnedIds;
    const nextMonthPinnedIds = prunePinnedCategoryIds(
      rawNextMonthPinnedIds,
      collectNextMonthCategoryIds(nextMonthRes.map)
    );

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
      presentFields,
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
    presentFields: EMPTY_PRESENT_FIELDS,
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
  const client = await getSupabaseClient(url, anonKey);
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
