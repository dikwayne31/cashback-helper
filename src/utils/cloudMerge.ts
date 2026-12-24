import { Bank, CategoriesByBank, CustomMerchant } from '../types';
import {
  collectBankCategoryIds,
  collectNextMonthCategoryIds,
  prunePinnedCategoryIds,
} from './storage';

export interface SyncedAppData {
  banks: Bank[];
  customMerchants: CustomMerchant[];
  pinnedCategoryIds: string[];
  nextMonthCategoriesByBank: CategoriesByBank;
  nextMonthPinnedIds: string[];
}

export function detectChangedScopes(
  prev: SyncedAppData,
  curr: SyncedAppData
): string[] {
  const scopes = new Set<string>();

  if (prev.banks !== curr.banks) {
    const prevMap = new Map(prev.banks.map((b) => [b.id, b]));
    const currMap = new Map(curr.banks.map((b) => [b.id, b]));

    for (const prevBank of prev.banks) {
      if (!currMap.has(prevBank.id)) {
        scopes.add(`deletedBank:${prevBank.id}`);
        scopes.add('banksList');
      }
    }

    for (const currBank of curr.banks) {
      const prevBank = prevMap.get(currBank.id);
      if (!prevBank) {
        scopes.add(`bank:${currBank.id}`);
        scopes.add('banksList');
      } else if (prevBank !== currBank) {
        scopes.add(`bank:${currBank.id}`);
      }
    }
  }

  if (prev.nextMonthCategoriesByBank !== curr.nextMonthCategoriesByBank) {
    const keys = new Set<string>([
      ...Object.keys(prev.nextMonthCategoriesByBank),
      ...Object.keys(curr.nextMonthCategoriesByBank),
    ]);
    for (const bankId of keys) {
      if (
        prev.nextMonthCategoriesByBank[bankId] !==
        curr.nextMonthCategoriesByBank[bankId]
      ) {
        scopes.add(`next:${bankId}`);
      }
    }
  }

  if (prev.customMerchants !== curr.customMerchants) {
    scopes.add('merchants');
    const prevMap = new Map(prev.customMerchants.map((m) => [m.id, m]));
    const currMap = new Map(curr.customMerchants.map((m) => [m.id, m]));

    for (const prevItem of prev.customMerchants) {
      if (!currMap.has(prevItem.id)) {
        scopes.add(`deletedMerchant:${prevItem.id}`);
      }
    }

    for (const currItem of curr.customMerchants) {
      const prevItem = prevMap.get(currItem.id);
      if (!prevItem || prevItem !== currItem) {
        scopes.add(`merchant:${currItem.id}`);
      }
    }
  }

  if (prev.pinnedCategoryIds !== curr.pinnedCategoryIds) {
    scopes.add('pins');
  }

  if (prev.nextMonthPinnedIds !== curr.nextMonthPinnedIds) {
    scopes.add('nextPins');
  }

  return Array.from(scopes);
}

function mergeMerchantsByUnion(
  cloud: CustomMerchant[],
  local: CustomMerchant[]
): CustomMerchant[] {
  const seen = new Set<string>();
  const result: CustomMerchant[] = [];
  for (const item of local) {
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    result.push(item);
  }
  for (const item of cloud) {
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    result.push(item);
  }
  return result;
}

export function mergeCloudAndLocalState(params: {
  cloud: SyncedAppData;
  local: SyncedAppData;
  dirtyScopes: string[];
  cloudUpdatedAt: string | null;
  localUpdatedAt: string | null;
}): SyncedAppData {
  const { cloud, local, dirtyScopes, cloudUpdatedAt, localUpdatedAt } = params;

  // Обратная совместимость со старым форматом pending-sync без dirtyScopes
  if (dirtyScopes.length === 0) {
    const cloudIsNewer = Boolean(
      cloudUpdatedAt && (!localUpdatedAt || cloudUpdatedAt > localUpdatedAt)
    );
    if (cloudIsNewer) {
      const mergedMerchants = mergeMerchantsByUnion(
        cloud.customMerchants,
        local.customMerchants
      );
      return {
        banks: cloud.banks,
        customMerchants: mergedMerchants,
        pinnedCategoryIds: prunePinnedCategoryIds(
          cloud.pinnedCategoryIds,
          collectBankCategoryIds(cloud.banks)
        ),
        nextMonthCategoriesByBank: cloud.nextMonthCategoriesByBank,
        nextMonthPinnedIds: prunePinnedCategoryIds(
          cloud.nextMonthPinnedIds,
          collectNextMonthCategoryIds(cloud.nextMonthCategoriesByBank)
        ),
      };
    }

    return {
      banks: local.banks,
      customMerchants: local.customMerchants,
      pinnedCategoryIds: prunePinnedCategoryIds(
        local.pinnedCategoryIds,
        collectBankCategoryIds(local.banks)
      ),
      nextMonthCategoriesByBank: local.nextMonthCategoriesByBank,
      nextMonthPinnedIds: prunePinnedCategoryIds(
        local.nextMonthPinnedIds,
        collectNextMonthCategoryIds(local.nextMonthCategoriesByBank)
      ),
    };
  }

  const dirtySet = new Set(dirtyScopes);
  const localBanksMap = new Map(local.banks.map((b) => [b.id, b]));
  const cloudBankIds = new Set(cloud.banks.map((b) => b.id));

  // 1. Банки и категории текущего месяца
  const mergedBanks: Bank[] = [];
  for (const cloudBank of cloud.banks) {
    if (dirtySet.has(`deletedBank:${cloudBank.id}`)) {
      continue;
    }
    const localBank = localBanksMap.get(cloudBank.id);
    if (dirtySet.has(`bank:${cloudBank.id}`) && localBank) {
      mergedBanks.push(localBank);
    } else {
      mergedBanks.push(cloudBank);
    }
  }
  for (const localBank of local.banks) {
    if (cloudBankIds.has(localBank.id)) continue;
    if (dirtySet.has(`bank:${localBank.id}`) || dirtySet.has('banksList')) {
      mergedBanks.push(localBank);
    }
  }

  const validBankIds = new Set(mergedBanks.map((b) => b.id));

  // 2. Категории следующего месяца
  const mergedNextMonth: CategoriesByBank = {};
  for (const bankId of validBankIds) {
    const sourceList = dirtySet.has(`next:${bankId}`)
      ? local.nextMonthCategoriesByBank[bankId]
      : cloud.nextMonthCategoriesByBank[bankId];
    if (sourceList && sourceList.length > 0) {
      mergedNextMonth[bankId] = sourceList;
    }
  }

  // 3. Пользовательские магазины
  let mergedMerchants: CustomMerchant[];
  if (!dirtySet.has('merchants')) {
    mergedMerchants = cloud.customMerchants;
  } else {
    const localMerchantsMap = new Map(local.customMerchants.map((m) => [m.id, m]));
    const cloudMerchantIds = new Set(cloud.customMerchants.map((m) => m.id));
    const addedLocal: CustomMerchant[] = [];
    for (const localItem of local.customMerchants) {
      if (cloudMerchantIds.has(localItem.id)) continue;
      if (dirtySet.has(`merchant:${localItem.id}`)) {
        addedLocal.push(localItem);
      }
    }
    const updatedCloud: CustomMerchant[] = [];
    for (const cloudItem of cloud.customMerchants) {
      if (dirtySet.has(`deletedMerchant:${cloudItem.id}`)) continue;
      const localItem = localMerchantsMap.get(cloudItem.id);
      if (dirtySet.has(`merchant:${cloudItem.id}`) && localItem) {
        updatedCloud.push(localItem);
      } else {
        updatedCloud.push(cloudItem);
      }
    }
    mergedMerchants = [...addedLocal, ...updatedCloud];
  }

  // 4. Закрепления (с очисткой осиротевших ID)
  const rawPins = dirtySet.has('pins')
    ? local.pinnedCategoryIds
    : cloud.pinnedCategoryIds;
  const rawNextPins = dirtySet.has('nextPins')
    ? local.nextMonthPinnedIds
    : cloud.nextMonthPinnedIds;

  return {
    banks: mergedBanks,
    customMerchants: mergedMerchants,
    pinnedCategoryIds: prunePinnedCategoryIds(
      rawPins,
      collectBankCategoryIds(mergedBanks)
    ),
    nextMonthCategoriesByBank: mergedNextMonth,
    nextMonthPinnedIds: prunePinnedCategoryIds(
      rawNextPins,
      collectNextMonthCategoryIds(mergedNextMonth)
    ),
  };
}
