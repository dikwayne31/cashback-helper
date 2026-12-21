import {
  AppSettings,
  Bank,
  CategoriesByBank,
  CategoryItem,
  CustomMerchant,
  DEFAULT_GEMINI_MODEL,
  LEGACY_TAG_MAP,
  NORMALIZED_TAGS,
  NormalizedTag,
  OWNERS,
  Owner,
  ThemeMode,
} from '../types';
import { createDefaultBanks, createId } from '../data/defaultBanks';
import { parseMaxCashback } from './cashbackLimit';

const BANKS_STORAGE_KEY = 'family-cashback-banks-v1';
const CUSTOM_MERCHANTS_STORAGE_KEY = 'family-cashback-custom-merchants-v1';
const SETTINGS_STORAGE_KEY = 'family-cashback-settings-v1';
const NEXT_MONTH_CATEGORIES_STORAGE_KEY =
  'family-cashback-next-month-categories-v1';
const PINNED_IDS_STORAGE_KEY = 'family-cashback-pinned-ids-v1';
const NEXT_MONTH_PINNED_IDS_STORAGE_KEY =
  'family-cashback-next-month-pinned-ids-v1';
const SELECTION_OWNERS_STORAGE_KEY = 'family-cashback-selection-owners-v1';
const COLLAPSED_TAGS_STORAGE_KEY = 'family-cashback-collapsed-tags-v1';
const PENDING_SYNC_STORAGE_KEY = 'family-cashback-pending-sync-v1';
export const THEME_STORAGE_KEY = 'family-cashback-theme-v1';
const CURRENT_SETTINGS_VERSION = 2;

export interface PendingSyncState {
  dirty: boolean;
  updatedAt: string | null;
}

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
    if (Object.prototype.hasOwnProperty.call(LEGACY_TAG_MAP, trimmed)) {
      return { tag: LEGACY_TAG_MAP[trimmed], migrated: true };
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
  const maxCashback = parseMaxCashback(item.maxCashback);

  return {
    category: {
      id: typeof item.id === 'string' && item.id ? item.id : createId(),
      rawName,
      percent: Math.max(0, Math.round(percent * 100) / 100),
      tag: tagResult.tag,
      selected: Boolean(item.selected),
      ...(condition ? { condition } : {}),
      ...(maxCashback !== null ? { maxCashback } : {}),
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
      hasCreditCard: Boolean(item.hasCreditCard),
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
  if (raw.length === 0) {
    return { banks: [], migrated: false };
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
    if (banks === null) return createDefaultBanks();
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

export function sanitizeCategoriesByBankWithMeta(
  raw: unknown,
  validBankIds?: Set<string>
): {
  map: CategoriesByBank;
  migrated: boolean;
} {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { map: {}, migrated: false };
  }

  let migrated = false;
  const map: CategoriesByBank = {};
  const entries = Object.entries(raw as Record<string, unknown>);

  for (const [bankId, rawCategories] of entries) {
    if (!bankId) continue;
    if (validBankIds && !validBankIds.has(bankId)) continue;
    if (!Array.isArray(rawCategories)) continue;

    const categories: CategoryItem[] = [];
    for (const rawCat of rawCategories) {
      const res = sanitizeCategory(rawCat);
      if (res.category) {
        categories.push(res.category);
        if (res.migrated) migrated = true;
      }
    }

    if (categories.length > 0) {
      map[bankId] = categories;
    }
  }

  return { map, migrated };
}

export function sanitizeStringArray(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const unique = new Set<string>();
  for (const item of raw) {
    if (typeof item === 'string') {
      const trimmed = item.trim();
      if (trimmed) unique.add(trimmed);
    }
  }
  return Array.from(unique);
}

export function loadNextMonthCategories(
  validBankIds?: Set<string>
): CategoriesByBank {
  try {
    const raw = localStorage.getItem(NEXT_MONTH_CATEGORIES_STORAGE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    const { map, migrated } = sanitizeCategoriesByBankWithMeta(
      parsed,
      validBankIds
    );
    if (migrated) {
      saveNextMonthCategories(map);
    }
    return map;
  } catch {
    return {};
  }
}

export function saveNextMonthCategories(map: CategoriesByBank): void {
  try {
    localStorage.setItem(
      NEXT_MONTH_CATEGORIES_STORAGE_KEY,
      JSON.stringify(map)
    );
  } catch {
    // Игнорируем ошибку квоты или недоступности localStorage
  }
}

function loadStringArrayFromStorage(key: string): string[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return sanitizeStringArray(parsed);
  } catch {
    return [];
  }
}

function saveStringArrayToStorage(key: string, ids: string[]): void {
  try {
    localStorage.setItem(key, JSON.stringify(sanitizeStringArray(ids)));
  } catch {
    // Игнорируем ошибку квоты или недоступности localStorage
  }
}

export function loadPinnedCategoryIds(): string[] {
  return loadStringArrayFromStorage(PINNED_IDS_STORAGE_KEY);
}

export function savePinnedCategoryIds(ids: string[]): void {
  saveStringArrayToStorage(PINNED_IDS_STORAGE_KEY, ids);
}

export function loadNextMonthPinnedIds(): string[] {
  return loadStringArrayFromStorage(NEXT_MONTH_PINNED_IDS_STORAGE_KEY);
}

export function saveNextMonthPinnedIds(ids: string[]): void {
  saveStringArrayToStorage(NEXT_MONTH_PINNED_IDS_STORAGE_KEY, ids);
}

export function loadSelectionOwners(): Owner[] {
  try {
    const raw = localStorage.getItem(SELECTION_OWNERS_STORAGE_KEY);
    if (!raw) return [...OWNERS];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [...OWNERS];

    const validOwners = new Set<Owner>();
    for (const item of parsed) {
      if (item === 'Дима' || item === 'Аня') {
        validOwners.add(item);
      }
    }
    return validOwners.size > 0 ? Array.from(validOwners) : [...OWNERS];
  } catch {
    return [...OWNERS];
  }
}

export function saveSelectionOwners(owners: Owner[]): void {
  try {
    const unique = Array.from(
      new Set(owners.filter((o): o is Owner => o === 'Дима' || o === 'Аня'))
    );
    const toSave = unique.length > 0 ? unique : [...OWNERS];
    localStorage.setItem(SELECTION_OWNERS_STORAGE_KEY, JSON.stringify(toSave));
  } catch {
    // Игнорируем ошибку квоты или недоступности localStorage
  }
}

export function loadCollapsedTags(): NormalizedTag[] {
  try {
    const raw = localStorage.getItem(COLLAPSED_TAGS_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    const unique = new Set<NormalizedTag>();
    for (const item of parsed) {
      if (typeof item !== 'string') continue;
      const trimmed = item.trim();
      if (VALID_TAGS.has(trimmed)) {
        unique.add(trimmed as NormalizedTag);
      } else if (
        trimmed === 'Развлечения и культура' ||
        Object.prototype.hasOwnProperty.call(LEGACY_TAG_MAP, trimmed)
      ) {
        unique.add(migrateLegacyTag(trimmed).tag);
      }
    }
    return Array.from(unique);
  } catch {
    return [];
  }
}

export function saveCollapsedTags(tags: NormalizedTag[]): void {
  try {
    const unique = Array.from(
      new Set(tags.filter((tag) => VALID_TAGS.has(tag)))
    );
    localStorage.setItem(COLLAPSED_TAGS_STORAGE_KEY, JSON.stringify(unique));
  } catch {
    // Игнорируем ошибку квоты или недоступности localStorage
  }
}

export function loadThemeMode(): ThemeMode {
  try {
    const raw = localStorage.getItem(THEME_STORAGE_KEY);
    if (raw === 'light' || raw === 'dark' || raw === 'system') {
      return raw;
    }
    return 'system';
  } catch {
    return 'system';
  }
}

export function saveThemeMode(mode: ThemeMode): void {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, mode);
  } catch {
    // Игнорируем ошибку квоты или недоступности localStorage
  }
}

export function loadPendingSyncState(): PendingSyncState {
  try {
    const raw = localStorage.getItem(PENDING_SYNC_STORAGE_KEY);
    if (!raw) return { dirty: false, updatedAt: null };
    const parsed = JSON.parse(raw) as Partial<PendingSyncState>;
    const updatedAt =
      typeof parsed.updatedAt === 'string' && parsed.updatedAt.trim()
        ? parsed.updatedAt.trim()
        : null;
    return {
      dirty: Boolean(parsed.dirty),
      updatedAt,
    };
  } catch {
    return { dirty: false, updatedAt: null };
  }
}

export function savePendingSyncState(state: PendingSyncState): void {
  try {
    localStorage.setItem(
      PENDING_SYNC_STORAGE_KEY,
      JSON.stringify({
        dirty: Boolean(state.dirty),
        updatedAt: state.updatedAt ?? null,
      })
    );
  } catch {
    // Игнорируем ошибку квоты или недоступности localStorage
  }
}
