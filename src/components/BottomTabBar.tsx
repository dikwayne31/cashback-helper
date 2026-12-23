import { CreditCard, ListChecks } from 'lucide-react';
import { ActiveTab } from '../types';

interface BottomTabBarProps {
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
}

export function BottomTabBar({ activeTab, onTabChange }: BottomTabBarProps) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-40 flex justify-center px-4 md:hidden">
      <nav
        aria-label="Основные разделы"
        className="pointer-events-auto ios-glass grid w-full max-w-[300px] grid-cols-2 gap-1 rounded-full border border-black/[0.08] bg-white/88 p-1.5 shadow-[0_8px_24px_rgba(0,0,0,0.12)] dark:border-white/[0.14] dark:bg-[#1C1C1E]/90 dark:shadow-[0_8px_28px_rgba(0,0,0,0.5)]"
      >
        <button
          type="button"
          onClick={() => onTabChange('cheatsheet')}
          aria-current={activeTab === 'cheatsheet' ? 'page' : undefined}
          className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-full px-3 py-1.5 text-[11px] font-semibold transition active:scale-95 ${
            activeTab === 'cheatsheet'
              ? 'bg-[#007AFF]/12 text-[#007AFF] dark:bg-[#0A84FF]/18 dark:text-[#0A84FF]'
              : 'text-[#6C6C70] hover:text-[#1C1C1E] dark:text-[#8E8E93] dark:hover:text-white'
          }`}
        >
          <CreditCard className="h-5 w-5 shrink-0" />
          <span className="truncate">Шпаргалка</span>
        </button>

        <button
          type="button"
          onClick={() => onTabChange('selection')}
          aria-current={activeTab === 'selection' ? 'page' : undefined}
          className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-full px-3 py-1.5 text-[11px] font-semibold transition active:scale-95 ${
            activeTab === 'selection'
              ? 'bg-[#007AFF]/12 text-[#007AFF] dark:bg-[#0A84FF]/18 dark:text-[#0A84FF]'
              : 'text-[#6C6C70] hover:text-[#1C1C1E] dark:text-[#8E8E93] dark:hover:text-white'
          }`}
        >
          <ListChecks className="h-5 w-5 shrink-0" />
          <span className="truncate">Выбор</span>
        </button>
      </nav>
    </div>
  );
}
