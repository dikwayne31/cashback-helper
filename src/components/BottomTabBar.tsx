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
        className="pointer-events-auto ios-liquid-pill relative grid w-full max-w-[260px] grid-cols-2 rounded-full p-1"
      >
        <div
          aria-hidden="true"
          className={`ios-liquid-thumb pointer-events-none absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-full ${
            activeTab === 'selection' ? 'translate-x-full' : 'translate-x-0'
          }`}
        />

        <button
          type="button"
          onClick={() => onTabChange('cheatsheet')}
          aria-current={activeTab === 'cheatsheet' ? 'page' : undefined}
          className={`relative z-10 flex h-[42px] flex-col items-center justify-center gap-0.5 rounded-full px-3 text-[11px] leading-none font-semibold transition-[color,transform] active:scale-95 ${
            activeTab === 'cheatsheet'
              ? 'text-[#007AFF] dark:text-white'
              : 'text-[#3C3C43]/85 hover:text-[#1C1C1E] dark:text-[#EBEBF5]/82 dark:hover:text-white'
          }`}
        >
          <CreditCard
            className={`h-[18px] w-[18px] shrink-0 ${
              activeTab === 'cheatsheet'
                ? 'text-[#007AFF] dark:text-[#409CFF]'
                : ''
            }`}
          />
          <span className="truncate">Шпаргалка</span>
        </button>

        <button
          type="button"
          onClick={() => onTabChange('selection')}
          aria-current={activeTab === 'selection' ? 'page' : undefined}
          className={`relative z-10 flex h-[42px] flex-col items-center justify-center gap-0.5 rounded-full px-3 text-[11px] leading-none font-semibold transition-[color,transform] active:scale-95 ${
            activeTab === 'selection'
              ? 'text-[#007AFF] dark:text-white'
              : 'text-[#3C3C43]/85 hover:text-[#1C1C1E] dark:text-[#EBEBF5]/82 dark:hover:text-white'
          }`}
        >
          <ListChecks
            className={`h-[18px] w-[18px] shrink-0 ${
              activeTab === 'selection'
                ? 'text-[#007AFF] dark:text-[#409CFF]'
                : ''
            }`}
          />
          <span className="truncate">Выбор</span>
        </button>
      </nav>
    </div>
  );
}
