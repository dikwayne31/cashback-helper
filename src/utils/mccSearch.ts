import {
  BUILTIN_MERCHANTS,
  BuiltinMerchant,
  MCC_CODES,
} from '../data/mccDatabase';
import { Bank, CustomMerchant, NormalizedTag, Owner } from '../types';
import { normalizeCategoryName } from './overlap';

export interface MccDescription {
  code: string;
  name: string;
  warning?: string;
}

export interface MerchantLookupResult {
  id: string;
  source: 'custom' | 'builtin' | 'mcc';
  name: string;
  aliases?: string[];
  matchedAlias?: string;
  mccs: string[];
  mccDescriptions: MccDescription[];
  tag: NormalizedTag;
  warning?: string;
  customMerchant?: CustomMerchant;
}

export interface PaymentCardRecommendation {
  categoryId: string;
  bankId: string;
  owner: Owner;
  bankName: string;
  rawName: string;
  percent: number;
  condition?: string;
  maxCashback?: number | null;
  bankNote: string;
  matchType: 'brand' | 'tag' | 'all';
}

export interface BestPaymentCardsResult {
  primaryMatches: PaymentCardRecommendation[];
  fallbackAllMatches: PaymentCardRecommendation[];
}

export function normalizeSearchText(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/[«»"'`.,/\\()\-–—:]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function buildMccDescriptions(mccs: string[]): MccDescription[] {
  return mccs.map((code) => {
    const info = MCC_CODES[code];
    return {
      code,
      name: info?.name ?? 'Код торговой точки',
      warning: info?.warning,
    };
  });
}

function combineWarnings(
  explicitWarning: string | undefined,
  mccDescriptions: MccDescription[]
): string | undefined {
  if (explicitWarning?.trim()) {
    return explicitWarning.trim();
  }
  const mccWarning = mccDescriptions.find((d) => d.warning)?.warning;
  return mccWarning;
}

function scoreMatch(queryNorm: string, candidates: string[]): number {
  let bestScore = 0;
  for (const raw of candidates) {
    const norm = normalizeSearchText(raw);
    if (!norm) continue;
    if (norm === queryNorm) {
      bestScore = Math.max(bestScore, 100);
    } else if (norm.startsWith(queryNorm)) {
      bestScore = Math.max(bestScore, 80);
    } else if (norm.includes(queryNorm)) {
      bestScore = Math.max(bestScore, 60);
    } else if (
      queryNorm.length >= 4 &&
      norm.length >= 3 &&
      ` ${queryNorm} `.includes(` ${norm} `)
    ) {
      bestScore = Math.max(bestScore, 40);
    }
  }
  return bestScore;
}

export function searchMerchantsAndMcc(
  query: string,
  customMerchants: CustomMerchant[]
): MerchantLookupResult[] {
  const trimmed = query.trim();
  if (!trimmed) return [];

  const normQuery = normalizeSearchText(trimmed);
  const digitsOnly = trimmed.replace(/\s+/g, '');
  const isMccQuery = /^\d{4}$/.test(digitsOnly);
  const isPartialDigits = /^\d{2,4}$/.test(digitsOnly);

  if (!isMccQuery && !isPartialDigits && normQuery.length < 2) {
    return [];
  }

  const customResults: Array<{ score: number; result: MerchantLookupResult }> = [];
  for (const cm of customMerchants) {
    const mccClean = cm.mcc.trim();
    const matchesMcc =
      (isMccQuery && mccClean === digitsOnly) ||
      (isPartialDigits && mccClean.includes(digitsOnly));
    const nameScore = scoreMatch(normQuery, [cm.name]);
    if (!matchesMcc && nameScore === 0) continue;

    const mccs = [mccClean];
    const mccDescriptions = buildMccDescriptions(mccs);
    customResults.push({
      score: matchesMcc ? 110 : nameScore + 20,
      result: {
        id: `custom-${cm.id}`,
        source: 'custom',
        name: cm.name,
        mccs,
        mccDescriptions,
        tag: cm.tag,
        warning: cm.note?.trim() || mccDescriptions[0]?.warning,
        customMerchant: cm,
      },
    });
  }
  customResults.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (a.result.name.length !== b.result.name.length) {
      return a.result.name.length - b.result.name.length;
    }
    return a.result.name.localeCompare(b.result.name, 'ru');
  });

  const builtinResults: Array<{ score: number; result: MerchantLookupResult }> = [];
  for (const bm of BUILTIN_MERCHANTS) {
    const matchesMcc =
      (isMccQuery && bm.mccs.includes(digitsOnly)) ||
      (isPartialDigits && bm.mccs.some((code) => code.includes(digitsOnly)));
    const primaryNameScore = scoreMatch(normQuery, [bm.name]);
    let bestAlias = '';
    let bestAliasScore = 0;
    for (const alias of bm.aliases ?? []) {
      const aliasScore = scoreMatch(normQuery, [alias]);
      if (aliasScore > bestAliasScore) {
        bestAliasScore = aliasScore;
        bestAlias = alias;
      }
    }
    const nameScore = Math.max(primaryNameScore, bestAliasScore);
    if (!matchesMcc && nameScore === 0) continue;

    const matchedAlias =
      !matchesMcc && primaryNameScore === 0 && bestAliasScore > 0
        ? bestAlias
        : undefined;
    const mccDescriptions = buildMccDescriptions(bm.mccs);
    builtinResults.push({
      score: matchesMcc ? (bm.mccs[0] === digitsOnly ? 95 : 85) : nameScore,
      result: {
        id: `builtin-${bm.id}`,
        source: 'builtin',
        name: bm.name,
        aliases: bm.aliases,
        ...(matchedAlias ? { matchedAlias } : {}),
        mccs: bm.mccs,
        mccDescriptions,
        tag: bm.tag,
        warning: combineWarnings(bm.warning, mccDescriptions),
      },
    });
  }
  builtinResults.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (a.result.name.length !== b.result.name.length) {
      return a.result.name.length - b.result.name.length;
    }
    return a.result.name.localeCompare(b.result.name, 'ru');
  });

  const mccNameResults: Array<{ score: number; result: MerchantLookupResult }> = [];
  if (!isMccQuery && !isPartialDigits && normQuery.length >= 3) {
    for (const info of Object.values(MCC_CODES)) {
      const score = scoreMatch(normQuery, [info.name]);
      if (score === 0) continue;
      mccNameResults.push({
        score,
        result: {
          id: `mcc-${info.code}`,
          source: 'mcc',
          name: `MCC ${info.code} — ${info.name}`,
          mccs: [info.code],
          mccDescriptions: [
            { code: info.code, name: info.name, warning: info.warning },
          ],
          tag: info.tag,
          warning: info.warning,
        },
      });
    }
    mccNameResults.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (a.result.name.length !== b.result.name.length) {
        return a.result.name.length - b.result.name.length;
      }
      return a.result.name.localeCompare(b.result.name, 'ru');
    });
  }

  const results: MerchantLookupResult[] = [
    ...customResults.map((r) => r.result),
    ...builtinResults.slice(0, 6).map((r) => r.result),
  ];

  const existingIds = new Set(results.map((r) => r.id));
  for (const item of mccNameResults.slice(0, 4)) {
    if (existingIds.has(item.result.id)) continue;
    existingIds.add(item.result.id);
    results.push(item.result);
  }

  // Если искали конкретный 4-значный MCC, добавим карточку самого MCC из справочника
  if (isMccQuery && MCC_CODES[digitsOnly]) {
    const info = MCC_CODES[digitsOnly];
    const mccId = `mcc-${info.code}`;
    if (!results.some((r) => r.id === mccId)) {
      const relatedStores = BUILTIN_MERCHANTS.filter((m: BuiltinMerchant) =>
        m.mccs.includes(digitsOnly)
      )
        .slice(0, 5)
        .map((m) => m.name);

      results.unshift({
        id: mccId,
        source: 'mcc',
        name:
          relatedStores.length > 0
            ? `MCC ${info.code} — ${info.name} (${relatedStores.join(', ')})`
            : `MCC ${info.code} — ${info.name}`,
        mccs: [info.code],
        mccDescriptions: [
          { code: info.code, name: info.name, warning: info.warning },
        ],
        tag: info.tag,
        warning: info.warning,
      });
    }
  }

  return results;
}

const GENERIC_ALIAS_STOPWORDS = new Set<string>([
  'еда',
  'такси',
  'метро',
  'фитнес',
  'заправки',
  'маркет',
  'афиша',
  'аптека',
  'вита',
  'апрель',
  'книги',
  'спорт',
  'одежда',
  'кафе',
  'цветы',
  'доставка',
]);

const SUBBRAND_QUALIFIERS = new Set<string>([
  'доставка',
  'впрок',
  'косметик',
  'аптека',
  'маркет',
  'лавка',
  'еда',
  'драйв',
  'заправки',
  'путешествия',
  'афиша',
  'плюс',
  'тревел',
  'travel',
  'отели',
  'экспресс',
  'онлайн',
  'go',
]);

function hasSubbrandQualifierDiff(longer: string, shorter: string): boolean {
  const shorterWords = new Set(shorter.split(' ').filter(Boolean));
  const longerWords = longer.split(' ').filter(Boolean);
  for (const word of longerWords) {
    if (!shorterWords.has(word) && SUBBRAND_QUALIFIERS.has(word)) {
      return true;
    }
  }
  return false;
}

function isPhraseOrBrandMatch(catNorm: string, token: string): boolean {
  if (catNorm.length < 3 || token.length < 3) return false;
  if (GENERIC_ALIAS_STOPWORDS.has(token) || GENERIC_ALIAS_STOPWORDS.has(catNorm)) {
    return false;
  }
  if (
    catNorm === token ||
    catNorm.replace(/\s+/g, '') === token.replace(/\s+/g, '')
  ) {
    return true;
  }
  if (` ${catNorm} `.includes(` ${token} `)) {
    return !hasSubbrandQualifierDiff(catNorm, token);
  }
  if (` ${token} `.includes(` ${catNorm} `)) {
    return !hasSubbrandQualifierDiff(token, catNorm);
  }
  return false;
}

export function findBestPaymentCards(
  params: {
    merchantName?: string;
    aliases?: string[];
    tag: NormalizedTag;
  },
  banks: Bank[]
): BestPaymentCardsResult {
  const { merchantName = '', aliases = [], tag } = params;

  const merchantTokens = [merchantName, ...aliases]
    .map((value) => normalizeSearchText(normalizeCategoryName(value)))
    .filter((t) => t.length >= 3 && !GENERIC_ALIAS_STOPWORDS.has(t));

  const brandMatches: PaymentCardRecommendation[] = [];
  const tagMatches: PaymentCardRecommendation[] = [];
  const allMatches: PaymentCardRecommendation[] = [];
  const matchedIds = new Set<string>();

  for (const bank of banks) {
    for (const cat of bank.categories) {
      if (!cat.selected) continue;

      const catNorm = normalizeSearchText(normalizeCategoryName(cat.rawName));
      const isDirectBrandMatch = merchantTokens.some((token) =>
        isPhraseOrBrandMatch(catNorm, token)
      );

      if (isDirectBrandMatch) {
        matchedIds.add(cat.id);
        brandMatches.push({
          categoryId: cat.id,
          bankId: bank.id,
          owner: bank.owner,
          bankName: bank.name,
          rawName: cat.rawName,
          percent: cat.percent,
          condition: cat.condition,
          maxCashback: cat.maxCashback,
          bankNote: bank.note,
          matchType: 'brand',
        });
      }
    }
  }

  for (const bank of banks) {
    for (const cat of bank.categories) {
      if (!cat.selected || matchedIds.has(cat.id)) continue;

      if (cat.tag === tag && tag !== 'На всё') {
        matchedIds.add(cat.id);
        tagMatches.push({
          categoryId: cat.id,
          bankId: bank.id,
          owner: bank.owner,
          bankName: bank.name,
          rawName: cat.rawName,
          percent: cat.percent,
          condition: cat.condition,
          maxCashback: cat.maxCashback,
          bankNote: bank.note,
          matchType: 'tag',
        });
      } else if (cat.tag === 'На всё') {
        matchedIds.add(cat.id);
        allMatches.push({
          categoryId: cat.id,
          bankId: bank.id,
          owner: bank.owner,
          bankName: bank.name,
          rawName: cat.rawName,
          percent: cat.percent,
          condition: cat.condition,
          maxCashback: cat.maxCashback,
          bankNote: bank.note,
          matchType: 'all',
        });
      }
    }
  }

  const targetMatches = [...brandMatches, ...tagMatches];
  const maxTargetPercent =
    targetMatches.length > 0
      ? targetMatches.reduce((max, item) => Math.max(max, item.percent), -Infinity)
      : null;

  const promotedAllMatches: PaymentCardRecommendation[] = [];
  const remainingAllMatches: PaymentCardRecommendation[] = [];

  for (const item of allMatches) {
    if (maxTargetPercent !== null && item.percent > maxTargetPercent) {
      promotedAllMatches.push(item);
    } else {
      remainingAllMatches.push(item);
    }
  }

  const primaryMatches = [...targetMatches, ...promotedAllMatches].sort(
    (a, b) => {
      if (b.percent !== a.percent) return b.percent - a.percent;
      if (a.matchType !== b.matchType) {
        if (a.matchType === 'brand') return -1;
        if (b.matchType === 'brand') return 1;
        if (a.matchType === 'tag') return -1;
        if (b.matchType === 'tag') return 1;
      }
      return a.rawName.localeCompare(b.rawName, 'ru');
    }
  );

  const fallbackAllMatches = [...remainingAllMatches].sort((a, b) => {
    if (b.percent !== a.percent) return b.percent - a.percent;
    return a.rawName.localeCompare(b.rawName, 'ru');
  });

  return { primaryMatches, fallbackAllMatches };
}

export function getMccCodesUrl(mccs: string[]): string {
  const exact = mccs.find((code) => /^\d{4}$/.test(code.trim()));
  if (exact) {
    return `https://mcc-codes.ru/code/${exact.trim()}`;
  }
  return 'https://mcc-codes.ru/search';
}
