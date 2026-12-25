import { ReactNode, useEffect, useMemo, useRef, useState } from 'react';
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
            ? 'bg-[#007AFF]/10 text-[#007AFF] dark:bg-[#0A84FF]/20 dark:text-[#64D2FF]'
            : 'bg-[#FF2D55]/10 text-[#D70039] dark:bg-[#FF375F]/20 dark:text-[#FF6482]'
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
          className={`inline-flex min-w-0 max-w-full items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium transition-colors ${
            expanded
              ? 'bg-[#007AFF]/16 text-[#005BBF] dark:bg-[#0A84FF]/26 dark:text-[#70D7FF]'
              : 'bg-[#30B0C7]/12 text-[#0B6E82] hover:bg-[#30B0C7]/20 dark:bg-[#40C8E0]/16 dark:text-[#64D2FF] dark:hover:bg-[#40C8E0]/24'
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
        <div className="mt-1.5 flex items-start gap-1.5 rounded-[10px] bg-[#30B0C7]/12 px-2.5 py-1.5 text-xs leading-snug text-[#0B6E82] dark:bg-[#40C8E0]/14 dark:text-[#8CE6F7]">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0B6E82] dark:text-[#64D2FF]" />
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
    <div className="rounded-[11px] bg-white px-3 py-2 ring-1 ring-black/[0.04] dark:bg-[#1C1C1E] dark:ring-white/[0.07]">
      {/* Строка 1: название + метка совпадения + процент */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 flex-1 items-center gap-1.5">
          <span className="truncate text-sm font-semibold text-[#1C1C1E] dark:text-[#F5F5F7]">
            {rec.rawName}
          </span>
          {showMatchBadge && rec.matchType === 'brand' && (
            <span className="shrink-0 rounded-md bg-[#34C759]/14 px-1.5 py-0.5 text-[10px] font-semibold text-[#248A3D] dark:bg-[#30D158]/16 dark:text-[#30D158]">
              ★ По названию
            </span>
          )}
          {showMatchBadge && rec.matchType === 'tag' && (
            <span className="shrink-0 rounded-md bg-black/[0.05] px-1.5 py-0.5 text-[10px] font-medium text-[#6C6C70] dark:bg-white/[0.08] dark:text-[#AEAEB2]">
              по MCC
            </span>
          )}
          {showMatchBadge && rec.matchType === 'all' && (
            <span className="shrink-0 rounded-md bg-[#007AFF]/12 px-1.5 py-0.5 text-[10px] font-semibold text-[#007AFF] dark:bg-[#0A84FF]/18 dark:text-[#64D2FF]">
              На всё
            </span>
          )}
        </div>
        <span className="shrink-0 text-base font-extrabold text-[#248A3D] tabular-nums dark:text-[#30D158]">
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
            <span className="inline-flex max-w-full rounded-md bg-[#30B0C7]/12 px-1.5 py-0.5 text-[11px] font-medium text-[#0B6E82] tabular-nums dark:bg-[#40C8E0]/16 dark:text-[#64D2FF]">
              {limitText}
            </span>
          )}
          {rec.condition && (
            <span className="inline-flex max-w-full rounded-md bg-[#AF52DE]/12 px-1.5 py-0.5 text-[11px] font-medium text-[#7D2CA3] dark:bg-[#BF5AF2]/16 dark:text-[#DA8FFF]">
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
    <div className="mt-2.5 space-y-2.5 rounded-[12px] bg-[#F2F2F7]/90 p-2.5 dark:bg-[#2C2C2E]/65">
      <div className="flex items-center justify-between gap-2 px-0.5">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#636366] dark:text-[#AEAEB2]">
          <CreditCard className="h-3.5 w-3.5 text-[#248A3D] dark:text-[#30D158]" />
          <span>Чем платить</span>
        </span>
      </div>

      {!hasAny ? (
        <p className="px-0.5 text-xs text-[#636366] dark:text-[#AEAEB2]">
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
                  <span className="text-xs font-semibold text-[#636366] dark:text-[#AEAEB2]">
                    На всё
                  </span>
                  <span className="h-px flex-1 bg-black/[0.08] dark:bg-white/[0.1]" />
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
              <div className="overflow-hidden rounded-[11px] bg-white ring-1 ring-black/[0.04] dark:bg-[#1C1C1E] dark:ring-white/[0.08]">
                <button
                  type="button"
                  onClick={() => setFallbackAllExpanded((prev) => !prev)}
                  aria-expanded={fallbackAllExpanded}
                  className="flex w-full items-center justify-between gap-2 bg-[#F9F9FB] px-3 py-2 text-left transition-colors hover:bg-black/[0.03] dark:bg-[#252528]/80 dark:hover:bg-[#2C2C2E]"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-1.5">
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-[#636366] transition-transform duration-200 dark:text-[#AEAEB2] ${
                        fallbackAllExpanded ? '' : '-rotate-90'
                      }`}
                    />
                    <span className="shrink-0 text-xs font-bold text-[#1C1C1E] dark:text-[#F5F5F7]">
                      На всё
                    </span>
                    <span className="truncate text-[11px] font-medium text-[#636366] tabular-nums dark:text-[#AEAEB2]">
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
                    <div className="space-y-1.5 border-t border-black/[0.07] bg-[#F2F2F7]/60 p-2 dark:border-white/[0.08] dark:bg-black/25">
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
  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setAiLoading(false);
    setAiError('');
    setAiResult((prev) => (prev && prev.query !== query ? null : prev));

    return () => {
      abortControllerRef.current?.abort();
      abortControllerRef.current = null;
    };
  }, [query]);

  const handleAiLookup = async () => {
    if (!query || aiLoading) return;
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;
    setAiLoading(true);
    setAiError('');
    try {
      const data = await lookupMerchantMccWithGemini({
        query,
        apiKey,
        model,
        signal: controller.signal,
      });
      if (abortControllerRef.current !== controller) return;
      setAiResult({ query, data, saved: false });
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      if (abortControllerRef.current !== controller) return;
      setAiError(
        err instanceof Error
          ? err.message
          : 'Не удалось определить MCC через ИИ'
      );
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
        setAiLoading(false);
      }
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
          className="inline-flex items-center gap-1.5 rounded-[11px] bg-[#007AFF] px-3.5 py-2 text-xs font-semibold text-white transition-[background-color,transform] hover:bg-[#0066D6] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 dark:bg-[#0A84FF] dark:hover:bg-[#409CFF]"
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
        <div className="rounded-[12px] bg-[#FF3B30]/10 p-2.5 text-xs text-[#C8231A] dark:bg-[#FF453A]/16 dark:text-[#FF6961]">
          <p>{aiError}</p>
          {!apiKey.trim() && (
            <button
              type="button"
              onClick={onOpenSettings}
              className="mt-1 font-semibold underline hover:opacity-80"
            >
              Открыть настройки и указать API Key
            </button>
          )}
        </div>
      )}

      {aiResult && (
        <div className="rounded-[14px] bg-white p-3 shadow-[0_1px_2px_rgba(0,0,0,0.03)] ring-1 ring-[#007AFF]/25 dark:bg-[#1C1C1E] dark:ring-[#0A84FF]/30">
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <span className="inline-flex shrink-0 items-center rounded-md bg-[#007AFF]/12 px-1.5 py-0.5 text-[11px] font-semibold text-[#007AFF] dark:bg-[#0A84FF]/20 dark:text-[#64D2FF]">
                ИИ
              </span>
              <span className="min-w-0 truncate text-sm font-bold text-[#1C1C1E] dark:text-[#F5F5F7]">
                {isDigitsMcc ? `MCC ${aiResult.data.mcc}` : aiResult.query}
              </span>
            </div>

            <a
              href={getMccCodesUrl([aiResult.data.mcc])}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-xs font-medium text-[#007AFF] transition-opacity hover:opacity-80 dark:text-[#0A84FF]"
            >
              <span>mcc-codes.ru</span>
              <ExternalLink className="h-3 w-3 shrink-0" />
            </a>
          </div>

          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 rounded-md bg-black/[0.05] px-2 py-0.5 text-xs font-medium text-[#1C1C1E] dark:bg-white/[0.09] dark:text-[#F5F5F7]">
              <span>{TAG_EMOJI[aiResult.data.tag]}</span>
              <span>{aiResult.data.tag}</span>
            </span>
            <span className="inline-flex items-center rounded-md bg-black/[0.05] px-2 py-0.5 text-xs font-semibold text-[#1C1C1E] tabular-nums dark:bg-white/[0.09] dark:text-[#F5F5F7]">
              MCC {aiResult.data.mcc}
            </span>
          </div>

          <p className="mt-1.5 text-xs leading-relaxed text-[#636366] dark:text-[#AEAEB2]">
            {aiResult.data.mccName}
          </p>

          <div className="mt-2">
            <button
              type="button"
              disabled={aiResult.saved}
              onClick={handleSaveAiResult}
              className={`inline-flex items-center gap-1.5 rounded-[10px] px-3 py-1.5 text-xs font-semibold transition-[background-color,transform] ${
                aiResult.saved
                  ? 'bg-[#34C759]/14 text-[#248A3D] dark:bg-[#30D158]/16 dark:text-[#30D158]'
                  : 'bg-[#007AFF] text-white hover:bg-[#0066D6] active:scale-[0.98] dark:bg-[#0A84FF] dark:hover:bg-[#409CFF]'
              }`}
            >
              <BookmarkCheck className="h-3.5 w-3.5" />
              <span>
                {aiResult.saved ? 'Сохранено в базу' : 'Сохранить в базу'}
              </span>
            </button>
          </div>

          {aiResult.data.warning && (
            <div className="mt-2 flex items-start gap-1.5 rounded-[10px] bg-[#FF9500]/12 px-2.5 py-2 text-xs text-[#9C5700] dark:bg-[#FF9F0A]/15 dark:text-[#FFD60A]">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#FF9500] dark:text-[#FF9F0A]" />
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
                item.source === 'mcc'
                  ? item.mccDescriptions[0]?.name
                    ? `MCC ${item.mccs[0]} · ${item.mccDescriptions[0].name}`
                    : `MCC ${item.mccs[0]}`
                  : item.name;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  onClick={() => setSelectedId(item.id)}
                  className={`inline-flex max-w-[220px] shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-[background-color,color,transform] active:scale-95 ${
                    selected
                      ? 'bg-[#007AFF] text-white shadow-xs dark:bg-[#0A84FF]'
                      : 'bg-white text-[#1C1C1E] ring-1 ring-black/[0.06] hover:bg-black/[0.03] dark:bg-[#1C1C1E] dark:text-[#F5F5F7] dark:ring-white/[0.08] dark:hover:bg-[#2C2C2E]'
                  }`}
                >
                  <span className="truncate">{chipLabel}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Компактная карточка выбранного магазина/MCC */}
        <div className="rounded-[14px] bg-white p-3 shadow-[0_1px_2px_rgba(0,0,0,0.03)] ring-1 ring-black/[0.04] dark:bg-[#1C1C1E] dark:ring-white/[0.08]">
          {/* Строка 1: название + ссылка mcc-codes.ru */}
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h3 className="truncate text-base font-bold text-[#1C1C1E] dark:text-[#F5F5F7]">
                {activeMerchant.name}
              </h3>
              {activeMerchant.matchedAlias && (
                <p className="mt-0.5 text-[11px] text-[#636366] dark:text-[#AEAEB2]">
                  Совпало: «{activeMerchant.matchedAlias}»
                </p>
              )}
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              {activeMerchant.customMerchant && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      onEditCustomMerchant(activeMerchant.customMerchant!)
                    }
                    className="rounded-md p-1 text-[#636366] transition-colors hover:bg-black/[0.05] hover:text-[#1C1C1E] dark:text-[#AEAEB2] dark:hover:bg-white/[0.08] dark:hover:text-white"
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
                    className="rounded-md p-1 text-[#636366] transition-colors hover:bg-[#FF3B30]/10 hover:text-[#FF3B30] dark:text-[#AEAEB2] dark:hover:bg-[#FF453A]/15 dark:hover:text-[#FF453A]"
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
                className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-xs font-medium text-[#007AFF] transition-opacity hover:opacity-80 dark:text-[#0A84FF]"
              >
                <span>mcc-codes.ru</span>
                <ExternalLink className="h-3 w-3 shrink-0" />
              </a>
            </div>
          </div>

          {/* Строка 2: бейджи тега и MCC */}
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-md bg-black/[0.05] px-2 py-0.5 text-xs font-medium text-[#1C1C1E] dark:bg-white/[0.09] dark:text-[#F5F5F7]">
              <span>{TAG_EMOJI[activeMerchant.tag]}</span>
              <span>{activeMerchant.tag}</span>
            </span>
            {activeMerchant.mccDescriptions.map((desc) => (
              <span
                key={desc.code}
                className="inline-flex items-center whitespace-nowrap rounded-md bg-black/[0.05] px-2 py-0.5 text-xs font-semibold text-[#1C1C1E] tabular-nums dark:bg-white/[0.09] dark:text-[#F5F5F7]"
              >
                MCC {desc.code}
              </span>
            ))}
            {activeMerchant.source === 'custom' && (
              <span className="inline-flex items-center whitespace-nowrap rounded-md bg-[#007AFF]/12 px-1.5 py-0.5 text-[11px] font-semibold text-[#007AFF] dark:bg-[#0A84FF]/18 dark:text-[#64D2FF]">
                Наша база
              </span>
            )}
          </div>

          {/* Строка 3: расшифровка MCC */}
          {activeMerchant.mccDescriptions.length > 0 && (
            <p className="mt-1.5 text-xs leading-snug text-[#636366] dark:text-[#AEAEB2]">
              {activeMerchant.mccDescriptions.length === 1
                ? activeMerchant.mccDescriptions[0].name
                : activeMerchant.mccDescriptions
                    .map((d) => `${d.code} — ${d.name}`)
                    .join(' · ')}
            </p>
          )}

          {activeMerchant.warning && (
            <div className="mt-2 flex items-start gap-1.5 rounded-[10px] bg-[#FF9500]/12 px-2.5 py-1.5 text-xs leading-snug text-[#9C5700] dark:bg-[#FF9F0A]/15 dark:text-[#FFD60A]">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#FF9500] dark:text-[#FF9F0A]" />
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
      <div className="rounded-[14px] bg-white p-3 shadow-[0_1px_2px_rgba(0,0,0,0.03)] ring-1 ring-black/[0.04] dark:bg-[#1C1C1E] dark:ring-white/[0.08]">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-base font-bold text-[#1C1C1E] dark:text-[#F5F5F7]">
            MCC {digitsOnly}
          </h3>
          <a
            href={getMccCodesUrl([digitsOnly])}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-xs font-medium text-[#007AFF] transition-opacity hover:opacity-80 dark:text-[#0A84FF]"
          >
            <span>mcc-codes.ru</span>
            <ExternalLink className="h-3 w-3 shrink-0" />
          </a>
        </div>

        <p className="mt-1 text-xs text-[#636366] dark:text-[#AEAEB2]">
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
                className="inline-flex items-center gap-1.5 rounded-[11px] bg-[#767680]/[0.11] px-3 py-2 text-xs font-semibold text-[#1C1C1E] transition-[background-color,transform] hover:bg-[#767680]/[0.18] active:scale-[0.98] dark:bg-[#2C2C2E] dark:text-[#F5F5F7] dark:hover:bg-[#3A3A3C]"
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
