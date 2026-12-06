import { useEffect, useState } from 'react';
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
import { BankCard } from './BankCard';

interface SelectionTabProps {
  banks: Bank[];
  period: PeriodMode;
  onPeriodChange: (period: PeriodMode) => void;
  nextMonthCategoriesCount: number;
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
  onOpenSettings: () => void;
  onNotify: (message: string, tone?: 'info' | 'warning' | 'success') => void;
}

export function SelectionTab({
  banks,
  period,
  onPeriodChange,
  nextMonthCategoriesCount,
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

  return (
    <div className="space-y-6">
      {/* Переключатель периода (Текущий месяц / Следующий месяц) */}
      <div className="space-y-3 rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-2xs dark:border-slate-800 dark:bg-slate-900 sm:p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div
            className="grid grid-cols-2 rounded-xl bg-slate-100 p-1 dark:bg-slate-800 sm:inline-flex"
            role="tablist"
            aria-label="Период планирования"
          >
            <button
              type="button"
              role="tab"
              aria-selected={period === 'current'}
              onClick={() => onPeriodChange('current')}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition sm:text-sm ${
                period === 'current'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              <span>Текущий месяц</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={period === 'next'}
              onClick={() => onPeriodChange('next')}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition sm:text-sm ${
                period === 'next'
                  ? 'bg-white text-indigo-700 shadow-xs dark:bg-slate-700 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              <CalendarClock className="h-3.5 w-3.5 shrink-0" />
              <span>Следующий месяц</span>
              {nextMonthCategoriesCount > 0 && (
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[11px] font-bold tabular-nums ${
                    period === 'next'
                      ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-500/25 dark:text-indigo-200'
                      : 'bg-indigo-100/80 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300'
                  }`}
                >
                  {nextMonthCategoriesCount}
                </span>
              )}
            </button>
          </div>

          {period === 'next' && totalCategories > 0 && (
            <button
              type="button"
              onClick={onPromoteNextMonthClick}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-emerald-700 dark:bg-emerald-600 dark:hover:bg-emerald-500 sm:text-sm"
            >
              <ArrowRightLeft className="h-4 w-4 shrink-0" />
              <span>Сделать текущим месяцем</span>
            </button>
          )}
        </div>

        {period === 'next' && (
          <div className="flex items-start gap-2 rounded-xl border border-indigo-200/80 bg-indigo-50/70 px-3 py-2 text-xs text-indigo-900 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-200">
            <CalendarClock className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
            <span>
              <strong>Подготовка следующего месяца</strong> — текущая шпаргалка
              не затрагивается. Когда наступит 1-е число, нажмите «Сделать
              текущим месяцем».
            </span>
          </div>
        )}
      </div>

      {/* Верхняя сводка, действия и фильтр владельцев */}
      <div className="space-y-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        {/* Строка 1: статистика */}
        <div className="flex items-center justify-between text-sm text-slate-600 dark:text-slate-400">
          <span className="whitespace-nowrap">
            Банков:{' '}
            <strong className="font-semibold text-slate-900 tabular-nums dark:text-slate-100">
              {banks.length}
            </strong>
          </span>
          <span
            className="h-4 w-px bg-slate-200 dark:bg-slate-800"
            aria-hidden="true"
          />
          <span className="whitespace-nowrap">
            Категорий:{' '}
            <strong className="font-semibold text-slate-900 tabular-nums dark:text-slate-100">
              {totalCategories}
            </strong>
          </span>
          <span
            className="h-4 w-px bg-slate-200 dark:bg-slate-800"
            aria-hidden="true"
          />
          <span className="whitespace-nowrap">
            Выбрано:{' '}
            <strong className="font-semibold text-emerald-700 tabular-nums dark:text-emerald-400">
              {totalSelected}
            </strong>
          </span>
        </div>

        {/* Строка 2: основные действия */}
        <div className="grid grid-cols-2 gap-2.5 border-t border-slate-100 pt-3 dark:border-slate-800">
          <button
            type="button"
            disabled={totalCategories === 0}
            onClick={onAutoSelectClick}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-1.5 text-sm font-medium whitespace-nowrap text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-indigo-600 dark:hover:bg-indigo-500 sm:px-3"
          >
            <Wand2 className="h-4 w-4 shrink-0" />
            <span>Автоподбор</span>
          </button>

          <button
            type="button"
            disabled={totalSelected === 0}
            onClick={onResetSelectionClick}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-1.5 text-sm font-medium whitespace-nowrap text-slate-700 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-rose-500/40 dark:hover:bg-rose-500/15 dark:hover:text-rose-300 sm:px-3"
          >
            <RotateCcw className="h-4 w-4 shrink-0" />
            <span>Сбросить выбор</span>
          </button>
        </div>

        {/* Строка 3: добавить банк на всю ширину */}
        <button
          type="button"
          onClick={() => onAddBankClick(defaultAddOwner)}
          className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-medium whitespace-nowrap text-slate-800 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
        >
          <Plus className="h-4 w-4 shrink-0" />
          <span>Добавить банк</span>
        </button>

        {/* Строка 4: фильтр владельцев (сохраняется только в localStorage) */}
        <div className="border-t border-slate-100 pt-3 dark:border-slate-800">
          <div className="mb-2 flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
            <Users className="h-3.5 w-3.5 shrink-0" />
            <span>Показать банки:</span>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => setVisibleOwners([...OWNERS])}
              className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border px-2 text-xs font-medium whitespace-nowrap transition ${
                allOwnersVisible
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-100/70 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-300 dark:hover:bg-emerald-500/20'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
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
                  className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border px-1.5 text-xs font-medium whitespace-nowrap transition sm:px-2 ${
                    active
                      ? isDima
                        ? 'border-indigo-300 bg-indigo-50 text-indigo-800 dark:border-indigo-500/40 dark:bg-indigo-500/15 dark:text-indigo-200'
                        : 'border-rose-300 bg-rose-50 text-rose-800 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-200'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                  } ${isOnlyActive ? 'cursor-default' : 'cursor-pointer'}`}
                >
                  <span
                    className={`flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded border ${
                      active
                        ? isDima
                          ? 'border-indigo-600 bg-indigo-600 text-white dark:border-indigo-500 dark:bg-indigo-500'
                          : 'border-rose-600 bg-rose-600 text-white dark:border-rose-500 dark:bg-rose-500'
                        : 'border-slate-300 bg-white dark:border-slate-600 dark:bg-slate-900'
                    }`}
                  >
                    {active && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                  </span>
                  <span>{owner}</span>
                  <span className="text-[11px] opacity-70 tabular-nums">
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
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span
                  className={`inline-flex h-7 items-center rounded-xl px-3 text-sm font-bold ${
                    isDima
                      ? 'bg-indigo-100 text-indigo-800 dark:bg-indigo-500/20 dark:text-indigo-200'
                      : 'bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-200'
                  }`}
                >
                  {owner}
                </span>
                <span className="text-xs font-medium text-slate-500 tabular-nums dark:text-slate-400">
                  {ownerBanks.length}{' '}
                  {ownerBanks.length === 1
                    ? 'банк'
                    : ownerBanks.length < 5
                      ? 'банка'
                      : 'банков'}{' '}
                  · выбрано {ownerSelectedCount}
                </span>
              </div>

              <button
                type="button"
                onClick={() => onAddBankClick(owner)}
                className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium text-slate-500 transition hover:bg-slate-200/70 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Банк для {owner === 'Дима' ? 'Димы' : 'Ани'}</span>
              </button>
            </div>

            {ownerBanks.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white/60 p-8 text-center dark:border-slate-700 dark:bg-slate-900/50">
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  У {owner === 'Дима' ? 'Димы' : 'Ани'} пока нет банков.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {ownerBanks.map((bank) => (
                  <BankCard
                    key={`${bank.id}-${period}`}
                    bank={bank}
                    allBanks={banks}
                    period={period}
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
