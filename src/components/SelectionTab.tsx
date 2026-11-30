import { Plus, RotateCcw, Wand2 } from 'lucide-react';
import { Bank, CategoryItem, OWNERS, Owner } from '../types';
import { RecognizedCategory } from '../services/gemini';
import { BankCard } from './BankCard';

interface SelectionTabProps {
  banks: Bank[];
  apiKey: string;
  model: string;
  onToggleCategory: (bankId: string, categoryId: string) => void;
  onAutoSelectClick: () => void;
  onResetSelectionClick: () => void;
  onAddCategoryClick: (bank: Bank) => void;
  onEditCategoryClick: (bank: Bank, category: CategoryItem) => void;
  onDeleteCategory: (bankId: string, categoryId: string) => void;
  onAddRecognizedCategories: (
    bankId: string,
    items: RecognizedCategory[]
  ) => number;
  onAddBankClick: (defaultOwner?: Owner) => void;
  onEditBankClick: (bank: Bank) => void;
  onDeleteBankClick: (bank: Bank) => void;
  onOpenSettings: () => void;
  onNotify: (message: string, tone?: 'info' | 'warning' | 'success') => void;
}

export function SelectionTab({
  banks,
  apiKey,
  model,
  onToggleCategory,
  onAutoSelectClick,
  onResetSelectionClick,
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
  const totalSelected = banks.reduce(
    (sum, b) => sum + b.categories.filter((c) => c.selected).length,
    0
  );
  const totalCategories = banks.reduce((sum, b) => sum + b.categories.length, 0);

  return (
    <div className="space-y-8">
      {/* Верхняя сводка */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white px-4 py-3 shadow-2xs">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-600">
          <span>
            Банков: <strong className="text-slate-900 tabular-nums">{banks.length}</strong>
          </span>
          <span>
            Категорий:{' '}
            <strong className="text-slate-900 tabular-nums">{totalCategories}</strong>
          </span>
          <span>
            Выбрано:{' '}
            <strong className="text-emerald-700 tabular-nums">{totalSelected}</strong>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={totalCategories === 0}
            onClick={onAutoSelectClick}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm"
          >
            <Wand2 className="h-4 w-4" />
            <span>Автоподбор</span>
          </button>

          <button
            type="button"
            disabled={totalSelected === 0}
            onClick={onResetSelectionClick}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Сбросить выбор</span>
          </button>

          <button
            type="button"
            onClick={() => onAddBankClick('Дима')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 sm:text-sm"
          >
            <Plus className="h-4 w-4" />
            <span>Добавить банк</span>
          </button>
        </div>
      </div>

      {/* Секции по владельцам */}
      {OWNERS.map((owner) => {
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
                      ? 'bg-indigo-100 text-indigo-800'
                      : 'bg-rose-100 text-rose-800'
                  }`}
                >
                  {owner}
                </span>
                <span className="text-xs font-medium text-slate-500 tabular-nums">
                  {ownerBanks.length} {ownerBanks.length === 1 ? 'банк' : ownerBanks.length < 5 ? 'банка' : 'банков'} · выбрано {ownerSelectedCount}
                </span>
              </div>

              <button
                type="button"
                onClick={() => onAddBankClick(owner)}
                className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium text-slate-500 transition hover:bg-slate-200/70 hover:text-slate-900"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Банк для {owner === 'Дима' ? 'Димы' : 'Ани'}</span>
              </button>
            </div>

            {ownerBanks.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white/60 p-8 text-center">
                <p className="text-sm text-slate-500">
                  У {owner === 'Дима' ? 'Димы' : 'Ани'} пока нет банков.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {ownerBanks.map((bank) => (
                  <BankCard
                    key={bank.id}
                    bank={bank}
                    allBanks={banks}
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
