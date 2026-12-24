import {
  DEFAULT_GEMINI_MODEL,
  LEGACY_TAG_MAP,
  NORMALIZED_TAGS,
  NormalizedTag,
} from '../types';
import { compressImageToJpegBase64 } from '../utils/imageCompression';
import {
  isCreditCardOnlyCategoryName,
  normalizeCategoryName,
} from '../utils/overlap';
import { migrateLegacyTag } from '../utils/storage';
import { parseMaxCashback } from '../utils/cashbackLimit';

export function buildCashbackRecognitionPrompt(
  hasCreditCard = false
): string {
  const creditCardRule = hasCreditCard
    ? 'ПРАВИЛО ПО КРЕДИТНЫМ КАРТАМ: считывай категории для кредитных карт как обычно. Если на скриншоте указано, что категория действует только по кредитной карте / для кредитки, сохраняй пометку «(кредитка)» в поле "rawName".'
    : 'ПРАВИЛО ПО КРЕДИТНЫМ КАРТАМ (СТРОГО): ПРОПУСКАЙ и НЕ ВКЛЮЧАЙ в ответ любые категории кэшбэка, на которых есть пометка, что они действуют только по кредитной карте / по кредитке / для кредитных карт.';

  return `На этих изображениях скриншоты выбора категорий кэшбэка одного банка (возможно, это прокрутка одного длинного экрана с перекрытием). Извлеки все категории и проценты, объедини их в единый список и УДАЛИ ДУБЛИКАТЫ. Для каждой категории подбери один нормализованный тег из списка: [${NORMALIZED_TAGS.join(', ')}]. РАЗДЕЛЕНИЕ ТЕГОВ РАЗВЛЕЧЕНИЙ И ИСКУССТВА: «Развлечения» ставь для кино, парков развлечений, аквапарков, боулинга, концертов, билетов (MCC 7829, 7832, 7922, 7929, 7932–7933, 7996, 7998–7999); «Искусство и музеи» ставь для выставок, музеев, галерей, антиквариата, товаров для творчества (MCC 5932, 5937, 5970–5973, 7991). ВАЖНОЕ ПРАВИЛО ПО ТЕГАМ (СТРОГО): любые брендовые сервисы, конкретные магазины, клиники, доставки и экосистемные категории (например, «Альфа-Тревел», «Туту Отели», «Яндекс Путешествия», «Озон Тревел», «Пятёрочка», «Дикси Доставка», «Перекрёсток Доставка», «Магнит», «ВкусВилл», «МЕДСИ», «Tasty Coffee» и любые другие категории с названием конкретного бренда или сервиса) должны ВСЕГДА получать тег «Бренды». Общие теги («Путешествия», «Супермаркеты», «Аптеки», «Кафе», «Одежда», «Транспорт» и др.) ставь ТОЛЬКО универсальным банковским категориям без привязки к одному бренду/сервису. ${creditCardRule} ИНДИВИДУАЛЬНЫЙ ЛИМИТ КЭШБЭКА ПО КАТЕГОРИИ (maxCashback): если на скриншоте у конкретной категории указано ограничение суммы кэшбэка (например, «макс. 1 000 ₽», «до 500 ₽», «не более 1000 руб.»), распознай это целое число в рублях в поле "maxCashback". Если индивидуального лимита у категории нет — возвращай null. СТРОГО: не путай индивидуальный лимит конкретной категории с общим месячным лимитом кэшбэка банка в шапке экрана (общий лимит банка не записывай в "maxCashback"). ПРОЧИЕ УСЛОВИЯ И ОГРАНИЧЕНИЯ: если на скриншоте рядом с категорией указано другое условие (например, «от 1 000 ₽», «только по QR / СБП»), извлеки его кратко (до 30 символов) в необязательное поле "condition", не дублируя туда сумму из "maxCashback". Если условия нет — не заполняй "condition" или оставь пустую строку. Верни строго JSON-массив объектов: [{"rawName": "string", "percent": number, "tag": "string", "condition": "string", "maxCashback": number | null}].`;
}

export const GEMINI_PROMPT = buildCashbackRecognitionPrompt(false);

const CASHBACK_RECOGNITION_SCHEMA: Record<string, unknown> = {
  type: 'ARRAY',
  items: {
    type: 'OBJECT',
    properties: {
      rawName: { type: 'STRING' },
      percent: { type: 'NUMBER' },
      tag: { type: 'STRING' },
      condition: { type: 'STRING', nullable: true },
      maxCashback: { type: 'INTEGER', nullable: true },
    },
    required: ['rawName', 'percent', 'tag', 'maxCashback'],
  },
};

export interface RecognizedCategory {
  rawName: string;
  percent: number;
  tag: NormalizedTag;
  condition?: string;
  maxCashback?: number | null;
}

export interface GeminiMccLookupResult {
  mcc: string;
  mccName: string;
  tag: NormalizedTag;
  warning?: string;
}

const MCC_LOOKUP_SCHEMA: Record<string, unknown> = {
  type: 'OBJECT',
  properties: {
    mcc: { type: 'STRING' },
    mccName: { type: 'STRING' },
    tag: { type: 'STRING' },
    warning: { type: 'STRING', nullable: true },
  },
  required: ['mcc', 'mccName', 'tag'],
};

const VALID_TAGS = new Set<string>(NORMALIZED_TAGS);

function parsePercentValue(value: unknown): number | null {
  if (typeof value === 'number') {
    if (Number.isFinite(value) && value > 0 && value <= 100) {
      return Math.round(value * 100) / 100;
    }
    return null;
  }
  if (typeof value === 'string') {
    const cleaned = value.replace('%', '').replace(',', '.').trim();
    if (!cleaned) return null;
    const num = Number(cleaned);
    if (Number.isFinite(num) && num > 0 && num <= 100) {
      return Math.round(num * 100) / 100;
    }
  }
  return null;
}

function matchTag(value: unknown, itemName = ''): NormalizedTag {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (trimmed === 'Развлечения и культура') {
      return migrateLegacyTag(trimmed, itemName).tag;
    }
    if (Object.prototype.hasOwnProperty.call(LEGACY_TAG_MAP, trimmed)) {
      return LEGACY_TAG_MAP[trimmed];
    }
    if (VALID_TAGS.has(trimmed)) {
      return trimmed as NormalizedTag;
    }
    const lower = trimmed.toLowerCase();
    for (const tag of NORMALIZED_TAGS) {
      if (tag.toLowerCase() === lower) {
        return tag;
      }
    }
    for (const [legacy, modern] of Object.entries(LEGACY_TAG_MAP)) {
      if (legacy.toLowerCase() === lower) {
        return modern;
      }
    }
  }
  return 'Другое';
}

function extractJsonText(rawText: string): string {
  const trimmed = rawText.trim();
  const fencedMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  if (fencedMatch?.[1]) {
    return fencedMatch[1].trim();
  }
  return trimmed;
}

type GeminiPart =
  | { text: string }
  | { inline_data: { mime_type: string; data: string } };

async function callGeminiJson(params: {
  parts: GeminiPart[];
  apiKey: string;
  model: string;
  emptyResponseMessage: string;
  responseSchema?: Record<string, unknown>;
  timeoutMs?: number;
  signal?: AbortSignal;
}): Promise<unknown> {
  const {
    parts,
    apiKey,
    model,
    emptyResponseMessage,
    responseSchema,
    timeoutMs = 45_000,
    signal,
  } = params;

  const trimmedKey = apiKey.trim();
  if (!trimmedKey) {
    throw new Error('Не указан Gemini API Key. Откройте «Настройки» и сохраните ключ.');
  }

  if (signal?.aborted) {
    throw new DOMException('Aborted', 'AbortError');
  }

  const trimmedModel = model.trim() || DEFAULT_GEMINI_MODEL;
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    trimmedModel
  )}:generateContent`;

  const controller = new AbortController();
  let didTimeout = false;
  const onExternalAbort = () => controller.abort();
  signal?.addEventListener('abort', onExternalAbort, { once: true });
  const timeoutId = globalThis.setTimeout(() => {
    didTimeout = true;
    controller.abort();
  }, timeoutMs);

  let response: Response;
  let payload: {
    candidates?: Array<{
      content?: {
        parts?: Array<{ text?: string }>;
      };
    }>;
  };
  try {
    try {
      response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': trimmedKey,
        },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [{ parts }],
          generationConfig: {
            responseMimeType: 'application/json',
            temperature: 0.1,
            ...(responseSchema ? { responseSchema } : {}),
          },
        }),
      });
    } catch (err) {
      if (didTimeout) {
        throw new Error('Превышено время ожидания ответа от Gemini API. Попробуйте ещё раз.');
      }
      if (signal?.aborted || (err instanceof DOMException && err.name === 'AbortError')) {
        throw new DOMException('Aborted', 'AbortError');
      }
      throw new Error('Не удалось связаться с Gemini API. Проверьте подключение к интернету.');
    }

    if (!response.ok) {
      let serverMessage = '';
      try {
        const errorJson = (await response.json()) as { error?: { message?: string } };
        serverMessage = errorJson.error?.message || '';
      } catch {
        // ignore
      }

      if (response.status === 401 || response.status === 403) {
        throw new Error(
          serverMessage
            ? `Ошибка доступа к Gemini API (${response.status}): ${serverMessage}`
            : 'Неверный Gemini API Key или нет доступа к выбранной модели.'
        );
      }
      if (response.status === 400) {
        throw new Error(
          serverMessage
            ? `Некорректный запрос к Gemini API (400): ${serverMessage}`
            : 'Некорректный запрос к Gemini API (400). Проверьте настройки модели, API-ключ или скриншоты.'
        );
      }
      if (response.status === 404) {
        throw new Error(
          `Модель «${trimmedModel}» не найдена. Попробуйте выбрать другую модель в «Настройках».`
        );
      }
      if (response.status === 429) {
        throw new Error('Превышен лимит запросов к Gemini API (429). Подождите немного и повторите.');
      }

      throw new Error(
        serverMessage
          ? `Ошибка Gemini API (${response.status}): ${serverMessage}`
          : `Ошибка Gemini API: HTTP ${response.status}`
      );
    }

    payload = (await response.json()) as {
      candidates?: Array<{
        content?: {
          parts?: Array<{ text?: string }>;
        };
      }>;
    };
  } finally {
    globalThis.clearTimeout(timeoutId);
    signal?.removeEventListener('abort', onExternalAbort);
  }

  const rawText =
    payload.candidates?.[0]?.content?.parts
      ?.map((p) => p.text ?? '')
      .join('\n')
      .trim() ?? '';

  if (!rawText) {
    throw new Error(emptyResponseMessage);
  }

  try {
    return JSON.parse(extractJsonText(rawText)) as unknown;
  } catch {
    throw new Error('Не удалось разобрать JSON-ответ от Gemini. Повторите попытку.');
  }
}

export async function recognizeCashbackScreenshots(params: {
  files: File[];
  apiKey: string;
  model: string;
  hasCreditCard?: boolean;
  signal?: AbortSignal;
  timeoutMs?: number;
}): Promise<RecognizedCategory[]> {
  const {
    files,
    apiKey,
    model,
    hasCreditCard = false,
    signal,
    timeoutMs = 45_000,
  } = params;

  if (files.length === 0) {
    throw new Error('Выберите хотя бы один скриншот для распознавания.');
  }

  const encodedImages: Awaited<ReturnType<typeof compressImageToJpegBase64>>[] = [];
  for (const file of files) {
    if (signal?.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }
    encodedImages.push(await compressImageToJpegBase64(file, 1200, 0.75));
  }

  const parts: GeminiPart[] = [
    { text: buildCashbackRecognitionPrompt(Boolean(hasCreditCard)) },
    ...encodedImages.map((img) => ({
      inline_data: {
        mime_type: img.mimeType,
        data: img.data,
      },
    })),
  ];

  const parsed = await callGeminiJson({
    parts,
    apiKey,
    model,
    emptyResponseMessage:
      'Gemini вернул пустой ответ. Попробуйте более чёткие скриншоты.',
    responseSchema: CASHBACK_RECOGNITION_SCHEMA,
    signal,
    timeoutMs,
  });

  if (!Array.isArray(parsed)) {
    throw new Error('Gemini вернул неожиданный формат (ожидался JSON-массив категорий).');
  }

  const deduped = new Map<string, RecognizedCategory>();

  for (const item of parsed) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const rawName = typeof obj.rawName === 'string' ? obj.rawName.trim() : '';
    const percent = parsePercentValue(obj.percent);
    if (!rawName || percent === null) continue;

    const tag = matchTag(obj.tag, rawName);
    const condition =
      typeof obj.condition === 'string' ? obj.condition.trim().slice(0, 120) : '';
    const maxCashback = parseMaxCashback(obj.maxCashback);
    const dedupeKey = `${normalizeCategoryName(rawName)}::${percent}::${
      isCreditCardOnlyCategoryName(rawName) ? 'cc' : 'std'
    }`;

    const existing = deduped.get(dedupeKey);
    if (!existing) {
      deduped.set(dedupeKey, {
        rawName,
        percent,
        tag,
        ...(condition ? { condition } : {}),
        ...(maxCashback !== null ? { maxCashback } : {}),
      });
    } else {
      if (!existing.condition && condition) {
        existing.condition = condition;
      }
      if (
        (existing.maxCashback === undefined || existing.maxCashback === null) &&
        maxCashback !== null
      ) {
        existing.maxCashback = maxCashback;
      }
    }
  }

  return Array.from(deduped.values());
}

export async function lookupMerchantMccWithGemini(params: {
  query: string;
  apiKey: string;
  model: string;
  signal?: AbortSignal;
  timeoutMs?: number;
}): Promise<GeminiMccLookupResult> {
  const { query, apiKey, model, signal, timeoutMs = 25_000 } = params;
  const trimmedQuery = query.trim();
  if (!trimmedQuery) {
    throw new Error('Введите название магазина или 4-значный MCC.');
  }

  const safeQuery = trimmedQuery.slice(0, 100).replace(/[\r\n"]+/g, ' ').trim();
  const prompt = `Определи наиболее вероятный 4-значный MCC-код в российских банках для торговой точки, сервиса или кода: "${safeQuery}".
Выбери один наиболее подходящий тег строго из списка: [${NORMALIZED_TAGS.join(', ')}].
Правила тегов:
- «Развлечения» — кино, парки, аквапарки, боулинг, концерты, билеты (MCC 7829, 7832, 7922, 7929, 7932–7933, 7996, 7998–7999).
- «Искусство и музеи» — выставки, музеи, галереи, антиквариат, товары для творчества (MCC 5932, 5937, 5970–5973, 7991).
- Если код пограничный (например, 5499, 5262, 5300, 5964, 7922 и т.п.) или у точки бывает несколько MCC, укажи короткое предупреждение в "warning".
Верни строго JSON-объект: {"mcc": "4-значный код", "mccName": "краткое название MCC на русском", "tag": "один тег из списка", "warning": "опциональное короткое предупреждение или пустая строка"}.`;

  const parsed = await callGeminiJson({
    parts: [{ text: prompt }],
    apiKey,
    model,
    emptyResponseMessage: 'Gemini не вернул данные по этому запросу.',
    responseSchema: MCC_LOOKUP_SCHEMA,
    signal,
    timeoutMs,
  });

  const candidate = Array.isArray(parsed) ? parsed[0] : parsed;
  if (!candidate || typeof candidate !== 'object') {
    throw new Error('Gemini вернул неожиданный формат ответа для MCC.');
  }

  const obj = candidate as Record<string, unknown>;
  const rawMcc = typeof obj.mcc === 'string' || typeof obj.mcc === 'number'
    ? String(obj.mcc)
    : '';
  const mccMatch = rawMcc.match(/\d{4}/);
  const queryMccMatch = trimmedQuery.match(/^\d{4}$/);
  const mcc = mccMatch?.[0] ?? queryMccMatch?.[0] ?? '';

  if (!mcc) {
    throw new Error('Не удалось определить 4-значный MCC-код. Попробуйте уточнить запрос.');
  }

  const mccName =
    typeof obj.mccName === 'string' && obj.mccName.trim()
      ? obj.mccName.trim()
      : 'Категория торговой точки';
  const tag = matchTag(obj.tag, `${trimmedQuery} ${mccName}`);
  const warning =
    typeof obj.warning === 'string' && obj.warning.trim()
      ? obj.warning.trim()
      : undefined;

  return {
    mcc,
    mccName,
    tag,
    ...(warning ? { warning } : {}),
  };
}
