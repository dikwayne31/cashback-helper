import { Bank, CategoryItem, NAME_ONLY_OVERLAP_TAGS, Owner } from '../types';

export interface OverlapInfo {
  type: 'covered' | 'better_than_selected' | 'better_available';
  bestPercent: number;
  sourceOwner: Owner;
  sourceBankName: string;
}

export function normalizeName(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function formatPercent(percent: number): string {
  const rounded = Math.round(percent * 100) / 100;
  return Number.isInteger(rounded) ? String(rounded) : String(rounded).replace('.', ',');
}

export function getOverlapInfo(
  banks: Bank[],
  currentBankId: string,
  category: CategoryItem
): OverlapInfo | null {
  if (category.selected) {
    return null;
  }

  // Для «Доставка и бренды» и «Другое» подсказки дублей/выгодности не применяются
  if (NAME_ONLY_OVERLAP_TAGS.has(category.tag)) {
    return null;
  }

  let bestSelectedOther: {
    percent: number;
    owner: Owner;
    bankName: string;
  } | null = null;
  let isTagSelectedAnywhere = false;

  for (const bank of banks) {
    for (const cat of bank.categories) {
      if (!cat.selected || cat.tag !== category.tag) continue;
      isTagSelectedAnywhere = true;

      if (bank.id === currentBankId) continue;

      if (!bestSelectedOther || cat.percent > bestSelectedOther.percent) {
        bestSelectedOther = {
          percent: cat.percent,
          owner: bank.owner,
          bankName: bank.name,
        };
      }
    }
  }

  // Приоритет 1: тег уже выбран в другом банке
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

  // Приоритет 2: тег ещё НИГДЕ не выбран — ищем строго более высокий % в другом банке
  if (!isTagSelectedAnywhere) {
    let bestUnselectedOther: {
      percent: number;
      owner: Owner;
      bankName: string;
    } | null = null;

    for (const otherBank of banks) {
      if (otherBank.id === currentBankId) continue;

      for (const otherCat of otherBank.categories) {
        if (otherCat.selected || otherCat.tag !== category.tag) continue;
        if (otherCat.percent <= category.percent) continue;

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
  }

  return null;
}
