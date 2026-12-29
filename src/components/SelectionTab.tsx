import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRightLeft,
  CalendarClock,
  Check,
  Plus,
  RotateCcw,
  Users,
  Wand2,
} from 'lucide-react';
import { Bank, CategoryItem, OWNERS, Owner, PeriodMode } from '../types';
import { RecognizedCategory } from '../services/gemini';
import { loadSelectionOwners, saveSelectionOwners } from '../utils/storage';
import { CloudScreenshotMeta } from '../utils/screenshotStorage';
import {
  OverlapInfo,
  formatBanksCountRu,
  getOverlapInfo,
} from '../utils/overlap';
import { BankCard } from './BankCard';

interface SelectionTabProps {
  banks: Bank[];
  period: PeriodMode;
  onPeriodChange: (period: PeriodMode) => void;
  nextMonthCategoriesCount: number;
  screenshotsVersion: number;
  supabaseUrl: string;
  supabaseAnonKey: string;
  cloudScreenshotsByBank: Record<string, CloudScreenshotMeta[]> | null;
  onScreenshotsMutated: () => void;
  apiKey: string;
  model: string;
  onToggleCategory: (bankId: string, categoryId: string) => void;
  onAutoSelectClick: () => void;
  onResetSelectionClick: () => void;
  onPromoteNextMonthClick: () => void;
  onAddCategoryClick: (bank: Bank) => void;
  onEditCategoryClick: (bank: Bank, category: CategoryItem) => void;
  onDeleteCategory: (bankId: string, categoryId: string) => void;
  onAddRecognizedCategories: (
    bankId: string,
    items: RecognizedCategory[],
    period: PeriodMode
  ) => number;
  onAddBankClick: (defaultOwner?: Owner) => void;
  onEditBankClick: (bank: Bank) => void;
  onDeleteBankClick: (bank: Bank) => void;
  onOpenClearMonth: () => void;
  onOpenSettings: () => void;
  onNotify: (message: string, tone?: 'info' | 'warning' | 'success') => void;
}

export function SelectionTab({
  banks,
  period,
  onPeriodChange,
  nextMonthCategoriesCount,
  screenshotsVersion,
  supabaseUrl,
  supabaseAnonKey,
  cloudScreenshotsByBank,
  onScreenshotsMutated,
  apiKey,
  model,
  onToggleCategory,
  onAutoSelectClick,
  onResetSelectionClick,
  onPromoteNextMonthClick,
  onAddCategoryClick,
  onEditCategoryClick,
  onDeleteCategory,
  onAddRecognizedCategories,
  onAddBankClick,
  onEditBankClick,
  onDeleteBankClick,
  onOpenClearMonth,
  onOpenSettings,
  onNotify,
}: SelectionTabProps) {
  const [visibleOwners, setVisibleOwners] = useState<Owner[]>(() =>
    loadSelectionOwners()
  );

  useEffect(() => {
    saveSelectionOwners(visibleOwners);
  }, [visibleOwners]);

  const toggleOwner = (owner: Owner) => {
    setVisibleOwners((prev) => {
      const isSelected = prev.includes(owner);
      if (isSelected) {
        if (prev.length <= 1) {
          return prev;
        }
        return prev.filter((item) => item !== owner);
      }
      return OWNERS.filter((item) => item === owner || prev.includes(item));
    });
  };

  const allOwnersVisible = OWNERS.every((owner) =>
    visibleOwners.includes(owner)
  );
  const displayedOwners = OWNERS.filter((owner) =>
    visibleOwners.includes(owner)
  );
  const defaultAddOwner: Owner =
    visibleOwners.length === 1 ? visibleOwners[0] : 'Дима';

  const totalSelected = banks.reduce(
    (sum, b) => sum + b.categories.filter((c) => c.selected).length,
    0
  );
  const totalCategories = banks.reduce((sum, b) => sum + b.categories.length, 0);

  const overlapByCategoryId = useMemo(() => {
    const map = new Map<string, OverlapInfo | null>();
    for (const bank of banks) {
      for (const cat of bank.categories) {
        map.set(cat.id, getOverlapInfo(banks, bank.id, cat));
      }
    }
    return map;
  }, [banks]);

  return (
    <div className="space-y-5">
      {/* Компактная верхняя панель: период, сводка, действия и фильтр владельцев */}
      <div className="space-y-3 rounded-[16px] bg-white p-3.5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] ring-1 ring-black/[0.04] dark:bg-[#1C1C1E] dark:ring-white/[0.07] sm:p-4">
        {/* Строка 1: период + компактная сводка */}
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div
            className="grid grid-cols-2 rounded-[10px] bg-[#767680]/[0.12] p-[3px] dark:bg-[#2C2C2E] sm:inline-flex"
            role="tablist"
            aria-label="Период планирования"
          >
            <button
              type="button"
              role="tab"
              aria-selected={period === 'current'}
              onClick={() => onPeriodChange('current')}
              className={`inline-flex items-center justify-center gap-1.5 rounded-[8px] px-3.5 py-1.5 text-xs font-semibold transition-colors sm:text-sm ${
                period === 'current'
                  ? 'bg-white text-[#1C1C1E] shadow-[0_1px_3px_rgba(0,0,0,0.12)] dark:bg-[#636366]/85 dark:text-white'
                  : 'text-[#636366] hover:text-[#1C1C1E] dark:text-[#AEAEB2] dark:hover:text-white'
              }`}
            >
              <span>Текущий</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={period === 'next'}
              onClick={() => onPeriodChange('next')}
              className={`inline-flex items-center justify-center gap-1.5 rounded-[8px] px-3.5 py-1.5 text-xs font-semibold transition-colors sm:text-sm ${
                period === 'next'
                  ? 'bg-white text-[#007AFF] shadow-[0_1px_3px_rgba(0,0,0,0.12)] dark:bg-[#636366]/85 dark:text-white'
                  : 'text-[#636366] hover:text-[#1C1C1E] dark:text-[#AEAEB2] dark:hover:text-white'
              }`}
            >
              <CalendarClock className="h-3.5 w-3.5 shrink-0" />
              <span>Следующий</span>
              {nextMonthCategoriesCount > 0 && (
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[11px] font-bold tabular-nums ${
                    period === 'next'
                      ? 'bg-[#007AFF]/14 text-[#007AFF] dark:bg-[#0A84FF]/25 dark:text-[#64D2FF]'
                      : 'bg-[#007AFF]/10 text-[#007AFF] dark:bg-[#0A84FF]/20 dark:text-[#64D2FF]'
                  }`}
                >
                  {nextMonthCategoriesCount}
                </span>
              )}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#636366] dark:text-[#AEAEB2] sm:text-sm">
            <span className="whitespace-nowrap">
              Банков:{' '}
              <strong className="font-semibold text-[#1C1C1E] tabular-nums dark:text-[#F5F5F7]">
                {banks.length}
              </strong>
            </span>
            <span
              className="h-3.5 w-px bg-black/[0.08] dark:bg-white/[0.1]"
              aria-hidden="true"
            />
            <span className="whitespace-nowrap">
              Категорий:{' '}
              <strong className="font-semibold text-[#1C1C1E] tabular-nums dark:text-[#F5F5F7]">
                {totalCategories}
              </strong>
            </span>
            <span
              className="h-3.5 w-px bg-black/[0.08] dark:bg-white/[0.1]"
              aria-hidden="true"
            />
            <span className="whitespace-nowrap">
              Выбрано:{' '}
              <strong className="font-semibold text-[#248A3D] tabular-nums dark:text-[#30D158]">
                {totalSelected}
              </strong>
            </span>
          </div>
        </div>

        {period === 'next' && totalCategories > 0 && (
          <button
            type="button"
            onClick={onPromoteNextMonthClick}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-[12px] bg-[#248A3D] px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition-[background-color,transform] hover:bg-[#1E7A34] active:scale-[0.98] dark:bg-[#30D158] dark:text-[#052E16] dark:hover:bg-[#3CE065] sm:w-auto sm:text-sm"
          >
            <ArrowRightLeft className="h-4 w-4 shrink-0" />
            <span>Сделать текущим месяцем</span>
          </button>
        )}

        {period === 'next' && (
          <div className="flex items-start gap-2 rounded-[12px] bg-[#007AFF]/10 px-3 py-2 text-xs text-[#005BBF] dark:bg-[#0A84FF]/15 dark:text-[#70D7FF]">
            <CalendarClock className="mt-0.5 h-4 w-4 shrink-0 text-[#007AFF] dark:text-[#0A84FF]" />
            <span>
              <strong>Подготовка следующего месяца</strong> — текущая шпаргалка
              не затрагивается. Когда наступит 1-е число, нажмите «Сделать
              текущим месяцем».
            </span>
          </div>
        )}

        {/* Строка 2: основные действия */}
        <div className="flex items-center gap-2 border-t border-black/[0.07] pt-3 dark:border-white/[0.08]">
          <button
            type="button"
            disabled={totalCategories === 0}
            onClick={onAutoSelectClick}
            className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-[12px] bg-[#007AFF] px-3 text-sm font-semibold whitespace-nowrap text-white transition-[background-color,transform] hover:bg-[#0066D6] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 dark:bg-[#0A84FF] dark:hover:bg-[#409CFF]"
          >
            <Wand2 className="h-4 w-4 shrink-0" />
            <span>Автоподбор</span>
          </button>

          <button
            type="button"
            onClick={() => onAddBankClick(defaultAddOwner)}
            className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-[12px] bg-[#767680]/[0.1] px-3 text-sm font-semibold whitespace-nowrap text-[#007AFF] transition-[background-color,transform] hover:bg-[#767680]/[0.16] active:scale-[0.98] dark:bg-[#2C2C2E] dark:text-[#0A84FF] dark:hover:bg-[#3A3A3C]"
          >
            <Plus className="h-4 w-4 shrink-0" />
            <span>Банк</span>
          </button>

          <button
            type="button"
            disabled={totalSelected === 0}
            onClick={onResetSelectionClick}
            title="Сбросить выбор"
            aria-label="Сбросить выбор"
            className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-[12px] bg-[#767680]/[0.1] px-3 text-sm font-medium whitespace-nowrap text-[#1C1C1E] transition-[background-color,color,transform] hover:bg-[#FF3B30]/12 hover:text-[#FF3B30] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 dark:bg-[#2C2C2E] dark:text-[#F5F5F7] dark:hover:bg-[#FF453A]/16 dark:hover:text-[#FF453A]"
          >
            <RotateCcw className="h-4 w-4 shrink-0" />
            <span className="hidden sm:inline">Сбросить выбор</span>
          </button>
        </div>

        {/* Строка 3: фильтр владельцев (строго локальный) + очистка месяца на мобильном */}
        <div className="border-t border-black/[0.07] pt-3 dark:border-white/[0.08]">
          <div className="mb-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-medium text-[#636366] dark:text-[#AEAEB2]">
              <Users className="h-3.5 w-3.5 shrink-0" />
              <span>Показать банки:</span>
            </div>

            <button
              type="button"
              onClick={onOpenClearMonth}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-[#D70015] transition-colors hover:bg-[#FF3B30]/10 dark:text-[#FF453A] dark:hover:bg-[#FF453A]/15 md:hidden"
            >
              <RotateCcw className="h-3.5 w-3.5 shrink-0" />
              <span>
                {period === 'next' ? 'Очистить след. месяц' : 'Очистить месяц'}
              </span>
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => setVisibleOwners([...OWNERS])}
              className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-[10px] px-2 text-xs font-semibold whitespace-nowrap transition-[background-color,color,transform] active:scale-[0.98] ${
                allOwnersVisible
                  ? 'bg-[#34C759]/14 text-[#248A3D] ring-1 ring-[#34C759]/40 hover:bg-[#34C759]/20 dark:bg-[#30D158]/16 dark:text-[#30D158] dark:ring-[#30D158]/40'
                  : 'bg-[#767680]/[0.09] text-[#636366] hover:bg-[#767680]/[0.15] dark:bg-[#2C2C2E] dark:text-[#AEAEB2] dark:hover:bg-[#3A3A3C]'
              }`}
            >
              Все
            </button>

            {OWNERS.map((owner) => {
              const active = visibleOwners.includes(owner);
              const isOnlyActive = active && visibleOwners.length === 1;
              const isDima = owner === 'Дима';
              const ownerBanksCount = banks.filter(
                (b) => b.owner === owner
              ).length;

              return (
                <button
                  key={owner}
                  type="button"
                  aria-pressed={active}
                  disabled={isOnlyActive}
                  title={
                    isOnlyActive
                      ? 'Минимум один владелец должен быть выбран'
                      : active
                        ? `Скрыть банки (${owner})`
                        : `Показать банки (${owner})`
                  }
                  onClick={() => toggleOwner(owner)}
                  className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-[10px] px-1.5 text-xs font-semibold whitespace-nowrap transition-[background-color,color,transform] active:scale-[0.98] sm:px-2 ${
                    active
                      ? isDima
                        ? 'bg-[#007AFF]/12 text-[#007AFF] ring-1 ring-[#007AFF]/35 dark:bg-[#0A84FF]/18 dark:text-[#64D2FF] dark:ring-[#0A84FF]/40'
                        : 'bg-[#FF2D55]/12 text-[#D70039] ring-1 ring-[#FF2D55]/35 dark:bg-[#FF375F]/18 dark:text-[#FF6482] dark:ring-[#FF375F]/40'
                      : 'bg-[#767680]/[0.09] text-[#636366] hover:bg-[#767680]/[0.15] dark:bg-[#2C2C2E] dark:text-[#AEAEB2] dark:hover:bg-[#3A3A3C]'
                  } ${isOnlyActive ? 'cursor-default' : 'cursor-pointer'}`}
                >
                  <span
                    className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                      active
                        ? isDima
                          ? 'border-[#007AFF] bg-[#007AFF] text-white dark:border-[#0A84FF] dark:bg-[#0A84FF]'
                          : 'border-[#FF2D55] bg-[#FF2D55] text-white dark:border-[#FF375F] dark:bg-[#FF375F]'
                        : 'border-black/20 bg-white dark:border-white/25 dark:bg-[#1C1C1E]'
                    }`}
                  >
                    {active && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                  </span>
                  <span>{owner}</span>
                  <span className="text-[11px] opacity-75 tabular-nums">
                    ({ownerBanksCount})
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Секции по видимым владельцам */}
      {displayedOwners.map((owner) => {
        const ownerBanks = banks.filter((b) => b.owner === owner);
        const ownerSelectedCount = ownerBanks.reduce(
          (sum, b) => sum + b.categories.filter((c) => c.selected).length,
          0
        );
        const isDima = owner === 'Дима';

        return (
          <section key={owner} className="space-y-3.5">
            <div className="flex items-center gap-2.5">
              <span
                className={`inline-flex h-7 items-center rounded-full px-3 text-sm font-bold ${
                  isDima
                    ? 'bg-[#007AFF]/12 text-[#007AFF] dark:bg-[#0A84FF]/20 dark:text-[#64D2FF]'
                    : 'bg-[#FF2D55]/12 text-[#D70039] dark:bg-[#FF375F]/20 dark:text-[#FF6482]'
                }`}
              >
                {owner}
              </span>
              <span className="text-xs font-medium text-[#636366] tabular-nums dark:text-[#AEAEB2]">
                {formatBanksCountRu(ownerBanks.length)} · выбрано{' '}
                {ownerSelectedCount}
              </span>
            </div>

            {ownerBanks.length === 0 ? (
              <div className="rounded-[16px] border border-dashed border-black/15 bg-white/70 p-8 text-center dark:border-white/15 dark:bg-[#1C1C1E]/60">
                <p className="text-sm text-[#636366] dark:text-[#AEAEB2]">
                  У {owner === 'Дима' ? 'Димы' : 'Ани'} пока нет банков.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {ownerBanks.map((bank) => (
                  <BankCard
                    key={`${bank.id}-${period}`}
                    bank={bank}
                    overlapByCategoryId={overlapByCategoryId}
                    period={period}
                    screenshotsVersion={screenshotsVersion}
                    supabaseUrl={supabaseUrl}
                    supabaseAnonKey={supabaseAnonKey}
                    cloudScreenshots={
                      cloudScreenshotsByBank
                        ? (cloudScreenshotsByBank[bank.id] ?? [])
                        : null
                    }
                    onScreenshotsMutated={onScreenshotsMutated}
                    apiKey={apiKey}
                    model={model}
                    onToggleCategory={onToggleCategory}
                    onAddCategoryClick={onAddCategoryClick}
                    onEditCategoryClick={onEditCategoryClick}
                    onDeleteCategory={onDeleteCategory}
                    onAddRecognizedCategories={onAddRecognizedCategories}
                    onEditBankClick={onEditBankClick}
                    onDeleteBankClick={onDeleteBankClick}
                    onOpenSettings={onOpenSettings}
                    onNotify={onNotify}
                  />
                ))}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
