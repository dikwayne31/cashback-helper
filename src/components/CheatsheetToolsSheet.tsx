import { useEffect } from 'react';
import {
  ArrowDownWideNarrow,
  Copy,
  FileSpreadsheet,
  FileText,
  List,
  Loader2,
  Plus,
  RotateCcw,
  Tags,
  X,
} from 'lucide-react';
import { PeriodMode } from '../types';
import { CheatsheetSortMode } from '../utils/formatChatExport';
import { useBodyScrollLock } from '../hooks/useBodyScrollLock';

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
  onOpenClearMonth: () => void;
  onExportExcel: () => void;
  onExportPdf: () => void;
  onCopyForChat: () => void;
  exportingExcel: boolean;
  exportingPdf: boolean;
  canCopyText: boolean;
  canExportExcel?: boolean;
  canExportPdf?: boolean;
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
  onOpenClearMonth,
  onExportExcel,
  onExportPdf,
  onCopyForChat,
  exportingExcel,
  exportingPdf,
  canCopyText,
  canExportExcel = true,
  canExportPdf = true,
}: CheatsheetToolsSheetProps) {
  useBodyScrollLock(isOpen);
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
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-0 backdrop-blur-[4px] dark:bg-black/65 md:items-center md:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Параметры шпаргалки"
        onClick={(e) => e.stopPropagation()}
        className="animate-sheet-up flex max-h-[88dvh] w-full flex-col overflow-hidden rounded-t-[20px] bg-[#F2F2F7] shadow-2xl ring-1 ring-black/[0.06] pb-[max(1rem,env(safe-area-inset-bottom))] dark:bg-[#1C1C1E] dark:ring-white/[0.1] md:max-w-md md:rounded-[20px] md:pb-5"
      >
        {/* Индикатор свайпа на мобильном */}
        <div className="flex justify-center pt-2 md:hidden">
          <div className="h-[5px] w-9 rounded-full bg-black/20 dark:bg-white/25" />
        </div>

        {/* Шапка шторки */}
        <div className="flex items-center justify-between border-b border-black/[0.07] px-4 py-3 dark:border-white/[0.09] md:px-5">
          <h2 className="text-[17px] font-bold text-[#1C1C1E] dark:text-[#F5F5F7]">
            Настройки и действия
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="flex h-7 w-7 items-center justify-center rounded-full bg-black/[0.07] text-[#636366] transition-[background-color,transform] hover:bg-black/[0.12] active:scale-90 dark:bg-white/[0.12] dark:text-[#AEAEB2] dark:hover:bg-white/[0.2]"
            aria-label="Закрыть шторку"
          >
            <X className="h-4 w-4 stroke-[2.2]" />
          </button>
        </div>

        <div className="space-y-4 overflow-y-auto px-4 pt-4 md:px-5">
          {/* 1. Период шпаргалки */}
          <div className="space-y-1.5">
            <span className="block px-1 text-xs font-semibold text-[#636366] dark:text-[#AEAEB2]">
              Период шпаргалки
            </span>
            <div
              className="grid h-10 grid-cols-2 rounded-[10px] bg-[#767680]/[0.12] p-[3px] dark:bg-[#2C2C2E]"
              role="tablist"
              aria-label="Период шпаргалки"
            >
              <button
                type="button"
                role="tab"
                aria-selected={period === 'current'}
                onClick={() => onPeriodChange('current')}
                className={`inline-flex h-full items-center justify-center rounded-[8px] px-3 text-sm font-semibold transition-colors ${
                  period === 'current'
                    ? 'bg-white text-[#1C1C1E] shadow-[0_1px_3px_rgba(0,0,0,0.12)] dark:bg-[#636366]/85 dark:text-white'
                    : 'text-[#636366] hover:text-[#1C1C1E] dark:text-[#AEAEB2] dark:hover:text-white'
                }`}
              >
                Текущий
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={period === 'next'}
                onClick={() => onPeriodChange('next')}
                className={`inline-flex h-full items-center justify-center gap-1.5 rounded-[8px] px-3 text-sm font-semibold transition-colors ${
                  period === 'next'
                    ? 'bg-white text-[#007AFF] shadow-[0_1px_3px_rgba(0,0,0,0.12)] dark:bg-[#636366]/85 dark:text-white'
                    : 'text-[#636366] hover:text-[#1C1C1E] dark:text-[#AEAEB2] dark:hover:text-white'
                }`}
              >
                <span>Следующий</span>
                {nextMonthSelectedCount > 0 && (
                  <span className="rounded-full bg-[#007AFF]/14 px-1.5 py-0.5 text-[10px] font-bold text-[#007AFF] tabular-nums dark:bg-[#0A84FF]/25 dark:text-[#64D2FF]">
                    {nextMonthSelectedCount}
                  </span>
                )}
              </button>
            </div>
          </div>

          {/* 2. Сортировка */}
          <div className="space-y-1.5">
            <span className="block px-1 text-xs font-semibold text-[#636366] dark:text-[#AEAEB2]">
              Сортировка
            </span>
            <div className="grid h-10 grid-cols-2 rounded-[10px] bg-[#767680]/[0.12] p-[3px] dark:bg-[#2C2C2E]">
              <button
                type="button"
                onClick={() => onSortModeChange('tags')}
                className={`inline-flex h-full items-center justify-center gap-1.5 rounded-[8px] px-2 text-sm font-semibold transition-colors ${
                  sortMode === 'tags'
                    ? 'bg-white text-[#1C1C1E] shadow-[0_1px_3px_rgba(0,0,0,0.12)] dark:bg-[#636366]/85 dark:text-white'
                    : 'text-[#636366] hover:text-[#1C1C1E] dark:text-[#AEAEB2] dark:hover:text-white'
                }`}
              >
                <Tags className="h-4 w-4 shrink-0" />
                <span>По тегам</span>
              </button>
              <button
                type="button"
                onClick={() => onSortModeChange('percent')}
                className={`inline-flex h-full items-center justify-center gap-1.5 rounded-[8px] px-2 text-sm font-semibold transition-colors ${
                  sortMode === 'percent'
                    ? 'bg-white text-[#1C1C1E] shadow-[0_1px_3px_rgba(0,0,0,0.12)] dark:bg-[#636366]/85 dark:text-white'
                    : 'text-[#636366] hover:text-[#1C1C1E] dark:text-[#AEAEB2] dark:hover:text-white'
                }`}
              >
                <ArrowDownWideNarrow className="h-4 w-4 shrink-0" />
                <span>По убыванию %</span>
              </button>
            </div>
          </div>

          {/* 3. База магазинов и MCC */}
          <div className="space-y-1.5">
            <span className="block px-1 text-xs font-semibold text-[#636366] dark:text-[#AEAEB2]">
              База магазинов и MCC
            </span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAddMerchant();
                }}
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-[12px] bg-white px-2.5 text-sm font-semibold whitespace-nowrap text-[#007AFF] shadow-2xs ring-1 ring-black/[0.04] transition-[background-color,transform] hover:bg-white/80 active:scale-[0.98] dark:bg-[#2C2C2E] dark:text-[#0A84FF] dark:ring-white/[0.08] dark:hover:bg-[#3A3A3C]"
              >
                <Plus className="h-4 w-4 shrink-0" />
                <span>Свой магазин</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAllMerchants();
                }}
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-[12px] bg-white px-2.5 text-sm font-medium whitespace-nowrap text-[#1C1C1E] shadow-2xs ring-1 ring-black/[0.04] transition-[background-color,transform] hover:bg-white/80 active:scale-[0.98] dark:bg-[#2C2C2E] dark:text-[#F5F5F7] dark:ring-white/[0.08] dark:hover:bg-[#3A3A3C]"
              >
                <List className="h-4 w-4 shrink-0 text-[#636366] dark:text-[#AEAEB2]" />
                <span>Все магазины</span>
              </button>
            </div>
          </div>

          {/* 4. Экспорт шпаргалки */}
          <div className="space-y-2 pb-1">
            <span className="block px-1 text-xs font-semibold text-[#636366] dark:text-[#AEAEB2]">
              Экспорт шпаргалки
            </span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={exportingExcel || !canExportExcel}
                onClick={onExportExcel}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-[12px] bg-white px-3 text-sm font-semibold text-[#248A3D] shadow-2xs ring-1 ring-black/[0.04] transition-[background-color,transform] hover:bg-[#34C759]/10 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 dark:bg-[#2C2C2E] dark:text-[#30D158] dark:ring-white/[0.08] dark:hover:bg-[#30D158]/15"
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
                disabled={exportingPdf || !canExportPdf}
                onClick={onExportPdf}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-[12px] bg-white px-3 text-sm font-semibold text-[#D70015] shadow-2xs ring-1 ring-black/[0.04] transition-[background-color,transform] hover:bg-[#FF3B30]/10 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 dark:bg-[#2C2C2E] dark:text-[#FF453A] dark:ring-white/[0.08] dark:hover:bg-[#FF453A]/15"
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
              className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-[12px] bg-white px-3 text-sm font-semibold text-[#007AFF] shadow-2xs ring-1 ring-black/[0.04] transition-[background-color,transform] hover:bg-white/80 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 dark:bg-[#2C2C2E] dark:text-[#0A84FF] dark:ring-white/[0.08] dark:hover:bg-[#3A3A3C]"
            >
              <Copy className="h-4 w-4 shrink-0" />
              <span>Скопировать текст</span>
            </button>
          </div>

          {/* 5. Очистка месяца (перенесено из мобильной шапки) */}
          <div className="border-t border-black/[0.07] pt-3 pb-1 dark:border-white/[0.09]">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenClearMonth();
              }}
              className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-[12px] bg-[#FF3B30]/10 px-3 text-sm font-semibold text-[#D70015] transition-[background-color,transform] hover:bg-[#FF3B30]/16 active:scale-[0.98] dark:bg-[#FF453A]/14 dark:text-[#FF453A] dark:hover:bg-[#FF453A]/22"
            >
              <RotateCcw className="h-4 w-4 shrink-0" />
              <span>
                {period === 'next'
                  ? 'Очистить следующий месяц'
                  : 'Очистить текущий месяц'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
