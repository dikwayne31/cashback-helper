import { DEFAULT_GEMINI_MODEL, NORMALIZED_TAGS, NormalizedTag } from '../types';
import { compressImageToJpegBase64 } from '../utils/imageCompression';
import { normalizeName } from '../utils/overlap';

export const GEMINI_PROMPT =
  'На этих изображениях скриншоты выбора категорий кэшбэка одного банка (возможно, это прокрутка одного длинного экрана с перекрытием). Извлеки все категории и проценты, объедини их в единый список и УДАЛИ ДУБЛИКАТЫ. Для каждой категории подбери один нормализованный тег из списка: [На всё, Супермаркеты, Аптеки, Кафе и фастфуд, Такси, Транспорт и ЖД, Одежда и обувь, Дети, Дом и ремонт, Красота, Книги, Развлечения и культура, Спорт, Животные, Путешествия и отели, Авто и АЗС, Доставка и бренды, Другое]. ВАЖНОЕ ПРАВИЛО ПО ТЕГАМ: конкретные магазины, сервисы, клиники и доставки (например, «Дикси Доставка», «Перекрёсток Доставка», «Магнит», «ВкусВилл», «Tasty Coffee», «МЕДСИ» и любые другие конкретные бренды) должны получать тег «Доставка и бренды». Теги «Супермаркеты», «Аптеки» и остальные общие теги ставь ТОЛЬКО общим категориям без привязки к одному бренду. Верни строго JSON-массив объектов: [{"rawName": "string", "percent": number, "tag": "string"}].';

export interface RecognizedCategory {
  rawName: string;
  percent: number;
  tag: NormalizedTag;
}

const VALID_TAGS = new Set<string>(NORMALIZED_TAGS);

function parsePercentValue(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return Math.max(0, Math.round(value * 100) / 100);
  }
  if (typeof value === 'string') {
    const cleaned = value.replace('%', '').replace(',', '.').trim();
    const num = Number(cleaned);
    if (Number.isFinite(num)) {
      return Math.max(0, Math.round(num * 100) / 100);
    }
  }
  return null;
}

function matchTag(value: unknown): NormalizedTag {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (VALID_TAGS.has(trimmed)) {
      return trimmed as NormalizedTag;
    }
    const lower = trimmed.toLowerCase();
    for (const tag of NORMALIZED_TAGS) {
      if (tag.toLowerCase() === lower) {
        return tag;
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

export async function recognizeCashbackScreenshots(params: {
  files: File[];
  apiKey: string;
  model: string;
}): Promise<RecognizedCategory[]> {
  const { files, apiKey, model } = params;

  const trimmedKey = apiKey.trim();
  if (!trimmedKey) {
    throw new Error('Не указан Gemini API Key. Откройте «Настройки» и сохраните ключ.');
  }

  if (files.length === 0) {
    throw new Error('Выберите хотя бы один скриншот для распознавания.');
  }

  const trimmedModel = model.trim() || DEFAULT_GEMINI_MODEL;

  const encodedImages = await Promise.all(
    files.map((file) => compressImageToJpegBase64(file, 1200, 0.75))
  );

  const parts = [
    { text: GEMINI_PROMPT },
    ...encodedImages.map((img) => ({
      inline_data: {
        mime_type: img.mimeType,
        data: img.data,
      },
    })),
  ];

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    trimmedModel
  )}:generateContent?key=${encodeURIComponent(trimmedKey)}`;

  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        contents: [{ parts }],
        generationConfig: {
          responseMimeType: 'application/json',
          temperature: 0.1,
        },
      }),
    });
  } catch {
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

    if (response.status === 400 || response.status === 401 || response.status === 403) {
      throw new Error(
        serverMessage
          ? `Ошибка доступа к Gemini API (${response.status}): ${serverMessage}`
          : 'Неверный Gemini API Key или нет доступа к выбранной модели.'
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

  const payload = (await response.json()) as {
    candidates?: Array<{
      content?: {
        parts?: Array<{ text?: string }>;
      };
    }>;
  };

  const rawText =
    payload.candidates?.[0]?.content?.parts
      ?.map((p) => p.text ?? '')
      .join('\n')
      .trim() ?? '';

  if (!rawText) {
    throw new Error('Gemini вернул пустой ответ. Попробуйте более чёткие скриншоты.');
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(extractJsonText(rawText));
  } catch {
    throw new Error('Не удалось разобрать JSON-ответ от Gemini. Повторите попытку.');
  }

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

    const tag = matchTag(obj.tag);
    const dedupeKey = `${normalizeName(rawName)}::${percent}`;

    if (!deduped.has(dedupeKey)) {
      deduped.set(dedupeKey, { rawName, percent, tag });
    }
  }

  return Array.from(deduped.values());
}
