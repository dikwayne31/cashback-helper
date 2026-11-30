import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDownWideNarrow,
  Check,
  ChevronDown,
  Copy,
  Download,
  FileSpreadsheet,
  FileText,
  Info,
  Loader2,
  MessageSquarePlus,
  Pencil,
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
  TAG_EMOJI,
} from '../types';
import { formatPercent } from '../utils/overlap';
import {
  CheatsheetEntry,
  CheatsheetSortMode,
  OwnerFilter,
  formatCheatsheetForChat,
} from '../utils/formatChatExport';
import { exportCashbackToExcel } from '../utils/exportExcel';
import { exportCashbackToPdf } from '../utils/exportPdf';
import { MerchantMccLookup } from './MerchantMccLookup';

interface CheatsheetTabProps {
  banks: Bank[];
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

export function CheatsheetTab({
  banks,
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
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [exportingExcel, setExportingExcel] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const exportMenuRef = useRef<HTMLDivElement | null>(null);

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

    const result: Array<{ tag: NormalizedTag; items: CheatsheetEntry[] }> = [];
    for (const tag of NORMALIZED_TAGS) {
      const items = map.get(tag);
      if (!items || items.length === 0) continue;
      result.push({
        tag,
        items: [...items].sort((a, b) => b.percent - a.percent),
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

  const handleCopyForChat = async () => {
    setExportMenuOpen(false);
    const text = formatCheatsheetForChat(filteredEntries, sortMode, ownerFilter);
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
      const filename = await exportCashbackToExcel(banks);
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
      const filename = await exportCashbackToPdf(banks);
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
      {/* Поиск магазина и MCC-кода */}
      <MerchantMccLookup
        banks={banks}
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
        <div className="mx-auto max-w-xl rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center shadow-2xs">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
            <Sparkles className="h-6 w-6" />
          </div>
          <h2 className="text-lg font-semibold text-slate-900">
            На этот месяц пока ничего не выбрано
          </h2>
          <p className="mt-1.5 text-sm text-slate-500">
            Откройте вкладку «Выбор кэшбэка», загрузите скриншоты или добавьте категории и кликните по лучшим вариантам.
          </p>
          <button
            type="button"
            onClick={onGoToSelection}
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-slate-800"
          >
            Перейти к выбору кэшбэка
          </button>
        </div>
      ) : (
        <>
          {/* Панель поиска, фильтрации и единой кнопки экспорта */}
          <div className="space-y-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs">
            <div className="flex items-center gap-2">
              {/* Поиск по выбранным категориям */}
              <div className="relative min-w-0 flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Фильтр по категории, банку, условию..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pl-9 pr-9 text-sm text-slate-900 outline-hidden transition focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-500/20"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:bg-slate-200/70 hover:text-slate-600"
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
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isExportBusy ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Download className="h-4 w-4" />
                  )}
                  <span>Скачать</span>
                  <ChevronDown
                    className={`h-4 w-4 transition-transform ${
                      exportMenuOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {exportMenuOpen && (
                  <div
                    role="menu"
                    aria-label="Варианты экспорта"
                    className="absolute right-0 top-full z-40 mt-1.5 w-64 max-w-[calc(100vw-2rem)] rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl ring-1 ring-slate-900/5"
                  >
                    <button
                      type="button"
                      role="menuitem"
                      disabled={filteredEntries.length === 0}
                      onClick={handleCopyForChat}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-medium text-slate-700 transition hover:bg-slate-100 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <Copy className="h-4 w-4 shrink-0 text-slate-500" />
                      <span>Скопировать текстом для чата</span>
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      disabled={exportingPdf}
                      onClick={handleExportPdf}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-medium text-slate-700 transition hover:bg-rose-50 hover:text-rose-800 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <FileText className="h-4 w-4 shrink-0 text-rose-600" />
                      <span>Скачать PDF</span>
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      disabled={exportingExcel}
                      onClick={handleExportExcel}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-medium text-slate-700 transition hover:bg-emerald-50 hover:text-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <FileSpreadsheet className="h-4 w-4 shrink-0 text-emerald-600" />
                      <span>Скачать Excel (.xlsx)</span>
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2.5">
              {/* Фильтр по владельцу */}
              <div className="inline-flex rounded-xl bg-slate-100 p-1">
                {OWNER_FILTERS.map((filter) => {
                  const active = ownerFilter === filter;
                  return (
                    <button
                      key={filter}
                      type="button"
                      onClick={() => setOwnerFilter(filter)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                        active
                          ? 'bg-white text-slate-900 shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {filter}
                    </button>
                  );
                })}
              </div>

              {/* Переключатель сортировки */}
              <div className="inline-flex rounded-xl bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => setSortMode('tags')}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    sortMode === 'tags'
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Tags className="h-3.5 w-3.5" />
                  <span>По тегам</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSortMode('percent')}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    sortMode === 'percent'
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <ArrowDownWideNarrow className="h-3.5 w-3.5" />
                  <span>По убыванию %</span>
                </button>
              </div>
            </div>
          </div>

          {/* Результаты шпаргалки */}
          {filteredEntries.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              По вашему запросу ничего не найдено.
            </div>
          ) : sortMode === 'tags' ? (
            <div className="space-y-4">
              {groupedByTag.map((group) => (
                <section
                  key={group.tag}
                  className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-2xs"
                >
                  <div className="flex items-center gap-2 border-b border-slate-100 bg-slate-50/80 px-4 py-2.5">
                    <span className="text-base">{TAG_EMOJI[group.tag]}</span>
                    <h3 className="text-sm font-bold text-slate-800">
                      {group.tag}
                    </h3>
                  </div>
                  <div className="divide-y divide-slate-100">
                    {group.items.map((entry) => (
                      <CheatsheetRow
                        key={entry.categoryId}
                        entry={entry}
                        onUpdateCondition={onUpdateCategoryCondition}
                      />
                    ))}
                  </div>
                </section>
              ))}
            </div>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-2xs">
              <div className="divide-y divide-slate-100">
                {sortedByPercent.map((entry) => (
                  <CheatsheetRow
                    key={entry.categoryId}
                    entry={entry}
                    showTag
                    onUpdateCondition={onUpdateCategoryCondition}
                  />
                ))}
              </div>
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
  onUpdateCondition,
}: {
  entry: CheatsheetEntry;
  showTag?: boolean;
  onUpdateCondition: (
    bankId: string,
    categoryId: string,
    condition: string
  ) => void;
}) {
  const isDima = entry.owner === 'Дима';
  const [editingCondition, setEditingCondition] = useState(false);
  const [draftCondition, setDraftCondition] = useState(entry.condition ?? '');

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
            <span className="text-sm font-semibold text-slate-900 sm:text-base">
              {entry.rawName}
            </span>
            {showTag && (
              <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-600">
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
              className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
            >
              {entry.condition ? (
                <Pencil className="h-3 w-3" />
              ) : (
                <MessageSquarePlus className="h-3.5 w-3.5" />
              )}
            </button>
          </div>

          {!editingCondition && entry.condition && (
            <div className="mt-1 inline-flex max-w-full flex-wrap break-words rounded-md bg-violet-50 px-2 py-0.5 text-xs font-medium text-violet-700 ring-1 ring-violet-200/70">
              {entry.condition}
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
                className="min-w-0 flex-1 rounded-lg border border-indigo-300 bg-white px-2.5 py-1 text-xs text-slate-900 outline-hidden focus:ring-2 focus:ring-indigo-500/20"
              />
              <button
                type="button"
                onClick={handleSave}
                className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-indigo-700"
                title="Сохранить условие"
              >
                <Check className="h-3.5 w-3.5" />
                <span>Ок</span>
              </button>
              <button
                type="button"
                onClick={handleCancel}
                className="inline-flex items-center rounded-lg border border-slate-200 bg-white p-1 text-slate-500 hover:bg-slate-100"
                title="Отмена"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {entry.bankNote && (
            <div className="mt-1 flex items-start gap-1.5 text-xs text-sky-700">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-500" />
              <span>{entry.bankNote}</span>
            </div>
          )}
        </div>

        {/* Мобильный крупный процент справа */}
        <span className="shrink-0 text-xl font-extrabold text-emerald-600 tabular-nums sm:hidden">
          {formatPercent(entry.percent)}%
        </span>
      </div>

      <div className="flex shrink-0 items-center justify-between gap-3 sm:justify-end">
        <span
          className={`inline-flex items-center rounded-lg px-2.5 py-1 text-xs font-semibold ${
            isDima
              ? 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200/70'
              : 'bg-rose-50 text-rose-700 ring-1 ring-rose-200/70'
          }`}
        >
          {entry.owner} · {entry.bankName}
        </span>

        {/* Десктопный крупный процент */}
        <span className="hidden min-w-[3.5rem] text-right text-xl font-extrabold text-emerald-600 tabular-nums sm:inline-block">
          {formatPercent(entry.percent)}%
        </span>
      </div>
    </div>
  );
}
