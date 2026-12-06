export type Owner = 'Дима' | 'Аня';

export const OWNERS: Owner[] = ['Дима', 'Аня'];

export const NORMALIZED_TAGS = [
  'На всё',
  'Супермаркеты',
  'Аптеки',
  'Кафе',
  'Такси',
  'Транспорт',
  'Одежда',
  'Дети',
  'Дом и ремонт',
  'Красота',
  'Книги',
  'Развлечения',
  'Искусство и музеи',
  'Спорт',
  'Животные',
  'Путешествия',
  'Авто и АЗС',
  'Бренды',
  'Другое',
] as const;

export type NormalizedTag = (typeof NORMALIZED_TAGS)[number];

export const LEGACY_TAG_MAP: Record<string, NormalizedTag> = {
  'Путешествия и отели': 'Путешествия',
  'Кафе и фастфуд': 'Кафе',
  'Одежда и обувь': 'Одежда',
  'Транспорт и ЖД': 'Транспорт',
  'Доставка и бренды': 'Бренды',
};

export const NAME_ONLY_OVERLAP_TAGS = new Set<NormalizedTag>([
  'Бренды',
  'Другое',
]);

export const TAG_EMOJI: Record<NormalizedTag, string> = {
  'На всё': '💳',
  'Супермаркеты': '🛒',
  'Аптеки': '💊',
  'Кафе': '🍔',
  'Такси': '🚕',
  'Транспорт': '🚆',
  'Одежда': '👕',
  'Дети': '🧸',
  'Дом и ремонт': '🏠',
  'Красота': '💄',
  'Книги': '📚',
  'Развлечения': '🎬',
  'Искусство и музеи': '🎨',
  'Спорт': '⚽',
  'Животные': '🐾',
  'Путешествия': '✈️',
  'Авто и АЗС': '⛽',
  'Бренды': '📦',
  'Другое': '🏷️',
};

export interface CategoryItem {
  id: string;
  rawName: string;
  percent: number;
  tag: NormalizedTag;
  selected: boolean;
  condition?: string;
  maxCashback?: number | null;
}

export interface CustomMerchant {
  id: string;
  name: string;
  mcc: string;
  tag: NormalizedTag;
  note?: string;
}

export interface Bank {
  id: string;
  name: string;
  owner: Owner;
  limit: number;
  note: string;
  hasCreditCard?: boolean;
  categories: CategoryItem[];
}

export type PeriodMode = 'current' | 'next';
export type CategoriesByBank = Record<string, CategoryItem[]>;

export interface AppSettings {
  geminiApiKey: string;
  geminiModel: string;
  supabaseUrl: string;
  supabaseAnonKey: string;
  settingsVersion?: number;
}

export const GEMINI_MODEL_PRESETS = [
  'gemini-3.5-flash-lite',
  'gemini-3.8-flash',
  'gemini-3.6-flash',
] as const;

export const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';

export type SyncStatus = 'unconfigured' | 'syncing' | 'synced' | 'offline';

export type ActiveTab = 'selection' | 'cheatsheet';

export type ThemeMode = 'light' | 'dark' | 'system';
