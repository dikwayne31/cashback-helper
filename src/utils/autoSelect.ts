import { Bank, CategoryItem, NAME_ONLY_OVERLAP_TAGS, Owner } from '../types';
import { normalizeCategoryName } from './overlap';

interface Candidate {
  bankId: string;
  owner: Owner;
  bankIndex: number;
  availableCount: number;
  category: CategoryItem;
}

function getDedupeKey(category: CategoryItem): string {
  if (NAME_ONLY_OVERLAP_TAGS.has(category.tag)) {
    return `name::${normalizeCategoryName(category.rawName)}`;
  }
  return `tag::${category.tag}`;
}

function compareCandidates(a: Candidate, b: Candidate): number {
  if (b.category.percent !== a.category.percent) {
    return b.category.percent - a.category.percent;
  }
  if (a.availableCount !== b.availableCount) {
    return a.availableCount - b.availableCount;
  }
  if (a.bankIndex !== b.bankIndex) {
    return a.bankIndex - b.bankIndex;
  }
  const nameCmp = a.category.rawName.localeCompare(b.category.rawName, 'ru');
  if (nameCmp !== 0) return nameCmp;
  return a.category.id.localeCompare(b.category.id);
}

/**
 * Детерминированный автоподбор категорий по всем банкам:
 * 1) Сбрасывает текущий выбор.
 * 2) Сначала распределяет обычные категории (без «На всё») по убыванию %,
 *    не допуская дублей по тегу (а для «Бренды» и «Другое» — по нормализованному названию).
 * 3) Оставшиеся свободные слоты дозаполняет лучшими по % категориями (включая «На всё»).
 */
export function autoSelectCategories(banks: Bank[]): Bank[] {
  const bankLimitMap = new Map<string, number>();
  const selectedCountByBank = new Map<string, number>();
  const candidates: Candidate[] = [];

  banks.forEach((bank, bankIndex) => {
    bankLimitMap.set(bank.id, Math.max(0, bank.limit));
    selectedCountByBank.set(bank.id, 0);
    const availableCount = bank.categories.length;

    for (const category of bank.categories) {
      candidates.push({
        bankId: bank.id,
        owner: bank.owner,
        bankIndex,
        availableCount,
        category,
      });
    }
  });

  const sorted = [...candidates].sort(compareCandidates);
  const selectedIds = new Set<string>();
  const usedKeys = new Set<string>();

  const hasFreeSlot = (bankId: string): boolean => {
    const used = selectedCountByBank.get(bankId) ?? 0;
    const limit = bankLimitMap.get(bankId) ?? 0;
    return used < limit;
  };

  const markSelected = (candidate: Candidate): void => {
    selectedIds.add(candidate.category.id);
    selectedCountByBank.set(
      candidate.bankId,
      (selectedCountByBank.get(candidate.bankId) ?? 0) + 1
    );
  };

  // Проход 1: уникальные обычные категории (без «На всё»)
  for (const candidate of sorted) {
    if (candidate.category.tag === 'На всё') continue;
    if (!hasFreeSlot(candidate.bankId)) continue;

    const key = getDedupeKey(candidate.category);
    if (usedKeys.has(key)) continue;

    usedKeys.add(key);
    markSelected(candidate);
  }

  // Проход 1.5: по одной лучшей категории «На всё» на каждого владельца раньше дублей
  const usedAllOwners = new Set<Owner>();
  for (const candidate of sorted) {
    if (candidate.category.tag !== 'На всё') continue;
    if (usedAllOwners.has(candidate.owner)) continue;
    if (!hasFreeSlot(candidate.bankId)) continue;

    usedAllOwners.add(candidate.owner);
    markSelected(candidate);
  }

  // Проход 2: дозаполнение оставшихся слотов лучшими по % категориями, включая «На всё»
  for (const candidate of sorted) {
    if (selectedIds.has(candidate.category.id)) continue;
    if (!hasFreeSlot(candidate.bankId)) continue;

    markSelected(candidate);
  }

  return banks.map((bank) => ({
    ...bank,
    categories: bank.categories.map((cat) => ({
      ...cat,
      selected: selectedIds.has(cat.id),
    })),
  }));
}
