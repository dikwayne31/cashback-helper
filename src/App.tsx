import {
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  ActiveTab,
  AppSettings,
  Bank,
  CategoriesByBank,
  CategoryItem,
  CustomMerchant,
  NormalizedTag,
  Owner,
  PeriodMode,
  SyncStatus,
  ThemeMode,
} from './types';
import { createDefaultBanks, createId } from './data/defaultBanks';
import {
  PENDING_SYNC_STORAGE_KEY,
  SYNCED_STORAGE_KEYS,
  collectBankCategoryIds,
  collectNextMonthCategoryIds,
  loadBanks,
  loadCustomMerchants,
  loadNextMonthCategories,
  loadNextMonthPinnedIds,
  loadPendingSyncState,
  loadPinnedCategoryIds,
  loadSettings,
  loadThemeMode,
  saveBanks,
  saveCustomMerchants,
  saveNextMonthCategories,
  saveNextMonthPinnedIds,
  savePendingSyncState,
  savePinnedCategoryIds,
  saveSettings,
  saveThemeMode,
} from './utils/storage';
import {
  SyncedAppData,
  detectChangedScopes,
  mergeCloudAndLocalState,
} from './utils/cloudMerge';
import {
  formatPercent,
  isCreditCardOnlyCategoryName,
  normalizeCategoryName,
} from './utils/overlap';
import { autoSelectCategories } from './utils/autoSelect';
import {
  CloudScreenshotMeta,
  clearAllScreenshots,
  deleteScreenshotsForBank,
  deleteScreenshotsForPeriod,
  promoteNextMonthScreenshots,
} from './utils/screenshotStorage';
import {
  clearAllCloudScreenshots,
  deleteCloudScreenshotsForBank,
  deleteCloudScreenshotsForPeriod,
  fetchCloudScreenshotsIndex,
  promoteCloudNextMonthScreenshots,
  syncPendingScreenshotsWithCloud,
} from './services/screenshotCloudSync';
import { RecognizedCategory } from './services/gemini';
import {
  fetchCloudBanks,
  hasSupabaseConfig,
  saveCloudBanks,
} from './services/supabaseSync';
import { Header } from './components/Header';
import { BottomTabBar } from './components/BottomTabBar';
import { CheatsheetTab } from './components/CheatsheetTab';
import { SettingsModal } from './components/SettingsModal';
import { BankFormModal } from './components/BankFormModal';
import { CategoryFormModal } from './components/CategoryFormModal';
import { ConfirmModal } from './components/ConfirmModal';

const SelectionTab = lazy(() =>
  import('./components/SelectionTab').then((m) => ({ default: m.SelectionTab }))
);

interface ToastState {
  id: number;
  message: string;
  tone: 'info' | 'warning' | 'success';
}

function getBanksForPeriod(
  banks: Bank[],
  nextMonthCategoriesByBank: CategoriesByBank,
  period: PeriodMode
): Bank[] {
  if (period === 'current') {
    return banks;
  }
  return banks.map((bank) => ({
    ...bank,
    categories: nextMonthCategoriesByBank[bank.id] ?? [],
  }));
}

function applyTheme(mode: ThemeMode): 'light' | 'dark' {
  const prefersDark =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches;
  const isDark = mode === 'dark' || (mode === 'system' && prefersDark);
  if (typeof document !== 'undefined') {
    document.documentElement.classList.toggle('dark', isDark);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', isDark ? '#000000' : '#f2f2f7');
    }
    const schemeMeta = document.querySelector('meta[name="color-scheme"]');
    if (schemeMeta) {
      schemeMeta.setAttribute('content', isDark ? 'dark' : 'light');
    }
  }
  return isDark ? 'dark' : 'light';
}

export function App() {
  const [banks, setBanks] = useState<Bank[]>(() => loadBanks());
  const [nextMonthCategoriesByBank, setNextMonthCategoriesByBank] =
    useState<CategoriesByBank>(() =>
      loadNextMonthCategories(new Set(banks.map((b) => b.id)))
    );
  const [pinnedCategoryIds, setPinnedCategoryIds] = useState<string[]>(() =>
    loadPinnedCategoryIds(collectBankCategoryIds(banks))
  );
  const [nextMonthPinnedIds, setNextMonthPinnedIds] = useState<string[]>(() =>
    loadNextMonthPinnedIds(
      collectNextMonthCategoryIds(nextMonthCategoriesByBank)
    )
  );
  const [customMerchants, setCustomMerchants] = useState<CustomMerchant[]>(() =>
    loadCustomMerchants()
  );
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [themeMode, setThemeMode] = useState<ThemeMode>(() => loadThemeMode());
  const [resolvedTheme, setResolvedTheme] = useState<'light' | 'dark'>(() =>
    applyTheme(themeMode)
  );
  const [activeTab, setActiveTab] = useState<ActiveTab>('cheatsheet');
  const [selectionPeriod, setSelectionPeriod] = useState<PeriodMode>('current');
  // По умолчанию при открытии приложения «Шпаргалка» всегда показывает Текущий месяц
  const [cheatsheetPeriod, setCheatsheetPeriod] =
    useState<PeriodMode>('current');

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
  const [autoSelectOpen, setAutoSelectOpen] = useState(false);
  const [resetSelectionOpen, setResetSelectionOpen] = useState(false);
  const [resetBanksOpen, setResetBanksOpen] = useState(false);
  const [promoteNextMonthOpen, setPromoteNextMonthOpen] = useState(false);

  const [bankModalState, setBankModalState] = useState<{
    open: boolean;
    editingBank: Bank | null;
    defaultOwner: Owner;
  }>({ open: false, editingBank: null, defaultOwner: 'Дима' });

  const [bankToDelete, setBankToDelete] = useState<Bank | null>(null);
  const [categoryToDelete, setCategoryToDelete] = useState<{
    bankId: string;
    bankName: string;
    category: CategoryItem;
    period: PeriodMode;
  } | null>(null);

  const [categoryModalState, setCategoryModalState] = useState<{
    open: boolean;
    bank: Bank | null;
    editingCategory: CategoryItem | null;
    period: PeriodMode;
  }>({ open: false, bank: null, editingCategory: null, period: 'current' });

  const [toast, setToast] = useState<ToastState | null>(null);
  const [screenshotsVersion, setScreenshotsVersion] = useState(0);
  const [cloudScreenshotIndex, setCloudScreenshotIndex] = useState<
    CloudScreenshotMeta[] | null
  >(null);

  // Refs для защиты от лишних циклов и гонок синхронизации
  const banksRef = useRef(banks);
  banksRef.current = banks;
  const nextMonthCategoriesRef = useRef(nextMonthCategoriesByBank);
  nextMonthCategoriesRef.current = nextMonthCategoriesByBank;
  const pinnedCategoryIdsRef = useRef(pinnedCategoryIds);
  pinnedCategoryIdsRef.current = pinnedCategoryIds;
  const nextMonthPinnedIdsRef = useRef(nextMonthPinnedIds);
  nextMonthPinnedIdsRef.current = nextMonthPinnedIds;
  const customMerchantsRef = useRef(customMerchants);
  customMerchantsRef.current = customMerchants;
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const activeTabRef = useRef(activeTab);
  activeTabRef.current = activeTab;
  const isSyncingScreenshotsRef = useRef(false);

  const [initialSyncMeta] = useState(() => loadPendingSyncState());
  const isInitialPullDoneRef = useRef(false);
  const skipNextPushRef = useRef(false);
  const pendingPushRef = useRef(initialSyncMeta.dirty);
  const localUpdatedAtRef = useRef<string | null>(initialSyncMeta.updatedAt);
  const baseUpdatedAtRef = useRef<string | null>(initialSyncMeta.baseUpdatedAt);
  const dirtyScopesRef = useRef<string[]>(initialSyncMeta.dirtyScopes);
  const isPushingRef = useRef(false);
  const pushQueuedRef = useRef(false);
  const pushRevisionRef = useRef(0);
  const debounceTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const storageWarnedRef = useRef(false);
  const prevSupabaseConfigRef = useRef<{ url: string; anonKey: string } | null>(
    null
  );
  const prevSyncedDataRef = useRef<SyncedAppData>({
    banks,
    customMerchants,
    pinnedCategoryIds,
    nextMonthCategoriesByBank,
    nextMonthPinnedIds,
  });

  const setPendingPush = useCallback(
    (
      dirty: boolean,
      updatedAt?: string | null,
      baseUpdatedAt?: string | null,
      dirtyScopes?: string[]
    ) => {
      pendingPushRef.current = dirty;
      if (updatedAt !== undefined) {
        localUpdatedAtRef.current = updatedAt;
      }
      if (baseUpdatedAt !== undefined) {
        baseUpdatedAtRef.current = baseUpdatedAt;
      }
      if (dirtyScopes !== undefined) {
        dirtyScopesRef.current = dirtyScopes;
      }
      savePendingSyncState({
        dirty,
        updatedAt: localUpdatedAtRef.current,
        baseUpdatedAt: baseUpdatedAtRef.current,
        dirtyScopes: dirtyScopesRef.current,
      });
    },
    []
  );

  const notify = useCallback(
    (message: string, tone: 'info' | 'warning' | 'success' = 'info') => {
      const id = Date.now();
      setToast({ id, message, tone });
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      toastTimerRef.current = window.setTimeout(() => {
        toastTimerRef.current = null;
        setToast((prev) => (prev?.id === id ? null : prev));
      }, 3200);
    },
    []
  );

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const reportStorageFailure = useCallback(() => {
    if (storageWarnedRef.current) return;
    storageWarnedRef.current = true;
    notify(
      'Не удалось сохранить данные в память браузера — проверьте свободное место',
      'warning'
    );
  }, [notify]);

  const applySyncedStateFromExternal = useCallback(
    (nextState: SyncedAppData) => {
      banksRef.current = nextState.banks;
      customMerchantsRef.current = nextState.customMerchants;
      pinnedCategoryIdsRef.current = nextState.pinnedCategoryIds;
      nextMonthCategoriesRef.current = nextState.nextMonthCategoriesByBank;
      nextMonthPinnedIdsRef.current = nextState.nextMonthPinnedIds;

      skipNextPushRef.current = true;
      setBanks(nextState.banks);
      setCustomMerchants(nextState.customMerchants);
      setPinnedCategoryIds(nextState.pinnedCategoryIds);
      setNextMonthCategoriesByBank(nextState.nextMonthCategoriesByBank);
      setNextMonthPinnedIds(nextState.nextMonthPinnedIds);
    },
    []
  );

  const persistAllSyncedToStorage = useCallback(
    (data: SyncedAppData) => {
      const ok =
        saveBanks(data.banks) &&
        saveCustomMerchants(data.customMerchants) &&
        savePinnedCategoryIds(data.pinnedCategoryIds) &&
        saveNextMonthCategories(data.nextMonthCategoriesByBank) &&
        saveNextMonthPinnedIds(data.nextMonthPinnedIds);
      if (!ok) {
        reportStorageFailure();
      }
    },
    [reportStorageFailure]
  );

  const pushToCloud = useCallback(async () => {
    const { supabaseUrl, supabaseAnonKey } = settingsRef.current;
    if (!hasSupabaseConfig(supabaseUrl, supabaseAnonKey)) {
      setSyncStatus('unconfigured');
      return;
    }

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setPendingPush(true);
      setSyncStatus('offline');
      setSyncError('Нет подключения к интернету');
      return;
    }

    if (isPushingRef.current) {
      pushQueuedRef.current = true;
      return;
    }

    isPushingRef.current = true;
    try {
      do {
        pushQueuedRef.current = false;
        const revisionAtStart = pushRevisionRef.current;
        const scopesAtStart = [...dirtyScopesRef.current];
        const localAtStart: SyncedAppData = {
          banks: banksRef.current,
          customMerchants: customMerchantsRef.current,
          pinnedCategoryIds: pinnedCategoryIdsRef.current,
          nextMonthCategoriesByBank: nextMonthCategoriesRef.current,
          nextMonthPinnedIds: nextMonthPinnedIdsRef.current,
        };
        const savedAt = new Date().toISOString();
        setSyncStatus('syncing');
        setSyncError('');

        let dataToSave: SyncedAppData = localAtStart;
        let didMergeWithCloud = false;

        // Сверяем ревизию облака перед перезаписью, чтобы не затереть свежие правки второго устройства
        const cloud = await fetchCloudBanks(supabaseUrl, supabaseAnonKey);
        const cloudHasNewerRevision =
          cloud.exists &&
          cloud.banks !== null &&
          cloud.updatedAt !== baseUpdatedAtRef.current;

        if (cloudHasNewerRevision && cloud.banks !== null) {
          const cloudData: SyncedAppData = {
            banks: cloud.banks,
            customMerchants: cloud.presentFields.customMerchants
              ? cloud.customMerchants
              : localAtStart.customMerchants,
            pinnedCategoryIds: cloud.presentFields.pinnedCategoryIds
              ? cloud.pinnedCategoryIds
              : localAtStart.pinnedCategoryIds,
            nextMonthCategoriesByBank: cloud.presentFields
              .nextMonthCategoriesByBank
              ? cloud.nextMonthCategoriesByBank
              : localAtStart.nextMonthCategoriesByBank,
            nextMonthPinnedIds: cloud.presentFields.nextMonthPinnedIds
              ? cloud.nextMonthPinnedIds
              : localAtStart.nextMonthPinnedIds,
          };

          const latestLocal: SyncedAppData = {
            banks: banksRef.current,
            customMerchants: customMerchantsRef.current,
            pinnedCategoryIds: pinnedCategoryIdsRef.current,
            nextMonthCategoriesByBank: nextMonthCategoriesRef.current,
            nextMonthPinnedIds: nextMonthPinnedIdsRef.current,
          };

          dataToSave = mergeCloudAndLocalState({
            cloud: cloudData,
            local: latestLocal,
            dirtyScopes:
              pushRevisionRef.current === revisionAtStart
                ? scopesAtStart
                : dirtyScopesRef.current,
            cloudUpdatedAt: cloud.updatedAt,
            localUpdatedAt: localUpdatedAtRef.current,
          });
          didMergeWithCloud = true;
        }

        await saveCloudBanks(
          supabaseUrl,
          supabaseAnonKey,
          dataToSave.banks,
          dataToSave.customMerchants,
          dataToSave.pinnedCategoryIds,
          dataToSave.nextMonthCategoriesByBank,
          dataToSave.nextMonthPinnedIds,
          savedAt
        );

        if (didMergeWithCloud) {
          persistAllSyncedToStorage(dataToSave);
          applySyncedStateFromExternal(dataToSave);
          notify('Данные объединены с изменениями из облака', 'info');
        }

        if (
          pushRevisionRef.current === revisionAtStart &&
          !pushQueuedRef.current
        ) {
          setPendingPush(false, savedAt, savedAt, []);
          isInitialPullDoneRef.current = true;
          setSyncStatus('synced');
        } else {
          setPendingPush(true, localUpdatedAtRef.current, savedAt);
          pushQueuedRef.current = true;
        }
      } while (pushQueuedRef.current);
    } catch (err) {
      setPendingPush(true);
      pushQueuedRef.current = false;
      const msg =
        err instanceof Error ? err.message : 'Ошибка сохранения в Supabase';
      setSyncError(msg);
      setSyncStatus('offline');
    } finally {
      isPushingRef.current = false;
    }
  }, [
    applySyncedStateFromExternal,
    notify,
    persistAllSyncedToStorage,
    setPendingPush,
  ]);

  const pullFromCloud = useCallback(
    async (seedIfEmpty: boolean) => {
      const { supabaseUrl, supabaseAnonKey } = settingsRef.current;
      if (!hasSupabaseConfig(supabaseUrl, supabaseAnonKey)) {
        isInitialPullDoneRef.current = true;
        setSyncStatus('unconfigured');
        setSyncError('');
        return;
      }

      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setSyncStatus('offline');
        setSyncError('Нет подключения к интернету');
        return;
      }

      if (isPushingRef.current || debounceTimerRef.current !== null) {
        return;
      }

      if (pendingPushRef.current) {
        await pushToCloud();
        return;
      }

      setSyncStatus('syncing');
      setSyncError('');

      try {
        const result = await fetchCloudBanks(supabaseUrl, supabaseAnonKey);

        // Защита от гонки: пока шёл запрос, пользователь успел внести локальные правки
        if (
          pendingPushRef.current ||
          isPushingRef.current ||
          debounceTimerRef.current !== null
        ) {
          if (
            pendingPushRef.current &&
            !isPushingRef.current &&
            debounceTimerRef.current === null
          ) {
            await pushToCloud();
          }
          return;
        }

        if (result.exists && result.banks !== null) {
          isInitialPullDoneRef.current = true;
          const missingOptionalWithLocalData =
            (!result.presentFields.customMerchants &&
              customMerchantsRef.current.length > 0) ||
            (!result.presentFields.nextMonthCategoriesByBank &&
              Object.keys(nextMonthCategoriesRef.current).length > 0) ||
            (!result.presentFields.pinnedCategoryIds &&
              pinnedCategoryIdsRef.current.length > 0) ||
            (!result.presentFields.nextMonthPinnedIds &&
              nextMonthPinnedIdsRef.current.length > 0);

          const nextState: SyncedAppData = {
            banks: result.banks,
            customMerchants: result.presentFields.customMerchants
              ? result.customMerchants
              : customMerchantsRef.current,
            pinnedCategoryIds: result.presentFields.pinnedCategoryIds
              ? result.pinnedCategoryIds
              : pinnedCategoryIdsRef.current,
            nextMonthCategoriesByBank: result.presentFields
              .nextMonthCategoriesByBank
              ? result.nextMonthCategoriesByBank
              : nextMonthCategoriesRef.current,
            nextMonthPinnedIds: result.presentFields.nextMonthPinnedIds
              ? result.nextMonthPinnedIds
              : nextMonthPinnedIdsRef.current,
          };

          persistAllSyncedToStorage(nextState);
          banksRef.current = nextState.banks;
          customMerchantsRef.current = nextState.customMerchants;
          pinnedCategoryIdsRef.current = nextState.pinnedCategoryIds;
          nextMonthCategoriesRef.current = nextState.nextMonthCategoriesByBank;
          nextMonthPinnedIdsRef.current = nextState.nextMonthPinnedIds;

          const shouldMigrateBack =
            result.migrated || missingOptionalWithLocalData;
          if (!shouldMigrateBack) {
            skipNextPushRef.current = true;
            setPendingPush(false, result.updatedAt, result.updatedAt, []);
          } else {
            setPendingPush(true, new Date().toISOString(), result.updatedAt, [
              'banksList',
              'merchants',
              'pins',
              'nextPins',
            ]);
          }

          setBanks(nextState.banks);
          setCustomMerchants(nextState.customMerchants);
          setPinnedCategoryIds(nextState.pinnedCategoryIds);
          setNextMonthCategoriesByBank(nextState.nextMonthCategoriesByBank);
          setNextMonthPinnedIds(nextState.nextMonthPinnedIds);
          setSyncStatus(shouldMigrateBack ? 'syncing' : 'synced');
        } else if (!result.exists && seedIfEmpty) {
          const savedAt = new Date().toISOString();
          await saveCloudBanks(
            supabaseUrl,
            supabaseAnonKey,
            banksRef.current,
            customMerchantsRef.current,
            pinnedCategoryIdsRef.current,
            nextMonthCategoriesRef.current,
            nextMonthPinnedIdsRef.current,
            savedAt
          );
          setPendingPush(false, savedAt, savedAt, []);
          isInitialPullDoneRef.current = true;
          setSyncStatus('synced');
        } else if (result.exists && result.banks === null) {
          setSyncError('Повреждённый формат данных в Supabase');
          setSyncStatus('offline');
        } else {
          isInitialPullDoneRef.current = true;
          setSyncStatus('synced');
        }
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : 'Ошибка синхронизации с Supabase';
        setSyncError(msg);
        setSyncStatus('offline');
      }
    },
    [persistAllSyncedToStorage, pushToCloud, setPendingPush]
  );

  // Локальное сохранение и применение темы оформления (без отправки в Supabase)
  useEffect(() => {
    saveThemeMode(themeMode);
    setResolvedTheme(applyTheme(themeMode));

    if (
      themeMode !== 'system' ||
      typeof window === 'undefined' ||
      typeof window.matchMedia !== 'function'
    ) {
      return;
    }

    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = () => {
      setResolvedTheme(applyTheme('system'));
    };
    mediaQuery.addEventListener('change', handleChange);
    return () => {
      mediaQuery.removeEventListener('change', handleChange);
    };
  }, [themeMode]);

  const refreshCloudScreenshots = useCallback(async () => {
    const { supabaseUrl, supabaseAnonKey } = settingsRef.current;
    if (!hasSupabaseConfig(supabaseUrl, supabaseAnonKey)) {
      setCloudScreenshotIndex(null);
      return;
    }
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return;
    }
    if (isSyncingScreenshotsRef.current) {
      return;
    }

    isSyncingScreenshotsRef.current = true;
    try {
      await syncPendingScreenshotsWithCloud(supabaseUrl, supabaseAnonKey);
      const list = await fetchCloudScreenshotsIndex(
        supabaseUrl,
        supabaseAnonKey
      );
      setCloudScreenshotIndex(list);
    } catch {
      // Тихий перехват, чтобы не нарушать основную синхронизацию категорий
    } finally {
      isSyncingScreenshotsRef.current = false;
    }
  }, []);

  useEffect(() => {
    if (!hasSupabaseConfig(settings.supabaseUrl, settings.supabaseAnonKey)) {
      setCloudScreenshotIndex(null);
      return;
    }
    if (activeTab === 'selection') {
      void refreshCloudScreenshots();
    }
  }, [
    activeTab,
    settings.supabaseUrl,
    settings.supabaseAnonKey,
    refreshCloudScreenshots,
  ]);

  const handleQuickToggleTheme = () => {
    setThemeMode(resolvedTheme === 'dark' ? 'light' : 'dark');
  };

  // Сохранение всех локальных настроек (включая ключи/модель Gemini) без лишнего pull
  useEffect(() => {
    if (!saveSettings(settings)) {
      reportStorageFailure();
    }
  }, [settings, reportStorageFailure]);

  // Первичная и повторная синхронизация только при изменении конфигурации Supabase
  useEffect(() => {
    const prev = prevSupabaseConfigRef.current;
    const isConfigChanged =
      prev !== null &&
      (prev.url !== settings.supabaseUrl ||
        prev.anonKey !== settings.supabaseAnonKey);
    prevSupabaseConfigRef.current = {
      url: settings.supabaseUrl,
      anonKey: settings.supabaseAnonKey,
    };

    if (isConfigChanged) {
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
      // Сбрасываем pending-флаг старого проекта, чтобы не перезаписать новую базу
      setPendingPush(false, null, null, []);
    }

    if (!hasSupabaseConfig(settings.supabaseUrl, settings.supabaseAnonKey)) {
      isInitialPullDoneRef.current = true;
      setSyncStatus('unconfigured');
      setSyncError('');
      return;
    }

    if (!isConfigChanged && pendingPushRef.current) {
      void pushToCloud();
      return;
    }

    isInitialPullDoneRef.current = false;
    void pullFromCloud(true);
  }, [
    settings.supabaseUrl,
    settings.supabaseAnonKey,
    pullFromCloud,
    pushToCloud,
    setPendingPush,
  ]);

  // Локальное сохранение (только изменённых ключей) + отложенная на 500 мс отправка в Supabase
  useEffect(() => {
    const prev = prevSyncedDataRef.current;
    const banksChanged = prev.banks !== banks;
    const merchantsChanged = prev.customMerchants !== customMerchants;
    const pinsChanged = prev.pinnedCategoryIds !== pinnedCategoryIds;
    const nextMonthChanged =
      prev.nextMonthCategoriesByBank !== nextMonthCategoriesByBank;
    const nextPinsChanged = prev.nextMonthPinnedIds !== nextMonthPinnedIds;

    const hasChanged =
      banksChanged ||
      merchantsChanged ||
      pinsChanged ||
      nextMonthChanged ||
      nextPinsChanged;

    if (!hasChanged) {
      return;
    }

    const curr: SyncedAppData = {
      banks,
      customMerchants,
      pinnedCategoryIds,
      nextMonthCategoriesByBank,
      nextMonthPinnedIds,
    };
    const changedScopes = detectChangedScopes(prev, curr);
    prevSyncedDataRef.current = curr;

    let writeOk = true;
    if (!skipNextPushRef.current) {
      if (banksChanged && !saveBanks(banks)) writeOk = false;
      if (merchantsChanged && !saveCustomMerchants(customMerchants))
        writeOk = false;
      if (pinsChanged && !savePinnedCategoryIds(pinnedCategoryIds))
        writeOk = false;
      if (
        nextMonthChanged &&
        !saveNextMonthCategories(nextMonthCategoriesByBank)
      )
        writeOk = false;
      if (nextPinsChanged && !saveNextMonthPinnedIds(nextMonthPinnedIds))
        writeOk = false;
      if (!writeOk) {
        reportStorageFailure();
      }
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

    pushRevisionRef.current += 1;
    const mergedScopes = Array.from(
      new Set([...dirtyScopesRef.current, ...changedScopes])
    );
    setPendingPush(true, new Date().toISOString(), undefined, mergedScopes);

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setSyncStatus('offline');
      return;
    }

    if (!isInitialPullDoneRef.current) {
      return;
    }

    setSyncStatus('syncing');
    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current);
    }

    debounceTimerRef.current = window.setTimeout(() => {
      debounceTimerRef.current = null;
      void pushToCloud();
    }, 500);
  }, [
    banks,
    customMerchants,
    pinnedCategoryIds,
    nextMonthCategoriesByBank,
    nextMonthPinnedIds,
    pushToCloud,
    reportStorageFailure,
    setPendingPush,
  ]);

  // Отслеживание состояния сети, сворачивания PWA и изменений из других вкладок
  useEffect(() => {
    const flushPendingPush = () => {
      if (
        !hasSupabaseConfig(
          settingsRef.current.supabaseUrl,
          settingsRef.current.supabaseAnonKey
        )
      ) {
        return;
      }
      if (typeof navigator !== 'undefined' && !navigator.onLine) return;
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
        void pushToCloud();
      } else if (pendingPushRef.current && !isPushingRef.current) {
        void pushToCloud();
      }
    };

    const handleOffline = () => {
      if (
        hasSupabaseConfig(
          settingsRef.current.supabaseUrl,
          settingsRef.current.supabaseAnonKey
        )
      ) {
        setSyncStatus('offline');
        setSyncError('Нет подключения к интернету');
      }
    };

    const handleOnline = () => {
      if (
        !hasSupabaseConfig(
          settingsRef.current.supabaseUrl,
          settingsRef.current.supabaseAnonKey
        )
      ) {
        return;
      }
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
        void pushToCloud();
        return;
      }
      if (pendingPushRef.current) {
        void pushToCloud();
      } else if (!isPushingRef.current) {
        void pullFromCloud(false);
      }
      if (activeTabRef.current === 'selection') {
        void refreshCloudScreenshots();
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        flushPendingPush();
        return;
      }
      if (document.visibilityState !== 'visible') return;
      if (
        !hasSupabaseConfig(
          settingsRef.current.supabaseUrl,
          settingsRef.current.supabaseAnonKey
        )
      ) {
        return;
      }
      if (typeof navigator !== 'undefined' && !navigator.onLine) return;
      if (isPushingRef.current || debounceTimerRef.current !== null) return;
      if (pendingPushRef.current) {
        void pushToCloud();
      } else {
        void pullFromCloud(false);
      }
      if (activeTabRef.current === 'selection') {
        void refreshCloudScreenshots();
      }
    };

    const handleStorageChange = (event: StorageEvent) => {
      if (!event.key) return;
      if (event.key === PENDING_SYNC_STORAGE_KEY) {
        const meta = loadPendingSyncState();
        pendingPushRef.current = meta.dirty;
        localUpdatedAtRef.current = meta.updatedAt;
        baseUpdatedAtRef.current = meta.baseUpdatedAt;
        dirtyScopesRef.current = meta.dirtyScopes;
        return;
      }
      if (!SYNCED_STORAGE_KEYS.has(event.key)) return;
      if (isPushingRef.current || debounceTimerRef.current !== null) return;

      const nextBanks = loadBanks();
      const nextMerchants = loadCustomMerchants();
      const nextMonth = loadNextMonthCategories(
        new Set(nextBanks.map((b) => b.id))
      );
      const nextPins = loadPinnedCategoryIds(collectBankCategoryIds(nextBanks));
      const nextMonthPins = loadNextMonthPinnedIds(
        collectNextMonthCategoryIds(nextMonth)
      );
      applySyncedStateFromExternal({
        banks: nextBanks,
        customMerchants: nextMerchants,
        pinnedCategoryIds: nextPins,
        nextMonthCategoriesByBank: nextMonth,
        nextMonthPinnedIds: nextMonthPins,
      });
    };

    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    window.addEventListener('pagehide', flushPendingPush);
    window.addEventListener('storage', handleStorageChange);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('pagehide', flushPendingPush);
      window.removeEventListener('storage', handleStorageChange);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
      }
    };
  }, [
    applySyncedStateFromExternal,
    pullFromCloud,
    pushToCloud,
    refreshCloudScreenshots,
  ]);

  const handleSyncBadgeClick = () => {
    if (!hasSupabaseConfig(settings.supabaseUrl, settings.supabaseAnonKey)) {
      setSettingsOpen(true);
      return;
    }
    if (activeTab === 'selection') {
      void refreshCloudScreenshots();
    }
    if (isPushingRef.current) return;
    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
      void pushToCloud();
      return;
    }
    if (pendingPushRef.current) {
      void pushToCloud();
    } else {
      void pullFromCloud(true);
    }
  };

  const selectionBanks = useMemo(
    () => getBanksForPeriod(banks, nextMonthCategoriesByBank, selectionPeriod),
    [banks, nextMonthCategoriesByBank, selectionPeriod]
  );

  const cheatsheetBanks = useMemo(
    () => getBanksForPeriod(banks, nextMonthCategoriesByBank, cheatsheetPeriod),
    [banks, nextMonthCategoriesByBank, cheatsheetPeriod]
  );

  const nextMonthCategoriesCount = useMemo(
    () =>
      Object.values(nextMonthCategoriesByBank).reduce(
        (sum, list) => sum + list.length,
        0
      ),
    [nextMonthCategoriesByBank]
  );

  const nextMonthSelectedCount = useMemo(
    () =>
      Object.values(nextMonthCategoriesByBank).reduce(
        (sum, list) => sum + list.filter((c) => c.selected).length,
        0
      ),
    [nextMonthCategoriesByBank]
  );

  const selectionSelectedCount = useMemo(
    () =>
      selectionBanks.reduce(
        (sum, bank) => sum + bank.categories.filter((c) => c.selected).length,
        0
      ),
    [selectionBanks]
  );

  const cloudScreenshotsByBank = useMemo<Record<
    string,
    CloudScreenshotMeta[]
  > | null>(() => {
    if (cloudScreenshotIndex === null) return null;
    const map: Record<string, CloudScreenshotMeta[]> = {};
    for (const meta of cloudScreenshotIndex) {
      if (meta.period !== selectionPeriod) continue;
      if (!map[meta.bankId]) {
        map[meta.bankId] = [];
      }
      map[meta.bankId].push(meta);
    }
    return map;
  }, [cloudScreenshotIndex, selectionPeriod]);

  const activePeriod: PeriodMode =
    activeTab === 'selection' ? selectionPeriod : cheatsheetPeriod;

  const updateBankCategoriesInPeriod = (
    period: PeriodMode,
    bankId: string,
    updater: (prevCategories: CategoryItem[], bank: Bank) => CategoryItem[]
  ) => {
    const bankMeta = banksRef.current.find((b) => b.id === bankId);
    if (!bankMeta) return;

    if (period === 'current') {
      setBanks((prev) =>
        prev.map((bank) =>
          bank.id === bankId
            ? { ...bank, categories: updater(bank.categories, bank) }
            : bank
        )
      );
      return;
    }

    setNextMonthCategoriesByBank((prev) => {
      const currentList = prev[bankId] ?? [];
      const nextList = updater(currentList, bankMeta);
      const nextMap: CategoriesByBank = { ...prev };
      if (nextList.length > 0) {
        nextMap[bankId] = nextList;
      } else {
        delete nextMap[bankId];
      }
      return nextMap;
    });
  };

  const handleToggleCategory = (bankId: string, categoryId: string) => {
    const targetBank = selectionBanks.find((b) => b.id === bankId);
    if (!targetBank) return;
    const target = targetBank.categories.find((c) => c.id === categoryId);
    if (!target) return;

    const nextSelected = !target.selected;
    const currentSelectedCount = targetBank.categories.filter(
      (c) => c.selected
    ).length;

    if (nextSelected && currentSelectedCount >= targetBank.limit) {
      notify(
        `У банка «${targetBank.name}» уже выбран лимит (${targetBank.limit}) — категория добавлена сверх лимита`,
        'warning'
      );
    }

    updateBankCategoriesInPeriod(selectionPeriod, bankId, (cats) =>
      cats.map((cat) =>
        cat.id === categoryId ? { ...cat, selected: nextSelected } : cat
      )
    );
  };

  const handleSaveBank = (data: {
    name: string;
    owner: Owner;
    limit: number;
    note: string;
    hasCreditCard: boolean;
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
    const currentBank = banksRef.current.find((b) => b.id === bankToDelete.id);
    const removedCurrentIds = new Set(
      (currentBank?.categories ?? []).map((c) => c.id)
    );
    const removedNextIds = new Set(
      (nextMonthCategoriesRef.current[bankToDelete.id] ?? []).map((c) => c.id)
    );

    setBanks((prev) => prev.filter((b) => b.id !== bankToDelete.id));
    setNextMonthCategoriesByBank((prev) => {
      if (!(bankToDelete.id in prev)) return prev;
      const next = { ...prev };
      delete next[bankToDelete.id];
      return next;
    });
    if (removedCurrentIds.size > 0) {
      setPinnedCategoryIds((prev) =>
        prev.filter((id) => !removedCurrentIds.has(id))
      );
    }
    if (removedNextIds.size > 0) {
      setNextMonthPinnedIds((prev) =>
        prev.filter((id) => !removedNextIds.has(id))
      );
    }

    const deletedBankId = bankToDelete.id;
    const { supabaseUrl, supabaseAnonKey } = settingsRef.current;
    void Promise.allSettled([
      deleteScreenshotsForBank(deletedBankId),
      hasSupabaseConfig(supabaseUrl, supabaseAnonKey)
        ? deleteCloudScreenshotsForBank(
            supabaseUrl,
            supabaseAnonKey,
            deletedBankId
          )
        : Promise.resolve(),
    ]).finally(() => {
      setScreenshotsVersion((v) => v + 1);
      void refreshCloudScreenshots();
    });
    notify(`Банк «${bankToDelete.name}» удалён`, 'info');
    setBankToDelete(null);
  };

  const handleSaveCategory = (data: {
    rawName: string;
    percent: number;
    tag: NormalizedTag;
    condition?: string;
    maxCashback?: number | null;
  }) => {
    const targetBank = categoryModalState.bank;
    if (!targetBank) return;

    const cleanCondition = data.condition?.trim();
    const cleanMaxCashback =
      typeof data.maxCashback === 'number' &&
      Number.isFinite(data.maxCashback) &&
      data.maxCashback > 0
        ? Math.round(data.maxCashback)
        : null;
    const targetPeriod = categoryModalState.period;

    if (categoryModalState.editingCategory) {
      const catId = categoryModalState.editingCategory.id;
      updateBankCategoriesInPeriod(targetPeriod, targetBank.id, (cats) =>
        cats.map((cat) => {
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
          if (cleanMaxCashback !== null) {
            nextCat.maxCashback = cleanMaxCashback;
          } else {
            delete nextCat.maxCashback;
          }
          return nextCat;
        })
      );
    } else {
      const newCat: CategoryItem = {
        id: createId(),
        rawName: data.rawName,
        percent: data.percent,
        tag: data.tag,
        selected: false,
        ...(cleanCondition ? { condition: cleanCondition } : {}),
        ...(cleanMaxCashback !== null ? { maxCashback: cleanMaxCashback } : {}),
      };
      updateBankCategoriesInPeriod(targetPeriod, targetBank.id, (cats) => [
        ...cats,
        newCat,
      ]);
    }
    setCategoryModalState({
      open: false,
      bank: null,
      editingCategory: null,
      period: 'current',
    });
  };

  const handleUpdateCategoryCondition = (
    bankId: string,
    categoryId: string,
    condition: string
  ) => {
    const trimmed = condition.trim();
    updateBankCategoriesInPeriod(cheatsheetPeriod, bankId, (cats) =>
      cats.map((cat) => {
        if (cat.id !== categoryId) return cat;
        const nextCat: CategoryItem = { ...cat };
        if (trimmed) {
          nextCat.condition = trimmed;
        } else {
          delete nextCat.condition;
        }
        return nextCat;
      })
    );
    notify(
      trimmed ? 'Условие категории сохранено' : 'Условие категории удалено',
      'success'
    );
  };

  const handleTogglePinCategory = (categoryId: string) => {
    const toggle = (prev: string[]) =>
      prev.includes(categoryId)
        ? prev.filter((id) => id !== categoryId)
        : [...prev, categoryId];

    if (cheatsheetPeriod === 'current') {
      setPinnedCategoryIds(toggle);
    } else {
      setNextMonthPinnedIds(toggle);
    }
  };

  const runAutoSelect = () => {
    const nextBanks = autoSelectCategories(selectionBanks);
    const chosenCount = nextBanks.reduce(
      (sum, b) => sum + b.categories.filter((c) => c.selected).length,
      0
    );

    if (selectionPeriod === 'current') {
      setBanks(nextBanks);
    } else {
      const nextMap: CategoriesByBank = {};
      for (const bank of nextBanks) {
        if (bank.categories.length > 0) {
          nextMap[bank.id] = bank.categories;
        }
      }
      setNextMonthCategoriesByBank(nextMap);
    }

    setAutoSelectOpen(false);
    notify(
      chosenCount > 0
        ? `Автоподбор завершён: выбрано категорий — ${chosenCount}`
        : 'Нет доступных категорий для автоподбора',
      chosenCount > 0 ? 'success' : 'info'
    );
  };

  const handleAutoSelectClick = () => {
    if (selectionSelectedCount === 0) {
      runAutoSelect();
      return;
    }
    setAutoSelectOpen(true);
  };

  const handleResetSelectionClick = () => {
    if (selectionSelectedCount === 0) return;
    setResetSelectionOpen(true);
  };

  const handleConfirmResetSelection = () => {
    if (selectionPeriod === 'current') {
      setBanks((prev) =>
        prev.map((bank) => ({
          ...bank,
          categories: bank.categories.map((cat) => ({
            ...cat,
            selected: false,
          })),
        }))
      );
    } else {
      setNextMonthCategoriesByBank((prev) => {
        const nextMap: CategoriesByBank = {};
        for (const [bankId, list] of Object.entries(prev)) {
          nextMap[bankId] = list.map((cat) => ({ ...cat, selected: false }));
        }
        return nextMap;
      });
    }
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

  const handleRequestDeleteCategory = (bankId: string, categoryId: string) => {
    const bank = selectionBanks.find((b) => b.id === bankId);
    if (!bank) return;
    const category = bank.categories.find((c) => c.id === categoryId);
    if (!category) return;
    setCategoryToDelete({
      bankId,
      bankName: bank.name,
      category,
      period: selectionPeriod,
    });
  };

  const handleConfirmDeleteCategory = () => {
    if (!categoryToDelete) return;
    const { bankId, bankName, category, period } = categoryToDelete;
    updateBankCategoriesInPeriod(period, bankId, (cats) =>
      cats.filter((cat) => cat.id !== category.id)
    );
    if (period === 'current') {
      setPinnedCategoryIds((prev) => prev.filter((id) => id !== category.id));
    } else {
      setNextMonthPinnedIds((prev) => prev.filter((id) => id !== category.id));
    }
    notify(
      `Категория «${category.rawName}» удалена из «${bankName}»`,
      'info'
    );
    setCategoryToDelete(null);
  };

  const handleAddRecognizedCategories = (
    bankId: string,
    recognized: RecognizedCategory[],
    period: PeriodMode
  ): number => {
    const targetList =
      period === 'current'
        ? banksRef.current.find((b) => b.id === bankId)?.categories
        : nextMonthCategoriesRef.current[bankId] ?? [];

    if (period === 'current' && !targetList) return 0;

    const existingList = targetList ?? [];
    const existingKeys = new Set(
      existingList.map(
        (c) =>
          `${normalizeCategoryName(c.rawName)}::${c.percent}::${
            isCreditCardOnlyCategoryName(c.rawName) ? 'cc' : 'std'
          }`
      )
    );
    const additions: CategoryItem[] = [];
    for (const item of recognized) {
      const key = `${normalizeCategoryName(item.rawName)}::${item.percent}::${
        isCreditCardOnlyCategoryName(item.rawName) ? 'cc' : 'std'
      }`;
      if (existingKeys.has(key)) continue;
      existingKeys.add(key);
      additions.push({
        id: createId(),
        rawName: item.rawName,
        percent: item.percent,
        tag: item.tag,
        selected: false,
        ...(item.condition ? { condition: item.condition } : {}),
        ...(typeof item.maxCashback === 'number' &&
        Number.isFinite(item.maxCashback) &&
        item.maxCashback > 0
          ? { maxCashback: Math.round(item.maxCashback) }
          : {}),
      });
    }

    if (additions.length === 0) return 0;

    updateBankCategoriesInPeriod(period, bankId, (cats) => [
      ...cats,
      ...additions,
    ]);

    return additions.length;
  };

  const handleConfirmClearMonth = () => {
    if (activePeriod === 'current') {
      setBanks((prev) =>
        prev.map((bank) => ({
          ...bank,
          categories: [],
        }))
      );
      setPinnedCategoryIds([]);
      notify(
        'Категории текущего месяца очищены, банки и следующий месяц сохранены',
        'info'
      );
    } else {
      setNextMonthCategoriesByBank({});
      setNextMonthPinnedIds([]);
      notify(
        'Категории следующего месяца очищены, текущий месяц не затронут',
        'info'
      );
    }
    const { supabaseUrl, supabaseAnonKey } = settingsRef.current;
    void Promise.allSettled([
      deleteScreenshotsForPeriod(activePeriod),
      hasSupabaseConfig(supabaseUrl, supabaseAnonKey)
        ? deleteCloudScreenshotsForPeriod(
            supabaseUrl,
            supabaseAnonKey,
            activePeriod
          )
        : Promise.resolve(),
    ]).finally(() => {
      setScreenshotsVersion((v) => v + 1);
      void refreshCloudScreenshots();
    });
    setClearMonthOpen(false);
  };

  const handleConfirmPromoteNextMonth = () => {
    setBanks((prev) =>
      prev.map((bank) => ({
        ...bank,
        categories: nextMonthCategoriesByBank[bank.id] ?? [],
      }))
    );
    setPinnedCategoryIds(nextMonthPinnedIds);
    setNextMonthCategoriesByBank({});
    setNextMonthPinnedIds([]);
    setSelectionPeriod('current');
    setCheatsheetPeriod('current');
    const { supabaseUrl, supabaseAnonKey } = settingsRef.current;
    void Promise.allSettled([
      promoteNextMonthScreenshots(),
      hasSupabaseConfig(supabaseUrl, supabaseAnonKey)
        ? promoteCloudNextMonthScreenshots(supabaseUrl, supabaseAnonKey)
        : Promise.resolve(),
    ]).finally(() => {
      setScreenshotsVersion((v) => v + 1);
      void refreshCloudScreenshots();
    });
    setPromoteNextMonthOpen(false);
    notify(
      'Категории следующего месяца перенесены в «Текущий месяц»',
      'success'
    );
  };

  const handleConfirmResetBanks = () => {
    setBanks(createDefaultBanks());
    setPinnedCategoryIds([]);
    setNextMonthCategoriesByBank({});
    setNextMonthPinnedIds([]);
    const { supabaseUrl, supabaseAnonKey } = settingsRef.current;
    void Promise.allSettled([
      clearAllScreenshots(),
      hasSupabaseConfig(supabaseUrl, supabaseAnonKey)
        ? clearAllCloudScreenshots(supabaseUrl, supabaseAnonKey)
        : Promise.resolve(),
    ]).finally(() => {
      setScreenshotsVersion((v) => v + 1);
      void refreshCloudScreenshots();
    });
    setResetBanksOpen(false);
    notify('Справочник банков восстановлен по умолчанию', 'info');
  };

  return (
    <div className="min-h-screen bg-[#F2F2F7] pb-28 text-[#1C1C1E] dark:bg-black dark:text-[#F5F5F7] md:pb-12">
      <Header
        activeTab={activeTab}
        activePeriod={activePeriod}
        onTabChange={setActiveTab}
        hasApiKey={Boolean(settings.geminiApiKey.trim())}
        syncStatus={syncStatus}
        syncError={syncError}
        resolvedTheme={resolvedTheme}
        onToggleTheme={handleQuickToggleTheme}
        onSyncBadgeClick={handleSyncBadgeClick}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenClearMonth={() => setClearMonthOpen(true)}
      />

      <main className="mx-auto max-w-7xl px-3 pt-3 sm:px-6 md:pt-6">
        {activeTab === 'selection' ? (
          <Suspense
            fallback={
              <div className="rounded-[16px] bg-white p-8 text-center text-sm text-[#636366] shadow-[0_1px_2px_rgba(0,0,0,0.03)] ring-1 ring-black/[0.04] dark:bg-[#1C1C1E] dark:text-[#AEAEB2] dark:ring-white/[0.07]">
                Загрузка раздела...
              </div>
            }
          >
            <SelectionTab
              banks={selectionBanks}
              period={selectionPeriod}
              onPeriodChange={setSelectionPeriod}
              nextMonthCategoriesCount={nextMonthCategoriesCount}
              screenshotsVersion={screenshotsVersion}
              supabaseUrl={settings.supabaseUrl}
              supabaseAnonKey={settings.supabaseAnonKey}
              cloudScreenshotsByBank={cloudScreenshotsByBank}
              onScreenshotsMutated={() => {
                void refreshCloudScreenshots();
              }}
              apiKey={settings.geminiApiKey}
              model={settings.geminiModel}
              onToggleCategory={handleToggleCategory}
              onAutoSelectClick={handleAutoSelectClick}
              onResetSelectionClick={handleResetSelectionClick}
              onPromoteNextMonthClick={() => setPromoteNextMonthOpen(true)}
              onAddCategoryClick={(bank) =>
                setCategoryModalState({
                  open: true,
                  bank,
                  editingCategory: null,
                  period: selectionPeriod,
                })
              }
              onEditCategoryClick={(bank, category) =>
                setCategoryModalState({
                  open: true,
                  bank,
                  editingCategory: category,
                  period: selectionPeriod,
                })
              }
              onDeleteCategory={handleRequestDeleteCategory}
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
              onOpenClearMonth={() => setClearMonthOpen(true)}
              onOpenSettings={() => setSettingsOpen(true)}
              onNotify={notify}
            />
          </Suspense>
        ) : (
          <CheatsheetTab
            banks={cheatsheetBanks}
            period={cheatsheetPeriod}
            onPeriodChange={setCheatsheetPeriod}
            nextMonthSelectedCount={nextMonthSelectedCount}
            pinnedCategoryIds={
              cheatsheetPeriod === 'current'
                ? pinnedCategoryIds
                : nextMonthPinnedIds
            }
            onTogglePinCategory={handleTogglePinCategory}
            apiKey={settings.geminiApiKey}
            model={settings.geminiModel}
            customMerchants={customMerchants}
            onGoToSelection={() => {
              setSelectionPeriod(cheatsheetPeriod);
              setActiveTab('selection');
            }}
            onPromoteNextMonthClick={() => setPromoteNextMonthOpen(true)}
            onUpdateCategoryCondition={handleUpdateCategoryCondition}
            onAddCustomMerchant={handleAddCustomMerchant}
            onUpdateCustomMerchant={handleUpdateCustomMerchant}
            onDeleteCustomMerchant={handleDeleteCustomMerchant}
            onOpenSettings={() => setSettingsOpen(true)}
            onOpenClearMonth={() => setClearMonthOpen(true)}
            onNotify={notify}
          />
        )}
      </main>

      <SettingsModal
        isOpen={settingsOpen}
        settings={settings}
        banks={banks}
        themeMode={themeMode}
        onChangeThemeMode={setThemeMode}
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
        disableEscape={
          bankModalState.open || Boolean(bankToDelete) || resetBanksOpen
        }
        onClose={() => setSettingsOpen(false)}
      />

      <BankFormModal
        isOpen={bankModalState.open}
        editingBank={bankModalState.editingBank}
        defaultOwner={bankModalState.defaultOwner}
        onSave={handleSaveBank}
        onClose={() =>
          setBankModalState((prev) => ({
            ...prev,
            open: false,
            editingBank: null,
          }))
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
          setCategoryModalState({
            open: false,
            bank: null,
            editingCategory: null,
            period: 'current',
          })
        }
      />

      <ConfirmModal
        isOpen={clearMonthOpen}
        title={
          activePeriod === 'next'
            ? 'Очистить категории следующего месяца?'
            : 'Очистить категории текущего месяца?'
        }
        description={
          activePeriod === 'next'
            ? 'Будут удалены все категории и закрепления только из «Следующего месяца». Текущая шпаргалка, список банков и их заметки полностью сохранятся.'
            : 'Все распознанные, добавленные и выбранные категории текущего месяца во всех банках будут удалены. Список банков, их заметки и подготовка следующего месяца сохранятся.'
        }
        confirmLabel={
          activePeriod === 'next'
            ? 'Очистить следующий месяц'
            : 'Очистить текущий месяц'
        }
        variant="danger"
        onConfirm={handleConfirmClearMonth}
        onCancel={() => setClearMonthOpen(false)}
      />

      <ConfirmModal
        isOpen={promoteNextMonthOpen}
        title="Сделать следующий месяц текущим?"
        description="Все категории и закрепления из «Следующего месяца» заменят «Текущий месяц», а список «Следующего месяца» будет очищен. Список банков, лимиты и заметки останутся без изменений."
        confirmLabel="Перенести в текущий"
        variant="warning"
        onConfirm={handleConfirmPromoteNextMonth}
        onCancel={() => setPromoteNextMonthOpen(false)}
      />

      <ConfirmModal
        isOpen={autoSelectOpen}
        title="Запустить автоподбор?"
        description={`Текущий выбор (${selectionSelectedCount} шт.) за ${
          selectionPeriod === 'next' ? 'Следующий' : 'Текущий'
        } месяц будет перезаписан`}
        confirmLabel="Перезаписать"
        cancelLabel="Отмена"
        variant="warning"
        onConfirm={runAutoSelect}
        onCancel={() => setAutoSelectOpen(false)}
      />

      <ConfirmModal
        isOpen={resetSelectionOpen}
        title="Сбросить выбор?"
        description={`Будут сняты галочки со всех выбранных категорий (${selectionSelectedCount} шт.) за ${
          selectionPeriod === 'next' ? 'Следующий' : 'Текущий'
        } месяц`}
        confirmLabel="Сбросить"
        cancelLabel="Отмена"
        variant="danger"
        onConfirm={handleConfirmResetSelection}
        onCancel={() => setResetSelectionOpen(false)}
      />

      <ConfirmModal
        isOpen={Boolean(bankToDelete)}
        title={`Удалить банк «${bankToDelete?.name ?? ''}»?`}
        description="Банк и все его категории (в текущем и следующем месяце) будут удалены из списка."
        confirmLabel="Удалить"
        variant="danger"
        onConfirm={handleConfirmDeleteBank}
        onCancel={() => setBankToDelete(null)}
      />

      <ConfirmModal
        isOpen={Boolean(categoryToDelete)}
        title={`Удалить категорию «${categoryToDelete?.category.rawName ?? ''}»?`}
        description={
          categoryToDelete
            ? `Категория ${formatPercent(categoryToDelete.category.percent)}% будет удалена из банка «${categoryToDelete.bankName}» (${
                categoryToDelete.period === 'next'
                  ? 'Следующий месяц'
                  : 'Текущий месяц'
              }).`
            : ''
        }
        confirmLabel="Удалить"
        variant="danger"
        onConfirm={handleConfirmDeleteCategory}
        onCancel={() => setCategoryToDelete(null)}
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
        <div className="pointer-events-none fixed bottom-[calc(5.25rem+env(safe-area-inset-bottom))] left-1/2 z-50 w-max max-w-[calc(100vw-2rem)] -translate-x-1/2 md:bottom-5">
          <div
            className={`ios-glass rounded-full px-4 py-2.5 text-sm font-medium shadow-lg ring-1 ${
              toast.tone === 'success'
                ? 'bg-[#1F8A3A]/92 text-white ring-[#34C759]/40 dark:bg-[#1C3824]/92 dark:text-[#30D158] dark:ring-[#30D158]/35'
                : toast.tone === 'warning'
                  ? 'bg-[#B25E09]/92 text-white ring-[#FF9500]/40 dark:bg-[#3A270C]/92 dark:text-[#FFD60A] dark:ring-[#FF9F0A]/35'
                  : 'bg-[#1C1C1E]/92 text-white ring-white/15 dark:bg-[#2C2C2E]/95 dark:text-[#F5F5F7] dark:ring-white/15'
            }`}
          >
            {toast.message}
          </div>
        </div>
      )}

      <BottomTabBar activeTab={activeTab} onTabChange={setActiveTab} />
    </div>
  );
}

export default App;
