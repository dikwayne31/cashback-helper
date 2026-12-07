import { Sparkles, Store } from 'lucide-react';
import { ActiveTab } from '../types';

interface BottomTabBarProps {
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  selectedCount: number;
}

export function BottomTabBar({
  activeTab,
  onTabChange,
  selectedCount,
}: BottomTabBarProps) {
  return (
    <div
      className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200/80 bg-white/85 backdrop-blur-md pb-[env(safe-area-inset-bottom)] dark:border-slate-800 dark:bg-slate-900/85 md:hidden"
    >
      <nav
        aria-label="Основные разделы"
        className="mx-auto grid max-w-md grid-cols-2 gap-1.5 px-3 py-1.5"
      >
        <button
          type="button"
          onClick={() => onTabChange('selection')}
          aria-current={activeTab === 'selection' ? 'page' : undefined}
          className={`flex min-h-[46px] flex-col items-center justify-center gap-0.5 rounded-xl px-2 py-1 text-[11px] font-semibold transition ${
            activeTab === 'selection'
              ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
              : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
          }`}
        >
          <Sparkles
            className={`h-4 w-4 shrink-0 ${
              activeTab === 'selection'
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-slate-400 dark:text-slate-500'
            }`}
          />
          <span className="truncate">Выбор кэшбэка</span>
        </button>

        <button
          type="button"
          onClick={() => onTabChange('cheatsheet')}
          aria-current={activeTab === 'cheatsheet' ? 'page' : undefined}
          className={`flex min-h-[46px] flex-col items-center justify-center gap-0.5 rounded-xl px-2 py-1 text-[11px] font-semibold transition ${
            activeTab === 'cheatsheet'
              ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300'
              : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
          }`}
        >
          <div className="flex items-center gap-1.5">
            <Store
              className={`h-4 w-4 shrink-0 ${
                activeTab === 'cheatsheet'
                  ? 'text-indigo-600 dark:text-indigo-400'
                  : 'text-slate-400 dark:text-slate-500'
              }`}
            />
            <span
              className={`rounded-full px-1.5 py-0 text-[10px] font-bold leading-4 tabular-nums ${
                activeTab === 'cheatsheet'
                  ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-500/25 dark:text-indigo-200'
                  : 'bg-slate-200/80 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              {selectedCount}
            </span>
          </div>
          <span className="truncate">Шпаргалка</span>
        </button>
      </nav>
    </div>
  );
}
