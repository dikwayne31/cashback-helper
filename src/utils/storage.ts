import {
  AppSettings,
  Bank,
  CategoryItem,
  DEFAULT_GEMINI_MODEL,
  NORMALIZED_TAGS,
  NormalizedTag,
  Owner,
} from '../types';
import { createDefaultBanks, createId } from '../data/defaultBanks';

const BANKS_STORAGE_KEY = 'family-cashback-banks-v1';
const SETTINGS_STORAGE_KEY = 'family-cashback-settings-v1';
const CURRENT_SETTINGS_VERSION = 2;

const VALID_TAGS = new Set<string>(NORMALIZED_TAGS);

function normalizeTag(tag: unknown): NormalizedTag {
  if (typeof tag === 'string' && VALID_TAGS.has(tag)) {
    return tag as NormalizedTag;
  }
  return 'Другое';
}

function normalizeOwner(owner: unknown): Owner {
  return owner === 'Аня' ? 'Аня' : 'Дима';
}

function sanitizeCategory(raw: unknown): CategoryItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const item = raw as Record<string, unknown>;
  const rawName = typeof item.rawName === 'string' ? item.rawName.trim() : '';
  const percent =
    typeof item.percent === 'number' && Number.isFinite(item.percent)
      ? item.percent
      : Number(item.percent);

  if (!rawName || !Number.isFinite(percent)) return null;

  return {
    id: typeof item.id === 'string' && item.id ? item.id : createId(),
    rawName,
    percent: Math.max(0, Math.round(percent * 100) / 100),
    tag: normalizeTag(item.tag),
    selected: Boolean(item.selected),
  };
}

function sanitizeBank(raw: unknown): Bank | null {
  if (!raw || typeof raw !== 'object') return null;
  const item = raw as Record<string, unknown>;
  const name = typeof item.name === 'string' ? item.name.trim() : '';
  if (!name) return null;

  const limitNum =
    typeof item.limit === 'number' && Number.isFinite(item.limit)
      ? Math.max(1, Math.round(item.limit))
      : 3;

  const categories = Array.isArray(item.categories)
    ? item.categories
        .map(sanitizeCategory)
        .filter((c): c is CategoryItem => c !== null)
    : [];

  return {
    id: typeof item.id === 'string' && item.id ? item.id : createId(),
    name,
    owner: normalizeOwner(item.owner),
    limit: limitNum,
    note: typeof item.note === 'string' ? item.note : '',
    categories,
  };
}

export function sanitizeBanksList(raw: unknown): Bank[] | null {
  if (!Array.isArray(raw)) return null;
  const banks = raw.map(sanitizeBank).filter((b): b is Bank => b !== null);
  return banks.length > 0 ? banks : null;
}

export function loadBanks(): Bank[] {
  try {
    const raw = localStorage.getItem(BANKS_STORAGE_KEY);
    if (!raw) return createDefaultBanks();
    const parsed: unknown = JSON.parse(raw);
    return sanitizeBanksList(parsed) ?? createDefaultBanks();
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
