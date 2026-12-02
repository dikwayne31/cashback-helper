import {
  Cloud,
  CloudOff,
  Loader2,
  RotateCcw,
  Settings,
  Sparkles,
  Store,
  WalletCards,
} from 'lucide-react';
import { ActiveTab, PeriodMode, SyncStatus } from '../types';

interface HeaderProps {
  activeTab: ActiveTab;
  activePeriod: PeriodMode;
  onTabChange: (tab: ActiveTab) => void;
  selectedCount: number;
  hasApiKey: boolean;
  syncStatus: SyncStatus;
  syncError: string;
  onSyncBadgeClick: () => void;
  onOpenSettings: () => void;
  onOpenClearMonth: () => void;
}

function SyncStatusBadge({
  status,
  error,
  onClick,
  compact = false,
}: {
  status: SyncStatus;
  error: string;
  onClick: () => void;
  compact?: boolean;
}) {
  if (status === 'synced') {
    return (
      <button
        type="button"
        onClick={onClick}
        title="Данные синхронизированы с Supabase (нажмите для обновления)"
        className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 transition hover:bg-emerald-100"
      >
        <Cloud className="h-3.5 w-3.5 shrink-0" />
        {compact ? (
          <>
            <span className="hidden min-[430px]:inline">Синхронизировано</span>
            <span className="min-[430px]:hidden">Синхр.</span>
          </>
        ) : (
          <span>Синхронизировано</span>
        )}
      </button>
    );
  }

  if (status === 'syncing') {
    return (
      <span
        title="Идёт синхронизация с Supabase..."
        className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700"
      >
        <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
        {compact ? (
          <>
            <span className="hidden min-[430px]:inline">Синхронизация</span>
            <span className="min-[430px]:hidden">Синхр...</span>
          </>
        ) : (
          <span>Синхронизация</span>
        )}
      </span>
    );
  }

  if (status === 'offline') {
    return (
      <button
        type="button"
        onClick={onClick}
        title={
          error
            ? `Офлайн (${error}). Нажмите, чтобы повторить синхронизацию`
            : 'Офлайн — используются локальные данные. Нажмите для повтора'
        }
        className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800 transition hover:bg-amber-100"
      >
        <CloudOff className="h-3.5 w-3.5 shrink-0" />
        <span>Офлайн</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      title="Локальный режим — укажите Supabase URL и Anon Key в Настройках для облачной синхронизации"
      className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600 transition hover:bg-slate-200/70"
    >
      <CloudOff className="h-3.5 w-3.5 shrink-0 text-slate-500" />
      <span>Офлайн</span>
    </button>
  );
}

export function Header({
  activeTab,
  activePeriod,
  onTabChange,
  selectedCount,
  hasApiKey,
  syncStatus,
  syncError,
  onSyncBadgeClick,
  onOpenSettings,
  onOpenClearMonth,
}: HeaderProps) {
  const clearMonthTooltip =
    activePeriod === 'next'
      ? 'Очистить следующий месяц'
      : 'Очистить текущий месяц';
  return (
    <header
      className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md"
      style={{ paddingTop: 'env(safe-area-inset-top)' }}
    >
      <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-xs">
              <WalletCards className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-base font-bold tracking-tight text-slate-900 sm:text-lg">
                Семейный кэшбэк
              </h1>
              <p className="hidden text-xs text-slate-500 sm:block">
                Умный подбор категорий без пересечений
              </p>
            </div>
          </div>

          {/* Мобильный индикатор статуса + иконки быстрых действий */}
          <div className="flex items-center gap-1.5 sm:hidden">
            <SyncStatusBadge
              status={syncStatus}
              error={syncError}
              onClick={onSyncBadgeClick}
              compact
            />
            <button
              type="button"
              onClick={onOpenClearMonth}
              title={clearMonthTooltip}
              className="rounded-xl border border-slate-200 bg-white p-2 text-slate-600 transition hover:bg-slate-50"
              aria-label={clearMonthTooltip}
            >
              <RotateCcw className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onOpenSettings}
              title="Настройки"
              className="relative rounded-xl border border-slate-200 bg-white p-2 text-slate-600 transition hover:bg-slate-50"
              aria-label="Настройки"
            >
              <Settings className="h-4 w-4" />
              {!hasApiKey && (
                <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-amber-500" />
              )}
            </button>
          </div>
        </div>

        {/* Переключатель двух основных вкладок */}
        <nav
          className="grid grid-cols-2 rounded-xl bg-slate-100 p-1 sm:flex sm:items-center"
          aria-label="Основные разделы"
        >
          <button
            type="button"
            onClick={() => onTabChange('selection')}
            className={`flex items-center justify-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition ${
              activeTab === 'selection'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Sparkles className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>Выбор кэшбэка</span>
          </button>

          <button
            type="button"
            onClick={() => onTabChange('cheatsheet')}
            className={`flex items-center justify-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition ${
              activeTab === 'cheatsheet'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Store className="h-4 w-4 shrink-0 text-indigo-600" />
            <span>Шпаргалка</span>
            <span
              className={`rounded-full px-1.5 py-0.5 text-xs font-semibold tabular-nums ${
                activeTab === 'cheatsheet'
                  ? 'bg-indigo-100 text-indigo-700'
                  : 'bg-slate-200/80 text-slate-700'
              }`}
            >
              {selectedCount}
            </span>
          </button>
        </nav>

        {/* Десктопные кнопки и индикатор синхронизации */}
        <div className="hidden items-center gap-2 sm:flex">
          <SyncStatusBadge
            status={syncStatus}
            error={syncError}
            onClick={onSyncBadgeClick}
          />

          <button
            type="button"
            onClick={onOpenClearMonth}
            title={clearMonthTooltip}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Очистить месяц</span>
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className="relative inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
          >
            <Settings className="h-4 w-4" />
            <span>Настройки</span>
            {!hasApiKey && (
              <span
                className="h-2 w-2 rounded-full bg-amber-500"
                title="Укажите Gemini API Key"
              />
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
