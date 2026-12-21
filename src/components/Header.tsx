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
        className={`inline-flex items-center gap-1 rounded-full bg-[#34C759]/14 font-medium text-[#248A3D] transition hover:bg-[#34C759]/22 active:scale-95 dark:bg-[#30D158]/16 dark:text-[#30D158] dark:hover:bg-[#30D158]/24 ${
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
        className={`inline-flex items-center gap-1 rounded-full bg-[#007AFF]/12 font-medium text-[#007AFF] dark:bg-[#0A84FF]/18 dark:text-[#0A84FF] ${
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
        className={`inline-flex items-center gap-1 rounded-full bg-[#FF9500]/15 font-medium text-[#B25E09] transition hover:bg-[#FF9500]/22 active:scale-95 dark:bg-[#FF9F0A]/18 dark:text-[#FF9F0A] dark:hover:bg-[#FF9F0A]/26 ${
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
      className={`inline-flex items-center gap-1 rounded-full bg-black/[0.06] font-medium text-[#6C6C70] transition hover:bg-black/[0.1] active:scale-95 dark:bg-white/[0.1] dark:text-[#AEAEB2] dark:hover:bg-white/[0.16] ${
        compact ? 'px-2 py-1 text-[11px]' : 'gap-1.5 px-2.5 py-1 text-xs'
      }`}
    >
      <CloudOff className="h-3.5 w-3.5 shrink-0 text-[#8E8E93]" />
      {compact ? (
        <span className="hidden min-[390px]:inline">Локально</span>
      ) : (
        <span>Локально</span>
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
      className="ios-glass sticky top-0 z-30 border-b border-black/[0.08] bg-[#F2F2F7]/80 dark:border-white/[0.1] dark:bg-black/78"
      style={{ paddingTop: 'env(safe-area-inset-top)' }}
    >
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-2 md:px-6 md:py-3">
        {/* Логотип и название */}
        <div className="flex min-w-0 flex-1 items-center gap-2 md:flex-initial md:gap-2.5">
          <img
            src="./icons/icon-192.png?v=5"
            alt="Семейный кэшбэк"
            className="h-8 w-8 shrink-0 rounded-[9px] object-cover shadow-xs ring-1 ring-black/10 dark:ring-white/15 md:h-9 md:w-9 md:rounded-[10px]"
          />
          <div className="min-w-0">
            <h1 className="truncate text-[15px] font-bold tracking-tight text-[#1C1C1E] dark:text-[#F5F5F7] md:text-lg">
              Семейный кэшбэк
            </h1>
            <p className="hidden text-xs text-[#8E8E93] md:block">
              Умный подбор категорий без пересечений
            </p>
          </div>
        </div>

        {/* Мобильные действия (одна компактная строка) */}
        <div className="flex shrink-0 items-center gap-1.5 md:hidden">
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
            className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-black/[0.06] text-[#1C1C1E] transition hover:bg-black/[0.1] active:scale-95 dark:bg-white/[0.11] dark:text-[#F5F5F7] dark:hover:bg-white/[0.18]"
            aria-label={themeTooltip}
          >
            {resolvedTheme === 'dark' ? (
              <Sun className="h-4 w-4 text-[#FFD60A]" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </button>
          <button
            type="button"
            onClick={onOpenClearMonth}
            title={clearMonthTooltip}
            className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-black/[0.06] text-[#1C1C1E] transition hover:bg-black/[0.1] active:scale-95 dark:bg-white/[0.11] dark:text-[#F5F5F7] dark:hover:bg-white/[0.18]"
            aria-label={clearMonthTooltip}
          >
            <RotateCcw className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            title="Настройки"
            className="relative inline-flex h-8 w-8 items-center justify-center rounded-full bg-black/[0.06] text-[#1C1C1E] transition hover:bg-black/[0.1] active:scale-95 dark:bg-white/[0.11] dark:text-[#F5F5F7] dark:hover:bg-white/[0.18]"
            aria-label="Настройки"
          >
            <Settings className="h-4 w-4" />
            {!hasApiKey && (
              <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-[#FF9500]" />
            )}
          </button>
        </div>

        {/* Компактные вкладки в шапке (только десктоп >= 768px) */}
        <nav
          className="hidden items-center rounded-[10px] bg-[#767680]/[0.12] p-[3px] dark:bg-[#1C1C1E] md:flex"
          aria-label="Основные разделы"
        >
          <button
            type="button"
            onClick={() => onTabChange('cheatsheet')}
            className={`flex items-center justify-center gap-2 rounded-[8px] px-3.5 py-1.5 text-sm font-semibold transition ${
              activeTab === 'cheatsheet'
                ? 'bg-white text-[#1C1C1E] shadow-[0_1px_3px_rgba(0,0,0,0.12)] dark:bg-[#3A3A3C] dark:text-white'
                : 'text-[#6C6C70] hover:text-[#1C1C1E] dark:text-[#AEAEB2] dark:hover:text-white'
            }`}
          >
            <Store
              className={`h-4 w-4 shrink-0 ${
                activeTab === 'cheatsheet'
                  ? 'text-[#007AFF] dark:text-[#0A84FF]'
                  : 'text-[#8E8E93]'
              }`}
            />
            <span>Шпаргалка</span>
            <span
              className={`rounded-full px-1.5 py-0.5 text-xs font-semibold tabular-nums ${
                activeTab === 'cheatsheet'
                  ? 'bg-[#007AFF]/12 text-[#007AFF] dark:bg-[#0A84FF]/22 dark:text-[#64D2FF]'
                  : 'bg-black/[0.07] text-[#6C6C70] dark:bg-white/[0.1] dark:text-[#AEAEB2]'
              }`}
            >
              {selectedCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onTabChange('selection')}
            className={`flex items-center justify-center gap-2 rounded-[8px] px-3.5 py-1.5 text-sm font-semibold transition ${
              activeTab === 'selection'
                ? 'bg-white text-[#1C1C1E] shadow-[0_1px_3px_rgba(0,0,0,0.12)] dark:bg-[#3A3A3C] dark:text-white'
                : 'text-[#6C6C70] hover:text-[#1C1C1E] dark:text-[#AEAEB2] dark:hover:text-white'
            }`}
          >
            <Sparkles
              className={`h-4 w-4 shrink-0 ${
                activeTab === 'selection'
                  ? 'text-[#007AFF] dark:text-[#0A84FF]'
                  : 'text-[#8E8E93]'
              }`}
            />
            <span>Выбор кэшбэка</span>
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
            className="inline-flex items-center justify-center rounded-[11px] bg-white p-2 text-[#1C1C1E] shadow-2xs ring-1 ring-black/[0.06] transition hover:bg-black/[0.03] active:scale-95 dark:bg-[#1C1C1E] dark:text-[#F5F5F7] dark:ring-white/[0.1] dark:hover:bg-[#2C2C2E]"
          >
            {resolvedTheme === 'dark' ? (
              <Sun className="h-4 w-4 text-[#FFD60A]" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </button>

          <button
            type="button"
            onClick={onOpenClearMonth}
            title={clearMonthTooltip}
            className="inline-flex items-center gap-1.5 rounded-[11px] bg-white px-3 py-2 text-sm font-medium text-[#1C1C1E] shadow-2xs ring-1 ring-black/[0.06] transition hover:bg-[#FF3B30]/10 hover:text-[#FF3B30] hover:ring-[#FF3B30]/25 active:scale-[0.98] dark:bg-[#1C1C1E] dark:text-[#F5F5F7] dark:ring-white/[0.1] dark:hover:bg-[#FF453A]/15 dark:hover:text-[#FF453A] dark:hover:ring-[#FF453A]/30"
          >
            <RotateCcw className="h-4 w-4" />
            <span className="hidden lg:inline">Очистить месяц</span>
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className="relative inline-flex items-center gap-1.5 rounded-[11px] bg-white px-3 py-2 text-sm font-medium text-[#1C1C1E] shadow-2xs ring-1 ring-black/[0.06] transition hover:bg-black/[0.03] active:scale-[0.98] dark:bg-[#1C1C1E] dark:text-[#F5F5F7] dark:ring-white/[0.1] dark:hover:bg-[#2C2C2E]"
          >
            <Settings className="h-4 w-4" />
            <span className="hidden lg:inline">Настройки</span>
            {!hasApiKey && (
              <span
                className="h-2 w-2 rounded-full bg-[#FF9500]"
                title="Укажите Gemini API Key"
              />
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
