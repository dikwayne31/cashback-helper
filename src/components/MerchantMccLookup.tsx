import { FormEvent, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookmarkCheck,
  CreditCard,
  ExternalLink,
  Info,
  Loader2,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Store,
  Trash2,
  X,
} from 'lucide-react';
import {
  Bank,
  CustomMerchant,
  NORMALIZED_TAGS,
  NormalizedTag,
  PeriodMode,
  TAG_EMOJI,
} from '../types';
import {
  GeminiMccLookupResult,
  lookupMerchantMccWithGemini,
} from '../services/gemini';
import { formatPercent } from '../utils/overlap';
import {
  findBestPaymentCards,
  getMccCodesUrl,
  searchMerchantsAndMcc,
} from '../utils/mccSearch';

interface MerchantMccLookupProps {
  banks: Bank[];
  period?: PeriodMode;
  apiKey: string;
  model: string;
  customMerchants: CustomMerchant[];
  onAddCustomMerchant: (data: Omit<CustomMerchant, 'id'>) => void;
  onUpdateCustomMerchant: (merchant: CustomMerchant) => void;
  onDeleteCustomMerchant: (id: string) => void;
  onOpenSettings: () => void;
  onNotify: (message: string, tone?: 'info' | 'warning' | 'success') => void;
}

interface MerchantFormState {
  editingId: string | null;
  name: string;
  mcc: string;
  tag: NormalizedTag;
  note: string;
  error: string;
}

function BestCardsSection({
  merchantName,
  aliases,
  tag,
  banks,
  period = 'current',
}: {
  merchantName?: string;
  aliases?: string[];
  tag: NormalizedTag;
  banks: Bank[];
  period?: PeriodMode;
}) {
  const { recommendations, isFallbackAll } = useMemo(
    () => findBestPaymentCards({ merchantName, aliases, tag }, banks),
    [merchantName, aliases, tag, banks]
  );

  return (
    <div className="mt-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-700">
          <CreditCard className="h-3.5 w-3.5 text-emerald-600" />
          <span>Чем платить сейчас</span>
        </span>
        {isFallbackAll && recommendations.length > 0 && (
          <span className="rounded-md bg-slate-200/70 px-1.5 py-0.5 text-[11px] font-medium text-slate-600">
            Лучшие карты «На всё»
          </span>
        )}
      </div>

      {recommendations.length === 0 ? (
        <p className="text-xs text-slate-500">
          Нет выбранных категорий под этот тег или «На всё»{' '}
          {period === 'next' ? 'в следующем месяце' : 'в текущем месяце'}.
        </p>
      ) : (
        <div className="space-y-2">
          {recommendations.map((rec) => {
            const isDima = rec.owner === 'Дима';
            return (
              <div
                key={rec.categoryId}
                className="flex flex-col gap-1.5 rounded-xl border border-slate-200/90 bg-white px-3 py-2 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-semibold ${
                        isDima
                          ? 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200/70'
                          : 'bg-rose-50 text-rose-700 ring-1 ring-rose-200/70'
                      }`}
                    >
                      {rec.owner} · {rec.bankName}
                    </span>
                    <span className="text-sm font-medium text-slate-900">
                      {rec.rawName}
                    </span>
                    {rec.matchType === 'brand' && (
                      <span className="rounded-md bg-emerald-50 px-1.5 py-0.5 text-[11px] font-medium text-emerald-700 ring-1 ring-emerald-200/80">
                        Прямое совпадение
                      </span>
                    )}
                  </div>

                  {rec.condition && (
                    <div className="inline-flex max-w-full flex-wrap break-words rounded-md bg-violet-50 px-1.5 py-0.5 text-[11px] font-medium text-violet-700 ring-1 ring-violet-200/70">
                      {rec.condition}
                    </div>
                  )}

                  {rec.bankNote && (
                    <div className="flex items-start gap-1.5 text-xs text-sky-700">
                      <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-500" />
                      <span>{rec.bankNote}</span>
                    </div>
                  )}
                </div>

                <span className="shrink-0 self-end text-lg font-extrabold text-emerald-600 tabular-nums sm:self-center">
                  {formatPercent(rec.percent)}%
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function MerchantMccLookup({
  banks,
  period = 'current',
  apiKey,
  model,
  customMerchants,
  onAddCustomMerchant,
  onUpdateCustomMerchant,
  onDeleteCustomMerchant,
  onOpenSettings,
  onNotify,
}: MerchantMccLookupProps) {
  const [query, setQuery] = useState('');
  const [showCustomList, setShowCustomList] = useState(false);
  const [formState, setFormState] = useState<MerchantFormState | null>(null);

  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');
  const [aiResult, setAiResult] = useState<{
    query: string;
    data: GeminiMccLookupResult;
    saved: boolean;
  } | null>(null);

  const results = useMemo(
    () => searchMerchantsAndMcc(query, customMerchants),
    [query, customMerchants]
  );

  const trimmedQuery = query.trim();
  const isDigitsMcc = /^\d{4}$/.test(trimmedQuery.replace(/\s+/g, ''));

  const handleQueryChange = (value: string) => {
    setQuery(value);
    setAiError('');
    if (aiResult && aiResult.query !== value.trim()) {
      setAiResult(null);
    }
  };

  const openAddForm = () => {
    const cleanDigits = trimmedQuery.replace(/\s+/g, '');
    const prefillsMcc = /^\d{4}$/.test(cleanDigits) ? cleanDigits : '';
    setFormState({
      editingId: null,
      name: prefillsMcc ? '' : trimmedQuery,
      mcc: prefillsMcc,
      tag: 'Супермаркеты',
      note: '',
      error: '',
    });
  };

  const openEditForm = (merchant: CustomMerchant) => {
    setFormState({
      editingId: merchant.id,
      name: merchant.name,
      mcc: merchant.mcc,
      tag: merchant.tag,
      note: merchant.note ?? '',
      error: '',
    });
  };

  const handleSubmitForm = (e: FormEvent) => {
    e.preventDefault();
    if (!formState) return;
    const cleanName = formState.name.trim();
    const cleanMcc = formState.mcc.trim();
    if (!cleanName) {
      setFormState({ ...formState, error: 'Укажите название магазина' });
      return;
    }
    if (!/^\d{4}$/.test(cleanMcc)) {
      setFormState({ ...formState, error: 'MCC должен состоять ровно из 4 цифр' });
      return;
    }

    const cleanNote = formState.note.trim();
    if (formState.editingId) {
      onUpdateCustomMerchant({
        id: formState.editingId,
        name: cleanName,
        mcc: cleanMcc,
        tag: formState.tag,
        ...(cleanNote ? { note: cleanNote } : {}),
      });
      onNotify(`Магазин «${cleanName}» обновлён`, 'success');
    } else {
      onAddCustomMerchant({
        name: cleanName,
        mcc: cleanMcc,
        tag: formState.tag,
        ...(cleanNote ? { note: cleanNote } : {}),
      });
      onNotify(`Магазин «${cleanName}» сохранён в вашу базу`, 'success');
    }
    setFormState(null);
  };

  const handleAiLookup = async () => {
    if (!trimmedQuery || aiLoading) return;
    setAiLoading(true);
    setAiError('');
    try {
      const data = await lookupMerchantMccWithGemini({
        query: trimmedQuery,
        apiKey,
        model,
      });
      setAiResult({
        query: trimmedQuery,
        data,
        saved: false,
      });
    } catch (err) {
      setAiError(
        err instanceof Error ? err.message : 'Не удалось определить MCC через ИИ'
      );
    } finally {
      setAiLoading(false);
    }
  };

  const handleSaveAiResult = () => {
    if (!aiResult || aiResult.saved) return;
    const displayName = isDigitsMcc
      ? `${aiResult.data.mccName} (MCC ${aiResult.data.mcc})`
      : aiResult.query;

    onAddCustomMerchant({
      name: displayName,
      mcc: aiResult.data.mcc,
      tag: aiResult.data.tag,
      ...(aiResult.data.warning ? { note: aiResult.data.warning } : {}),
    });
    setAiResult({ ...aiResult, saved: true });
    onNotify(`«${displayName}» сохранён в вашу базу`, 'success');
  };

  return (
    <section className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
            <Store className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900 sm:text-base">
              Чем платить в магазине?
            </h2>
            <p className="text-xs text-slate-500">
              Мгновенный поиск по базе ~150 сетей, MCC-кодам и вашей личной базе
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {customMerchants.length > 0 && (
            <button
              type="button"
              onClick={() => setShowCustomList((prev) => !prev)}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                showCustomList
                  ? 'border-indigo-200 bg-indigo-50 text-indigo-700'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
              }`}
            >
              <BookmarkCheck className="h-3.5 w-3.5" />
              <span>Наша база ({customMerchants.length})</span>
            </button>
          )}
          <button
            type="button"
            onClick={openAddForm}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Свой магазин</span>
          </button>
        </div>
      </div>

      {/* Поле поиска магазина или MCC */}
      <div className="relative mt-3">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          value={query}
          onChange={(e) => handleQueryChange(e.target.value)}
          placeholder="Название магазина или 4-значный MCC (например, ВкусВилл или 5912)"
          className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pl-9 pr-9 text-sm text-slate-900 outline-hidden transition focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-500/20"
        />
        {query && (
          <button
            type="button"
            onClick={() => handleQueryChange('')}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:bg-slate-200/70 hover:text-slate-600"
            aria-label="Очистить поиск магазина"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Мини-форма добавления/редактирования в личную базу */}
      {formState && (
        <form
          onSubmit={handleSubmitForm}
          className="mt-3 space-y-3 rounded-xl border border-indigo-200 bg-indigo-50/40 p-3"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wide text-indigo-900">
              {formState.editingId
                ? 'Редактировать магазин в нашей базе'
                : 'Добавить магазин в нашу базу'}
            </h3>
            <button
              type="button"
              onClick={() => setFormState(null)}
              className="rounded-md p-1 text-slate-400 hover:bg-white hover:text-slate-600"
              aria-label="Закрыть форму"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Название магазина
              </label>
              <input
                type="text"
                value={formState.name}
                onChange={(e) =>
                  setFormState({ ...formState, name: e.target.value })
                }
                placeholder="Например: У дома Пекарня"
                className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm text-slate-900 outline-hidden focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                MCC (4 цифры)
              </label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={4}
                value={formState.mcc}
                onChange={(e) =>
                  setFormState({
                    ...formState,
                    mcc: e.target.value.replace(/[^\d]/g, '').slice(0, 4),
                  })
                }
                placeholder="5499"
                className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm text-slate-900 tabular-nums outline-hidden focus:border-indigo-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Тег категории
              </label>
              <select
                value={formState.tag}
                onChange={(e) =>
                  setFormState({
                    ...formState,
                    tag: e.target.value as NormalizedTag,
                  })
                }
                className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm text-slate-900 outline-hidden focus:border-indigo-500"
              >
                {NORMALIZED_TAGS.map((t) => (
                  <option key={t} value={t}>
                    {TAG_EMOJI[t]} {t}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Заметка (необязательно)
              </label>
              <input
                type="text"
                maxLength={120}
                value={formState.note}
                onChange={(e) =>
                  setFormState({ ...formState, note: e.target.value })
                }
                placeholder="Например: терминал иногда бьёт 5499"
                className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm text-slate-900 outline-hidden focus:border-indigo-500"
              />
            </div>
          </div>

          {formState.error && (
            <p className="rounded-lg bg-rose-50 px-2.5 py-1.5 text-xs font-medium text-rose-600">
              {formState.error}
            </p>
          )}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setFormState(null)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Отмена
            </button>
            <button
              type="submit"
              className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              {formState.editingId ? 'Сохранить' : 'Добавить в базу'}
            </button>
          </div>
        </form>
      )}

      {/* Управление личной базой */}
      {showCustomList && customMerchants.length > 0 && (
        <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wide text-slate-600">
              Сохранённые магазины ({customMerchants.length})
            </span>
            <button
              type="button"
              onClick={() => setShowCustomList(false)}
              className="text-xs font-medium text-slate-500 hover:text-slate-800"
            >
              Свернуть
            </button>
          </div>
          <div className="divide-y divide-slate-200/80 rounded-lg border border-slate-200 bg-white">
            {customMerchants.map((cm) => (
              <div
                key={cm.id}
                className="flex items-center justify-between gap-2 px-3 py-2 text-xs"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-semibold text-slate-900">
                      {cm.name}
                    </span>
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-700">
                      MCC {cm.mcc}
                    </span>
                    <span className="text-slate-500">
                      {TAG_EMOJI[cm.tag]} {cm.tag}
                    </span>
                  </div>
                  {cm.note && (
                    <p className="mt-0.5 text-[11px] text-slate-500">{cm.note}</p>
                  )}
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openEditForm(cm)}
                    className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                    title="Редактировать"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onDeleteCustomMerchant(cm.id);
                      onNotify(`«${cm.name}» удалён из вашей базы`, 'info');
                    }}
                    className="rounded-md p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    title="Удалить"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Результаты поиска */}
      {trimmedQuery && (
        <div className="mt-3 space-y-3">
          {results.length > 0 ? (
            results.map((res) => (
              <div
                key={res.id}
                className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-bold text-slate-900 sm:text-base">
                        {res.name}
                      </h3>
                      {res.source === 'custom' && (
                        <span className="rounded-md bg-indigo-50 px-1.5 py-0.5 text-[11px] font-semibold text-indigo-700 ring-1 ring-indigo-200/80">
                          Наша база
                        </span>
                      )}
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                        {TAG_EMOJI[res.tag]} {res.tag}
                      </span>
                    </div>

                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {res.mccDescriptions.map((desc) => (
                        <span
                          key={desc.code}
                          className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-slate-100/90 px-2 py-0.5 text-xs text-slate-700"
                        >
                          <strong className="font-mono text-slate-900">
                            MCC {desc.code}
                          </strong>
                          <span>— {desc.name}</span>
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    {res.customMerchant && (
                      <>
                        <button
                          type="button"
                          onClick={() => openEditForm(res.customMerchant!)}
                          className="rounded-lg border border-slate-200 p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
                          title="Редактировать в нашей базе"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteCustomMerchant(res.customMerchant!.id);
                            onNotify(
                              `«${res.customMerchant!.name}» удалён из вашей базы`,
                              'info'
                            );
                          }}
                          className="rounded-lg border border-slate-200 p-1.5 text-slate-500 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                          title="Удалить из нашей базы"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </>
                    )}
                    <a
                      href={getMccCodesUrl(res.mccs)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
                    >
                      <span>Проверить на mcc-codes.ru</span>
                      <ExternalLink className="h-3.5 w-3.5 text-slate-400" />
                    </a>
                  </div>
                </div>

                {res.warning && (
                  <div className="mt-2.5 flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-900 ring-1 ring-amber-200/80">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                    <span>{res.warning}</span>
                  </div>
                )}

                <BestCardsSection
                  merchantName={res.source === 'mcc' ? undefined : res.name}
                  aliases={res.aliases}
                  tag={res.tag}
                  banks={banks}
                  period={period}
                />
              </div>
            ))
          ) : (
            <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-4">
              <p className="text-sm font-medium text-slate-700">
                По запросу «{trimmedQuery}» ничего не найдено в локальной и личной базах.
              </p>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={aiLoading}
                  onClick={handleAiLookup}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {aiLoading ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Ищем MCC...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>Найти MCC через ИИ</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={openAddForm}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Добавить вручную</span>
                </button>

                <a
                  href={getMccCodesUrl(isDigitsMcc ? [trimmedQuery] : [])}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 transition hover:bg-slate-100"
                >
                  <span>Проверить на mcc-codes.ru</span>
                  <ExternalLink className="h-3.5 w-3.5 text-slate-400" />
                </a>
              </div>

              {aiError && (
                <div className="mt-3 rounded-lg bg-rose-50 p-2.5 text-xs text-rose-700">
                  <p>{aiError}</p>
                  {!apiKey.trim() && (
                    <button
                      type="button"
                      onClick={onOpenSettings}
                      className="mt-1 font-semibold underline hover:text-rose-900"
                    >
                      Открыть настройки и указать API Key
                    </button>
                  )}
                </div>
              )}

              {aiResult && (
                <div className="mt-3 rounded-xl border border-indigo-200 bg-white p-3.5 shadow-2xs">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-xs font-semibold text-indigo-700">
                          Ответ ИИ
                        </span>
                        <span className="font-mono text-sm font-bold text-slate-900">
                          MCC {aiResult.data.mcc}
                        </span>
                        <span className="text-sm font-medium text-slate-800">
                          {aiResult.data.mccName}
                        </span>
                      </div>
                      <div className="mt-1.5 inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                        {TAG_EMOJI[aiResult.data.tag]} {aiResult.data.tag}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={aiResult.saved}
                        onClick={handleSaveAiResult}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                          aiResult.saved
                            ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                            : 'bg-slate-900 text-white hover:bg-slate-800'
                        }`}
                      >
                        <BookmarkCheck className="h-3.5 w-3.5" />
                        <span>
                          {aiResult.saved
                            ? 'Сохранено в базу'
                            : 'Сохранить в нашу базу'}
                        </span>
                      </button>

                      <a
                        href={getMccCodesUrl([aiResult.data.mcc])}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        <span>mcc-codes.ru</span>
                        <ExternalLink className="h-3.5 w-3.5 text-slate-400" />
                      </a>
                    </div>
                  </div>

                  {aiResult.data.warning && (
                    <div className="mt-2.5 flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-900 ring-1 ring-amber-200/80">
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                      <span>{aiResult.data.warning}</span>
                    </div>
                  )}

                  <BestCardsSection
                    merchantName={isDigitsMcc ? undefined : aiResult.query}
                    tag={aiResult.data.tag}
                    banks={banks}
                    period={period}
                  />
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
