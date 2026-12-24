const MAX_CASHBACK_LIMIT = 10_000_000;

/**
 * Парсит индивидуальный лимит кэшбэка категории в рублях.
 * Возвращает целое положительное число или null, если лимит не задан / некорректен.
 */
export function parseMaxCashback(value: unknown): number | null {
  if (value === null || value === undefined || value === '') {
    return null;
  }

  if (typeof value === 'number') {
    return Number.isFinite(value) && value > 0 && value <= MAX_CASHBACK_LIMIT
      ? Math.round(value)
      : null;
  }

  if (typeof value === 'string') {
    const cleaned = value
      .replace(/[\s\u00A0\u202F]/g, '')
      .replace(/(?:₽|руб\.?|р\.?)/gi, '')
      .replace(',', '.')
      .trim();

    if (!cleaned) {
      return null;
    }

    const num = Number(cleaned);
    return Number.isFinite(num) && num > 0 && num <= MAX_CASHBACK_LIMIT
      ? Math.round(num)
      : null;
  }

  return null;
}

/**
 * Рассчитывает максимальную сумму покупок (в рублях) для достижения лимита кэшбэка.
 */
export function calculateMaxSpend(
  maxCashback: number | null | undefined,
  percent: number
): number | null {
  if (
    typeof maxCashback === 'number' &&
    Number.isFinite(maxCashback) &&
    maxCashback > 0 &&
    typeof percent === 'number' &&
    Number.isFinite(percent) &&
    percent > 0
  ) {
    return Math.floor((maxCashback * 100) / percent + 1e-9);
  }
  return null;
}

/**
 * Форматирует сумму в рублях с разделителем разрядов пробелом (например, "20 000 ₽").
 */
export function formatRubles(amount: number): string {
  return `${Math.round(amount)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} ₽`;
}

/**
 * Текст компактного бейджа лимита на вкладке «Выбор кэшбэка».
 */
export function formatSelectionLimitBadge(
  maxCashback: number | null | undefined,
  percent: number
): string | null {
  const limit = parseMaxCashback(maxCashback);
  if (limit === null) {
    return null;
  }

  const maxSpend = calculateMaxSpend(limit, percent);
  if (maxSpend !== null && maxSpend > 0) {
    return `макс. ${formatRubles(limit)} (покупки до ${formatRubles(maxSpend)})`;
  }

  return `макс. ${formatRubles(limit)}`;
}

/**
 * Текст подсказки лимита для «Шпаргалки», чата, Excel и PDF.
 */
export function formatCheatsheetLimitText(
  maxCashback: number | null | undefined,
  percent: number
): string | null {
  const limit = parseMaxCashback(maxCashback);
  if (limit === null) {
    return null;
  }

  const maxSpend = calculateMaxSpend(limit, percent);
  if (maxSpend !== null && maxSpend > 0) {
    return `лимит ${formatRubles(limit)} · покупки до ${formatRubles(maxSpend)}`;
  }

  return `лимит ${formatRubles(limit)}`;
}
