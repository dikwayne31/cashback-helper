import { DragEvent, memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Check,
  CreditCard,
  ImagePlus,
  Images,
  Info,
  Loader2,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  Upload,
  X,
  ZoomIn,
} from 'lucide-react';
import { Bank, CategoryItem, PeriodMode, TAG_EMOJI } from '../types';
import { formatSelectionLimitBadge } from '../utils/cashbackLimit';
import { OverlapInfo, formatPercent } from '../utils/overlap';
import { compressImageToJpegBlob } from '../utils/imageCompression';
import {
  CloudScreenshotMeta,
  SavedScreenshotRecord,
  addPendingCloudDeletes,
  buildScreenshotRowId,
  deleteSavedScreenshot,
  deleteScreenshotsForBank,
  getScreenshotsForBank,
  markScreenshotSynced,
  pruneDeletedSyncedScreenshots,
  saveRecognizedScreenshots,
  upsertSyncedScreenshots,
} from '../utils/screenshotStorage';
import {
  deleteCloudScreenshotRowIds,
  fetchCloudScreenshotsByRowIds,
  uploadCloudScreenshot,
} from '../services/screenshotCloudSync';
import { hasSupabaseConfig } from '../services/supabaseSync';
import {
  RecognizedCategory,
  recognizeCashbackScreenshots,
} from '../services/gemini';
import {
  ScreenshotViewerModal,
  ViewerScreenshotItem,
} from './ScreenshotViewerModal';

interface BankCardProps {
  bank: Bank;
  overlapByCategoryId: Map<string, OverlapInfo | null>;
  period: PeriodMode;
  screenshotsVersion?: number;
  supabaseUrl?: string;
  supabaseAnonKey?: string;
  cloudScreenshots?: CloudScreenshotMeta[] | null;
  onScreenshotsMutated?: () => void;
  apiKey: string;
  model: string;
  onToggleCategory: (bankId: string, categoryId: string) => void;
  onAddCategoryClick: (bank: Bank) => void;
  onEditCategoryClick: (bank: Bank, category: CategoryItem) => void;
  onDeleteCategory: (bankId: string, categoryId: string) => void;
  onAddRecognizedCategories: (
    bankId: string,
    items: RecognizedCategory[],
    period: PeriodMode
  ) => number;
  onEditBankClick: (bank: Bank) => void;
  onDeleteBankClick: (bank: Bank) => void;
  onOpenSettings: () => void;
  onNotify: (message: string, tone?: 'info' | 'warning' | 'success') => void;
}

interface PendingScreenshot {
  id: string;
  file: File;
  previewUrl: string;
}

interface SavedScreenshotView {
  id: string;
  rowId: string;
  fileName: string;
  createdAt: number;
  previewUrl: string;
  synced: boolean;
}

const MAX_SCREENSHOTS = 5;

interface CategoryNameWithTagProps {
  rawName: string;
  tag: CategoryItem['tag'];
  selected: boolean;
  isCovered: boolean;
}

const CategoryNameWithTag = memo(function CategoryNameWithTag({
  rawName,
  tag,
  selected,
  isCovered,
}: CategoryNameWithTagProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const nameRef = useRef<HTMLSpanElement | null>(null);
  const badgeRef = useRef<HTMLSpanElement | null>(null);
  const fullBadgeWidthRef = useRef<number | null>(null);
  const [compactTag, setCompactTag] = useState(false);

  useLayoutEffect(() => {
    fullBadgeWidthRef.current = null;
    setCompactTag(false);
  }, [tag]);

  useLayoutEffect(() => {
    const container = containerRef.current;
    const nameEl = nameRef.current;
    const badgeEl = badgeRef.current;
    if (!container || !nameEl || !badgeEl) return;

    const measure = () => {
      if (!compactTag) {
        fullBadgeWidthRef.current = Math.ceil(
          badgeEl.getBoundingClientRect().width
        );
      }
      const fullBadgeWidth = fullBadgeWidthRef.current;
      if (fullBadgeWidth === null) return;

      const containerWidth = container.clientWidth;
      if (containerWidth <= 0) return;

      const style = window.getComputedStyle(container);
      const gap = Number.parseFloat(style.columnGap) || 6;
      const nameNaturalWidth = nameEl.scrollWidth;
      const needsCompact =
        nameNaturalWidth + gap + fullBadgeWidth > containerWidth;

      setCompactTag((prev) => (prev === needsCompact ? prev : needsCompact));
    };

    measure();

    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(container);
    return () => observer.disconnect();
  }, [rawName, tag, compactTag]);

  const nameClasses = selected
    ? 'text-[#144D22] dark:text-[#D1FAE5]'
    : isCovered
      ? 'text-[#8E8E93]'
      : 'text-[#1C1C1E] dark:text-[#F5F5F7]';

  const badgeClasses = selected
    ? 'bg-[#34C759]/16 text-[#248A3D] dark:bg-[#30D158]/20 dark:text-[#6EE79D]'
    : isCovered
      ? 'bg-black/[0.04] text-[#8E8E93] dark:bg-white/[0.06]'
      : 'bg-black/[0.05] text-[#6C6C70] dark:bg-white/[0.09] dark:text-[#AEAEB2]';

  return (
    <div
      ref={containerRef}
      className="flex min-w-0 flex-1 flex-nowrap items-center gap-1.5"
    >
      <span
        ref={nameRef}
        title={rawName}
        className={`min-w-0 truncate text-sm font-medium leading-snug ${nameClasses}`}
      >
        {rawName}
      </span>
      <span
        ref={badgeRef}
        title={tag}
        aria-label={tag}
        className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-md py-0.5 text-[11px] font-medium ${
          compactTag ? 'px-1' : 'gap-0.5 px-1.5'
        } ${badgeClasses}`}
      >
        <span aria-hidden="true">{TAG_EMOJI[tag]}</span>
        {!compactTag && <span>{tag}</span>}
      </span>
    </div>
  );
});

export const BankCard = memo(function BankCard({
  bank,
  overlapByCategoryId,
  period,
  screenshotsVersion = 0,
  supabaseUrl = '',
  supabaseAnonKey = '',
  cloudScreenshots = null,
  onScreenshotsMutated,
  apiKey,
  model,
  onToggleCategory,
  onAddCategoryClick,
  onEditCategoryClick,
  onDeleteCategory,
  onAddRecognizedCategories,
  onEditBankClick,
  onDeleteBankClick,
  onOpenSettings,
  onNotify,
}: BankCardProps) {
  const [uploadOpen, setUploadOpen] = useState(bank.categories.length === 0);
  const prevCatCountRef = useRef(bank.categories.length);
  const [isDragOver, setIsDragOver] = useState(false);

  useEffect(() => {
    if (prevCatCountRef.current > 0 && bank.categories.length === 0) {
      setUploadOpen(true);
    }
    prevCatCountRef.current = bank.categories.length;
  }, [bank.categories.length]);
  const [screenshots, setScreenshots] = useState<PendingScreenshot[]>([]);
  const [savedScreenshots, setSavedScreenshots] = useState<SavedScreenshotView[]>(
    []
  );
  const [isLoadingCloudShots, setIsLoadingCloudShots] = useState(false);
  const [cloudShotsError, setCloudShotsError] = useState('');
  const [cloudRetryTick, setCloudRetryTick] = useState(0);
  const [viewerState, setViewerState] = useState<{
    mode: 'saved' | 'pending';
    index: number;
  } | null>(null);
  const [isRecognizing, setIsRecognizing] = useState(false);
  const [error, setError] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const screenshotsRef = useRef<PendingScreenshot[]>([]);
  screenshotsRef.current = screenshots;
  const savedUrlsRef = useRef<Map<string, string>>(new Map());
  const isMountedRef = useRef(true);

  const syncSavedScreenshots = useCallback((records: SavedScreenshotRecord[]) => {
    const urlMap = savedUrlsRef.current;
    const nextIds = new Set(records.map((rec) => rec.id));

    for (const [id, url] of urlMap.entries()) {
      if (!nextIds.has(id)) {
        URL.revokeObjectURL(url);
        urlMap.delete(id);
      }
    }

    const views: SavedScreenshotView[] = records.map((rec) => {
      let url = urlMap.get(rec.id);
      if (!url) {
        url = URL.createObjectURL(rec.blob);
        urlMap.set(rec.id, url);
      }
      return {
        id: rec.id,
        rowId: buildScreenshotRowId(rec),
        fileName: rec.fileName,
        createdAt: rec.createdAt,
        previewUrl: url,
        synced: rec.synced === true,
      };
    });

    setSavedScreenshots(views);
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    const urlMap = savedUrlsRef.current;
    return () => {
      isMountedRef.current = false;
      abortControllerRef.current?.abort();
      for (const item of screenshotsRef.current) {
        URL.revokeObjectURL(item.previewUrl);
      }
      for (const url of urlMap.values()) {
        URL.revokeObjectURL(url);
      }
      urlMap.clear();
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    void getScreenshotsForBank(bank.id, period).then((records) => {
      if (cancelled || !isMountedRef.current) return;
      syncSavedScreenshots(records);
    });
    return () => {
      cancelled = true;
    };
  }, [bank.id, period, screenshotsVersion, syncSavedScreenshots]);

  // Синхронизация удалений с облаком (локальные ещё не отправленные не затрагиваются)
  useEffect(() => {
    if (cloudScreenshots === null) return;
    let cancelled = false;
    const validIds = new Set(cloudScreenshots.map((item) => item.id));
    void pruneDeletedSyncedScreenshots(bank.id, period, validIds).then(
      (remaining) => {
        if (cancelled || !isMountedRef.current) return;
        syncSavedScreenshots(remaining);
      }
    );
    return () => {
      cancelled = true;
    };
  }, [bank.id, period, cloudScreenshots, syncSavedScreenshots]);

  // Ленивая дозагрузка скриншотов из облака при раскрытии панели «Скриншоты»
  useEffect(() => {
    if (!uploadOpen) {
      setCloudShotsError('');
      return;
    }
    if (
      !cloudScreenshots ||
      cloudScreenshots.length === 0 ||
      !hasSupabaseConfig(supabaseUrl, supabaseAnonKey)
    ) {
      return;
    }
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return;
    }

    let cancelled = false;
    void (async () => {
      try {
        const localRecords = await getScreenshotsForBank(bank.id, period);
        if (cancelled || !isMountedRef.current) return;

        const localIds = new Set(localRecords.map((rec) => rec.id));
        const missingRowIds = cloudScreenshots
          .filter((meta) => !localIds.has(meta.id))
          .map((meta) => meta.rowId);

        if (missingRowIds.length === 0) {
          setCloudShotsError('');
          return;
        }

        setIsLoadingCloudShots(true);
        setCloudShotsError('');

        const downloaded = await fetchCloudScreenshotsByRowIds(
          supabaseUrl,
          supabaseAnonKey,
          missingRowIds
        );
        if (cancelled || !isMountedRef.current) return;

        if (downloaded.length > 0) {
          await upsertSyncedScreenshots(downloaded);
          const refreshed = await getScreenshotsForBank(bank.id, period);
          if (cancelled || !isMountedRef.current) return;
          syncSavedScreenshots(refreshed);
        }
      } catch {
        if (cancelled || !isMountedRef.current) return;
        setCloudShotsError('Не удалось загрузить скриншоты из облака.');
      } finally {
        if (!cancelled && isMountedRef.current) {
          setIsLoadingCloudShots(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [
    uploadOpen,
    bank.id,
    period,
    cloudScreenshots,
    supabaseUrl,
    supabaseAnonKey,
    cloudRetryTick,
    syncSavedScreenshots,
  ]);

  const selectedCount = useMemo(
    () => bank.categories.filter((c) => c.selected).length,
    [bank.categories]
  );

  const isOverLimit = selectedCount > bank.limit;
  const isAtLimit = selectedCount === bank.limit;

  const sortedCategories = useMemo(() => {
    return [...bank.categories].sort((a, b) => {
      if (b.percent !== a.percent) return b.percent - a.percent;
      return a.rawName.localeCompare(b.rawName, 'ru');
    });
  }, [bank.categories]);

  const appendFiles = (fileList: FileList | File[]) => {
    const incoming = Array.from(fileList).filter((f) =>
      f.type.startsWith('image/')
    );
    if (incoming.length === 0) {
      setError('Пожалуйста, выбирайте файлы изображений (PNG, JPG, WebP).');
      return;
    }

    setError('');
    const slotsLeft = MAX_SCREENSHOTS - screenshotsRef.current.length;
    if (slotsLeft <= 0) {
      onNotify(`Максимум ${MAX_SCREENSHOTS} скриншотов за один запрос`, 'warning');
      return;
    }

    const accepted = incoming.slice(0, slotsLeft);
    if (incoming.length > slotsLeft) {
      onNotify(
        `Добавлено ${accepted.length} из ${incoming.length} (лимит ${MAX_SCREENSHOTS})`,
        'warning'
      );
    }

    const mapped: PendingScreenshot[] = accepted.map((file) => ({
      id: `${file.name}-${file.size}-${Math.random().toString(36).slice(2, 8)}`,
      file,
      previewUrl: URL.createObjectURL(file),
    }));
    setScreenshots((prev) => [...prev, ...mapped]);
    setUploadOpen(true);
  };

  const removeScreenshot = (id: string) => {
    const target = screenshotsRef.current.find((item) => item.id === id);
    if (target) {
      URL.revokeObjectURL(target.previewUrl);
    }
    setScreenshots((prev) => prev.filter((item) => item.id !== id));
  };

  const clearScreenshots = () => {
    const current = screenshotsRef.current;
    for (const item of current) {
      URL.revokeObjectURL(item.previewUrl);
    }
    setScreenshots([]);
  };

  const isCloudConfigured = hasSupabaseConfig(supabaseUrl, supabaseAnonKey);

  const handleDeleteSavedScreenshot = async (id: string) => {
    const localShot = savedScreenshots.find((item) => item.id === id);
    const cloudShot = cloudScreenshots?.find((item) => item.id === id);
    const rowId = localShot?.rowId ?? cloudShot?.rowId;

    await deleteSavedScreenshot(id);
    if (!isMountedRef.current) return;
    const url = savedUrlsRef.current.get(id);
    if (url) {
      URL.revokeObjectURL(url);
      savedUrlsRef.current.delete(id);
    }
    setSavedScreenshots((prev) => prev.filter((item) => item.id !== id));
    onNotify('Скриншот удалён', 'info');

    if (rowId && isCloudConfigured) {
      try {
        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          throw new Error('offline');
        }
        await deleteCloudScreenshotRowIds(supabaseUrl, supabaseAnonKey, [rowId]);
      } catch {
        await addPendingCloudDeletes([rowId]);
      }
      onScreenshotsMutated?.();
    }
  };

  const handleClearSavedScreenshots = async () => {
    const rowIds = Array.from(
      new Set([
        ...savedScreenshots.map((item) => item.rowId),
        ...(cloudScreenshots ?? []).map((item) => item.rowId),
      ])
    );

    await deleteScreenshotsForBank(bank.id, period);
    if (!isMountedRef.current) return;
    for (const url of savedUrlsRef.current.values()) {
      URL.revokeObjectURL(url);
    }
    savedUrlsRef.current.clear();
    setSavedScreenshots([]);
    onNotify('Сохранённые скриншоты удалены', 'info');

    if (rowIds.length > 0 && isCloudConfigured) {
      try {
        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          throw new Error('offline');
        }
        await deleteCloudScreenshotRowIds(supabaseUrl, supabaseAnonKey, rowIds);
      } catch {
        await addPendingCloudDeletes(rowIds);
      }
      onScreenshotsMutated?.();
    }
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDragOver) setIsDragOver(true);
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.currentTarget.contains(e.relatedTarget as Node | null)) {
      return;
    }
    setIsDragOver(false);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      appendFiles(e.dataTransfer.files);
    }
  };

  const handleCancelRecognize = () => {
    abortControllerRef.current?.abort();
  };

  const handleRecognize = async () => {
    if (screenshots.length === 0) return;
    const submittedScreenshots = [...screenshots];
    const targetPeriod = period;
    const controller = new AbortController();
    abortControllerRef.current = controller;
    setIsRecognizing(true);
    setError('');
    try {
      const recognized = await recognizeCashbackScreenshots({
        files: submittedScreenshots.map((s) => s.file),
        apiKey,
        model,
        hasCreditCard: Boolean(bank.hasCreditCard),
        signal: controller.signal,
      });

      if (recognized.length === 0) {
        setError('ИИ не нашёл категорий кэшбэка на этих скриншотах.');
        return;
      }

      const addedCount = onAddRecognizedCategories(
        bank.id,
        recognized,
        targetPeriod
      );

      try {
        const itemsToSave: Array<{ blob: Blob; fileName: string }> = [];
        for (const shot of submittedScreenshots) {
          try {
            const compressedBlob = await compressImageToJpegBlob(
              shot.file,
              1400,
              0.78
            );
            itemsToSave.push({
              blob: compressedBlob,
              fileName: shot.file.name,
            });
          } catch {
            itemsToSave.push({
              blob: shot.file,
              fileName: shot.file.name,
            });
          }
        }
        const { records: updatedRecords, added, evicted } =
          await saveRecognizedScreenshots(bank.id, targetPeriod, itemsToSave);
        if (isMountedRef.current) {
          syncSavedScreenshots(updatedRecords);
        }

        // Фоновая отправка в облако без блокировки добавления категорий
        if (
          isCloudConfigured &&
          (typeof navigator === 'undefined' || navigator.onLine) &&
          (added.length > 0 || evicted.length > 0)
        ) {
          void (async () => {
            try {
              for (const rec of added) {
                await uploadCloudScreenshot(supabaseUrl, supabaseAnonKey, rec);
                await markScreenshotSynced(rec.id);
              }
              if (evicted.length > 0) {
                const evictedRowIds = evicted.map((rec) =>
                  buildScreenshotRowId(rec)
                );
                try {
                  await deleteCloudScreenshotRowIds(
                    supabaseUrl,
                    supabaseAnonKey,
                    evictedRowIds
                  );
                } catch {
                  await addPendingCloudDeletes(evictedRowIds);
                }
              }
              if (isMountedRef.current) {
                const refreshed = await getScreenshotsForBank(
                  bank.id,
                  targetPeriod
                );
                if (isMountedRef.current) {
                  syncSavedScreenshots(refreshed);
                }
              }
              onScreenshotsMutated?.();
            } catch {
              // Остаются с synced: false и отправятся при следующей синхронизации
            }
          })();
        }
      } catch {
        // Не ломаем добавление категорий при ошибке локального хранилища
      }

      if (isMountedRef.current) {
        clearScreenshots();
        setUploadOpen(false);
      }
      onNotify(
        addedCount > 0
          ? `${bank.name}: добавлено категорий — ${addedCount}`
          : `${bank.name}: все найденные категории уже есть в списке`,
        'success'
      );
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        onNotify('Распознавание отменено', 'info');
        return;
      }
      const message =
        err instanceof Error ? err.message : 'Не удалось распознать скриншоты.';
      setError(message);
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
      setIsRecognizing(false);
    }
  };

  const effectiveSavedCount = useMemo(() => {
    const cloudIds = new Set((cloudScreenshots ?? []).map((item) => item.id));
    const merged = new Set<string>(cloudIds);
    for (const shot of savedScreenshots) {
      if (cloudScreenshots !== null && shot.synced && !cloudIds.has(shot.id)) {
        continue;
      }
      merged.add(shot.id);
    }
    return merged.size;
  }, [savedScreenshots, cloudScreenshots]);

  const hasUnsyncedSavedShots = useMemo(
    () =>
      isCloudConfigured && savedScreenshots.some((shot) => !shot.synced),
    [isCloudConfigured, savedScreenshots]
  );

  const screenshotsButtonLabel =
    effectiveSavedCount > 0 && screenshots.length > 0
      ? `Скриншоты (${effectiveSavedCount}+${screenshots.length})`
      : screenshots.length > 0
        ? `Скриншоты (${screenshots.length})`
        : effectiveSavedCount > 0
          ? `Скриншоты (${effectiveSavedCount})`
          : 'Скриншоты';

  const viewerItems: ViewerScreenshotItem[] = useMemo(() => {
    if (!viewerState) return [];
    if (viewerState.mode === 'saved') {
      return savedScreenshots.map((shot) => ({
        id: shot.id,
        previewUrl: shot.previewUrl,
        fileName: shot.fileName,
        createdAt: shot.createdAt,
      }));
    }
    return screenshots.map((shot) => ({
      id: shot.id,
      previewUrl: shot.previewUrl,
      fileName: shot.file.name,
    }));
  }, [viewerState, savedScreenshots, screenshots]);

  const counterBadgeClasses = isOverLimit
    ? 'bg-[#FF9500]/15 text-[#9C5700] dark:bg-[#FF9F0A]/20 dark:text-[#FFD60A]'
    : isAtLimit
      ? 'bg-[#34C759]/15 text-[#248A3D] dark:bg-[#30D158]/20 dark:text-[#30D158]'
      : 'bg-black/[0.06] text-[#6C6C70] dark:bg-white/[0.1] dark:text-[#AEAEB2]';

  return (
    <article
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={`flex flex-col rounded-[16px] bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition dark:bg-[#1C1C1E] ${
        isDragOver
          ? 'ring-2 ring-[#007AFF] dark:ring-[#0A84FF]'
          : 'ring-1 ring-black/[0.04] dark:ring-white/[0.07]'
      }`}
    >
      {/* Шапка карточки */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="truncate text-base font-bold text-[#1C1C1E] dark:text-[#F5F5F7]">
              {bank.name}
            </h3>
            <span
              className={`rounded-lg px-2 py-0.5 text-xs font-semibold tabular-nums ${counterBadgeClasses}`}
              title={`Выбрано ${selectedCount} из ${bank.limit}`}
            >
              {selectedCount} / {bank.limit}
            </span>
            {bank.hasCreditCard && (
              <span
                className="inline-flex items-center gap-1 rounded-lg bg-[#AF52DE]/12 px-2 py-0.5 text-xs font-medium text-[#7D2CA3] dark:bg-[#BF5AF2]/18 dark:text-[#DA8FFF]"
                title="Учитываются категории только для кредитной карты"
              >
                <CreditCard className="h-3 w-3 shrink-0" />
                <span>Кредитка</span>
              </span>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={() => onEditBankClick(bank)}
            className="rounded-lg p-1.5 text-[#8E8E93] transition hover:bg-black/[0.05] hover:text-[#1C1C1E] dark:hover:bg-white/[0.08] dark:hover:text-white"
            title="Редактировать банк"
            aria-label={`Редактировать ${bank.name}`}
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onDeleteBankClick(bank)}
            className="rounded-lg p-1.5 text-[#8E8E93] transition hover:bg-[#FF3B30]/10 hover:text-[#FF3B30] dark:hover:bg-[#FF453A]/15 dark:hover:text-[#FF453A]"
            title="Удалить банк"
            aria-label={`Удалить ${bank.name}`}
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Мягкое предупреждение о превышении лимита */}
      {isOverLimit && (
        <div className="mt-2.5 flex items-center gap-1.5 rounded-[11px] bg-[#FF9500]/12 px-2.5 py-1.5 text-xs font-medium text-[#9C5700] dark:bg-[#FF9F0A]/16 dark:text-[#FFD60A]">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[#FF9500] dark:text-[#FF9F0A]" />
          <span>Превышен лимит банка (бонусные категории?)</span>
        </div>
      )}

      {/* Постоянная заметка банка */}
      {bank.note && (
        <div className="mt-2.5 flex items-start gap-2 rounded-[11px] bg-[#30B0C7]/12 px-2.5 py-2 text-xs leading-relaxed text-[#0B6E82] dark:bg-[#40C8E0]/14 dark:text-[#8CE6F7]">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0B6E82] dark:text-[#64D2FF]" />
          <span>{bank.note}</span>
        </div>
      )}

      {/* Панель действий карточки */}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setUploadOpen((prev) => !prev)}
          className={`inline-flex items-center gap-1.5 rounded-[10px] px-2.5 py-1.5 text-xs font-semibold transition active:scale-[0.98] ${
            uploadOpen
              ? 'bg-[#007AFF]/14 text-[#007AFF] dark:bg-[#0A84FF]/20 dark:text-[#64D2FF]'
              : 'bg-[#767680]/[0.1] text-[#1C1C1E] hover:bg-[#767680]/[0.16] dark:bg-[#2C2C2E] dark:text-[#F5F5F7] dark:hover:bg-[#3A3A3C]'
          }`}
        >
          {effectiveSavedCount > 0 ? (
            <Images className="h-3.5 w-3.5" />
          ) : (
            <ImagePlus className="h-3.5 w-3.5" />
          )}
          <span>{screenshotsButtonLabel}</span>
        </button>

        <button
          type="button"
          onClick={() => onAddCategoryClick(bank)}
          className="inline-flex items-center gap-1 rounded-[10px] bg-[#767680]/[0.1] px-2.5 py-1.5 text-xs font-semibold text-[#007AFF] transition hover:bg-[#767680]/[0.16] active:scale-[0.98] dark:bg-[#2C2C2E] dark:text-[#0A84FF] dark:hover:bg-[#3A3A3C]"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Категория</span>
        </button>
      </div>

      {/* Зона загрузки и просмотра скриншотов */}
      {uploadOpen && (
        <div className="mt-3 space-y-3 rounded-[12px] border border-dashed border-black/15 bg-[#F2F2F7]/80 p-3 dark:border-white/15 dark:bg-[#2C2C2E]/50">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(e) => {
              if (e.target.files) {
                appendFiles(e.target.files);
              }
              e.target.value = '';
            }}
          />

          {(savedScreenshots.length > 0 ||
            isLoadingCloudShots ||
            Boolean(cloudShotsError)) && (
            <div className="border-b border-black/[0.07] pb-3 dark:border-white/[0.08]">
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#1C1C1E] dark:text-[#F5F5F7]">
                  Распознанные скриншоты ({effectiveSavedCount || savedScreenshots.length})
                </span>
                {effectiveSavedCount > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      void handleClearSavedScreenshots();
                    }}
                    className="text-[11px] font-medium text-[#8E8E93] transition hover:text-[#FF3B30] dark:hover:text-[#FF453A]"
                  >
                    Удалить все
                  </button>
                )}
              </div>

              {savedScreenshots.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {savedScreenshots.map((shot, idx) => (
                    <div
                      key={shot.id}
                      className="group relative h-24 w-14 overflow-hidden rounded-[10px] bg-white ring-1 ring-black/10 transition hover:ring-[#007AFF] dark:bg-[#1C1C1E] dark:ring-white/15 dark:hover:ring-[#0A84FF]"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setViewerState({ mode: 'saved', index: idx })
                        }
                        className="block h-full w-full cursor-zoom-in"
                        title="Открыть для просмотра и сверки"
                        aria-label={`Открыть скриншот ${idx + 1}`}
                      >
                        <img
                          src={shot.previewUrl}
                          alt={shot.fileName}
                          className="h-full w-full object-cover object-top"
                        />
                      </button>
                      <span className="pointer-events-none absolute bottom-0.5 right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-black/60 text-white">
                        <ZoomIn className="h-2.5 w-2.5" />
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          void handleDeleteSavedScreenshot(shot.id);
                        }}
                        className="absolute right-0.5 top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-black/70 text-white transition hover:bg-[#FF3B30]"
                        title="Удалить скриншот"
                        aria-label="Удалить скриншот"
                      >
                        <X className="h-2.5 w-2.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {isLoadingCloudShots && (
                <div className="mt-2 flex items-center gap-1.5 text-[11px] text-[#6C6C70] dark:text-[#AEAEB2]">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[#007AFF] dark:text-[#0A84FF]" />
                  <span>Загружаем скриншоты из облака...</span>
                </div>
              )}

              {cloudShotsError && (
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-[10px] bg-[#FF3B30]/10 px-2.5 py-1.5 text-[11px] text-[#C8231A] dark:bg-[#FF453A]/16 dark:text-[#FF6961]">
                  <span>{cloudShotsError}</span>
                  <button
                    type="button"
                    onClick={() => setCloudRetryTick((t) => t + 1)}
                    className="font-semibold underline hover:opacity-80"
                  >
                    Повторить
                  </button>
                </div>
              )}

              {savedScreenshots.length > 0 && (
                <p className="mt-1.5 text-[11px] text-[#8E8E93]">
                  {isCloudConfigured
                    ? hasUnsyncedSavedShots
                      ? 'Нажмите для просмотра и сверки · ожидают отправки в облако'
                      : 'Нажмите для просмотра и сверки · синхронизируются между устройствами'
                    : 'Нажмите для просмотра и сверки · хранятся на этом устройстве'}
                </p>
              )}
            </div>
          )}

          <div
            onClick={() => fileInputRef.current?.click()}
            className={`flex cursor-pointer flex-col items-center justify-center rounded-[10px] px-2 text-center transition hover:bg-white/75 dark:hover:bg-white/[0.05] ${
              effectiveSavedCount > 0 ? 'py-2' : 'py-2.5'
            }`}
          >
            <Upload
              className={`mb-1 text-[#007AFF] dark:text-[#0A84FF] ${
                effectiveSavedCount > 0 ? 'h-4 w-4' : 'h-5 w-5'
              }`}
            />
            <p className="text-xs font-medium text-[#1C1C1E] dark:text-[#F5F5F7]">
              {effectiveSavedCount > 0
                ? 'Добавить ещё скриншоты (1–5 шт.)'
                : 'Перетащите 1–5 скриншотов или нажмите для выбора'}
            </p>
            <p className="mt-0.5 text-[11px] text-[#8E8E93]">
              Отправятся одним запросом в Gemini, дубли удалятся автоматически
            </p>
            <p className="mt-1 text-[11px] font-medium text-[#6C6C70] dark:text-[#AEAEB2]">
              {bank.hasCreditCard
                ? 'Категории для кредиток распознаются с пометкой (кредитка)'
                : 'Категории только для кредиток будут проигнорированы'}
            </p>
          </div>

          {screenshots.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex flex-wrap gap-2">
                {screenshots.map((shot, idx) => (
                  <div
                    key={shot.id}
                    className="group relative h-14 w-14 overflow-hidden rounded-[10px] bg-white ring-1 ring-black/10 transition hover:ring-[#007AFF] dark:bg-[#1C1C1E] dark:ring-white/15 dark:hover:ring-[#0A84FF]"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setViewerState({ mode: 'pending', index: idx })
                      }
                      className="block h-full w-full cursor-zoom-in"
                      title="Открыть для просмотра"
                      aria-label={`Открыть загружаемый скриншот ${idx + 1}`}
                    >
                      <img
                        src={shot.previewUrl}
                        alt={shot.file.name}
                        className="h-full w-full object-cover"
                      />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        removeScreenshot(shot.id);
                      }}
                      className="absolute right-0.5 top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-black/70 text-white transition hover:bg-[#FF3B30]"
                      title="Убрать скриншот"
                    >
                      <X className="h-2.5 w-2.5" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={isRecognizing}
                  onClick={handleRecognize}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-[11px] bg-[#007AFF] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#0066D6] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 dark:bg-[#0A84FF] dark:hover:bg-[#409CFF]"
                >
                  {isRecognizing ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Распознаём...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>Распознать ({screenshots.length})</span>
                    </>
                  )}
                </button>

                {isRecognizing ? (
                  <button
                    type="button"
                    onClick={handleCancelRecognize}
                    className="rounded-[11px] bg-white px-2.5 py-2 text-xs font-medium text-[#FF3B30] ring-1 ring-[#FF3B30]/25 transition hover:bg-[#FF3B30]/8 dark:bg-[#2C2C2E] dark:text-[#FF453A] dark:ring-[#FF453A]/30 dark:hover:bg-[#FF453A]/15"
                  >
                    Отменить
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={clearScreenshots}
                    className="rounded-[11px] bg-white px-2.5 py-2 text-xs font-medium text-[#6C6C70] ring-1 ring-black/[0.06] transition hover:bg-black/[0.03] dark:bg-[#2C2C2E] dark:text-[#AEAEB2] dark:ring-white/[0.08] dark:hover:bg-[#3A3A3C]"
                  >
                    Очистить
                  </button>
                )}
              </div>
            </div>
          )}

          {error && (
            <div className="mt-2.5 flex items-start gap-2 rounded-[10px] bg-[#FF3B30]/10 p-2 text-xs text-[#C8231A] dark:bg-[#FF453A]/16 dark:text-[#FF6961]">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <div className="flex-1">
                <p>{error}</p>
                {!apiKey.trim() && (
                  <button
                    type="button"
                    onClick={onOpenSettings}
                    className="mt-1 font-semibold underline hover:opacity-80"
                  >
                    Открыть настройки и указать API Key
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Список категорий банка */}
      <div className="mt-3 flex-1 space-y-1.5">
        {sortedCategories.length === 0 ? (
          <p className="rounded-[12px] border border-dashed border-black/12 py-5 text-center text-xs text-[#8E8E93] dark:border-white/12">
            Категорий пока нет — загрузите скриншоты или добавьте вручную
          </p>
        ) : (
          sortedCategories.map((category) => {
            const overlap = overlapByCategoryId.get(category.id) ?? null;
            const isCovered = overlap?.type === 'covered';
            const isBetterThanSelected = overlap?.type === 'better_than_selected';
            const isBetterAvailable = overlap?.type === 'better_available';

            let rowStyle =
              'bg-[#F2F2F7]/75 hover:bg-[#F2F2F7] dark:bg-[#2C2C2E]/65 dark:hover:bg-[#2C2C2E]';
            if (category.selected) {
              rowStyle =
                'bg-[#34C759]/12 ring-1 ring-[#34C759]/45 dark:bg-[#30D158]/16 dark:ring-[#30D158]/40';
            } else if (isBetterThanSelected) {
              rowStyle =
                'bg-[#FF9500]/12 ring-1 ring-[#FF9500]/45 hover:bg-[#FF9500]/16 dark:bg-[#FF9F0A]/15 dark:ring-[#FF9F0A]/40 dark:hover:bg-[#FF9F0A]/22';
            } else if (isCovered) {
              rowStyle =
                'bg-black/[0.03] hover:bg-black/[0.05] dark:bg-white/[0.04] dark:hover:bg-white/[0.07]';
            }

            const limitBadge = formatSelectionLimitBadge(
              category.maxCashback,
              category.percent
            );
            const hasSecondaryRow = Boolean(
              limitBadge ||
                category.condition ||
                (overlap && (isCovered || isBetterThanSelected || isBetterAvailable))
            );

            return (
              <div
                key={category.id}
                role="button"
                tabIndex={0}
                onClick={() => onToggleCategory(bank.id, category.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onToggleCategory(bank.id, category.id);
                  }
                }}
                className={`group flex cursor-pointer flex-col rounded-[12px] px-2.5 py-2 transition select-none ${rowStyle}`}
              >
                <div className="flex min-w-0 flex-nowrap items-center justify-between gap-1.5">
                  <div className="flex min-w-0 flex-1 flex-nowrap items-center gap-1.5">
                    {/* Чекбокс-индикатор */}
                    <span
                      className={`flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full border transition ${
                        category.selected
                          ? 'border-[#34C759] bg-[#34C759] text-white dark:border-[#30D158] dark:bg-[#30D158] dark:text-[#052E16]'
                          : isCovered
                            ? 'border-black/15 bg-white/60 group-hover:border-black/30 dark:border-white/15 dark:bg-[#1C1C1E]/60 dark:group-hover:border-white/30'
                            : 'border-black/20 bg-white group-hover:border-[#007AFF] dark:border-white/25 dark:bg-[#1C1C1E] dark:group-hover:border-[#0A84FF]'
                      }`}
                    >
                      {category.selected && <Check className="h-3 w-3 stroke-[3]" />}
                    </span>

                    <CategoryNameWithTag
                      rawName={category.rawName}
                      tag={category.tag}
                      selected={category.selected}
                      isCovered={isCovered}
                    />
                  </div>

                  {/* Процент и кнопки редактирования/удаления */}
                  <div className="flex shrink-0 items-center gap-0.5">
                    <span
                      className={`shrink-0 whitespace-nowrap rounded-lg px-1 py-0.5 text-sm tabular-nums ${
                        category.selected
                          ? 'font-bold text-[#248A3D] dark:text-[#30D158]'
                          : isBetterThanSelected
                            ? 'font-bold text-[#B25E09] dark:text-[#FFD60A]'
                            : isCovered
                              ? 'font-semibold text-[#8E8E93]'
                              : 'font-bold text-[#1C1C1E] dark:text-[#F5F5F7]'
                      }`}
                    >
                      {formatPercent(category.percent)}%
                    </span>

                    <div className="flex shrink-0 items-center sm:opacity-0 sm:transition sm:group-hover:opacity-100 sm:focus-within:opacity-100">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onEditCategoryClick(bank, category);
                        }}
                        className="rounded-md p-1 text-[#8E8E93] transition hover:bg-black/[0.06] hover:text-[#1C1C1E] dark:hover:bg-white/[0.1] dark:hover:text-white"
                        title="Редактировать категорию"
                        aria-label={`Редактировать ${category.rawName}`}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteCategory(bank.id, category.id);
                        }}
                        className="rounded-md p-1 text-[#8E8E93] transition hover:bg-[#FF3B30]/12 hover:text-[#FF3B30] dark:hover:bg-[#FF453A]/18 dark:hover:text-[#FF453A]"
                        title="Удалить категорию"
                        aria-label={`Удалить ${category.rawName}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>

                {hasSecondaryRow && (
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5 pl-6">
                    {limitBadge && (
                      <div
                        className={`inline-flex max-w-full flex-wrap break-words rounded-md px-1.5 py-0.5 text-[11px] font-medium tabular-nums ${
                          isCovered
                            ? 'bg-black/[0.04] text-[#8E8E93] dark:bg-white/[0.06]'
                            : 'bg-[#30B0C7]/12 text-[#0B6E82] dark:bg-[#40C8E0]/16 dark:text-[#64D2FF]'
                        }`}
                      >
                        {limitBadge}
                      </div>
                    )}

                    {category.condition && (
                      <div
                        className={`inline-flex max-w-full flex-wrap break-words rounded-md px-1.5 py-0.5 text-[11px] font-medium ${
                          isCovered
                            ? 'bg-black/[0.04] text-[#8E8E93] dark:bg-white/[0.06]'
                            : 'bg-[#AF52DE]/12 text-[#7D2CA3] dark:bg-[#BF5AF2]/16 dark:text-[#DA8FFF]'
                        }`}
                      >
                        {category.condition}
                      </div>
                    )}

                    {/* Подсветка выгодности / дублей по приоритету */}
                    {isCovered && overlap && (
                      <div className="inline-flex max-w-full flex-wrap rounded-md bg-black/[0.05] px-1.5 py-0.5 text-[11px] font-medium text-[#6C6C70] dark:bg-white/[0.08] dark:text-[#AEAEB2]">
                        Уже выбрано: {formatPercent(overlap.bestPercent)}% (
                        {overlap.sourceOwner} · {overlap.sourceBankName})
                      </div>
                    )}

                    {isBetterThanSelected && overlap && (
                      <div
                        className="inline-flex max-w-full flex-wrap rounded-md bg-[#FF9500]/16 px-1.5 py-0.5 text-[11px] font-semibold text-[#9C5700] dark:bg-[#FF9F0A]/22 dark:text-[#FFD60A]"
                        title={`Сейчас выбрано в: ${overlap.sourceOwner} · ${overlap.sourceBankName}`}
                      >
                        Выгоднее выбранного: {formatPercent(category.percent)}% vs{' '}
                        {formatPercent(overlap.bestPercent)}% (
                        {overlap.sourceOwner} · {overlap.sourceBankName})
                      </div>
                    )}

                    {isBetterAvailable && overlap && (
                      <div className="inline-flex max-w-full flex-wrap rounded-md bg-[#007AFF]/10 px-1.5 py-0.5 text-[11px] font-medium text-[#005BBF] dark:bg-[#0A84FF]/16 dark:text-[#64D2FF]">
                        Есть выгоднее: {formatPercent(overlap.bestPercent)}% (
                        {overlap.sourceOwner} · {overlap.sourceBankName})
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      <ScreenshotViewerModal
        isOpen={Boolean(viewerState) && viewerItems.length > 0}
        items={viewerItems}
        initialIndex={viewerState?.index ?? 0}
        bankName={bank.name}
        categories={bank.categories}
        canDelete
        onDelete={(id) => {
          if (viewerState?.mode === 'saved') {
            void handleDeleteSavedScreenshot(id);
          } else {
            removeScreenshot(id);
          }
        }}
        onAddCategory={() => onAddCategoryClick(bank)}
        onClose={() => setViewerState(null)}
      />
    </article>
  );
});
