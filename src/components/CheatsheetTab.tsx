import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDownWideNarrow,
  CalendarClock,
  Check,
  ChevronDown,
  ChevronsDownUp,
  ChevronsUpDown,
  Copy,
  Download,
  FileSpreadsheet,
  FileText,
  Info,
  Loader2,
  MessageSquarePlus,
  Pencil,
  Pin,
  Search,
  Sparkles,
  Tags,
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
import { loadCollapsedTags, saveCollapsedTags } from '../utils/storage';
import { MerchantMccLookup } from './MerchantMccLookup';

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
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [exportingExcel, setExportingExcel] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const exportMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    saveCollapsedTags(collapsedTags);
  }, [collapsedTags]);

  useEffect(() => {
    if (!exportMenuOpen) return;

    const handlePointerDown = (e: MouseEvent | TouchEvent) => {
      if (
        exportMenuRef.current &&
        !exportMenuRef.current.contains(e.target as Node)
      ) {
        setExportMenuOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setExportMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [exportMenuOpen]);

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
    const query = search.trim().toLowerCase();
    return allSelectedEntries.filter((entry) => {
      if (ownerFilter !== 'Все' && entry.owner !== ownerFilter) {
        return false;
      }
      if (!query) return true;
      return (
        entry.rawName.toLowerCase().includes(query) ||
        entry.bankName.toLowerCase().includes(query) ||
        entry.tag.toLowerCase().includes(query) ||
        entry.owner.toLowerCase().includes(query) ||
        (entry.condition?.toLowerCase().includes(query) ?? false)
      );
    });
  }, [allSelectedEntries, ownerFilter, search]);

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
  const isSearchActive = search.trim().length > 0;
  const allVisibleCollapsed =
    groupedByTag.length > 0 &&
    groupedByTag.every((group) => collapsedSet.has(group.tag));

  const toggleGroupCollapsed = (tag: NormalizedTag) => {
    setCollapsedTags((prev) =>
      prev.includes(tag) ? prev.filter((item) => item !== tag) : [...prev, tag]
    );
  };

  const handleToggleCollapseAll = () => {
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
    setExportMenuOpen(false);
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
    setExportMenuOpen(false);
    if (exportingExcel) return;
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
    setExportMenuOpen(false);
    if (exportingPdf) return;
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

  const isExportBusy = exportingExcel || exportingPdf;

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      {/* Компактный переключатель периода в Шпаргалке (при открытии всегда Текущий) */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-slate-200/90 bg-white px-4 py-2.5 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
        <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
          Период шпаргалки:
        </span>

        <div
          className="inline-flex rounded-xl bg-slate-100 p-1 dark:bg-slate-800"
          role="tablist"
          aria-label="Период шпаргалки"
        >
          <button
            type="button"
            role="tab"
            aria-selected={period === 'current'}
            onClick={() => onPeriodChange('current')}
            className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${
              period === 'current'
                ? 'bg-white text-slate-900 shadow-2xs dark:bg-slate-700 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
            }`}
          >
            Текущий
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={period === 'next'}
            onClick={() => onPeriodChange('next')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-semibold transition ${
              period === 'next'
                ? 'bg-white text-indigo-700 shadow-2xs dark:bg-slate-700 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
            }`}
          >
            <span>Следующий</span>
            {nextMonthSelectedCount > 0 && (
              <span className="rounded-full bg-indigo-100 px-1.5 py-0.5 text-[10px] font-bold text-indigo-700 tabular-nums dark:bg-indigo-500/25 dark:text-indigo-200">
                {nextMonthSelectedCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {period === 'next' && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-200 bg-amber-50/90 px-4 py-2.5 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-200">
          <div className="flex items-center gap-2">
            <CalendarClock className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <span>
              <strong>Просмотр следующего месяца (подготовка).</strong> Категории
              ещё не вступили в силу.
            </span>
          </div>
          <button
            type="button"
            onClick={() => onPeriodChange('current')}
            className="rounded-lg border border-amber-300 bg-white px-2.5 py-1 text-xs font-semibold text-amber-900 transition hover:bg-amber-100 dark:border-amber-500/40 dark:bg-slate-900 dark:text-amber-200 dark:hover:bg-amber-500/20"
          >
            К текущему
          </button>
        </div>
      )}

      {/* Поиск магазина и MCC-кода */}
      <MerchantMccLookup
        banks={banks}
        period={period}
        apiKey={apiKey}
        model={model}
        customMerchants={customMerchants}
        onAddCustomMerchant={onAddCustomMerchant}
        onUpdateCustomMerchant={onUpdateCustomMerchant}
        onDeleteCustomMerchant={onDeleteCustomMerchant}
        onOpenSettings={onOpenSettings}
        onNotify={onNotify}
      />

      {allSelectedEntries.length === 0 ? (
        <div className="mx-auto max-w-xl rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center shadow-2xs dark:border-slate-700 dark:bg-slate-900">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400">
            <Sparkles className="h-6 w-6" />
          </div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            {period === 'next'
              ? 'На следующий месяц пока ничего не выбрано'
              : 'На этот месяц пока ничего не выбрано'}
          </h2>
          <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
            Откройте вкладку «Выбор кэшбэка», загрузите скриншоты или добавьте
            категории и кликните по лучшим вариантам.
          </p>
          <button
            type="button"
            onClick={onGoToSelection}
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-slate-800 dark:bg-indigo-600 dark:hover:bg-indigo-500"
          >
            Перейти к выбору кэшбэка
          </button>
        </div>
      ) : (
        <>
          {/* Панель поиска, фильтрации и единой кнопки экспорта */}
          <div className="space-y-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            {/* Строка 1: поиск + кнопка Скачать */}
            <div className="flex items-center gap-2.5">
              {/* Поиск по выбранным категориям */}
              <div className="relative min-w-0 flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-slate-500" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Фильтр по категориям"
                  className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-9 pr-9 text-sm font-medium text-slate-900 placeholder:font-normal placeholder:text-slate-400 outline-hidden transition focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:bg-slate-800"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:bg-slate-200/70 hover:text-slate-600 dark:hover:bg-slate-700 dark:hover:text-slate-200"
                    aria-label="Сбросить поиск"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>

              {/* Единая кнопка «Скачать ▾» с выпадающим меню */}
              <div ref={exportMenuRef} className="relative shrink-0">
                <button
                  type="button"
                  aria-haspopup="menu"
                  aria-expanded={exportMenuOpen}
                  disabled={isExportBusy}
                  onClick={() => setExportMenuOpen((prev) => !prev)}
                  className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 text-sm font-medium whitespace-nowrap text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-indigo-600 dark:hover:bg-indigo-500"
                >
                  {isExportBusy ? (
                    <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
                  ) : (
                    <Download className="h-4 w-4 shrink-0" />
                  )}
                  <span>Скачать</span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 transition-transform ${
                      exportMenuOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {exportMenuOpen && (
                  <div
                    role="menu"
                    aria-label="Варианты экспорта"
                    className="absolute right-0 top-full z-40 mt-1.5 w-64 max-w-[calc(100vw-2rem)] rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl ring-1 ring-slate-900/5 dark:border-slate-700 dark:bg-slate-900 dark:ring-slate-800"
                  >
                    <button
                      type="button"
                      role="menuitem"
                      disabled={filteredEntries.length === 0}
                      onClick={handleCopyForChat}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-medium text-slate-700 transition hover:bg-slate-100 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-50 dark:text-slate-200 dark:hover:bg-slate-800 dark:hover:text-white"
                    >
                      <Copy className="h-4 w-4 shrink-0 text-slate-500 dark:text-slate-400" />
                      <span>Скопировать текстом для чата</span>
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      disabled={exportingPdf}
                      onClick={handleExportPdf}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-medium text-slate-700 transition hover:bg-rose-50 hover:text-rose-800 disabled:cursor-not-allowed disabled:opacity-50 dark:text-slate-200 dark:hover:bg-rose-500/15 dark:hover:text-rose-300"
                    >
                      <FileText className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                      <span>Скачать PDF</span>
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      disabled={exportingExcel}
                      onClick={handleExportExcel}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-medium text-slate-700 transition hover:bg-emerald-50 hover:text-emerald-800 disabled:cursor-not-allowed disabled:opacity-50 dark:text-slate-200 dark:hover:bg-emerald-500/15 dark:hover:text-emerald-300"
                    >
                      <FileSpreadsheet className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                      <span>Скачать Excel (.xlsx)</span>
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Строка 2: фильтр по владельцу */}
            <div className="grid h-11 grid-cols-3 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
              {OWNER_FILTERS.map((filter) => {
                const active = ownerFilter === filter;
                return (
                  <button
                    key={filter}
                    type="button"
                    onClick={() => setOwnerFilter(filter)}
                    className={`inline-flex h-full items-center justify-center gap-2 rounded-lg px-2 text-sm font-medium whitespace-nowrap transition ${
                      active
                        ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                    }`}
                  >
                    {filter}
                  </button>
                );
              })}
            </div>

            {/* Строка 3: единый сегментированный переключатель сортировки */}
            <div className="grid h-11 grid-cols-2 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setSortMode('tags')}
                className={`inline-flex h-full items-center justify-center gap-2 rounded-lg px-1.5 text-sm font-medium whitespace-nowrap transition sm:px-2 ${
                  sortMode === 'tags'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                <Tags className="h-4 w-4 shrink-0" />
                <span>По тегам</span>
              </button>
              <button
                type="button"
                onClick={() => setSortMode('percent')}
                className={`inline-flex h-full items-center justify-center gap-2 rounded-lg px-1.5 text-sm font-medium whitespace-nowrap transition sm:px-2 ${
                  sortMode === 'percent'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                <ArrowDownWideNarrow className="h-4 w-4 shrink-0" />
                <span>По убыванию %</span>
              </button>
            </div>

            {/* Строка 4: Свернуть все / Развернуть все на всю ширину */}
            {sortMode === 'tags' && groupedByTag.length > 0 && (
              <button
                type="button"
                onClick={handleToggleCollapseAll}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-medium whitespace-nowrap text-slate-700 transition hover:bg-slate-50 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 dark:hover:text-white"
              >
                {allVisibleCollapsed ? (
                  <>
                    <ChevronsUpDown className="h-4 w-4 shrink-0" />
                    <span>Развернуть все</span>
                  </>
                ) : (
                  <>
                    <ChevronsDownUp className="h-4 w-4 shrink-0" />
                    <span>Свернуть все</span>
                  </>
                )}
              </button>
            )}
          </div>

          {/* Результаты шпаргалки */}
          {filteredEntries.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
              По вашему запросу ничего не найдено.
            </div>
          ) : (
            <div className="space-y-4">
              {/* Отдельный верхний блок «Закреплённые» */}
              {pinnedEntries.length > 0 && (
                <section className="overflow-hidden rounded-2xl border border-amber-200 bg-white shadow-2xs dark:border-amber-500/30 dark:bg-slate-900">
                  <div className="flex items-center justify-between gap-2 border-b border-amber-100 bg-amber-50/75 px-4 py-2.5 dark:border-amber-500/20 dark:bg-amber-500/15">
                    <div className="flex items-center gap-2">
                      <Pin className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                      <h3 className="text-sm font-bold text-amber-950 dark:text-amber-200">
                        Закреплённые
                      </h3>
                      <span className="rounded-full bg-amber-200/70 px-1.5 py-0.5 text-[11px] font-bold text-amber-900 tabular-nums dark:bg-amber-500/25 dark:text-amber-200">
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

              {/* Основной список */}
              {sortMode === 'tags' ? (
                <div className="space-y-4">
                  {groupedByTag.map((group) => {
                    const isCollapsed =
                      !isSearchActive && collapsedSet.has(group.tag);

                    return (
                      <section
                        key={group.tag}
                        className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-2xs dark:border-slate-800 dark:bg-slate-900"
                      >
                        <button
                          type="button"
                          onClick={() => toggleGroupCollapsed(group.tag)}
                          aria-expanded={!isCollapsed}
                          className={`flex w-full items-center justify-between gap-3 bg-slate-50/80 px-4 py-2.5 text-left transition hover:bg-slate-100/80 dark:bg-slate-800/60 dark:hover:bg-slate-800 ${
                            isCollapsed
                              ? ''
                              : 'border-b border-slate-100 dark:border-slate-800'
                          }`}
                        >
                          <div className="flex min-w-0 flex-wrap items-center gap-2">
                            <ChevronDown
                              className={`h-4 w-4 shrink-0 text-slate-500 transition-transform dark:text-slate-400 ${
                                isCollapsed ? '-rotate-90' : ''
                              }`}
                            />
                            <span className="text-base">
                              {TAG_EMOJI[group.tag]}
                            </span>
                            <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">
                              {group.tag}
                            </h3>
                            <span className="text-xs font-medium text-slate-500 tabular-nums dark:text-slate-400">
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
        </>
      )}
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
  const isDima = entry.owner === 'Дима';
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
    <div className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
      <div className="flex min-w-0 flex-1 items-start justify-between gap-3 sm:justify-start">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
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
              className={`inline-flex items-center justify-center rounded-md p-1 transition ${
                isPinned
                  ? 'bg-amber-100 text-amber-700 hover:bg-amber-200/80 dark:bg-amber-500/20 dark:text-amber-300 dark:hover:bg-amber-500/30'
                  : 'text-slate-300 hover:bg-slate-100 hover:text-slate-600 dark:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-300'
              }`}
            >
              <Pin className="h-3.5 w-3.5" />
            </button>

            <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 sm:text-base">
              {entry.rawName}
            </span>
            {showTag && (
              <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                {TAG_EMOJI[entry.tag]} {entry.tag}
              </span>
            )}
            <button
              type="button"
              onClick={openEditor}
              title={
                entry.condition
                  ? 'Изменить условие / комментарий'
                  : 'Добавить условие / комментарий'
              }
              aria-label={`Комментарий для ${entry.rawName}`}
              className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:text-slate-500 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            >
              {entry.condition ? (
                <Pencil className="h-3 w-3" />
              ) : (
                <MessageSquarePlus className="h-3.5 w-3.5" />
              )}
            </button>
          </div>

          {(limitText || (!editingCondition && entry.condition)) && (
            <div className="mt-1 flex flex-wrap items-center gap-1.5">
              {limitText && (
                <div className="inline-flex max-w-full flex-wrap break-words rounded-md bg-teal-50 px-2 py-0.5 text-xs font-medium text-teal-800 ring-1 ring-teal-200/80 tabular-nums dark:bg-teal-500/15 dark:text-teal-300 dark:ring-teal-500/30">
                  {limitText}
                </div>
              )}
              {!editingCondition && entry.condition && (
                <div className="inline-flex max-w-full flex-wrap break-words rounded-md bg-violet-50 px-2 py-0.5 text-xs font-medium text-violet-700 ring-1 ring-violet-200/70 dark:bg-violet-500/15 dark:text-violet-300 dark:ring-violet-500/30">
                  {entry.condition}
                </div>
              )}
            </div>
          )}

          {editingCondition && (
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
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

          {entry.bankNote && (
            <div className="mt-1 flex items-start gap-1.5 text-xs text-sky-700 dark:text-sky-300">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-500 dark:text-sky-400" />
              <span>{entry.bankNote}</span>
            </div>
          )}
        </div>

        {/* Мобильный крупный процент справа */}
        <span className="shrink-0 text-xl font-extrabold text-emerald-600 tabular-nums dark:text-emerald-400 sm:hidden">
          {formatPercent(entry.percent)}%
        </span>
      </div>

      <div className="flex shrink-0 items-center justify-between gap-3 sm:justify-end">
        <span
          className={`inline-flex items-center rounded-lg px-2.5 py-1 text-xs font-semibold ${
            isDima
              ? 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200/70 dark:bg-indigo-500/15 dark:text-indigo-300 dark:ring-indigo-500/30'
              : 'bg-rose-50 text-rose-700 ring-1 ring-rose-200/70 dark:bg-rose-500/15 dark:text-rose-300 dark:ring-rose-500/30'
          }`}
        >
          {entry.owner} · {entry.bankName}
        </span>

        {/* Десктопный крупный процент */}
        <span className="hidden min-w-[3.5rem] text-right text-xl font-extrabold text-emerald-600 tabular-nums dark:text-emerald-400 sm:inline-block">
          {formatPercent(entry.percent)}%
        </span>
      </div>
    </div>
  );
}
