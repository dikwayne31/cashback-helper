import { Bank, CategoryItem, NAME_ONLY_OVERLAP_TAGS, Owner } from '../types';

export interface OverlapInfo {
  type: 'covered' | 'better';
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

  const nameOnly = NAME_ONLY_OVERLAP_TAGS.has(category.tag);
  const currentNormalizedName = normalizeName(category.rawName);

  let bestMatch: {
    percent: number;
    owner: Owner;
    bankName: string;
  } | null = null;

  for (const otherBank of banks) {
    if (otherBank.id === currentBankId) continue;

    for (const otherCat of otherBank.categories) {
      if (!otherCat.selected) continue;

      const isMatch = nameOnly
        ? normalizeName(otherCat.rawName) === currentNormalizedName
        : otherCat.tag === category.tag;

      if (!isMatch) continue;

      if (!bestMatch || otherCat.percent > bestMatch.percent) {
        bestMatch = {
          percent: otherCat.percent,
          owner: otherBank.owner,
          bankName: otherBank.name,
        };
      }
    }
  }

  if (!bestMatch) {
    return null;
  }

  if (category.percent > bestMatch.percent) {
    return {
      type: 'better',
      bestPercent: bestMatch.percent,
      sourceOwner: bestMatch.owner,
      sourceBankName: bestMatch.bankName,
    };
  }

  return {
    type: 'covered',
    bestPercent: bestMatch.percent,
    sourceOwner: bestMatch.owner,
    sourceBankName: bestMatch.bankName,
  };
}
