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
      className="ios-glass fixed inset-x-0 bottom-0 z-40 border-t border-black/[0.08] bg-white/82 pb-[env(safe-area-inset-bottom)] dark:border-white/[0.12] dark:bg-[#1C1C1E]/85 md:hidden"
    >
      <nav
        aria-label="Основные разделы"
        className="mx-auto grid max-w-md grid-cols-2 gap-1 px-4 py-1"
      >
        <button
          type="button"
          onClick={() => onTabChange('cheatsheet')}
          aria-current={activeTab === 'cheatsheet' ? 'page' : undefined}
          className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl px-2 py-1 text-[10px] font-semibold transition active:scale-95 ${
            activeTab === 'cheatsheet'
              ? 'text-[#007AFF] dark:text-[#0A84FF]'
              : 'text-[#8E8E93] hover:text-[#1C1C1E] dark:hover:text-white'
          }`}
        >
          <div className="relative flex items-center justify-center">
            <Store className="h-5 w-5 shrink-0" />
            <span
              className={`absolute -right-3.5 -top-1 rounded-full px-1.5 py-0 text-[10px] font-bold leading-4 tabular-nums ${
                activeTab === 'cheatsheet'
                  ? 'bg-[#007AFF] text-white dark:bg-[#0A84FF]'
                  : 'bg-[#8E8E93]/25 text-[#6C6C70] dark:bg-white/15 dark:text-[#AEAEB2]'
              }`}
            >
              {selectedCount}
            </span>
          </div>
          <span className="truncate">Шпаргалка</span>
        </button>

        <button
          type="button"
          onClick={() => onTabChange('selection')}
          aria-current={activeTab === 'selection' ? 'page' : undefined}
          className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl px-2 py-1 text-[10px] font-semibold transition active:scale-95 ${
            activeTab === 'selection'
              ? 'text-[#007AFF] dark:text-[#0A84FF]'
              : 'text-[#8E8E93] hover:text-[#1C1C1E] dark:hover:text-white'
          }`}
        >
          <Sparkles className="h-5 w-5 shrink-0" />
          <span className="truncate">Выбор кэшбэка</span>
        </button>
      </nav>
    </div>
  );
}
