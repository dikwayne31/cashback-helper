import { Bank, CategoryItem, NAME_ONLY_OVERLAP_TAGS, Owner } from '../types';

export interface OverlapInfo {
  type: 'covered' | 'better_than_selected' | 'better_available';
  bestPercent: number;
  sourceOwner: Owner;
  sourceBankName: string;
}

export function normalizeName(name: string): string {
  return name.trim().toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ');
}

export function isCreditCardOnlyCategoryName(name: string): boolean {
  return /\(кредитка\)\s*$/i.test(name.trim());
}

export function normalizeCategoryName(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/\s*\(кредитка\)\s*$/i, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function formatPercent(percent: number): string {
  const rounded = Math.round(percent * 100) / 100;
  return Number.isInteger(rounded) ? String(rounded) : String(rounded).replace('.', ',');
}

export function formatBanksCountRu(count: number): string {
  const mod100 = count % 100;
  const mod10 = count % 10;
  if (mod100 >= 11 && mod100 <= 19) return `${count} банков`;
  if (mod10 === 1) return `${count} банк`;
  if (mod10 >= 2 && mod10 <= 4) return `${count} банка`;
  return `${count} банков`;
}

export function getOverlapInfo(
  banks: Bank[],
  currentBankId: string,
  category: CategoryItem
): OverlapInfo | null {
  if (category.selected) {
    return null;
  }

  const isNameOnly = NAME_ONLY_OVERLAP_TAGS.has(category.tag);
  const targetNormName = isNameOnly
    ? normalizeCategoryName(category.rawName)
    : '';
  if (isNameOnly && !targetNormName) {
    return null;
  }

  const isSameCategory = (otherCat: CategoryItem): boolean => {
    if (isNameOnly) {
      return (
        NAME_ONLY_OVERLAP_TAGS.has(otherCat.tag) &&
        normalizeCategoryName(otherCat.rawName) === targetNormName
      );
    }
    return otherCat.tag === category.tag;
  };

  let bestSelectedOther: {
    percent: number;
    owner: Owner;
    bankName: string;
  } | null = null;
  let bestSelectedAllOther: {
    percent: number;
    owner: Owner;
    bankName: string;
  } | null = null;
  let bestSelectedInCurrent = -Infinity;

  for (const bank of banks) {
    for (const cat of bank.categories) {
      if (!cat.selected) continue;

      if (
        category.tag !== 'На всё' &&
        cat.tag === 'На всё' &&
        bank.id !== currentBankId
      ) {
        if (!bestSelectedAllOther || cat.percent > bestSelectedAllOther.percent) {
          bestSelectedAllOther = {
            percent: cat.percent,
            owner: bank.owner,
            bankName: bank.name,
          };
        }
      }

      if (!isSameCategory(cat)) continue;

      if (bank.id === currentBankId) {
        if (cat.percent > bestSelectedInCurrent) {
          bestSelectedInCurrent = cat.percent;
        }
        continue;
      }

      if (!bestSelectedOther || cat.percent > bestSelectedOther.percent) {
        bestSelectedOther = {
          percent: cat.percent,
          owner: bank.owner,
          bankName: bank.name,
        };
      }
    }
  }

  // Приоритет 1: тег (или точное название для Бренды/Другое) уже выбран в другом банке
  if (bestSelectedOther) {
    if (category.percent > bestSelectedOther.percent) {
      return {
        type: 'better_than_selected',
        bestPercent: bestSelectedOther.percent,
        sourceOwner: bestSelectedOther.owner,
        sourceBankName: bestSelectedOther.bankName,
      };
    }

    return {
      type: 'covered',
      bestPercent: bestSelectedOther.percent,
      sourceOwner: bestSelectedOther.owner,
      sourceBankName: bestSelectedOther.bankName,
    };
  }

  // Перекрытие обычной категории более высокой или равной картой «На всё» из другого банка
  if (
    category.tag !== 'На всё' &&
    bestSelectedAllOther &&
    bestSelectedAllOther.percent >= category.percent
  ) {
    return {
      type: 'covered',
      bestPercent: bestSelectedAllOther.percent,
      sourceOwner: bestSelectedAllOther.owner,
      sourceBankName: bestSelectedAllOther.bankName,
    };
  }

  // Приоритет 2: тег/категория не выбраны в других банках — ищем строго более высокий %
  const minRequiredPercent = Math.max(category.percent, bestSelectedInCurrent);
  let bestUnselectedOther: {
    percent: number;
    owner: Owner;
    bankName: string;
  } | null = null;

  for (const otherBank of banks) {
    if (otherBank.id === currentBankId) continue;

    for (const otherCat of otherBank.categories) {
      if (otherCat.selected || !isSameCategory(otherCat)) continue;
      if (otherCat.percent <= minRequiredPercent) continue;

      if (!bestUnselectedOther || otherCat.percent > bestUnselectedOther.percent) {
        bestUnselectedOther = {
          percent: otherCat.percent,
          owner: otherBank.owner,
          bankName: otherBank.name,
        };
      }
    }
  }

  if (bestUnselectedOther) {
    return {
      type: 'better_available',
      bestPercent: bestUnselectedOther.percent,
      sourceOwner: bestUnselectedOther.owner,
      sourceBankName: bestUnselectedOther.bankName,
    };
  }

  return null;
}
