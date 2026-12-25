import { useEffect, useMemo, useState } from 'react';
import {
  CalendarClock,
  Check,
  ChevronDown,
  ChevronsDownUp,
  ChevronsUpDown,
  MessageSquarePlus,
  Pencil,
  Pin,
  Plus,
  Search,
  SlidersHorizontal,
  Sparkles,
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
import { formatCheatsheetLimitText } from '../utils/cashbackLimit';
import { formatBanksCountRu, formatPercent } from '../utils/overlap';
import {
  CheatsheetEntry,
  CheatsheetSortMode,
  OwnerFilter,
  formatCheatsheetForChat,
} from '../utils/formatChatExport';
import { exportCashbackToExcel } from '../utils/exportExcel';
import { exportCashbackToPdf } from '../utils/exportPdf';
import { normalizeSearchText, searchMerchantsAndMcc } from '../utils/mccSearch';
import { loadCollapsedTags, saveCollapsedTags } from '../utils/storage';
import { AllMerchantsModal } from './AllMerchantsModal';
import { CheatsheetToolsSheet } from './CheatsheetToolsSheet';
import { ConfirmModal } from './ConfirmModal';
import { CustomMerchantModal } from './CustomMerchantModal';
import {
  AiMccLookupTrigger,
  BankBadgeWithNoteToggle,
  ExpandableBankNotePanel,
  MerchantSearchPanel,
} from './MerchantSearchPanel';

interface CheatsheetTabProps {
  banks: Bank[];
  period: PeriodMode;
  onPeriodChange: (period: PeriodMode) => void;
  nextMonthSelectedCount: number;
  pinnedCategoryIds: string[];
  onTogglePinCategory: (categoryId: string) => void;
  apiKey: string;
  model: string;
  customMerchants: CustomMerchant[];
  onGoToSelection: () => void;
  onPromoteNextMonthClick: () => void;
  onUpdateCategoryCondition: (
    bankId: string,
    categoryId: string,
    condition: string
  ) => void;
  onAddCustomMerchant: (data: Omit<CustomMerchant, 'id'>) => void;
  onUpdateCustomMerchant: (merchant: CustomMerchant) => void;
  onDeleteCustomMerchant: (id: string) => void;
  onOpenSettings: () => void;
  onOpenClearMonth: () => void;
  onNotify: (message: string, tone?: 'info' | 'warning' | 'success') => void;
}

const OWNER_FILTERS: OwnerFilter[] = ['Все', 'Дима', 'Аня'];

function normalizeBasicSearch(value: string): string {
  return value.trim().toLowerCase().replace(/ё/g, 'е');
}

export function CheatsheetTab({
  banks,
  period,
  onPeriodChange,
  nextMonthSelectedCount,
  pinnedCategoryIds,
  onTogglePinCategory,
  apiKey,
  model,
  customMerchants,
  onGoToSelection,
  onPromoteNextMonthClick,
  onUpdateCategoryCondition,
  onAddCustomMerchant,
  onUpdateCustomMerchant,
  onDeleteCustomMerchant,
  onOpenSettings,
  onOpenClearMonth,
  onNotify,
}: CheatsheetTabProps) {
  const [search, setSearch] = useState('');
  const [ownerFilter, setOwnerFilter] = useState<OwnerFilter>('Все');
  const [sortMode, setSortMode] = useState<CheatsheetSortMode>('tags');
  const [collapsedTags, setCollapsedTags] = useState<NormalizedTag[]>(() =>
    loadCollapsedTags()
  );

  const [toolsOpen, setToolsOpen] = useState(false);
  const [allMerchantsOpen, setAllMerchantsOpen] = useState(false);
  const [merchantToDelete, setMerchantToDelete] =
    useState<CustomMerchant | null>(null);
  const [merchantModalState, setMerchantModalState] = useState<{
    open: boolean;
    editing: CustomMerchant | null;
    initialQuery: string;
  }>({ open: false, editing: null, initialQuery: '' });

  const [exportingExcel, setExportingExcel] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [promoteBannerDismissed, setPromoteBannerDismissed] = useState(false);

  useEffect(() => {
    saveCollapsedTags(collapsedTags);
  }, [collapsedTags]);

  const ownerFilteredBanks = useMemo(() => {
    if (ownerFilter === 'Все') return banks;
    return banks.filter((bank) => bank.owner === ownerFilter);
  }, [banks, ownerFilter]);

  const allSelectedEntries = useMemo<CheatsheetEntry[]>(() => {
    const list: CheatsheetEntry[] = [];
    for (const bank of banks) {
      for (const cat of bank.categories) {
        if (!cat.selected) continue;
        list.push({
          categoryId: cat.id,
          rawName: cat.rawName,
          percent: cat.percent,
          tag: cat.tag,
          condition: cat.condition,
          maxCashback: cat.maxCashback,
          bankId: bank.id,
          bankName: bank.name,
          owner: bank.owner,
          bankNote: bank.note,
        });
      }
    }
    return list;
  }, [banks]);

  const filteredEntries = useMemo(() => {
    const basicQuery = normalizeBasicSearch(search);
    const normQuery = normalizeSearchText(search);
    return allSelectedEntries.filter((entry) => {
      if (ownerFilter !== 'Все' && entry.owner !== ownerFilter) {
        return false;
      }
      if (!basicQuery) return true;
      const fields = [
        entry.rawName,
        entry.bankName,
        entry.tag,
        entry.owner,
        entry.condition ?? '',
      ];
      return fields.some((field) => {
        if (normalizeBasicSearch(field).includes(basicQuery)) return true;
        return normQuery.length > 0 && normalizeSearchText(field).includes(normQuery);
      });
    });
  }, [allSelectedEntries, ownerFilter, search]);

  const trimmedSearch = search.trim();
  const isSearchActive = trimmedSearch.length > 0;
  const isFourDigitMcc = /^\d{4}$/.test(trimmedSearch.replace(/\s+/g, ''));

  const merchantResults = useMemo(
    () => searchMerchantsAndMcc(search, customMerchants),
    [search, customMerchants]
  );

  const isScenarioA =
    isSearchActive && (merchantResults.length > 0 || isFourDigitMcc);

  const pinnedSet = useMemo(
    () => new Set(pinnedCategoryIds),
    [pinnedCategoryIds]
  );

  const pinnedEntries = useMemo(() => {
    return filteredEntries
      .filter((entry) => pinnedSet.has(entry.categoryId))
      .sort((a, b) => {
        if (b.percent !== a.percent) return b.percent - a.percent;
        return a.rawName.localeCompare(b.rawName, 'ru');
      });
  }, [filteredEntries, pinnedSet]);

  const groupedByTag = useMemo(() => {
    const map = new Map<NormalizedTag, CheatsheetEntry[]>();
    for (const tag of NORMALIZED_TAGS) {
      map.set(tag, []);
    }
    for (const entry of filteredEntries) {
      const group = map.get(entry.tag) ?? [];
      group.push(entry);
      map.set(entry.tag, group);
    }

    const result: Array<{
      tag: NormalizedTag;
      items: CheatsheetEntry[];
      bankCount: number;
      maxPercent: number;
    }> = [];
    for (const tag of NORMALIZED_TAGS) {
      const items = map.get(tag);
      if (!items || items.length === 0) continue;
      const sorted = [...items].sort((a, b) => b.percent - a.percent);
      const bankCount = new Set(sorted.map((item) => item.bankId)).size;
      const maxPercent = sorted.reduce(
        (max, item) => Math.max(max, item.percent),
        0
      );
      result.push({
        tag,
        items: sorted,
        bankCount,
        maxPercent,
      });
    }
    return result;
  }, [filteredEntries]);

  const sortedByPercent = useMemo(() => {
    return [...filteredEntries].sort((a, b) => {
      if (b.percent !== a.percent) return b.percent - a.percent;
      return a.rawName.localeCompare(b.rawName, 'ru');
    });
  }, [filteredEntries]);

  const collapsedSet = useMemo(() => new Set(collapsedTags), [collapsedTags]);
  const allVisibleCollapsed =
    groupedByTag.length > 0 &&
    groupedByTag.every((group) => collapsedSet.has(group.tag));
  const collapseAllEnabled =
    sortMode === 'tags' && groupedByTag.length > 0 && !isScenarioA;
  const hasNonDefaultOptions = period === 'next' || sortMode === 'percent';

  const toggleGroupCollapsed = (tag: NormalizedTag) => {
    setCollapsedTags((prev) =>
      prev.includes(tag) ? prev.filter((item) => item !== tag) : [...prev, tag]
    );
  };

  const handleToggleCollapseAll = () => {
    if (!collapseAllEnabled) return;
    const visibleTags = groupedByTag.map((g) => g.tag);
    if (visibleTags.length === 0) return;

    if (allVisibleCollapsed) {
      const visibleSet = new Set(visibleTags);
      setCollapsedTags((prev) => prev.filter((tag) => !visibleSet.has(tag)));
    } else {
      setCollapsedTags((prev) => Array.from(new Set([...prev, ...visibleTags])));
    }
  };

  const handleCopyForChat = async () => {
    setToolsOpen(false);
    const text = formatCheatsheetForChat(
      filteredEntries,
      sortMode,
      ownerFilter,
      period
    );
    if (!text) return;

    try {
      await navigator.clipboard.writeText(text);
      onNotify('Шпаргалка скопирована в буфер обмена', 'success');
    } catch {
      onNotify(
        'Не удалось скопировать автоматически — проверьте доступ к буферу',
        'warning'
      );
    }
  };

  const ownerSelectedCount = useMemo(
    () =>
      ownerFilteredBanks.reduce(
        (sum, bank) => sum + bank.categories.filter((c) => c.selected).length,
        0
      ),
    [ownerFilteredBanks]
  );

  const ownerTotalCategoriesCount = useMemo(
    () =>
      ownerFilteredBanks.reduce((sum, bank) => sum + bank.categories.length, 0),
    [ownerFilteredBanks]
  );

  const showPromoteBanner =
    period === 'current' &&
    nextMonthSelectedCount > 0 &&
    new Date().getDate() <= 5 &&
    !isSearchActive &&
    !promoteBannerDismissed;

  const handleExportExcel = async () => {
    if (exportingExcel || ownerTotalCategoriesCount === 0) return;
    setToolsOpen(false);
    setExportingExcel(true);
    try {
      const filename = await exportCashbackToExcel(ownerFilteredBanks, period);
      onNotify(`Файл ${filename} скачан`, 'success');
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Не удалось сформировать Excel';
      onNotify(msg, 'warning');
    } finally {
      setExportingExcel(false);
    }
  };

  const handleExportPdf = async () => {
    if (exportingPdf || ownerSelectedCount === 0) return;
    setToolsOpen(false);
    setExportingPdf(true);
    try {
      const filename = await exportCashbackToPdf(ownerFilteredBanks, period);
      onNotify(`Файл ${filename} скачан`, 'success');
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Не удалось сформировать PDF';
      onNotify(msg, 'warning');
    } finally {
      setExportingPdf(false);
    }
  };

  const openAddMerchantModal = (initialQuery = trimmedSearch) => {
    setMerchantModalState({
      open: true,
      editing: null,
      initialQuery,
    });
  };

  const handleSaveMerchantModal = (data: {
    editingId: string | null;
    name: string;
    mcc: string;
    tag: NormalizedTag;
    note?: string;
  }) => {
    if (data.editingId) {
      onUpdateCustomMerchant({
        id: data.editingId,
        name: data.name,
        mcc: data.mcc,
        tag: data.tag,
        ...(data.note ? { note: data.note } : {}),
      });
      onNotify(`Магазин «${data.name}» обновлён`, 'success');
    } else {
      onAddCustomMerchant({
        name: data.name,
        mcc: data.mcc,
        tag: data.tag,
        ...(data.note ? { note: data.note } : {}),
      });
      onNotify(`Магазин «${data.name}» сохранён в базу`, 'success');
    }
    setMerchantModalState({ open: false, editing: null, initialQuery: '' });
  };

  const handleConfirmDeleteMerchant = () => {
    if (!merchantToDelete) return;
    onDeleteCustomMerchant(merchantToDelete.id);
    onNotify(`«${merchantToDelete.name}» удалён из вашей базы`, 'info');
    setMerchantToDelete(null);
  };

  return (
    <div className="mx-auto max-w-5xl space-y-2.5">
      {/* Верхняя панель: ровно 2 компактные строки */}
      <div>
        {/* Строка 1: единый поиск + кнопка настроек/фильтров */}
        <div className="flex items-center gap-2">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#636366] dark:text-[#AEAEB2]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Магазин, категория или MCC..."
              className="h-10 w-full rounded-[12px] bg-[#767680]/[0.12] pl-9 pr-9 text-[15px] font-normal text-[#1C1C1E] placeholder:text-[#636366] outline-hidden transition-[background-color,box-shadow] focus:bg-white focus:ring-2 focus:ring-[#007AFF]/35 dark:bg-[#767680]/[0.24] dark:text-[#F5F5F7] dark:placeholder:text-[#98989D] dark:focus:bg-[#1C1C1E] dark:focus:ring-[#0A84FF]/40"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute right-2.5 top-1/2 flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-full bg-[#8E8E93]/40 text-white transition-[background-color,transform] hover:bg-[#8E8E93]/60 active:scale-90 dark:bg-[#636366] dark:hover:bg-[#8E8E93]"
                aria-label="Очистить поиск"
              >
                <X className="h-3 w-3 stroke-[2.5]" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setToolsOpen(true)}
            title="Период, сортировка, магазины и экспорт"
            aria-label="Открыть настройки и действия шпаргалки"
            className="relative inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-white text-[#007AFF] shadow-2xs ring-1 ring-black/[0.04] transition-[background-color,transform] hover:bg-black/[0.03] active:scale-95 dark:bg-[#1C1C1E] dark:text-[#0A84FF] dark:ring-white/[0.08] dark:hover:bg-[#2C2C2E]"
          >
            <SlidersHorizontal className="h-4 w-4" />
            {hasNonDefaultOptions && (
              <span
                className="absolute right-2 top-2 h-2 w-2 rounded-full bg-[#007AFF] ring-2 ring-white dark:bg-[#0A84FF] dark:ring-[#1C1C1E]"
                aria-hidden="true"
              />
            )}
          </button>
        </div>

        {/* Строка 2: Все | Дима | Аня + Свернуть/развернуть все */}
        <div className="mt-2 flex items-center gap-2">
          <div
            className="grid h-9 flex-1 grid-cols-3 rounded-[10px] bg-[#767680]/[0.12] p-[2px] dark:bg-[#767680]/[0.24]"
            role="tablist"
            aria-label="Фильтр владельца"
          >
            {OWNER_FILTERS.map((filter) => {
              const active = ownerFilter === filter;
              return (
                <button
                  key={filter}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setOwnerFilter(filter)}
                  className={`inline-flex h-full items-center justify-center rounded-[8px] px-2 text-xs font-semibold whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-white text-[#1C1C1E] shadow-[0_1px_3px_rgba(0,0,0,0.12),0_1px_1px_rgba(0,0,0,0.05)] dark:bg-[#636366]/85 dark:text-white'
                      : 'text-[#636366] hover:text-[#1C1C1E] dark:text-[#AEAEB2] dark:hover:text-white'
                  }`}
                >
                  {filter}
                </button>
              );
            })}
          </div>

          {collapseAllEnabled && (
            <button
              type="button"
              onClick={handleToggleCollapseAll}
              title={
                allVisibleCollapsed
                  ? 'Развернуть все группы'
                  : 'Свернуть все группы'
              }
              aria-label={
                allVisibleCollapsed
                  ? 'Развернуть все группы'
                  : 'Свернуть все группы'
              }
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-white text-[#636366] shadow-2xs ring-1 ring-black/[0.04] transition-[background-color,transform] hover:bg-black/[0.03] active:scale-95 dark:bg-[#1C1C1E] dark:text-[#AEAEB2] dark:ring-white/[0.08] dark:hover:bg-[#2C2C2E]"
            >
              {allVisibleCollapsed ? (
                <ChevronsUpDown className="h-4 w-4" />
              ) : (
                <ChevronsDownUp className="h-4 w-4" />
              )}
            </button>
          )}
        </div>

        {/* Тонкая плашка-напоминание ТОЛЬКО если выбран Следующий месяц */}
        {period === 'next' && (
          <div className="mt-2 flex items-center justify-between gap-2 rounded-[12px] bg-[#FF9500]/12 px-3 py-1.5 text-xs text-[#9C5700] ring-1 ring-[#FF9500]/25 dark:bg-[#FF9F0A]/16 dark:text-[#FFD60A] dark:ring-[#FF9F0A]/30">
            <div className="flex min-w-0 items-center gap-1.5">
              <CalendarClock className="h-3.5 w-3.5 shrink-0 text-[#FF9500] dark:text-[#FF9F0A]" />
              <span className="truncate font-medium">
                Показан следующий месяц
              </span>
            </div>
            <button
              type="button"
              onClick={() => onPeriodChange('current')}
              className="shrink-0 rounded-[8px] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#9C5700] shadow-2xs ring-1 ring-[#FF9500]/25 transition hover:bg-white/90 active:scale-95 dark:bg-[#2C2C2E] dark:text-[#FFD60A] dark:ring-white/10"
            >
              Вернуть текущий
            </button>
          </div>
        )}

        {/* Напоминание о переносе подготовленного следующего месяца (1–5 число) */}
        {showPromoteBanner && (
          <div className="mt-2 flex items-center justify-between gap-2 rounded-[12px] bg-[#007AFF]/10 px-3 py-1.5 text-xs text-[#005BBF] ring-1 ring-[#007AFF]/20 dark:bg-[#0A84FF]/16 dark:text-[#70D7FF] dark:ring-[#0A84FF]/30">
            <div className="flex min-w-0 items-center gap-1.5">
              <CalendarClock className="h-3.5 w-3.5 shrink-0 text-[#007AFF] dark:text-[#0A84FF]" />
              <span className="truncate font-medium">
                Следующий месяц готов ({nextMonthSelectedCount})
              </span>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={onPromoteNextMonthClick}
                className="rounded-[8px] bg-[#007AFF] px-2.5 py-1 text-[11px] font-semibold text-white shadow-2xs transition hover:bg-[#0066D6] active:scale-95 dark:bg-[#0A84FF] dark:hover:bg-[#409CFF]"
              >
                Перенести в текущий
              </button>
              <button
                type="button"
                onClick={() => setPromoteBannerDismissed(true)}
                aria-label="Скрыть напоминание"
                className="inline-flex h-6 w-6 items-center justify-center rounded-md text-[#005BBF]/70 transition hover:bg-[#007AFF]/12 dark:text-[#70D7FF]/70 dark:hover:bg-[#0A84FF]/20"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Основной контент под 2 верхними строками */}
      {isScenarioA ? (
        /* Сценарий А: найдены совпадения в базе магазинов или MCC + совпавшие категории пользователя */
        <div className="space-y-3">
          {filteredEntries.length > 0 && (
            <section className="overflow-hidden rounded-[14px] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.03)] ring-1 ring-black/[0.04] dark:bg-[#1C1C1E] dark:ring-white/[0.07]">
              <div className="flex items-center gap-1.5 border-b border-black/[0.07] bg-[#F9F9FB] px-3 py-1.5 dark:border-white/[0.08] dark:bg-[#252528]/80">
                <h3 className="text-xs font-bold text-[#1C1C1E] dark:text-[#F5F5F7]">
                  Ваши категории
                </h3>
                <span className="text-[11px] font-medium text-[#636366] tabular-nums dark:text-[#AEAEB2]">
                  · {sortedByPercent.length}
                </span>
              </div>
              <div className="divide-y divide-black/[0.07] dark:divide-white/[0.09]">
                {sortedByPercent.map((entry) => (
                  <CheatsheetRow
                    key={entry.categoryId}
                    entry={entry}
                    showTag
                    isPinned={pinnedSet.has(entry.categoryId)}
                    onTogglePin={onTogglePinCategory}
                    onUpdateCondition={onUpdateCategoryCondition}
                  />
                ))}
              </div>
            </section>
          )}

          <MerchantSearchPanel
            query={trimmedSearch}
            merchantResults={merchantResults}
            isFourDigitMcc={isFourDigitMcc}
            ownerFilteredBanks={ownerFilteredBanks}
            period={period}
            apiKey={apiKey}
            model={model}
            onAddCustomMerchant={onAddCustomMerchant}
            onEditCustomMerchant={(merchant) =>
              setMerchantModalState({
                open: true,
                editing: merchant,
                initialQuery: '',
              })
            }
            onDeleteCustomMerchant={(merchant) => setMerchantToDelete(merchant)}
            onOpenAddMerchant={() => openAddMerchantModal(trimmedSearch)}
            onOpenSettings={onOpenSettings}
            onNotify={onNotify}
          />
        </div>
      ) : isSearchActive ? (
        filteredEntries.length > 0 ? (
          /* Сценарий Б: магазина в базе нет, но есть совпадения среди категорий/тегов/банков */
          <div className="space-y-2.5">
            {sortMode === 'tags' ? (
              <div className="space-y-2">
                {groupedByTag.map((group) => (
                  <section
                    key={group.tag}
                    className="overflow-hidden rounded-[14px] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.03)] ring-1 ring-black/[0.04] dark:bg-[#1C1C1E] dark:ring-white/[0.07]"
                  >
                    <div className="flex items-center gap-1.5 border-b border-black/[0.07] bg-[#F9F9FB] px-3 py-1.5 dark:border-white/[0.08] dark:bg-[#252528]/80">
                      <span className="text-sm">{TAG_EMOJI[group.tag]}</span>
                      <h3 className="text-xs font-bold text-[#1C1C1E] dark:text-[#F5F5F7]">
                        {group.tag}
                      </h3>
                      <span className="text-[11px] font-medium text-[#636366] tabular-nums dark:text-[#AEAEB2]">
                        · {formatBanksCountRu(group.bankCount)} · до{' '}
                        {formatPercent(group.maxPercent)}%
                      </span>
                    </div>
                    <div className="divide-y divide-black/[0.07] dark:divide-white/[0.09]">
                      {group.items.map((entry) => (
                        <CheatsheetRow
                          key={entry.categoryId}
                          entry={entry}
                          isPinned={pinnedSet.has(entry.categoryId)}
                          onTogglePin={onTogglePinCategory}
                          onUpdateCondition={onUpdateCategoryCondition}
                        />
                      ))}
                    </div>
                  </section>
                ))}
              </div>
            ) : (
              <div className="overflow-hidden rounded-[14px] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.03)] ring-1 ring-black/[0.04] dark:bg-[#1C1C1E] dark:ring-white/[0.07]">
                <div className="divide-y divide-black/[0.07] dark:divide-white/[0.09]">
                  {sortedByPercent.map((entry) => (
                    <CheatsheetRow
                      key={entry.categoryId}
                      entry={entry}
                      showTag
                      isPinned={pinnedSet.has(entry.categoryId)}
                      onTogglePin={onTogglePinCategory}
                      onUpdateCondition={onUpdateCategoryCondition}
                    />
                  ))}
                </div>
              </div>
            )}

            <div className="flex justify-center pt-1">
              <button
                type="button"
                onClick={() => openAddMerchantModal(trimmedSearch)}
                className="inline-flex items-center gap-1.5 rounded-[12px] border border-dashed border-black/15 bg-white/80 px-3.5 py-2 text-xs font-semibold text-[#007AFF] transition hover:bg-white active:scale-[0.98] dark:border-white/15 dark:bg-[#1C1C1E] dark:text-[#0A84FF] dark:hover:bg-[#2C2C2E]"
              >
                <Plus className="h-3.5 w-3.5 shrink-0" />
                <span>Добавить «{trimmedSearch}» в базу магазинов</span>
              </button>
            </div>
          </div>
        ) : (
          /* Сценарий В: вообще ничего не найдено */
          <div className="space-y-3 rounded-[16px] bg-white p-4 text-center shadow-[0_1px_2px_rgba(0,0,0,0.03)] ring-1 ring-black/[0.04] dark:bg-[#1C1C1E] dark:ring-white/[0.07]">
            <p className="text-sm font-medium text-[#1C1C1E] dark:text-[#F5F5F7]">
              Ничего не найдено
            </p>
            <div className="flex flex-col items-center gap-2">
              <AiMccLookupTrigger
                query={trimmedSearch}
                isDigitsMcc={false}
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
                    onClick={() => openAddMerchantModal(trimmedSearch)}
                    className="inline-flex items-center gap-1.5 rounded-[11px] bg-[#767680]/[0.11] px-3.5 py-2 text-xs font-semibold text-[#1C1C1E] transition hover:bg-[#767680]/[0.18] active:scale-[0.98] dark:bg-[#2C2C2E] dark:text-[#F5F5F7] dark:hover:bg-[#3A3A3C]"
                  >
                    <Plus className="h-3.5 w-3.5 shrink-0" />
                    <span>Добавить «{trimmedSearch}» как свой магазин</span>
                  </button>
                }
              />
            </div>
          </div>
        )
      ) : allSelectedEntries.length === 0 ? (
        <div className="mx-auto max-w-xl rounded-[16px] bg-white p-6 text-center shadow-[0_1px_2px_rgba(0,0,0,0.03)] ring-1 ring-black/[0.04] dark:bg-[#1C1C1E] dark:ring-white/[0.07] sm:p-8">
          <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-[13px] bg-[#007AFF]/12 text-[#007AFF] dark:bg-[#0A84FF]/18 dark:text-[#0A84FF]">
            <Sparkles className="h-5 w-5" />
          </div>
          <h2 className="text-base font-semibold text-[#1C1C1E] dark:text-[#F5F5F7]">
            {period === 'next'
              ? 'На следующий месяц пока ничего не выбрано'
              : 'На этот месяц пока ничего не выбрано'}
          </h2>
          <p className="mt-1 text-xs text-[#636366] dark:text-[#AEAEB2]">
            Откройте вкладку «Выбор кэшбэка», загрузите скриншоты или добавьте
            категории и отметьте лучшие.
          </p>
          <button
            type="button"
            onClick={onGoToSelection}
            className="mt-4 inline-flex items-center justify-center gap-2 rounded-[12px] bg-[#007AFF] px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-[#0066D6] active:scale-[0.98] dark:bg-[#0A84FF] dark:hover:bg-[#409CFF]"
          >
            <Sparkles className="h-4 w-4 shrink-0" />
            <span>Перейти к выбору кэшбэка</span>
          </button>
        </div>
      ) : filteredEntries.length === 0 ? (
        <div className="rounded-[16px] bg-white p-6 text-center text-sm text-[#636366] shadow-[0_1px_2px_rgba(0,0,0,0.03)] ring-1 ring-black/[0.04] dark:bg-[#1C1C1E] dark:text-[#AEAEB2] dark:ring-white/[0.07]">
          У владельца «{ownerFilter}» нет выбранных категорий в этом периоде.
        </div>
      ) : (
        /* Стандартный список: сразу Закреплённые и группы категорий */
        <div className="space-y-2.5">
          {pinnedEntries.length > 0 && (
            <section className="overflow-hidden rounded-[14px] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.03)] ring-1 ring-[#FF9500]/30 dark:bg-[#1C1C1E] dark:ring-[#FF9F0A]/30">
              <div className="flex items-center justify-between gap-2 border-b border-[#FF9500]/15 bg-[#FF9500]/10 px-3 py-1.5 dark:border-[#FF9F0A]/15 dark:bg-[#FF9F0A]/15">
                <div className="flex items-center gap-1.5">
                  <Pin className="h-3.5 w-3.5 text-[#FF9500] dark:text-[#FF9F0A]" />
                  <h3 className="text-xs font-bold text-[#9C5700] dark:text-[#FFD60A]">
                    Закреплённые
                  </h3>
                  <span className="rounded-full bg-[#FF9500]/20 px-1.5 py-0 text-[10px] font-bold leading-4 text-[#9C5700] tabular-nums dark:bg-[#FF9F0A]/25 dark:text-[#FFD60A]">
                    {pinnedEntries.length}
                  </span>
                </div>
              </div>
              <div className="divide-y divide-[#FF9500]/12 dark:divide-white/[0.09]">
                {pinnedEntries.map((entry) => (
                  <CheatsheetRow
                    key={`pinned-${entry.categoryId}`}
                    entry={entry}
                    showTag
                    isPinned
                    onTogglePin={onTogglePinCategory}
                    onUpdateCondition={onUpdateCategoryCondition}
                  />
                ))}
              </div>
            </section>
          )}

          {sortMode === 'tags' ? (
            <div className="space-y-2">
              {groupedByTag.map((group) => {
                const isCollapsed = collapsedSet.has(group.tag);

                return (
                  <section
                    key={group.tag}
                    className="overflow-hidden rounded-[14px] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.03)] ring-1 ring-black/[0.04] dark:bg-[#1C1C1E] dark:ring-white/[0.07]"
                  >
                    <button
                      type="button"
                      onClick={() => toggleGroupCollapsed(group.tag)}
                      aria-expanded={!isCollapsed}
                      className={`flex w-full items-center justify-between gap-2 bg-[#F9F9FB] px-3 py-2 text-left transition-colors hover:bg-black/[0.03] dark:bg-[#252528]/80 dark:hover:bg-[#2C2C2E] ${
                        isCollapsed
                          ? ''
                          : 'border-b border-black/[0.07] dark:border-white/[0.08]'
                      }`}
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-1.5">
                        <ChevronDown
                          className={`h-4 w-4 shrink-0 text-[#636366] transition-transform dark:text-[#AEAEB2] ${
                            isCollapsed ? '-rotate-90' : ''
                          }`}
                        />
                        <span className="text-sm">{TAG_EMOJI[group.tag]}</span>
                        <h3 className="truncate text-xs font-bold text-[#1C1C1E] dark:text-[#F5F5F7] sm:text-sm">
                          {group.tag}
                        </h3>
                        <span className="shrink-0 text-[11px] font-medium text-[#636366] tabular-nums dark:text-[#AEAEB2]">
                          · {formatBanksCountRu(group.bankCount)} · до{' '}
                          {formatPercent(group.maxPercent)}%
                        </span>
                      </div>
                    </button>

                    {!isCollapsed && (
                      <div className="divide-y divide-black/[0.07] dark:divide-white/[0.09]">
                        {group.items.map((entry) => (
                          <CheatsheetRow
                            key={entry.categoryId}
                            entry={entry}
                            isPinned={pinnedSet.has(entry.categoryId)}
                            onTogglePin={onTogglePinCategory}
                            onUpdateCondition={onUpdateCategoryCondition}
                          />
                        ))}
                      </div>
                    )}
                  </section>
                );
              })}
            </div>
          ) : (
            <div className="overflow-hidden rounded-[14px] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.03)] ring-1 ring-black/[0.04] dark:bg-[#1C1C1E] dark:ring-white/[0.07]">
              <div className="divide-y divide-black/[0.07] dark:divide-white/[0.09]">
                {sortedByPercent.map((entry) => (
                  <CheatsheetRow
                    key={entry.categoryId}
                    entry={entry}
                    showTag
                    isPinned={pinnedSet.has(entry.categoryId)}
                    onTogglePin={onTogglePinCategory}
                    onUpdateCondition={onUpdateCategoryCondition}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Шторка настроек и редких действий */}
      <CheatsheetToolsSheet
        isOpen={toolsOpen}
        onClose={() => setToolsOpen(false)}
        period={period}
        onPeriodChange={onPeriodChange}
        nextMonthSelectedCount={nextMonthSelectedCount}
        sortMode={sortMode}
        onSortModeChange={setSortMode}
        onOpenAddMerchant={() => openAddMerchantModal('')}
        onOpenAllMerchants={() => setAllMerchantsOpen(true)}
        onOpenClearMonth={onOpenClearMonth}
        onExportExcel={handleExportExcel}
        onExportPdf={handleExportPdf}
        onCopyForChat={handleCopyForChat}
        exportingExcel={exportingExcel}
        exportingPdf={exportingPdf}
        canCopyText={filteredEntries.length > 0}
        canExportExcel={ownerTotalCategoriesCount > 0}
        canExportPdf={ownerSelectedCount > 0}
      />

      {/* Список всех магазинов */}
      <AllMerchantsModal
        isOpen={allMerchantsOpen}
        customMerchants={customMerchants}
        onClose={() => setAllMerchantsOpen(false)}
        onSelectMerchant={(merchantName) => {
          setSearch(merchantName);
          setAllMerchantsOpen(false);
        }}
        onUpdateCustomMerchant={onUpdateCustomMerchant}
        onDeleteCustomMerchant={(merchant) => setMerchantToDelete(merchant)}
        disableEscape={Boolean(merchantToDelete)}
        onAddCustomClick={() => {
          setAllMerchantsOpen(false);
          openAddMerchantModal('');
        }}
        onNotify={onNotify}
      />

      {/* Модалка добавления / редактирования своего магазина */}
      <CustomMerchantModal
        isOpen={merchantModalState.open}
        editingMerchant={merchantModalState.editing}
        initialQuery={merchantModalState.initialQuery}
        onSave={handleSaveMerchantModal}
        onClose={() =>
          setMerchantModalState({
            open: false,
            editing: null,
            initialQuery: '',
          })
        }
      />

      <ConfirmModal
        isOpen={Boolean(merchantToDelete)}
        title={`Удалить магазин «${merchantToDelete?.name ?? ''}»?`}
        description={
          merchantToDelete
            ? `Магазин (MCC ${merchantToDelete.mcc}) будет удалён из вашей личной базы.`
            : ''
        }
        confirmLabel="Удалить"
        variant="danger"
        onConfirm={handleConfirmDeleteMerchant}
        onCancel={() => setMerchantToDelete(null)}
      />
    </div>
  );
}

function CheatsheetRow({
  entry,
  showTag = false,
  isPinned = false,
  onTogglePin,
  onUpdateCondition,
}: {
  entry: CheatsheetEntry;
  showTag?: boolean;
  isPinned?: boolean;
  onTogglePin: (categoryId: string) => void;
  onUpdateCondition: (
    bankId: string,
    categoryId: string,
    condition: string
  ) => void;
}) {
  const [noteExpanded, setNoteExpanded] = useState(false);
  const [editingCondition, setEditingCondition] = useState(false);
  const [draftCondition, setDraftCondition] = useState(entry.condition ?? '');
  const limitText = formatCheatsheetLimitText(entry.maxCashback, entry.percent);

  const openEditor = () => {
    setDraftCondition(entry.condition ?? '');
    setEditingCondition(true);
  };

  const handleSave = () => {
    onUpdateCondition(entry.bankId, entry.categoryId, draftCondition.trim());
    setEditingCondition(false);
  };

  const handleCancel = () => {
    setDraftCondition(entry.condition ?? '');
    setEditingCondition(false);
  };

  return (
    <div className="px-3 py-2 sm:px-3.5 sm:py-2.5">
      {/* Строка 1: булавка + название + (опционально) тег | акцентный процент */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 flex-1 items-center gap-1.5">
          <button
            type="button"
            onClick={() => onTogglePin(entry.categoryId)}
            aria-pressed={isPinned}
            title={isPinned ? 'Открепить' : 'Закрепить сверху'}
            aria-label={
              isPinned
                ? `Открепить ${entry.rawName}`
                : `Закрепить ${entry.rawName}`
            }
            className={`-ml-1 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors ${
              isPinned
                ? 'bg-[#FF9500]/16 text-[#B25E09] hover:bg-[#FF9500]/25 dark:bg-[#FF9F0A]/20 dark:text-[#FFD60A] dark:hover:bg-[#FF9F0A]/30'
                : 'text-[#8E8E93] hover:bg-black/[0.05] hover:text-[#1C1C1E] dark:text-[#7C7C80] dark:hover:bg-white/[0.08] dark:hover:text-[#F5F5F7]'
            }`}
          >
            <Pin className="h-3.5 w-3.5" />
          </button>

          <span className="min-w-0 truncate text-[15px] font-medium text-[#1C1C1E] dark:text-[#F5F5F7]">
            {entry.rawName}
          </span>

          {showTag && (
            <span className="shrink-0 rounded-md bg-black/[0.05] px-1.5 py-0.5 text-[10px] font-medium text-[#6C6C70] dark:bg-white/[0.08] dark:text-[#AEAEB2]">
              {TAG_EMOJI[entry.tag]} {entry.tag}
            </span>
          )}
        </div>

        <span className="shrink-0 text-base font-bold text-[#248A3D] tabular-nums dark:text-[#30D158] sm:text-lg">
          {formatPercent(entry.percent)}%
        </span>
      </div>

      {/* Строка 2: Владелец · Банк + интерактивная заметка + кнопка условия */}
      <div className="mt-1 flex items-center gap-2 pl-8.5">
        <BankBadgeWithNoteToggle
          owner={entry.owner}
          bankName={entry.bankName}
          bankNote={entry.bankNote}
          expanded={noteExpanded}
          onToggle={() => setNoteExpanded((prev) => !prev)}
        />

        <button
          type="button"
          onClick={openEditor}
          title={
            entry.condition
              ? 'Изменить условие / комментарий'
              : 'Добавить условие / комментарий'
          }
          aria-label={`Комментарий для ${entry.rawName}`}
          className="-my-1 -mr-1 ml-auto inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#636366] transition-colors hover:bg-black/[0.05] hover:text-[#1C1C1E] dark:text-[#AEAEB2] dark:hover:bg-white/[0.08] dark:hover:text-white"
        >
          {entry.condition ? (
            <Pencil className="h-3 w-3" />
          ) : (
            <MessageSquarePlus className="h-3.5 w-3.5" />
          )}
        </button>
      </div>

      {/* Компактные бейджи лимита/условия категории */}
      {(limitText || (!editingCondition && entry.condition)) && (
        <div className="mt-1 flex flex-wrap items-center gap-1 pl-8.5">
          {limitText && (
            <span className="inline-flex max-w-full rounded-md bg-[#30B0C7]/12 px-1.5 py-0.5 text-[11px] font-medium text-[#0B6E82] tabular-nums dark:bg-[#40C8E0]/16 dark:text-[#64D2FF]">
              {limitText}
            </span>
          )}
          {!editingCondition && entry.condition && (
            <span className="inline-flex max-w-full rounded-md bg-[#AF52DE]/12 px-1.5 py-0.5 text-[11px] font-medium text-[#7D2CA3] dark:bg-[#BF5AF2]/16 dark:text-[#DA8FFF]">
              {entry.condition}
            </span>
          )}
        </div>
      )}

      {/* Инлайн-редактор условия категории */}
      {editingCondition && (
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5 pl-8.5">
          <input
            type="text"
            maxLength={120}
            value={draftCondition}
            onChange={(e) => setDraftCondition(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleSave();
              } else if (e.key === 'Escape') {
                e.preventDefault();
                handleCancel();
              }
            }}
            placeholder="Условие, например: от 1 000 ₽ или по СБП"
            autoFocus
            className="min-w-0 flex-1 rounded-[9px] bg-[#767680]/[0.09] px-2.5 py-1 text-xs text-[#1C1C1E] outline-hidden ring-1 ring-[#007AFF]/40 focus:bg-white focus:ring-2 focus:ring-[#007AFF]/35 dark:bg-[#2C2C2E] dark:text-[#F5F5F7] dark:placeholder:text-[#98989D] dark:ring-[#0A84FF]/45"
          />
          <button
            type="button"
            onClick={handleSave}
            className="inline-flex items-center gap-1 rounded-[9px] bg-[#007AFF] px-2.5 py-1 text-xs font-semibold text-white transition hover:bg-[#0066D6] active:scale-95 dark:bg-[#0A84FF] dark:hover:bg-[#409CFF]"
            title="Сохранить условие"
          >
            <Check className="h-3.5 w-3.5" />
            <span>Ок</span>
          </button>
          <button
            type="button"
            onClick={handleCancel}
            className="inline-flex items-center rounded-[9px] bg-[#767680]/[0.12] p-1 text-[#6C6C70] transition hover:bg-[#767680]/[0.2] dark:bg-[#2C2C2E] dark:text-[#AEAEB2] dark:hover:bg-[#3A3A3C]"
            title="Отмена"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Раскрывающаяся заметка банка */}
      <div className="pl-8.5">
        <ExpandableBankNotePanel
          bankNote={entry.bankNote}
          expanded={noteExpanded}
        />
      </div>
    </div>
  );
}
