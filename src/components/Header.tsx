import {
  Cloud,
  CloudOff,
  Loader2,
  Moon,
  RotateCcw,
  Settings,
  Sparkles,
  Store,
  Sun,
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
  resolvedTheme: 'light' | 'dark';
  onToggleTheme: () => void;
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
        aria-label="Синхронизировано с Supabase"
        className={`inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 font-medium text-emerald-700 transition hover:bg-emerald-100 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300 dark:hover:bg-emerald-500/25 ${
          compact ? 'px-2 py-1 text-[11px]' : 'gap-1.5 px-2.5 py-1 text-xs'
        }`}
      >
        <Cloud className="h-3.5 w-3.5 shrink-0" />
        {compact ? (
          <span className="hidden min-[420px]:inline">Синхр.</span>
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
        aria-label="Идёт синхронизация"
        className={`inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 font-medium text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300 ${
          compact ? 'px-2 py-1 text-[11px]' : 'gap-1.5 px-2.5 py-1 text-xs'
        }`}
      >
        <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
        {compact ? (
          <span className="hidden min-[420px]:inline">Синхр...</span>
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
        aria-label="Офлайн — нажмите для повтора"
        className={`inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 font-medium text-amber-800 transition hover:bg-amber-100 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300 dark:hover:bg-amber-500/25 ${
          compact ? 'px-2 py-1 text-[11px]' : 'gap-1.5 px-2.5 py-1 text-xs'
        }`}
      >
        <CloudOff className="h-3.5 w-3.5 shrink-0" />
        {compact ? (
          <span className="hidden min-[390px]:inline">Офлайн</span>
        ) : (
          <span>Офлайн</span>
        )}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      title="Локальный режим — укажите Supabase URL и Anon Key в Настройках для облачной синхронизации"
      aria-label="Локальный режим"
      className={`inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-100 font-medium text-slate-600 transition hover:bg-slate-200/70 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 ${
        compact ? 'px-2 py-1 text-[11px]' : 'gap-1.5 px-2.5 py-1 text-xs'
      }`}
    >
      <CloudOff className="h-3.5 w-3.5 shrink-0 text-slate-500 dark:text-slate-400" />
      {compact ? (
        <span className="hidden min-[390px]:inline">Локально</span>
      ) : (
        <span>Офлайн</span>
      )}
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
  resolvedTheme,
  onToggleTheme,
  onSyncBadgeClick,
  onOpenSettings,
  onOpenClearMonth,
}: HeaderProps) {
  const clearMonthTooltip =
    activePeriod === 'next'
      ? 'Очистить следующий месяц'
      : 'Очистить текущий месяц';
  const themeTooltip =
    resolvedTheme === 'dark'
      ? 'Переключить на светлую тему'
      : 'Переключить на тёмную тему';

  return (
    <header
      className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/90"
      style={{ paddingTop: 'env(safe-area-inset-top)' }}
    >
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-2 md:px-6 md:py-3">
        {/* Логотип и название */}
        <div className="flex min-w-0 flex-1 items-center gap-2 md:flex-initial md:gap-2.5">
          <img
            src="./icons/icon-192.png?v=2"
            alt="Семейный кэшбэк"
            className="h-8 w-8 shrink-0 rounded-lg border border-slate-200/80 bg-white object-contain shadow-xs dark:border-slate-700 md:h-9 md:w-9 md:rounded-xl"
          />
          <div className="min-w-0">
            <h1 className="truncate text-sm font-bold tracking-tight text-slate-900 dark:text-slate-100 md:text-lg">
              Семейный кэшбэк
            </h1>
            <p className="hidden text-xs text-slate-500 dark:text-slate-400 md:block">
              Умный подбор категорий без пересечений
            </p>
          </div>
        </div>

        {/* Мобильные действия (одна компактная строка) */}
        <div className="flex shrink-0 items-center gap-1 md:hidden">
          <SyncStatusBadge
            status={syncStatus}
            error={syncError}
            onClick={onSyncBadgeClick}
            compact
          />
          <button
            type="button"
            onClick={onToggleTheme}
            title={themeTooltip}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
            aria-label={themeTooltip}
          >
            {resolvedTheme === 'dark' ? (
              <Sun className="h-4 w-4 text-amber-400" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </button>
          <button
            type="button"
            onClick={onOpenClearMonth}
            title={clearMonthTooltip}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
            aria-label={clearMonthTooltip}
          >
            <RotateCcw className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            title="Настройки"
            className="relative inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
            aria-label="Настройки"
          >
            <Settings className="h-4 w-4" />
            {!hasApiKey && (
              <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-amber-500" />
            )}
          </button>
        </div>

        {/* Компактные вкладки в шапке (только десктоп >= 768px) */}
        <nav
          className="hidden items-center rounded-xl bg-slate-100 p-1 dark:bg-slate-800 md:flex"
          aria-label="Основные разделы"
        >
          <button
            type="button"
            onClick={() => onTabChange('selection')}
            className={`flex items-center justify-center gap-2 rounded-lg px-3.5 py-1.5 text-sm font-medium transition ${
              activeTab === 'selection'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
            }`}
          >
            <Sparkles className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <span>Выбор кэшбэка</span>
          </button>

          <button
            type="button"
            onClick={() => onTabChange('cheatsheet')}
            className={`flex items-center justify-center gap-2 rounded-lg px-3.5 py-1.5 text-sm font-medium transition ${
              activeTab === 'cheatsheet'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
            }`}
          >
            <Store className="h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
            <span>Шпаргалка</span>
            <span
              className={`rounded-full px-1.5 py-0.5 text-xs font-semibold tabular-nums ${
                activeTab === 'cheatsheet'
                  ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300'
                  : 'bg-slate-200/80 text-slate-700 dark:bg-slate-700/80 dark:text-slate-300'
              }`}
            >
              {selectedCount}
            </span>
          </button>
        </nav>

        {/* Десктопные кнопки и индикатор синхронизации */}
        <div className="hidden items-center gap-2 md:flex">
          <SyncStatusBadge
            status={syncStatus}
            error={syncError}
            onClick={onSyncBadgeClick}
          />

          <button
            type="button"
            onClick={onToggleTheme}
            title={themeTooltip}
            aria-label={themeTooltip}
            className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white p-2 text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            {resolvedTheme === 'dark' ? (
              <Sun className="h-4 w-4 text-amber-400" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </button>

          <button
            type="button"
            onClick={onOpenClearMonth}
            title={clearMonthTooltip}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-rose-500/40 dark:hover:bg-rose-500/15 dark:hover:text-rose-300"
          >
            <RotateCcw className="h-4 w-4" />
            <span className="hidden lg:inline">Очистить месяц</span>
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className="relative inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <Settings className="h-4 w-4" />
            <span className="hidden lg:inline">Настройки</span>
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
