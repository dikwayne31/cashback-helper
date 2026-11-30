import {
  AppSettings,
  Bank,
  CategoryItem,
  CustomMerchant,
  DEFAULT_GEMINI_MODEL,
  NORMALIZED_TAGS,
  NormalizedTag,
  Owner,
} from '../types';
import { createDefaultBanks, createId } from '../data/defaultBanks';

const BANKS_STORAGE_KEY = 'family-cashback-banks-v1';
const CUSTOM_MERCHANTS_STORAGE_KEY = 'family-cashback-custom-merchants-v1';
const SETTINGS_STORAGE_KEY = 'family-cashback-settings-v1';
const CURRENT_SETTINGS_VERSION = 2;

const VALID_TAGS = new Set<string>(NORMALIZED_TAGS);
const ART_AND_MUSEUM_KEYWORDS = ['искусств', 'музе', 'выставк', 'галере'];

export function migrateLegacyTag(
  tag: unknown,
  itemName = ''
): { tag: NormalizedTag; migrated: boolean } {
  if (typeof tag === 'string') {
    const trimmed = tag.trim();
    if (trimmed === 'Развлечения и культура') {
      const lowerName = itemName.toLowerCase();
      const isArtOrMuseum = ART_AND_MUSEUM_KEYWORDS.some((kw) =>
        lowerName.includes(kw)
      );
      return {
        tag: isArtOrMuseum ? 'Искусство и музеи' : 'Развлечения',
        migrated: true,
      };
    }
    if (VALID_TAGS.has(trimmed)) {
      return { tag: trimmed as NormalizedTag, migrated: false };
    }
  }
  return { tag: 'Другое', migrated: false };
}

function normalizeOwner(owner: unknown): Owner {
  return owner === 'Аня' ? 'Аня' : 'Дима';
}

function sanitizeCategory(raw: unknown): {
  category: CategoryItem | null;
  migrated: boolean;
} {
  if (!raw || typeof raw !== 'object') {
    return { category: null, migrated: false };
  }
  const item = raw as Record<string, unknown>;
  const rawName = typeof item.rawName === 'string' ? item.rawName.trim() : '';
  const percent =
    typeof item.percent === 'number' && Number.isFinite(item.percent)
      ? item.percent
      : Number(item.percent);

  if (!rawName || !Number.isFinite(percent)) {
    return { category: null, migrated: false };
  }

  const tagResult = migrateLegacyTag(item.tag, rawName);
  const condition =
    typeof item.condition === 'string' ? item.condition.trim() : '';

  return {
    category: {
      id: typeof item.id === 'string' && item.id ? item.id : createId(),
      rawName,
      percent: Math.max(0, Math.round(percent * 100) / 100),
      tag: tagResult.tag,
      selected: Boolean(item.selected),
      ...(condition ? { condition } : {}),
    },
    migrated: tagResult.migrated,
  };
}

function sanitizeBank(raw: unknown): {
  bank: Bank | null;
  migrated: boolean;
} {
  if (!raw || typeof raw !== 'object') {
    return { bank: null, migrated: false };
  }
  const item = raw as Record<string, unknown>;
  const name = typeof item.name === 'string' ? item.name.trim() : '';
  if (!name) {
    return { bank: null, migrated: false };
  }

  const limitNum =
    typeof item.limit === 'number' && Number.isFinite(item.limit)
      ? Math.max(1, Math.round(item.limit))
      : 3;

  let migrated = false;
  const categories: CategoryItem[] = [];
  if (Array.isArray(item.categories)) {
    for (const rawCat of item.categories) {
      const res = sanitizeCategory(rawCat);
      if (res.category) {
        categories.push(res.category);
        if (res.migrated) migrated = true;
      }
    }
  }

  return {
    bank: {
      id: typeof item.id === 'string' && item.id ? item.id : createId(),
      name,
      owner: normalizeOwner(item.owner),
      limit: limitNum,
      note: typeof item.note === 'string' ? item.note : '',
      categories,
    },
    migrated,
  };
}

export function sanitizeBanksListWithMeta(raw: unknown): {
  banks: Bank[] | null;
  migrated: boolean;
} {
  if (!Array.isArray(raw)) {
    return { banks: null, migrated: false };
  }
  let migrated = false;
  const banks: Bank[] = [];
  for (const rawBank of raw) {
    const res = sanitizeBank(rawBank);
    if (res.bank) {
      banks.push(res.bank);
      if (res.migrated) migrated = true;
    }
  }
  return {
    banks: banks.length > 0 ? banks : null,
    migrated,
  };
}

export function sanitizeBanksList(raw: unknown): Bank[] | null {
  return sanitizeBanksListWithMeta(raw).banks;
}

export function loadBanks(): Bank[] {
  try {
    const raw = localStorage.getItem(BANKS_STORAGE_KEY);
    if (!raw) return createDefaultBanks();
    const parsed: unknown = JSON.parse(raw);
    const { banks, migrated } = sanitizeBanksListWithMeta(parsed);
    if (!banks) return createDefaultBanks();
    if (migrated) {
      saveBanks(banks);
    }
    return banks;
  } catch {
    return createDefaultBanks();
  }
}

export function saveBanks(banks: Bank[]): void {
  try {
    localStorage.setItem(BANKS_STORAGE_KEY, JSON.stringify(banks));
  } catch {
    // Игнорируем ошибку квоты или недоступности localStorage
  }
}

function sanitizeCustomMerchant(raw: unknown): {
  merchant: CustomMerchant | null;
  migrated: boolean;
} {
  if (!raw || typeof raw !== 'object') {
    return { merchant: null, migrated: false };
  }
  const item = raw as Record<string, unknown>;
  const name = typeof item.name === 'string' ? item.name.trim() : '';
  const mcc = typeof item.mcc === 'string' ? item.mcc.trim() : '';
  if (!name || !mcc) {
    return { merchant: null, migrated: false };
  }

  const tagResult = migrateLegacyTag(item.tag, name);
  const note = typeof item.note === 'string' ? item.note.trim() : '';

  return {
    merchant: {
      id: typeof item.id === 'string' && item.id ? item.id : createId(),
      name,
      mcc,
      tag: tagResult.tag,
      ...(note ? { note } : {}),
    },
    migrated: tagResult.migrated,
  };
}

export function sanitizeCustomMerchantsListWithMeta(raw: unknown): {
  merchants: CustomMerchant[];
  migrated: boolean;
} {
  if (!Array.isArray(raw)) {
    return { merchants: [], migrated: false };
  }
  let migrated = false;
  const merchants: CustomMerchant[] = [];
  for (const rawItem of raw) {
    const res = sanitizeCustomMerchant(rawItem);
    if (res.merchant) {
      merchants.push(res.merchant);
      if (res.migrated) migrated = true;
    }
  }
  return { merchants, migrated };
}

export function sanitizeCustomMerchantsList(raw: unknown): CustomMerchant[] {
  return sanitizeCustomMerchantsListWithMeta(raw).merchants;
}

export function loadCustomMerchants(): CustomMerchant[] {
  try {
    const raw = localStorage.getItem(CUSTOM_MERCHANTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    const { merchants, migrated } = sanitizeCustomMerchantsListWithMeta(parsed);
    if (migrated) {
      saveCustomMerchants(merchants);
    }
    return merchants;
  } catch {
    return [];
  }
}

export function saveCustomMerchants(merchants: CustomMerchant[]): void {
  try {
    localStorage.setItem(
      CUSTOM_MERCHANTS_STORAGE_KEY,
      JSON.stringify(merchants)
    );
  } catch {
    // Игнорируем ошибку квоты или недоступности localStorage
  }
}

function defaultSettings(): AppSettings {
  return {
    geminiApiKey: '',
    geminiModel: DEFAULT_GEMINI_MODEL,
    supabaseUrl: '',
    supabaseAnonKey: '',
    settingsVersion: CURRENT_SETTINGS_VERSION,
  };
}

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) {
      return defaultSettings();
    }
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    const rawModel =
      typeof parsed.geminiModel === 'string' && parsed.geminiModel.trim()
        ? parsed.geminiModel.trim()
        : DEFAULT_GEMINI_MODEL;

    // Мягкая миграция старого дефолта gemini-flash-latest -> gemini-3.5-flash-lite
    const migratedModel =
      !parsed.settingsVersion && rawModel === 'gemini-flash-latest'
        ? DEFAULT_GEMINI_MODEL
        : rawModel;

    return {
      geminiApiKey:
        typeof parsed.geminiApiKey === 'string' ? parsed.geminiApiKey : '',
      geminiModel: migratedModel,
      supabaseUrl:
        typeof parsed.supabaseUrl === 'string' ? parsed.supabaseUrl : '',
      supabaseAnonKey:
        typeof parsed.supabaseAnonKey === 'string'
          ? parsed.supabaseAnonKey
          : '',
      settingsVersion: CURRENT_SETTINGS_VERSION,
    };
  } catch {
    return defaultSettings();
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(
      SETTINGS_STORAGE_KEY,
      JSON.stringify({
        ...settings,
        settingsVersion: CURRENT_SETTINGS_VERSION,
      })
    );
  } catch {
    // Игнорируем ошибку квоты или недоступности localStorage
  }
}
