import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActiveTab,
  AppSettings,
  Bank,
  CategoryItem,
  CustomMerchant,
  NormalizedTag,
  Owner,
  SyncStatus,
} from './types';
import { createDefaultBanks, createId } from './data/defaultBanks';
import {
  loadBanks,
  loadCustomMerchants,
  loadSettings,
  saveBanks,
  saveCustomMerchants,
  saveSettings,
} from './utils/storage';
import { normalizeName } from './utils/overlap';
import { autoSelectCategories } from './utils/autoSelect';
import { RecognizedCategory } from './services/gemini';
import {
  fetchCloudBanks,
  hasSupabaseConfig,
  saveCloudBanks,
} from './services/supabaseSync';
import { Header } from './components/Header';
import { SelectionTab } from './components/SelectionTab';
import { CheatsheetTab } from './components/CheatsheetTab';
import { SettingsModal } from './components/SettingsModal';
import { BankFormModal } from './components/BankFormModal';
import { CategoryFormModal } from './components/CategoryFormModal';
import { ConfirmModal } from './components/ConfirmModal';

interface ToastState {
  id: number;
  message: string;
  tone: 'info' | 'warning' | 'success';
}

export function App() {
  const [banks, setBanks] = useState<Bank[]>(() => loadBanks());
  const [customMerchants, setCustomMerchants] = useState<CustomMerchant[]>(() =>
    loadCustomMerchants()
  );
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [activeTab, setActiveTab] = useState<ActiveTab>('selection');

  const [syncStatus, setSyncStatus] = useState<SyncStatus>(() =>
    hasSupabaseConfig(settings.supabaseUrl, settings.supabaseAnonKey)
      ? typeof navigator !== 'undefined' && !navigator.onLine
        ? 'offline'
        : 'syncing'
      : 'unconfigured'
  );
  const [syncError, setSyncError] = useState('');

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [clearMonthOpen, setClearMonthOpen] = useState(false);
  const [resetSelectionOpen, setResetSelectionOpen] = useState(false);
  const [resetBanksOpen, setResetBanksOpen] = useState(false);

  const [bankModalState, setBankModalState] = useState<{
    open: boolean;
    editingBank: Bank | null;
    defaultOwner: Owner;
  }>({ open: false, editingBank: null, defaultOwner: 'Дима' });

  const [bankToDelete, setBankToDelete] = useState<Bank | null>(null);

  const [categoryModalState, setCategoryModalState] = useState<{
    open: boolean;
    bank: Bank | null;
    editingCategory: CategoryItem | null;
  }>({ open: false, bank: null, editingCategory: null });

  const [toast, setToast] = useState<ToastState | null>(null);

  // Refs для защиты от лишних циклов и гонок синхронизации
  const banksRef = useRef(banks);
  banksRef.current = banks;
  const customMerchantsRef = useRef(customMerchants);
  customMerchantsRef.current = customMerchants;
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  const isInitialPullDoneRef = useRef(false);
  const skipNextPushRef = useRef(false);
  const pendingPushRef = useRef(false);
  const debounceTimerRef = useRef<number | null>(null);

  const notify = useCallback(
    (message: string, tone: 'info' | 'warning' | 'success' = 'info') => {
      const id = Date.now();
      setToast({ id, message, tone });
      setTimeout(() => {
        setToast((prev) => (prev?.id === id ? null : prev));
      }, 3200);
    },
    []
  );

  const pullFromCloud = useCallback(async (seedIfEmpty: boolean) => {
    const { supabaseUrl, supabaseAnonKey } = settingsRef.current;
    if (!hasSupabaseConfig(supabaseUrl, supabaseAnonKey)) {
      isInitialPullDoneRef.current = true;
      setSyncStatus('unconfigured');
      setSyncError('');
      return;
    }

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      isInitialPullDoneRef.current = true;
      setSyncStatus('offline');
      setSyncError('Нет подключения к интернету');
      return;
    }

    setSyncStatus('syncing');
    setSyncError('');

    try {
      const result = await fetchCloudBanks(supabaseUrl, supabaseAnonKey);
      if (result.exists && result.banks) {
        if (!result.migrated) {
          skipNextPushRef.current = true;
        }
        setBanks(result.banks);
        setCustomMerchants(result.customMerchants);
        pendingPushRef.current = false;
        setSyncStatus('synced');
      } else if (!result.exists && seedIfEmpty) {
        await saveCloudBanks(
          supabaseUrl,
          supabaseAnonKey,
          banksRef.current,
          customMerchantsRef.current
        );
        pendingPushRef.current = false;
        setSyncStatus('synced');
      } else {
        setSyncStatus('synced');
      }
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Ошибка синхронизации с Supabase';
      setSyncError(msg);
      setSyncStatus('offline');
    } finally {
      isInitialPullDoneRef.current = true;
    }
  }, []);

  const pushToCloud = useCallback(
    async (dataToSave: Bank[], merchantsToSave: CustomMerchant[]) => {
      const { supabaseUrl, supabaseAnonKey } = settingsRef.current;
      if (!hasSupabaseConfig(supabaseUrl, supabaseAnonKey)) {
        setSyncStatus('unconfigured');
        return;
      }

      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        pendingPushRef.current = true;
        setSyncStatus('offline');
        setSyncError('Нет подключения к интернету');
        return;
      }

      setSyncStatus('syncing');
      setSyncError('');
      try {
        await saveCloudBanks(
          supabaseUrl,
          supabaseAnonKey,
          dataToSave,
          merchantsToSave
        );
        pendingPushRef.current = false;
        setSyncStatus('synced');
      } catch (err) {
        pendingPushRef.current = true;
        const msg =
          err instanceof Error ? err.message : 'Ошибка сохранения в Supabase';
        setSyncError(msg);
        setSyncStatus('offline');
      }
    },
    []
  );

  // Сохранение настроек и первичная/повторная загрузка из Supabase при смене ключей
  useEffect(() => {
    saveSettings(settings);

    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }

    isInitialPullDoneRef.current = false;
    void pullFromCloud(true);
  }, [settings, pullFromCloud]);

  // Локальное сохранение + отложенная на 500 мс отправка в Supabase при любом изменении banks или customMerchants
  useEffect(() => {
    saveBanks(banks);
    saveCustomMerchants(customMerchants);

    if (!isInitialPullDoneRef.current) {
      return;
    }

    if (skipNextPushRef.current) {
      skipNextPushRef.current = false;
      return;
    }

    const { supabaseUrl, supabaseAnonKey } = settingsRef.current;
    if (!hasSupabaseConfig(supabaseUrl, supabaseAnonKey)) {
      setSyncStatus('unconfigured');
      return;
    }

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      pendingPushRef.current = true;
      setSyncStatus('offline');
      return;
    }

    setSyncStatus('syncing');
    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current);
    }

    debounceTimerRef.current = window.setTimeout(() => {
      debounceTimerRef.current = null;
      void pushToCloud(banksRef.current, customMerchantsRef.current);
    }, 500);
  }, [banks, customMerchants, pushToCloud]);

  // Отслеживание состояния сети и возврата в приложение (PWA / мобильные вкладки)
  useEffect(() => {
    const handleOffline = () => {
      if (hasSupabaseConfig(settingsRef.current.supabaseUrl, settingsRef.current.supabaseAnonKey)) {
        setSyncStatus('offline');
        setSyncError('Нет подключения к интернету');
      }
    };

    const handleOnline = () => {
      if (!hasSupabaseConfig(settingsRef.current.supabaseUrl, settingsRef.current.supabaseAnonKey)) {
        return;
      }
      if (pendingPushRef.current) {
        void pushToCloud(banksRef.current, customMerchantsRef.current);
      } else {
        void pullFromCloud(false);
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState !== 'visible') return;
      if (!hasSupabaseConfig(settingsRef.current.supabaseUrl, settingsRef.current.supabaseAnonKey)) {
        return;
      }
      if (typeof navigator !== 'undefined' && !navigator.onLine) return;
      if (pendingPushRef.current) {
        void pushToCloud(banksRef.current, customMerchantsRef.current);
      } else if (debounceTimerRef.current === null) {
        void pullFromCloud(false);
      }
    };

    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
      }
    };
  }, [pullFromCloud, pushToCloud]);

  const handleSyncBadgeClick = () => {
    if (!hasSupabaseConfig(settings.supabaseUrl, settings.supabaseAnonKey)) {
      setSettingsOpen(true);
      return;
    }
    if (pendingPushRef.current) {
      void pushToCloud(banksRef.current, customMerchantsRef.current);
    } else {
      void pullFromCloud(true);
    }
  };

  const totalSelectedCount = useMemo(
    () =>
      banks.reduce(
        (sum, bank) => sum + bank.categories.filter((c) => c.selected).length,
        0
      ),
    [banks]
  );

  const handleToggleCategory = (bankId: string, categoryId: string) => {
    setBanks((prev) =>
      prev.map((bank) => {
        if (bank.id !== bankId) return bank;
        const target = bank.categories.find((c) => c.id === categoryId);
        if (!target) return bank;

        const nextSelected = !target.selected;
        const currentSelectedCount = bank.categories.filter((c) => c.selected).length;

        if (nextSelected && currentSelectedCount >= bank.limit) {
          notify(
            `У банка «${bank.name}» уже выбран лимит (${bank.limit}) — категория добавлена сверх лимита`,
            'warning'
          );
        }

        return {
          ...bank,
          categories: bank.categories.map((cat) =>
            cat.id === categoryId ? { ...cat, selected: nextSelected } : cat
          ),
        };
      })
    );
  };

  const handleSaveBank = (data: {
    name: string;
    owner: Owner;
    limit: number;
    note: string;
  }) => {
    if (bankModalState.editingBank) {
      const targetId = bankModalState.editingBank.id;
      setBanks((prev) =>
        prev.map((b) => (b.id === targetId ? { ...b, ...data } : b))
      );
      notify(`Банк «${data.name}» обновлён`, 'success');
    } else {
      const newBank: Bank = {
        id: createId(),
        ...data,
        categories: [],
      };
      setBanks((prev) => [...prev, newBank]);
      notify(`Добавлен банк «${data.name}»`, 'success');
    }
    setBankModalState((prev) => ({ ...prev, open: false, editingBank: null }));
  };

  const handleConfirmDeleteBank = () => {
    if (!bankToDelete) return;
    setBanks((prev) => prev.filter((b) => b.id !== bankToDelete.id));
    notify(`Банк «${bankToDelete.name}» удалён`, 'info');
    setBankToDelete(null);
  };

  const handleSaveCategory = (data: {
    rawName: string;
    percent: number;
    tag: NormalizedTag;
    condition?: string;
  }) => {
    const targetBank = categoryModalState.bank;
    if (!targetBank) return;

    const cleanCondition = data.condition?.trim();

    if (categoryModalState.editingCategory) {
      const catId = categoryModalState.editingCategory.id;
      setBanks((prev) =>
        prev.map((bank) =>
          bank.id === targetBank.id
            ? {
                ...bank,
                categories: bank.categories.map((cat) => {
                  if (cat.id !== catId) return cat;
                  const nextCat: CategoryItem = {
                    ...cat,
                    rawName: data.rawName,
                    percent: data.percent,
                    tag: data.tag,
                  };
                  if (cleanCondition) {
                    nextCat.condition = cleanCondition;
                  } else {
                    delete nextCat.condition;
                  }
                  return nextCat;
                }),
              }
            : bank
        )
      );
    } else {
      const newCat: CategoryItem = {
        id: createId(),
        rawName: data.rawName,
        percent: data.percent,
        tag: data.tag,
        selected: false,
        ...(cleanCondition ? { condition: cleanCondition } : {}),
      };
      setBanks((prev) =>
        prev.map((bank) =>
          bank.id === targetBank.id
            ? { ...bank, categories: [...bank.categories, newCat] }
            : bank
        )
      );
    }
    setCategoryModalState({ open: false, bank: null, editingCategory: null });
  };

  const handleUpdateCategoryCondition = (
    bankId: string,
    categoryId: string,
    condition: string
  ) => {
    const trimmed = condition.trim();
    setBanks((prev) =>
      prev.map((bank) =>
        bank.id === bankId
          ? {
              ...bank,
              categories: bank.categories.map((cat) => {
                if (cat.id !== categoryId) return cat;
                const nextCat: CategoryItem = { ...cat };
                if (trimmed) {
                  nextCat.condition = trimmed;
                } else {
                  delete nextCat.condition;
                }
                return nextCat;
              }),
            }
          : bank
      )
    );
    notify(
      trimmed ? 'Условие категории сохранено' : 'Условие категории удалено',
      'success'
    );
  };

  const handleAutoSelect = () => {
    const nextBanks = autoSelectCategories(banks);
    const chosenCount = nextBanks.reduce(
      (sum, b) => sum + b.categories.filter((c) => c.selected).length,
      0
    );
    setBanks(nextBanks);
    notify(
      chosenCount > 0
        ? `Автоподбор завершён: выбрано категорий — ${chosenCount}`
        : 'Нет доступных категорий для автоподбора',
      chosenCount > 0 ? 'success' : 'info'
    );
  };

  const handleResetSelectionClick = () => {
    if (totalSelectedCount === 0) return;
    setResetSelectionOpen(true);
  };

  const handleConfirmResetSelection = () => {
    setBanks((prev) =>
      prev.map((bank) => ({
        ...bank,
        categories: bank.categories.map((cat) => ({ ...cat, selected: false })),
      }))
    );
    setResetSelectionOpen(false);
    notify('Выбор категорий сброшен', 'info');
  };

  const handleAddCustomMerchant = (data: Omit<CustomMerchant, 'id'>) => {
    const newMerchant: CustomMerchant = {
      id: createId(),
      ...data,
    };
    setCustomMerchants((prev) => [newMerchant, ...prev]);
  };

  const handleUpdateCustomMerchant = (updated: CustomMerchant) => {
    setCustomMerchants((prev) =>
      prev.map((item) => (item.id === updated.id ? updated : item))
    );
  };

  const handleDeleteCustomMerchant = (id: string) => {
    setCustomMerchants((prev) => prev.filter((item) => item.id !== id));
  };

  const handleDeleteCategory = (bankId: string, categoryId: string) => {
    setBanks((prev) =>
      prev.map((bank) =>
        bank.id === bankId
          ? {
              ...bank,
              categories: bank.categories.filter((cat) => cat.id !== categoryId),
            }
          : bank
      )
    );
  };

  const handleAddRecognizedCategories = (
    bankId: string,
    recognized: RecognizedCategory[]
  ): number => {
    const targetBank = banks.find((b) => b.id === bankId);
    if (!targetBank) return 0;

    const existingKeys = new Set(
      targetBank.categories.map(
        (c) => `${normalizeName(c.rawName)}::${c.percent}`
      )
    );
    const additions: CategoryItem[] = [];
    for (const item of recognized) {
      const key = `${normalizeName(item.rawName)}::${item.percent}`;
      if (existingKeys.has(key)) continue;
      existingKeys.add(key);
      additions.push({
        id: createId(),
        rawName: item.rawName,
        percent: item.percent,
        tag: item.tag,
        selected: false,
        ...(item.condition ? { condition: item.condition } : {}),
      });
    }

    if (additions.length === 0) return 0;

    setBanks((prev) =>
      prev.map((bank) =>
        bank.id === bankId
          ? { ...bank, categories: [...bank.categories, ...additions] }
          : bank
      )
    );

    return additions.length;
  };

  const handleConfirmClearMonth = () => {
    setBanks((prev) =>
      prev.map((bank) => ({
        ...bank,
        categories: [],
      }))
    );
    setClearMonthOpen(false);
    notify('Категории месяца очищены, банки и заметки сохранены', 'info');
  };

  const handleConfirmResetBanks = () => {
    setBanks(createDefaultBanks());
    setResetBanksOpen(false);
    notify('Справочник банков восстановлен по умолчанию', 'info');
  };

  return (
    <div className="min-h-screen bg-slate-50 pb-12 text-slate-900">
      <Header
        activeTab={activeTab}
        onTabChange={setActiveTab}
        selectedCount={totalSelectedCount}
        hasApiKey={Boolean(settings.geminiApiKey.trim())}
        syncStatus={syncStatus}
        syncError={syncError}
        onSyncBadgeClick={handleSyncBadgeClick}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenClearMonth={() => setClearMonthOpen(true)}
      />

      <main className="mx-auto max-w-7xl px-4 pt-6 sm:px-6">
        {activeTab === 'selection' ? (
          <SelectionTab
            banks={banks}
            apiKey={settings.geminiApiKey}
            model={settings.geminiModel}
            onToggleCategory={handleToggleCategory}
            onAutoSelectClick={handleAutoSelect}
            onResetSelectionClick={handleResetSelectionClick}
            onAddCategoryClick={(bank) =>
              setCategoryModalState({ open: true, bank, editingCategory: null })
            }
            onEditCategoryClick={(bank, category) =>
              setCategoryModalState({
                open: true,
                bank,
                editingCategory: category,
              })
            }
            onDeleteCategory={handleDeleteCategory}
            onAddRecognizedCategories={handleAddRecognizedCategories}
            onAddBankClick={(defaultOwner = 'Дима') =>
              setBankModalState({
                open: true,
                editingBank: null,
                defaultOwner,
              })
            }
            onEditBankClick={(bank) =>
              setBankModalState({
                open: true,
                editingBank: bank,
                defaultOwner: bank.owner,
              })
            }
            onDeleteBankClick={(bank) => setBankToDelete(bank)}
            onOpenSettings={() => setSettingsOpen(true)}
            onNotify={notify}
          />
        ) : (
          <CheatsheetTab
            banks={banks}
            apiKey={settings.geminiApiKey}
            model={settings.geminiModel}
            customMerchants={customMerchants}
            onGoToSelection={() => setActiveTab('selection')}
            onUpdateCategoryCondition={handleUpdateCategoryCondition}
            onAddCustomMerchant={handleAddCustomMerchant}
            onUpdateCustomMerchant={handleUpdateCustomMerchant}
            onDeleteCustomMerchant={handleDeleteCustomMerchant}
            onOpenSettings={() => setSettingsOpen(true)}
            onNotify={notify}
          />
        )}
      </main>

      <SettingsModal
        isOpen={settingsOpen}
        settings={settings}
        banks={banks}
        onSaveSettings={(next) => {
          setSettings(next);
          notify('Настройки сохранены', 'success');
        }}
        onAddBank={() =>
          setBankModalState({
            open: true,
            editingBank: null,
            defaultOwner: 'Дима',
          })
        }
        onEditBank={(bank) =>
          setBankModalState({
            open: true,
            editingBank: bank,
            defaultOwner: bank.owner,
          })
        }
        onDeleteBank={(bank) => setBankToDelete(bank)}
        onResetDefaultBanks={() => setResetBanksOpen(true)}
        onClose={() => setSettingsOpen(false)}
      />

      <BankFormModal
        isOpen={bankModalState.open}
        editingBank={bankModalState.editingBank}
        defaultOwner={bankModalState.defaultOwner}
        onSave={handleSaveBank}
        onClose={() =>
          setBankModalState((prev) => ({ ...prev, open: false, editingBank: null }))
        }
      />

      <CategoryFormModal
        isOpen={categoryModalState.open}
        bankTitle={
          categoryModalState.bank
            ? `${categoryModalState.bank.owner} · ${categoryModalState.bank.name}`
            : ''
        }
        editingCategory={categoryModalState.editingCategory}
        onSave={handleSaveCategory}
        onClose={() =>
          setCategoryModalState({ open: false, bank: null, editingCategory: null })
        }
      />

      <ConfirmModal
        isOpen={clearMonthOpen}
        title="Очистить категории месяца?"
        description="Все распознанные, добавленные и выбранные категории во всех банках будут удалены. Список банков, их лимиты и заметки сохранятся."
        confirmLabel="Очистить месяц"
        variant="danger"
        onConfirm={handleConfirmClearMonth}
        onCancel={() => setClearMonthOpen(false)}
      />

      <ConfirmModal
        isOpen={resetSelectionOpen}
        title="Сбросить выбранные категории?"
        description={`Будет снято выделение со всех выбранных категорий (${totalSelectedCount}). Сами категории и банки останутся в списке.`}
        confirmLabel="Сбросить выбор"
        variant="warning"
        onConfirm={handleConfirmResetSelection}
        onCancel={() => setResetSelectionOpen(false)}
      />

      <ConfirmModal
        isOpen={Boolean(bankToDelete)}
        title={`Удалить банк «${bankToDelete?.name ?? ''}»?`}
        description="Банк и все его категории на этот месяц будут удалены из списка."
        confirmLabel="Удалить"
        variant="danger"
        onConfirm={handleConfirmDeleteBank}
        onCancel={() => setBankToDelete(null)}
      />

      <ConfirmModal
        isOpen={resetBanksOpen}
        title="Восстановить банки по умолчанию?"
        description="Текущий список банков и категории будут заменены на стартовый справочник для Димы и Ани."
        confirmLabel="Восстановить"
        variant="warning"
        onConfirm={handleConfirmResetBanks}
        onCancel={() => setResetBanksOpen(false)}
      />

      {/* Toast-уведомление */}
      {toast && (
        <div className="pointer-events-none fixed bottom-5 left-1/2 z-50 w-max max-w-[calc(100vw-2rem)] -translate-x-1/2">
          <div
            className={`rounded-xl px-4 py-2.5 text-sm font-medium shadow-lg ring-1 ${
              toast.tone === 'success'
                ? 'bg-emerald-900 text-white ring-emerald-700'
                : toast.tone === 'warning'
                  ? 'bg-amber-900 text-amber-50 ring-amber-700'
                  : 'bg-slate-900 text-white ring-slate-700'
            }`}
          >
            {toast.message}
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
