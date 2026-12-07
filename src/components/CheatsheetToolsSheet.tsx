import { useEffect } from 'react';
import {
  ArrowDownWideNarrow,
  Copy,
  FileSpreadsheet,
  FileText,
  List,
  Loader2,
  Plus,
  Tags,
  X,
} from 'lucide-react';
import { PeriodMode } from '../types';
import { CheatsheetSortMode } from '../utils/formatChatExport';

interface CheatsheetToolsSheetProps {
  isOpen: boolean;
  onClose: () => void;
  period: PeriodMode;
  onPeriodChange: (period: PeriodMode) => void;
  nextMonthSelectedCount: number;
  sortMode: CheatsheetSortMode;
  onSortModeChange: (mode: CheatsheetSortMode) => void;
  onOpenAddMerchant: () => void;
  onOpenAllMerchants: () => void;
  onExportExcel: () => void;
  onExportPdf: () => void;
  onCopyForChat: () => void;
  exportingExcel: boolean;
  exportingPdf: boolean;
  canCopyText: boolean;
}

export function CheatsheetToolsSheet({
  isOpen,
  onClose,
  period,
  onPeriodChange,
  nextMonthSelectedCount,
  sortMode,
  onSortModeChange,
  onOpenAddMerchant,
  onOpenAllMerchants,
  onExportExcel,
  onExportPdf,
  onCopyForChat,
  exportingExcel,
  exportingPdf,
  canCopyText,
}: CheatsheetToolsSheetProps) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-0 backdrop-blur-xs dark:bg-slate-950/75 md:items-center md:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Параметры шпаргалки"
        onClick={(e) => e.stopPropagation()}
        className="animate-sheet-up flex max-h-[88dvh] w-full flex-col overflow-hidden rounded-t-2xl bg-white shadow-xl ring-1 ring-slate-200 pb-[max(1rem,env(safe-area-inset-bottom))] dark:bg-slate-900 dark:ring-slate-800 md:max-w-md md:rounded-2xl md:pb-5"
      >
        {/* Индикатор свайпа на мобильном */}
        <div className="flex justify-center pt-2.5 md:hidden">
          <div className="h-1 w-10 rounded-full bg-slate-300 dark:bg-slate-700" />
        </div>

        {/* Шапка шторки */}
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 dark:border-slate-800 md:px-5">
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
            Настройки и действия
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            aria-label="Закрыть шторку"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 overflow-y-auto px-4 pt-4 md:px-5">
          {/* 1. Период шпаргалки */}
          <div className="space-y-1.5">
            <span className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Период шпаргалки
            </span>
            <div
              className="grid h-10 grid-cols-2 rounded-xl bg-slate-100 p-1 dark:bg-slate-800"
              role="tablist"
              aria-label="Период шпаргалки"
            >
              <button
                type="button"
                role="tab"
                aria-selected={period === 'current'}
                onClick={() => onPeriodChange('current')}
                className={`inline-flex h-full items-center justify-center rounded-lg px-3 text-sm font-semibold transition ${
                  period === 'current'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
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
                className={`inline-flex h-full items-center justify-center gap-1.5 rounded-lg px-3 text-sm font-semibold transition ${
                  period === 'next'
                    ? 'bg-white text-indigo-700 shadow-xs dark:bg-slate-700 dark:text-white'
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

          {/* 2. Сортировка */}
          <div className="space-y-1.5">
            <span className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Сортировка
            </span>
            <div className="grid h-10 grid-cols-2 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => onSortModeChange('tags')}
                className={`inline-flex h-full items-center justify-center gap-1.5 rounded-lg px-2 text-sm font-semibold transition ${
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
                onClick={() => onSortModeChange('percent')}
                className={`inline-flex h-full items-center justify-center gap-1.5 rounded-lg px-2 text-sm font-semibold transition ${
                  sortMode === 'percent'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                <ArrowDownWideNarrow className="h-4 w-4 shrink-0" />
                <span>По убыванию %</span>
              </button>
            </div>
          </div>

          {/* 3. База магазинов и MCC */}
          <div className="space-y-1.5">
            <span className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              База магазинов и MCC
            </span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAddMerchant();
                }}
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 text-sm font-medium whitespace-nowrap text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <Plus className="h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
                <span>Свой магазин</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAllMerchants();
                }}
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-sm font-medium whitespace-nowrap text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <List className="h-4 w-4 shrink-0" />
                <span>Все магазины</span>
              </button>
            </div>
          </div>

          {/* 4. Экспорт шпаргалки */}
          <div className="space-y-2 pb-1">
            <span className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Экспорт шпаргалки
            </span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={exportingExcel}
                onClick={onExportExcel}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 text-sm font-semibold text-emerald-800 transition hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-60 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300 dark:hover:bg-emerald-500/25"
              >
                {exportingExcel ? (
                  <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
                ) : (
                  <FileSpreadsheet className="h-4 w-4 shrink-0" />
                )}
                <span>Excel</span>
              </button>
              <button
                type="button"
                disabled={exportingPdf}
                onClick={onExportPdf}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50/70 px-3 text-sm font-semibold text-rose-800 transition hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-60 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300 dark:hover:bg-rose-500/25"
              >
                {exportingPdf ? (
                  <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
                ) : (
                  <FileText className="h-4 w-4 shrink-0" />
                )}
                <span>PDF</span>
              </button>
            </div>
            <button
              type="button"
              disabled={!canCopyText}
              onClick={onCopyForChat}
              className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Copy className="h-4 w-4 shrink-0 text-slate-500 dark:text-slate-400" />
              <span>Скопировать текст</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
