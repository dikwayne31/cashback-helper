import { FormEvent, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookmarkCheck,
  CreditCard,
  ExternalLink,
  Info,
  List,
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
import { formatCheatsheetLimitText } from '../utils/cashbackLimit';
import { formatPercent } from '../utils/overlap';
import {
  findBestPaymentCards,
  getMccCodesUrl,
  searchMerchantsAndMcc,
} from '../utils/mccSearch';
import { AllMerchantsModal } from './AllMerchantsModal';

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
    <div className="mt-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/50">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-700 dark:text-slate-200">
          <CreditCard className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
          <span>Чем платить сейчас</span>
        </span>
        {isFallbackAll && recommendations.length > 0 && (
          <span className="rounded-md bg-slate-200/70 px-1.5 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-700 dark:text-slate-300">
            Лучшие карты «На всё»
          </span>
        )}
      </div>

      {recommendations.length === 0 ? (
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Нет выбранных категорий под этот тег или «На всё»{' '}
          {period === 'next' ? 'в следующем месяце' : 'в текущем месяце'}.
        </p>
      ) : (
        <div className="space-y-2">
          {recommendations.map((rec) => {
            const isDima = rec.owner === 'Дима';
            const limitText = formatCheatsheetLimitText(
              rec.maxCashback,
              rec.percent
            );
            return (
              <div
                key={rec.categoryId}
                className="flex flex-col gap-1.5 rounded-xl border border-slate-200/90 bg-white px-3 py-2 dark:border-slate-700/80 dark:bg-slate-900 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-semibold ${
                        isDima
                          ? 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200/70 dark:bg-indigo-500/15 dark:text-indigo-300 dark:ring-indigo-500/30'
                          : 'bg-rose-50 text-rose-700 ring-1 ring-rose-200/70 dark:bg-rose-500/15 dark:text-rose-300 dark:ring-rose-500/30'
                      }`}
                    >
                      {rec.owner} · {rec.bankName}
                    </span>
                    <span className="text-sm font-medium text-slate-900 dark:text-slate-100">
                      {rec.rawName}
                    </span>
                    {rec.matchType === 'brand' && (
                      <span className="rounded-md bg-emerald-50 px-1.5 py-0.5 text-[11px] font-medium text-emerald-700 ring-1 ring-emerald-200/80 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/30">
                        Прямое совпадение
                      </span>
                    )}
                  </div>

                  {(limitText || rec.condition) && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {limitText && (
                        <div className="inline-flex max-w-full flex-wrap break-words rounded-md bg-teal-50 px-1.5 py-0.5 text-[11px] font-medium text-teal-800 ring-1 ring-teal-200/80 tabular-nums dark:bg-teal-500/15 dark:text-teal-300 dark:ring-teal-500/30">
                          {limitText}
                        </div>
                      )}
                      {rec.condition && (
                        <div className="inline-flex max-w-full flex-wrap break-words rounded-md bg-violet-50 px-1.5 py-0.5 text-[11px] font-medium text-violet-700 ring-1 ring-violet-200/70 dark:bg-violet-500/15 dark:text-violet-300 dark:ring-violet-500/30">
                          {rec.condition}
                        </div>
                      )}
                    </div>
                  )}

                  {rec.bankNote && (
                    <div className="flex items-start gap-1.5 text-xs text-sky-700 dark:text-sky-300">
                      <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-500 dark:text-sky-400" />
                      <span>{rec.bankNote}</span>
                    </div>
                  )}
                </div>

                <span className="shrink-0 self-end text-lg font-extrabold text-emerald-600 tabular-nums dark:text-emerald-400 sm:self-center">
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
  const [allMerchantsOpen, setAllMerchantsOpen] = useState(false);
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
    <section className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-center gap-2.5">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400">
          <Store className="h-4 w-4" />
        </div>
        <div className="min-w-0">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 sm:text-base">
            Чем платить в магазине?
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Мгновенный поиск по базе ~150 сетей, MCC-кодам и вашей личной базе
          </p>
        </div>
      </div>

      {/* Поле поиска магазина или MCC сразу под заголовком */}
      <div className="relative mt-3">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-slate-500" />
        <input
          type="text"
          value={query}
          onChange={(e) => handleQueryChange(e.target.value)}
          placeholder="Магазин или MCC-код"
          className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-9 pr-9 text-sm text-slate-900 outline-hidden transition focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:bg-slate-800"
        />
        {query && (
          <button
            type="button"
            onClick={() => handleQueryChange('')}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:bg-slate-200/70 hover:text-slate-600 dark:hover:bg-slate-700 dark:hover:text-slate-200"
            aria-label="Очистить поиск магазина"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* 2 кнопки в одну строку на всю ширину */}
      <div className="mt-2.5 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={openAddForm}
          className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 text-sm font-medium whitespace-nowrap text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
        >
          <Plus className="h-4 w-4 shrink-0" />
          <span>Свой магазин</span>
        </button>

        <button
          type="button"
          onClick={() => setAllMerchantsOpen(true)}
          className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-sm font-medium whitespace-nowrap text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200 dark:hover:bg-slate-700"
        >
          <List className="h-4 w-4 shrink-0" />
          <span>Все магазины</span>
        </button>
      </div>

      {/* Мини-форма добавления/редактирования в личную базу */}
      {formState && (
        <form
          onSubmit={handleSubmitForm}
          className="mt-3 space-y-3 rounded-xl border border-indigo-200 bg-indigo-50/40 p-3 dark:border-indigo-500/30 dark:bg-indigo-500/10"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wide text-indigo-900 dark:text-indigo-200">
              {formState.editingId
                ? 'Редактировать магазин в нашей базе'
                : 'Добавить магазин в нашу базу'}
            </h3>
            <button
              type="button"
              onClick={() => setFormState(null)}
              className="rounded-md p-1 text-slate-400 hover:bg-white hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              aria-label="Закрыть форму"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Название магазина
              </label>
              <input
                type="text"
                value={formState.name}
                onChange={(e) =>
                  setFormState({ ...formState, name: e.target.value })
                }
                placeholder="Например: У дома Пекарня"
                className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm text-slate-900 outline-hidden focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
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
                className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm text-slate-900 tabular-nums outline-hidden focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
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
                className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm text-slate-900 outline-hidden focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              >
                {NORMALIZED_TAGS.map((t) => (
                  <option key={t} value={t}>
                    {TAG_EMOJI[t]} {t}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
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
                className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm text-slate-900 outline-hidden focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500"
              />
            </div>
          </div>

          {formState.error && (
            <p className="rounded-lg bg-rose-50 px-2.5 py-1.5 text-xs font-medium text-rose-600 dark:bg-rose-500/15 dark:text-rose-300">
              {formState.error}
            </p>
          )}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setFormState(null)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              Отмена
            </button>
            <button
              type="submit"
              className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 dark:hover:bg-indigo-500"
            >
              {formState.editingId ? 'Сохранить' : 'Добавить в базу'}
            </button>
          </div>
        </form>
      )}

      {/* Результаты поиска */}
      {trimmedQuery && (
        <div className="mt-3 space-y-3">
          {results.length > 0 ? (
            results.map((res) => (
              <div
                key={res.id}
                className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs dark:border-slate-800 dark:bg-slate-900/80"
              >
                {/* Строка 1: название слева, компактная ссылка mcc-codes.ru справа */}
                <div className="flex items-center justify-between gap-2">
                  <h3 className="min-w-0 text-base font-bold leading-snug text-slate-900 dark:text-slate-100">
                    {res.name}
                  </h3>

                  <div className="flex shrink-0 items-center gap-1.5">
                    {res.customMerchant && (
                      <>
                        <button
                          type="button"
                          onClick={() => openEditForm(res.customMerchant!)}
                          className="rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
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
                          className="rounded-md p-1 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/15 dark:hover:text-rose-400"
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
                      className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-xs font-medium text-slate-500 transition hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                    >
                      <span>mcc-codes.ru</span>
                      <ExternalLink className="h-3 w-3 shrink-0" />
                    </a>
                  </div>
                </div>

                {/* Строка 2: компактные бейджи тега и MCC */}
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                    <span>{TAG_EMOJI[res.tag]}</span>
                    <span>{res.tag}</span>
                  </span>
                  {res.mccDescriptions.map((desc) => (
                    <span
                      key={desc.code}
                      className="inline-flex items-center gap-1 whitespace-nowrap rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-800 dark:bg-slate-800 dark:text-slate-200"
                    >
                      MCC {desc.code}
                    </span>
                  ))}
                  {res.source === 'custom' && (
                    <span className="inline-flex items-center whitespace-nowrap rounded-md bg-indigo-50 px-1.5 py-0.5 text-[11px] font-semibold text-indigo-700 ring-1 ring-indigo-200/80 dark:bg-indigo-500/15 dark:text-indigo-300 dark:ring-indigo-500/30">
                      Наша база
                    </span>
                  )}
                </div>

                {/* Строка 3: расшифровка MCC-кода на всю ширину */}
                {res.mccDescriptions.length > 0 && (
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                    {res.mccDescriptions.length === 1
                      ? res.mccDescriptions[0].name
                      : res.mccDescriptions
                          .map((d) => `${d.code} — ${d.name}`)
                          .join(' · ')}
                  </p>
                )}

                {res.warning && (
                  <div className="mt-2.5 flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-900 ring-1 ring-amber-200/80 dark:bg-amber-500/15 dark:text-amber-200 dark:ring-amber-500/30">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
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
            <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-4 dark:border-slate-700 dark:bg-slate-800/40">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                По запросу «{trimmedQuery}» ничего не найдено в локальной и личной базах.
              </p>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={aiLoading}
                  onClick={handleAiLookup}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60 dark:hover:bg-indigo-500"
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
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Добавить вручную</span>
                </button>

                <a
                  href={getMccCodesUrl(isDigitsMcc ? [trimmedQuery] : [])}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-medium text-slate-500 transition hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                >
                  <span>mcc-codes.ru</span>
                  <ExternalLink className="h-3 w-3 shrink-0" />
                </a>
              </div>

              {aiError && (
                <div className="mt-3 rounded-lg bg-rose-50 p-2.5 text-xs text-rose-700 dark:bg-rose-500/15 dark:text-rose-300">
                  <p>{aiError}</p>
                  {!apiKey.trim() && (
                    <button
                      type="button"
                      onClick={onOpenSettings}
                      className="mt-1 font-semibold underline hover:text-rose-900 dark:hover:text-rose-200"
                    >
                      Открыть настройки и указать API Key
                    </button>
                  )}
                </div>
              )}

              {aiResult && (
                <div className="mt-3 rounded-xl border border-indigo-200 bg-white p-3.5 shadow-2xs dark:border-indigo-500/30 dark:bg-slate-900">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="inline-flex shrink-0 items-center rounded-md bg-indigo-50 px-2 py-0.5 text-xs font-semibold text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300">
                        Ответ ИИ
                      </span>
                      <span className="min-w-0 truncate text-base font-bold text-slate-900 dark:text-slate-100">
                        {isDigitsMcc
                          ? `MCC ${aiResult.data.mcc}`
                          : aiResult.query}
                      </span>
                    </div>

                    <a
                      href={getMccCodesUrl([aiResult.data.mcc])}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-xs font-medium text-slate-500 transition hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                    >
                      <span>mcc-codes.ru</span>
                      <ExternalLink className="h-3 w-3 shrink-0" />
                    </a>
                  </div>

                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                      <span>{TAG_EMOJI[aiResult.data.tag]}</span>
                      <span>{aiResult.data.tag}</span>
                    </span>
                    <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-800 dark:bg-slate-800 dark:text-slate-200">
                      MCC {aiResult.data.mcc}
                    </span>
                  </div>

                  <p className="mt-1.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                    {aiResult.data.mccName}
                  </p>

                  <div className="mt-2.5">
                    <button
                      type="button"
                      disabled={aiResult.saved}
                      onClick={handleSaveAiResult}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                        aiResult.saved
                          ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/30'
                          : 'bg-slate-900 text-white hover:bg-slate-800 dark:bg-indigo-600 dark:hover:bg-indigo-500'
                      }`}
                    >
                      <BookmarkCheck className="h-3.5 w-3.5" />
                      <span>
                        {aiResult.saved
                          ? 'Сохранено в базу'
                          : 'Сохранить в нашу базу'}
                      </span>
                    </button>
                  </div>

                  {aiResult.data.warning && (
                    <div className="mt-2.5 flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-900 ring-1 ring-amber-200/80 dark:bg-amber-500/15 dark:text-amber-200 dark:ring-amber-500/30">
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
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

      <AllMerchantsModal
        isOpen={allMerchantsOpen}
        customMerchants={customMerchants}
        onClose={() => setAllMerchantsOpen(false)}
        onSelectMerchant={(merchantName) => {
          handleQueryChange(merchantName);
          setAllMerchantsOpen(false);
        }}
        onUpdateCustomMerchant={onUpdateCustomMerchant}
        onDeleteCustomMerchant={onDeleteCustomMerchant}
        onAddCustomClick={() => {
          setAllMerchantsOpen(false);
          openAddForm();
        }}
        onNotify={onNotify}
      />
    </section>
  );
}
