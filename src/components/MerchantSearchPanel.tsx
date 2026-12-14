import { ReactNode, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookmarkCheck,
  ChevronDown,
  CreditCard,
  ExternalLink,
  Info,
  Loader2,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  Bank,
  CustomMerchant,
  NormalizedTag,
  Owner,
  PeriodMode,
  TAG_EMOJI,
} from '../types';
import {
  GeminiMccLookupResult,
  lookupMerchantMccWithGemini,
} from '../services/gemini';
import { formatCheatsheetLimitText } from '../utils/cashbackLimit';
import { formatBanksCountRu, formatPercent } from '../utils/overlap';
import {
  MerchantLookupResult,
  PaymentCardRecommendation,
  findBestPaymentCards,
  getMccCodesUrl,
} from '../utils/mccSearch';

interface BankNoteControlsProps {
  owner: Owner;
  bankName: string;
  bankNote: string;
  expanded: boolean;
  onToggle: () => void;
}

export function BankBadgeWithNoteToggle({
  owner,
  bankName,
  bankNote,
  expanded,
  onToggle,
}: BankNoteControlsProps) {
  const isDima = owner === 'Дима';
  const trimmedNote = bankNote.trim();

  return (
    <div className="flex min-w-0 flex-1 items-center gap-1.5">
      <span
        className={`inline-flex shrink-0 items-center rounded-md px-2 py-0.5 text-[11px] font-semibold ${
          isDima
            ? 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200/70 dark:bg-indigo-500/15 dark:text-indigo-300 dark:ring-indigo-500/30'
            : 'bg-rose-50 text-rose-700 ring-1 ring-rose-200/70 dark:bg-rose-500/15 dark:text-rose-300 dark:ring-rose-500/30'
        }`}
      >
        {owner} · {bankName}
      </span>

      {trimmedNote && (
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={expanded}
          title={expanded ? 'Скрыть заметку банка' : trimmedNote}
          className={`inline-flex min-w-0 max-w-full items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium transition ${
            expanded
              ? 'bg-sky-100 text-sky-800 ring-1 ring-sky-300/80 dark:bg-sky-500/25 dark:text-sky-200 dark:ring-sky-500/40'
              : 'bg-sky-50 text-sky-700 ring-1 ring-sky-200/70 hover:bg-sky-100 dark:bg-sky-500/15 dark:text-sky-300 dark:ring-sky-500/30 dark:hover:bg-sky-500/25'
          }`}
        >
          <Info className="h-3 w-3 shrink-0" />
          <span className="truncate">{trimmedNote}</span>
        </button>
      )}
    </div>
  );
}

export function ExpandableBankNotePanel({
  bankNote,
  expanded,
}: {
  bankNote: string;
  expanded: boolean;
}) {
  const trimmed = bankNote.trim();
  if (!trimmed) return null;

  return (
    <div
      className={`grid transition-[grid-template-rows] duration-200 ease-out ${
        expanded ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
      }`}
    >
      <div className="overflow-hidden">
        <div className="mt-1.5 flex items-start gap-1.5 rounded-lg bg-sky-50/90 px-2.5 py-1.5 text-xs leading-snug text-sky-800 ring-1 ring-sky-200/70 dark:bg-sky-500/15 dark:text-sky-200 dark:ring-sky-500/30">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-600 dark:text-sky-400" />
          <span>{trimmed}</span>
        </div>
      </div>
    </div>
  );
}

function PaymentOptionRow({
  rec,
  showMatchBadge,
}: {
  rec: PaymentCardRecommendation;
  showMatchBadge: boolean;
}) {
  const [noteExpanded, setNoteExpanded] = useState(false);
  const limitText = formatCheatsheetLimitText(rec.maxCashback, rec.percent);

  return (
    <div className="rounded-xl border border-slate-200/90 bg-white px-3 py-2 dark:border-slate-700/80 dark:bg-slate-900">
      {/* Строка 1: название + метка совпадения + процент */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 flex-1 items-center gap-1.5">
          <span className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
            {rec.rawName}
          </span>
          {showMatchBadge && rec.matchType === 'brand' && (
            <span className="shrink-0 rounded-md bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 ring-1 ring-emerald-200/80 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/30">
              ★ По названию
            </span>
          )}
          {showMatchBadge && rec.matchType === 'tag' && (
            <span className="shrink-0 rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              по MCC
            </span>
          )}
          {showMatchBadge && rec.matchType === 'all' && (
            <span className="shrink-0 rounded-md bg-indigo-50 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700 ring-1 ring-indigo-200/80 dark:bg-indigo-500/15 dark:text-indigo-300 dark:ring-indigo-500/30">
              На всё
            </span>
          )}
        </div>
        <span className="shrink-0 text-base font-extrabold text-emerald-600 tabular-nums dark:text-emerald-400">
          {formatPercent(rec.percent)}%
        </span>
      </div>

      {/* Строка 2: Владелец · Банк + интерактивная заметка */}
      <div className="mt-1 flex items-center gap-2">
        <BankBadgeWithNoteToggle
          owner={rec.owner}
          bankName={rec.bankName}
          bankNote={rec.bankNote}
          expanded={noteExpanded}
          onToggle={() => setNoteExpanded((prev) => !prev)}
        />
      </div>

      {(limitText || rec.condition) && (
        <div className="mt-1 flex flex-wrap items-center gap-1">
          {limitText && (
            <span className="inline-flex max-w-full rounded-md bg-teal-50 px-1.5 py-0.5 text-[11px] font-medium text-teal-800 ring-1 ring-teal-200/80 tabular-nums dark:bg-teal-500/15 dark:text-teal-300 dark:ring-teal-500/30">
              {limitText}
            </span>
          )}
          {rec.condition && (
            <span className="inline-flex max-w-full rounded-md bg-violet-50 px-1.5 py-0.5 text-[11px] font-medium text-violet-700 ring-1 ring-violet-200/70 dark:bg-violet-500/15 dark:text-violet-300 dark:ring-violet-500/30">
              {rec.condition}
            </span>
          )}
        </div>
      )}

      <ExpandableBankNotePanel bankNote={rec.bankNote} expanded={noteExpanded} />
    </div>
  );
}

export function UnifiedPaymentCards({
  merchantName,
  aliases,
  tag,
  banks,
  period,
  resetKey,
}: {
  merchantName?: string;
  aliases?: string[];
  tag: NormalizedTag;
  banks: Bank[];
  period: PeriodMode;
  resetKey?: string;
}) {
  const [fallbackAllExpanded, setFallbackAllExpanded] = useState(false);

  useEffect(() => {
    setFallbackAllExpanded(false);
  }, [resetKey]);

  const { primaryMatches, fallbackAllMatches } = useMemo(
    () => findBestPaymentCards({ merchantName, aliases, tag }, banks),
    [merchantName, aliases, tag, banks]
  );

  const fallbackBankCount = useMemo(
    () => new Set(fallbackAllMatches.map((item) => item.bankId)).size,
    [fallbackAllMatches]
  );

  const fallbackMaxPercent = useMemo(
    () =>
      fallbackAllMatches.reduce(
        (max, item) => Math.max(max, item.percent),
        0
      ),
    [fallbackAllMatches]
  );

  const hasAny = primaryMatches.length > 0 || fallbackAllMatches.length > 0;

  return (
    <div className="mt-2.5 space-y-2.5 rounded-xl border border-slate-200/80 bg-slate-50/70 p-2.5 dark:border-slate-800 dark:bg-slate-800/40">
      <div className="flex items-center justify-between gap-2 px-0.5">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300">
          <CreditCard className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
          <span>Чем платить</span>
        </span>
      </div>

      {!hasAny ? (
        <p className="px-0.5 text-xs text-slate-500 dark:text-slate-400">
          Нет выбранных категорий под этот магазин или «На всё»{' '}
          {period === 'next' ? 'в следующем месяце' : 'в текущем месяце'}.
        </p>
      ) : (
        <>
          {primaryMatches.length > 0 && (
            <div className="space-y-1.5">
              {primaryMatches.map((rec) => (
                <PaymentOptionRow
                  key={rec.categoryId}
                  rec={rec}
                  showMatchBadge
                />
              ))}
            </div>
          )}

          {fallbackAllMatches.length > 0 &&
            (fallbackBankCount <= 1 ? (
              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5 px-0.5">
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    На всё
                  </span>
                  <span className="h-px flex-1 bg-slate-200/80 dark:bg-slate-700/70" />
                </div>
                {fallbackAllMatches.map((rec) => (
                  <PaymentOptionRow
                    key={`all-${rec.categoryId}`}
                    rec={rec}
                    showMatchBadge={false}
                  />
                ))}
              </div>
            ) : (
              <div className="overflow-hidden rounded-xl border border-slate-200/90 bg-white dark:border-slate-700/80 dark:bg-slate-900">
                <button
                  type="button"
                  onClick={() => setFallbackAllExpanded((prev) => !prev)}
                  aria-expanded={fallbackAllExpanded}
                  className="flex w-full items-center justify-between gap-2 bg-slate-50/80 px-3 py-2 text-left transition hover:bg-slate-100/80 dark:bg-slate-800/60 dark:hover:bg-slate-800"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-1.5">
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-slate-500 transition-transform duration-200 dark:text-slate-400 ${
                        fallbackAllExpanded ? '' : '-rotate-90'
                      }`}
                    />
                    <span className="shrink-0 text-xs font-bold text-slate-800 dark:text-slate-100">
                      На всё
                    </span>
                    <span className="truncate text-[11px] font-medium text-slate-500 tabular-nums dark:text-slate-400">
                      · {formatBanksCountRu(fallbackBankCount)} · до{' '}
                      {formatPercent(fallbackMaxPercent)}%
                    </span>
                  </div>
                </button>

                <div
                  className={`grid transition-[grid-template-rows] duration-200 ease-out ${
                    fallbackAllExpanded ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
                  }`}
                >
                  <div className="overflow-hidden">
                    <div className="space-y-1.5 border-t border-slate-100 bg-slate-50/40 p-2 dark:border-slate-800 dark:bg-slate-950/30">
                      {fallbackAllMatches.map((rec) => (
                        <PaymentOptionRow
                          key={`all-${rec.categoryId}`}
                          rec={rec}
                          showMatchBadge={false}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            ))}
        </>
      )}
    </div>
  );
}

interface AiMccLookupResultCardProps {
  query: string;
  isDigitsMcc: boolean;
  ownerFilteredBanks: Bank[];
  period: PeriodMode;
  apiKey: string;
  model: string;
  onAddCustomMerchant: (data: Omit<CustomMerchant, 'id'>) => void;
  onOpenSettings: () => void;
  onNotify: (message: string, tone?: 'info' | 'warning' | 'success') => void;
  secondaryAction?: ReactNode;
}

export function AiMccLookupTrigger({
  query,
  isDigitsMcc,
  ownerFilteredBanks,
  period,
  apiKey,
  model,
  onAddCustomMerchant,
  onOpenSettings,
  onNotify,
  secondaryAction,
}: AiMccLookupResultCardProps) {
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');
  const [aiResult, setAiResult] = useState<{
    query: string;
    data: GeminiMccLookupResult;
    saved: boolean;
  } | null>(null);

  useEffect(() => {
    setAiError('');
    if (aiResult && aiResult.query !== query) {
      setAiResult(null);
    }
  }, [query, aiResult]);

  const handleAiLookup = async () => {
    if (!query || aiLoading) return;
    setAiLoading(true);
    setAiError('');
    try {
      const data = await lookupMerchantMccWithGemini({
        query,
        apiKey,
        model,
      });
      setAiResult({ query, data, saved: false });
    } catch (err) {
      setAiError(
        err instanceof Error
          ? err.message
          : 'Не удалось определить MCC через ИИ'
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
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center gap-2">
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
        {secondaryAction}
      </div>

      {aiError && (
        <div className="rounded-xl bg-rose-50 p-2.5 text-xs text-rose-700 dark:bg-rose-500/15 dark:text-rose-300">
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
        <div className="rounded-xl border border-indigo-200 bg-white p-3 shadow-2xs dark:border-indigo-500/30 dark:bg-slate-900">
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <span className="inline-flex shrink-0 items-center rounded-md bg-indigo-50 px-1.5 py-0.5 text-[11px] font-semibold text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300">
                ИИ
              </span>
              <span className="min-w-0 truncate text-sm font-bold text-slate-900 dark:text-slate-100">
                {isDigitsMcc ? `MCC ${aiResult.data.mcc}` : aiResult.query}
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

          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
              <span>{TAG_EMOJI[aiResult.data.tag]}</span>
              <span>{aiResult.data.tag}</span>
            </span>
            <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-800 dark:bg-slate-800 dark:text-slate-200">
              MCC {aiResult.data.mcc}
            </span>
          </div>

          <p className="mt-1.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            {aiResult.data.mccName}
          </p>

          <div className="mt-2">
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
                {aiResult.saved ? 'Сохранено в базу' : 'Сохранить в базу'}
              </span>
            </button>
          </div>

          {aiResult.data.warning && (
            <div className="mt-2 flex items-start gap-1.5 rounded-xl bg-amber-50 px-2.5 py-2 text-xs text-amber-900 ring-1 ring-amber-200/80 dark:bg-amber-500/15 dark:text-amber-200 dark:ring-amber-500/30">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
              <span>{aiResult.data.warning}</span>
            </div>
          )}

          <UnifiedPaymentCards
            merchantName={isDigitsMcc ? undefined : aiResult.query}
            tag={aiResult.data.tag}
            banks={ownerFilteredBanks}
            period={period}
            resetKey={`ai::${aiResult.query}::${aiResult.data.mcc}`}
          />
        </div>
      )}
    </div>
  );
}

interface MerchantSearchPanelProps {
  query: string;
  merchantResults: MerchantLookupResult[];
  isFourDigitMcc: boolean;
  ownerFilteredBanks: Bank[];
  period: PeriodMode;
  apiKey: string;
  model: string;
  onAddCustomMerchant: (data: Omit<CustomMerchant, 'id'>) => void;
  onEditCustomMerchant: (merchant: CustomMerchant) => void;
  onDeleteCustomMerchant: (merchant: CustomMerchant) => void;
  onOpenAddMerchant: () => void;
  onOpenSettings: () => void;
  onNotify: (message: string, tone?: 'info' | 'warning' | 'success') => void;
}

export function MerchantSearchPanel({
  query,
  merchantResults,
  isFourDigitMcc,
  ownerFilteredBanks,
  period,
  apiKey,
  model,
  onAddCustomMerchant,
  onEditCustomMerchant,
  onDeleteCustomMerchant,
  onOpenAddMerchant,
  onOpenSettings,
  onNotify,
}: MerchantSearchPanelProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    setSelectedId(merchantResults[0]?.id ?? null);
  }, [query, merchantResults]);

  const activeMerchant =
    merchantResults.find((item) => item.id === selectedId) ??
    merchantResults[0] ??
    null;

  const digitsOnly = query.trim().replace(/\s+/g, '');

  // Известный магазин или MCC из справочника
  if (activeMerchant) {
    return (
      <div className="space-y-2">
        {/* Чипсы похожих сетей при наличии нескольких совпадений */}
        {merchantResults.length > 1 && (
          <div
            className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5"
            role="listbox"
            aria-label="Похожие магазины"
          >
            {merchantResults.map((item) => {
              const selected = item.id === activeMerchant.id;
              const chipLabel =
                item.source === 'mcc' ? `MCC ${item.mccs[0]}` : item.name;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  onClick={() => setSelectedId(item.id)}
                  className={`inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition ${
                    selected
                      ? 'bg-indigo-600 text-white shadow-2xs dark:bg-indigo-500'
                      : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  <span>{chipLabel}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Компактная карточка выбранного магазина/MCC */}
        <div className="rounded-2xl border border-slate-200/90 bg-white p-3 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
          {/* Строка 1: название + ссылка mcc-codes.ru */}
          <div className="flex items-center justify-between gap-2">
            <h3 className="min-w-0 truncate text-base font-bold text-slate-900 dark:text-slate-100">
              {activeMerchant.name}
            </h3>

            <div className="flex shrink-0 items-center gap-1.5">
              {activeMerchant.customMerchant && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      onEditCustomMerchant(activeMerchant.customMerchant!)
                    }
                    className="rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                    title="Редактировать в нашей базе"
                    aria-label={`Редактировать ${activeMerchant.name}`}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onDeleteCustomMerchant(activeMerchant.customMerchant!)
                    }
                    className="rounded-md p-1 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/15 dark:hover:text-rose-400"
                    title="Удалить из нашей базы"
                    aria-label={`Удалить ${activeMerchant.name}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </>
              )}
              <a
                href={getMccCodesUrl(activeMerchant.mccs)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-xs font-medium text-slate-500 transition hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
              >
                <span>mcc-codes.ru</span>
                <ExternalLink className="h-3 w-3 shrink-0" />
              </a>
            </div>
          </div>

          {/* Строка 2: бейджи тега и MCC */}
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
              <span>{TAG_EMOJI[activeMerchant.tag]}</span>
              <span>{activeMerchant.tag}</span>
            </span>
            {activeMerchant.mccDescriptions.map((desc) => (
              <span
                key={desc.code}
                className="inline-flex items-center whitespace-nowrap rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-800 dark:bg-slate-800 dark:text-slate-200"
              >
                MCC {desc.code}
              </span>
            ))}
            {activeMerchant.source === 'custom' && (
              <span className="inline-flex items-center whitespace-nowrap rounded-md bg-indigo-50 px-1.5 py-0.5 text-[11px] font-semibold text-indigo-700 ring-1 ring-indigo-200/80 dark:bg-indigo-500/15 dark:text-indigo-300 dark:ring-indigo-500/30">
                Наша база
              </span>
            )}
          </div>

          {/* Строка 3: расшифровка MCC */}
          {activeMerchant.mccDescriptions.length > 0 && (
            <p className="mt-1.5 text-xs leading-snug text-slate-500 dark:text-slate-400">
              {activeMerchant.mccDescriptions.length === 1
                ? activeMerchant.mccDescriptions[0].name
                : activeMerchant.mccDescriptions
                    .map((d) => `${d.code} — ${d.name}`)
                    .join(' · ')}
            </p>
          )}

          {activeMerchant.warning && (
            <div className="mt-2 flex items-start gap-1.5 rounded-xl bg-amber-50 px-2.5 py-1.5 text-xs leading-snug text-amber-900 ring-1 ring-amber-200/80 dark:bg-amber-500/15 dark:text-amber-200 dark:ring-amber-500/30">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
              <span>{activeMerchant.warning}</span>
            </div>
          )}

          {/* Единый склеенный список подходящих вариантов оплаты */}
          <UnifiedPaymentCards
            merchantName={
              activeMerchant.source === 'mcc' ? undefined : activeMerchant.name
            }
            aliases={activeMerchant.aliases}
            tag={activeMerchant.tag}
            banks={ownerFilteredBanks}
            period={period}
            resetKey={`${query}::${activeMerchant.id}`}
          />
        </div>
      </div>
    );
  }

  // Введён 4-значный MCC, которого нет в локальной базе
  if (isFourDigitMcc) {
    return (
      <div className="rounded-2xl border border-slate-200/90 bg-white p-3 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
            MCC {digitsOnly}
          </h3>
          <a
            href={getMccCodesUrl([digitsOnly])}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-xs font-medium text-slate-500 transition hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
          >
            <span>mcc-codes.ru</span>
            <ExternalLink className="h-3 w-3 shrink-0" />
          </a>
        </div>

        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Код MCC {digitsOnly} не найден в локальной базе.
        </p>

        <div className="mt-2.5">
          <AiMccLookupTrigger
            query={digitsOnly}
            isDigitsMcc
            ownerFilteredBanks={ownerFilteredBanks}
            period={period}
            apiKey={apiKey}
            model={model}
            onAddCustomMerchant={onAddCustomMerchant}
            onOpenSettings={onOpenSettings}
            onNotify={onNotify}
            secondaryAction={
              <button
                type="button"
                onClick={onOpenAddMerchant}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Добавить в базу</span>
              </button>
            }
          />
        </div>

        <UnifiedPaymentCards
          tag="На всё"
          banks={ownerFilteredBanks}
          period={period}
          resetKey={`mcc-unknown::${digitsOnly}`}
        />
      </div>
    );
  }

  return null;
}
