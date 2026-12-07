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
import { formatPercent } from '../utils/overlap';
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
  onUpdateCategoryCondition: (
    bankId: string,
    categoryId: string,
    condition: string
  ) => void;
  onAddCustomMerchant: (data: Omit<CustomMerchant, 'id'>) => void;
  onUpdateCustomMerchant: (merchant: CustomMerchant) => void;
  onDeleteCustomMerchant: (id: string) => void;
  onOpenSettings: () => void;
  onNotify: (message: string, tone?: 'info' | 'warning' | 'success') => void;
}

const OWNER_FILTERS: OwnerFilter[] = ['Все', 'Дима', 'Аня'];

function normalizeBasicSearch(value: string): string {
  return value.trim().toLowerCase().replace(/ё/g, 'е');
}

function formatBanksCountRu(count: number): string {
  const mod100 = count % 100;
  const mod10 = count % 10;
  if (mod100 >= 11 && mod100 <= 19) return `${count} банков`;
  if (mod10 === 1) return `${count} банк`;
  if (mod10 >= 2 && mod10 <= 4) return `${count} банка`;
  return `${count} банков`;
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
  onUpdateCategoryCondition,
  onAddCustomMerchant,
  onUpdateCustomMerchant,
  onDeleteCustomMerchant,
  onOpenSettings,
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
  const [merchantModalState, setMerchantModalState] = useState<{
    open: boolean;
    editing: CustomMerchant | null;
    initialQuery: string;
  }>({ open: false, editing: null, initialQuery: '' });

  const [exportingExcel, setExportingExcel] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);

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

  const handleExportExcel = async () => {
    if (exportingExcel) return;
    setToolsOpen(false);
    setExportingExcel(true);
    try {
      const filename = await exportCashbackToExcel(banks, period);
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
    if (exportingPdf) return;
    setToolsOpen(false);
    setExportingPdf(true);
    try {
      const filename = await exportCashbackToPdf(banks, period);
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

  return (
    <div className="mx-auto max-w-4xl space-y-2.5">
      {/* Верхняя панель: ровно 2 компактные строки */}
      <div>
        {/* Строка 1: единый поиск + кнопка настроек/фильтров */}
        <div className="flex items-center gap-2">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-slate-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Магазин, категория или MCC..."
              className="h-11 w-full rounded-xl border border-slate-200/90 bg-white pl-9 pr-9 text-sm font-medium text-slate-900 shadow-2xs placeholder:font-normal placeholder:text-slate-400 outline-hidden transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                aria-label="Очистить поиск"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setToolsOpen(true)}
            title="Период, сортировка, магазины и экспорт"
            aria-label="Открыть настройки и действия шпаргалки"
            className="relative inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200/90 bg-white text-slate-700 shadow-2xs transition hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <SlidersHorizontal className="h-4 w-4" />
            {hasNonDefaultOptions && (
              <span
                className="absolute right-2 top-2 h-2 w-2 rounded-full bg-indigo-600 ring-2 ring-white dark:bg-indigo-400 dark:ring-slate-900"
                aria-hidden="true"
              />
            )}
          </button>
        </div>

        {/* Строка 2: Все | Дима | Аня + Свернуть/развернуть все */}
        <div className="mt-2 flex items-center gap-2">
          <div
            className="grid h-9 flex-1 grid-cols-3 rounded-xl bg-slate-200/75 p-0.5 dark:bg-slate-800"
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
                  className={`inline-flex h-full items-center justify-center rounded-[10px] px-2 text-xs font-semibold whitespace-nowrap transition ${
                    active
                      ? 'bg-white text-slate-900 shadow-2xs dark:bg-slate-700 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                  }`}
                >
                  {filter}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            disabled={!collapseAllEnabled}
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
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200/90 bg-white text-slate-600 shadow-2xs transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            {allVisibleCollapsed ? (
              <ChevronsUpDown className="h-4 w-4" />
            ) : (
              <ChevronsDownUp className="h-4 w-4" />
            )}
          </button>
        </div>

        {/* Тонкая плашка-напоминание ТОЛЬКО если выбран Следующий месяц */}
        {period === 'next' && (
          <div className="mt-2 flex items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50/90 px-3 py-1.5 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-200">
            <div className="flex min-w-0 items-center gap-1.5">
              <CalendarClock className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
              <span className="truncate font-medium">
                Показан следующий месяц
              </span>
            </div>
            <button
              type="button"
              onClick={() => onPeriodChange('current')}
              className="shrink-0 rounded-lg border border-amber-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-amber-900 transition hover:bg-amber-100 dark:border-amber-500/40 dark:bg-slate-900 dark:text-amber-200 dark:hover:bg-amber-500/20"
            >
              Вернуть текущий
            </button>
          </div>
        )}
      </div>

      {/* Основной контент под 2 верхними строками */}
      {isScenarioA ? (
        /* Сценарий А: найдены совпадения в базе магазинов или введён 4-значный MCC */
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
          onDeleteCustomMerchant={(merchant) => {
            onDeleteCustomMerchant(merchant.id);
            onNotify(`«${merchant.name}» удалён из вашей базы`, 'info');
          }}
          onOpenAddMerchant={() => openAddMerchantModal(trimmedSearch)}
          onOpenSettings={onOpenSettings}
          onNotify={onNotify}
        />
      ) : isSearchActive ? (
        filteredEntries.length > 0 ? (
          /* Сценарий Б: магазина в базе нет, но есть совпадения среди категорий/тегов/банков */
          <div className="space-y-2.5">
            {sortMode === 'tags' ? (
              <div className="space-y-2">
                {groupedByTag.map((group) => (
                  <section
                    key={group.tag}
                    className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-2xs dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="flex items-center gap-1.5 border-b border-slate-100 bg-slate-50/80 px-3 py-1.5 dark:border-slate-800 dark:bg-slate-800/60">
                      <span className="text-sm">{TAG_EMOJI[group.tag]}</span>
                      <h3 className="text-xs font-bold text-slate-800 dark:text-slate-100">
                        {group.tag}
                      </h3>
                      <span className="text-[11px] font-medium text-slate-500 tabular-nums dark:text-slate-400">
                        · {formatBanksCountRu(group.bankCount)} · до{' '}
                        {formatPercent(group.maxPercent)}%
                      </span>
                    </div>
                    <div className="divide-y divide-slate-100 dark:divide-slate-800">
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
              <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-2xs dark:border-slate-800 dark:bg-slate-900">
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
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
                className="inline-flex items-center gap-1.5 rounded-xl border border-dashed border-slate-300 bg-white/80 px-3.5 py-2 text-xs font-medium text-slate-600 transition hover:border-indigo-300 hover:bg-indigo-50/50 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-900/80 dark:text-slate-300 dark:hover:border-indigo-500/40 dark:hover:text-indigo-300"
              >
                <Plus className="h-3.5 w-3.5 shrink-0" />
                <span>Добавить «{trimmedSearch}» в базу магазинов</span>
              </button>
            </div>
          </div>
        ) : (
          /* Сценарий В: вообще ничего не найдено */
          <div className="space-y-3 rounded-2xl border border-dashed border-slate-300 bg-white p-4 text-center shadow-2xs dark:border-slate-700 dark:bg-slate-900">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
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
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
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
        <div className="mx-auto max-w-xl rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center shadow-2xs dark:border-slate-700 dark:bg-slate-900">
          <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400">
            <Sparkles className="h-5 w-5" />
          </div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {period === 'next'
              ? 'На следующий месяц пока ничего не выбрано'
              : 'На этот месяц пока ничего не выбрано'}
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Откройте вкладку «Выбор кэшбэка», загрузите скриншоты или добавьте
            категории и отметьте лучшие.
          </p>
          <button
            type="button"
            onClick={onGoToSelection}
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-800 dark:bg-indigo-600 dark:hover:bg-indigo-500"
          >
            Перейти к выбору кэшбэка
          </button>
        </div>
      ) : filteredEntries.length === 0 ? (
        <div className="rounded-2xl border border-slate-200/90 bg-white p-6 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
          У владельца «{ownerFilter}» нет выбранных категорий в этом периоде.
        </div>
      ) : (
        /* Стандартный список: сразу Закреплённые и группы категорий */
        <div className="space-y-2.5">
          {pinnedEntries.length > 0 && (
            <section className="overflow-hidden rounded-2xl border border-amber-200 bg-white shadow-2xs dark:border-amber-500/30 dark:bg-slate-900">
              <div className="flex items-center justify-between gap-2 border-b border-amber-100 bg-amber-50/80 px-3 py-1.5 dark:border-amber-500/20 dark:bg-amber-500/15">
                <div className="flex items-center gap-1.5">
                  <Pin className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                  <h3 className="text-xs font-bold text-amber-950 dark:text-amber-200">
                    Закреплённые
                  </h3>
                  <span className="rounded-full bg-amber-200/70 px-1.5 py-0 text-[10px] font-bold leading-4 text-amber-900 tabular-nums dark:bg-amber-500/25 dark:text-amber-200">
                    {pinnedEntries.length}
                  </span>
                </div>
              </div>
              <div className="divide-y divide-amber-100/70 dark:divide-slate-800">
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
                    className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-2xs dark:border-slate-800 dark:bg-slate-900"
                  >
                    <button
                      type="button"
                      onClick={() => toggleGroupCollapsed(group.tag)}
                      aria-expanded={!isCollapsed}
                      className={`flex w-full items-center justify-between gap-2 bg-slate-50/80 px-3 py-2 text-left transition hover:bg-slate-100/80 dark:bg-slate-800/60 dark:hover:bg-slate-800 ${
                        isCollapsed
                          ? ''
                          : 'border-b border-slate-100 dark:border-slate-800'
                      }`}
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-1.5">
                        <ChevronDown
                          className={`h-4 w-4 shrink-0 text-slate-500 transition-transform dark:text-slate-400 ${
                            isCollapsed ? '-rotate-90' : ''
                          }`}
                        />
                        <span className="text-sm">{TAG_EMOJI[group.tag]}</span>
                        <h3 className="truncate text-xs font-bold text-slate-800 dark:text-slate-100 sm:text-sm">
                          {group.tag}
                        </h3>
                        <span className="shrink-0 text-[11px] font-medium text-slate-500 tabular-nums dark:text-slate-400">
                          · {formatBanksCountRu(group.bankCount)} · до{' '}
                          {formatPercent(group.maxPercent)}%
                        </span>
                      </div>
                    </button>

                    {!isCollapsed && (
                      <div className="divide-y divide-slate-100 dark:divide-slate-800">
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
            <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-2xs dark:border-slate-800 dark:bg-slate-900">
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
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
        onExportExcel={handleExportExcel}
        onExportPdf={handleExportPdf}
        onCopyForChat={handleCopyForChat}
        exportingExcel={exportingExcel}
        exportingPdf={exportingPdf}
        canCopyText={filteredEntries.length > 0}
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
        onDeleteCustomMerchant={onDeleteCustomMerchant}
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
            className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md transition ${
              isPinned
                ? 'bg-amber-100 text-amber-700 hover:bg-amber-200/80 dark:bg-amber-500/20 dark:text-amber-300 dark:hover:bg-amber-500/30'
                : 'text-slate-300 hover:bg-slate-100 hover:text-slate-600 dark:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-300'
            }`}
          >
            <Pin className="h-3.5 w-3.5" />
          </button>

          <span className="min-w-0 truncate text-sm font-medium text-slate-900 dark:text-slate-100">
            {entry.rawName}
          </span>

          {showTag && (
            <span className="shrink-0 rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              {TAG_EMOJI[entry.tag]} {entry.tag}
            </span>
          )}
        </div>

        <span className="shrink-0 text-base font-bold text-emerald-600 tabular-nums dark:text-emerald-400 sm:text-lg">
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
          className="ml-auto inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:text-slate-500 dark:hover:bg-slate-800 dark:hover:text-slate-200"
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
            <span className="inline-flex max-w-full rounded-md bg-teal-50 px-1.5 py-0.5 text-[11px] font-medium text-teal-800 ring-1 ring-teal-200/80 tabular-nums dark:bg-teal-500/15 dark:text-teal-300 dark:ring-teal-500/30">
              {limitText}
            </span>
          )}
          {!editingCondition && entry.condition && (
            <span className="inline-flex max-w-full rounded-md bg-violet-50 px-1.5 py-0.5 text-[11px] font-medium text-violet-700 ring-1 ring-violet-200/70 dark:bg-violet-500/15 dark:text-violet-300 dark:ring-violet-500/30">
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
            className="min-w-0 flex-1 rounded-lg border border-indigo-300 bg-white px-2.5 py-1 text-xs text-slate-900 outline-hidden focus:ring-2 focus:ring-indigo-500/20 dark:border-indigo-500/50 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500"
          />
          <button
            type="button"
            onClick={handleSave}
            className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-indigo-700 dark:hover:bg-indigo-500"
            title="Сохранить условие"
          >
            <Check className="h-3.5 w-3.5" />
            <span>Ок</span>
          </button>
          <button
            type="button"
            onClick={handleCancel}
            className="inline-flex items-center rounded-lg border border-slate-200 bg-white p-1 text-slate-500 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400 dark:hover:bg-slate-700"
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
