import { DragEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Check,
  CreditCard,
  ImagePlus,
  Info,
  Loader2,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { Bank, CategoryItem, PeriodMode, TAG_EMOJI } from '../types';
import { formatSelectionLimitBadge } from '../utils/cashbackLimit';
import { formatPercent, getOverlapInfo } from '../utils/overlap';
import {
  RecognizedCategory,
  recognizeCashbackScreenshots,
} from '../services/gemini';

interface BankCardProps {
  bank: Bank;
  allBanks: Bank[];
  period: PeriodMode;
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

const MAX_SCREENSHOTS = 5;

export function BankCard({
  bank,
  allBanks,
  period,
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
  const [isDragOver, setIsDragOver] = useState(false);
  const [screenshots, setScreenshots] = useState<PendingScreenshot[]>([]);
  const [isRecognizing, setIsRecognizing] = useState(false);
  const [error, setError] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const screenshotsRef = useRef<PendingScreenshot[]>([]);
  screenshotsRef.current = screenshots;

  useEffect(() => {
    return () => {
      for (const item of screenshotsRef.current) {
        URL.revokeObjectURL(item.previewUrl);
      }
    };
  }, []);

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
    setScreenshots((prev) => {
      const slotsLeft = MAX_SCREENSHOTS - prev.length;
      if (slotsLeft <= 0) {
        onNotify(`Максимум ${MAX_SCREENSHOTS} скриншотов за один запрос`, 'warning');
        return prev;
      }
      const accepted = incoming.slice(0, slotsLeft);
      if (incoming.length > slotsLeft) {
        onNotify(`Добавлено ${accepted.length} из ${incoming.length} (лимит ${MAX_SCREENSHOTS})`, 'warning');
      }
      const mapped: PendingScreenshot[] = accepted.map((file) => ({
        id: `${file.name}-${file.size}-${Math.random().toString(36).slice(2, 8)}`,
        file,
        previewUrl: URL.createObjectURL(file),
      }));
      return [...prev, ...mapped];
    });
    setUploadOpen(true);
  };

  const removeScreenshot = (id: string) => {
    setScreenshots((prev) => {
      const target = prev.find((item) => item.id === id);
      if (target) {
        URL.revokeObjectURL(target.previewUrl);
      }
      return prev.filter((item) => item.id !== id);
    });
  };

  const clearScreenshots = () => {
    setScreenshots((prev) => {
      for (const item of prev) {
        URL.revokeObjectURL(item.previewUrl);
      }
      return [];
    });
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDragOver) setIsDragOver(true);
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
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

  const handleRecognize = async () => {
    if (screenshots.length === 0) return;
    const targetPeriod = period;
    setIsRecognizing(true);
    setError('');
    try {
      const recognized = await recognizeCashbackScreenshots({
        files: screenshots.map((s) => s.file),
        apiKey,
        model,
        hasCreditCard: Boolean(bank.hasCreditCard),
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
      clearScreenshots();
      setUploadOpen(false);
      onNotify(
        addedCount > 0
          ? `${bank.name}: добавлено категорий — ${addedCount}`
          : `${bank.name}: все найденные категории уже есть в списке`,
        'success'
      );
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Не удалось распознать скриншоты.';
      setError(message);
    } finally {
      setIsRecognizing(false);
    }
  };

  const counterBadgeClasses = isOverLimit
    ? 'bg-amber-100 text-amber-800 ring-1 ring-amber-300 dark:bg-amber-500/20 dark:text-amber-300 dark:ring-amber-500/40'
    : isAtLimit
      ? 'bg-emerald-100 text-emerald-800 ring-1 ring-emerald-300 dark:bg-emerald-500/20 dark:text-emerald-300 dark:ring-emerald-500/40'
      : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300';

  return (
    <article
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={`flex flex-col rounded-2xl border bg-white p-4 shadow-xs transition dark:bg-slate-900 ${
        isDragOver
          ? 'border-indigo-400 ring-2 ring-indigo-500/20 dark:border-indigo-500'
          : 'border-slate-200/90 dark:border-slate-800'
      }`}
    >
      {/* Шапка карточки */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="truncate text-base font-bold text-slate-900 dark:text-slate-100">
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
                className="inline-flex items-center gap-1 rounded-lg bg-violet-50 px-2 py-0.5 text-xs font-medium text-violet-700 ring-1 ring-violet-200/80 dark:bg-violet-500/15 dark:text-violet-300 dark:ring-violet-500/30"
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
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            title="Редактировать банк"
            aria-label={`Редактировать ${bank.name}`}
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onDeleteBankClick(bank)}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/15 dark:hover:text-rose-400"
            title="Удалить банк"
            aria-label={`Удалить ${bank.name}`}
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Мягкое предупреждение о превышении лимита */}
      {isOverLimit && (
        <div className="mt-2.5 flex items-center gap-1.5 rounded-xl bg-amber-50 px-2.5 py-1.5 text-xs font-medium text-amber-800 ring-1 ring-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-500/30">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
          <span>Превышен лимит банка (бонусные категории?)</span>
        </div>
      )}

      {/* Постоянная заметка банка */}
      {bank.note && (
        <div className="mt-2.5 flex items-start gap-2 rounded-xl bg-sky-50/80 px-2.5 py-2 text-xs leading-relaxed text-sky-900 ring-1 ring-sky-200/70 dark:bg-sky-500/15 dark:text-sky-200 dark:ring-sky-500/30">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-600 dark:text-sky-400" />
          <span>{bank.note}</span>
        </div>
      )}

      {/* Панель действий карточки */}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setUploadOpen((prev) => !prev)}
          className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-medium transition ${
            uploadOpen
              ? 'border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-500/40 dark:bg-indigo-500/20 dark:text-indigo-200'
              : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
          }`}
        >
          <ImagePlus className="h-3.5 w-3.5" />
          <span>Скриншоты{screenshots.length > 0 ? ` (${screenshots.length})` : ''}</span>
        </button>

        <button
          type="button"
          onClick={() => onAddCategoryClick(bank)}
          className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Категория</span>
        </button>
      </div>

      {/* Зона загрузки скриншотов */}
      {uploadOpen && (
        <div className="mt-3 rounded-xl border border-dashed border-slate-300 bg-slate-50/80 p-3 dark:border-slate-700 dark:bg-slate-800/50">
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

          <div
            onClick={() => fileInputRef.current?.click()}
            className="flex cursor-pointer flex-col items-center justify-center rounded-lg px-2 py-2.5 text-center transition hover:bg-white/80 dark:hover:bg-slate-800/80"
          >
            <Upload className="mb-1 h-5 w-5 text-slate-400 dark:text-slate-500" />
            <p className="text-xs font-medium text-slate-700 dark:text-slate-200">
              Перетащите 1–5 скриншотов или нажмите для выбора
            </p>
            <p className="mt-0.5 text-[11px] text-slate-400 dark:text-slate-500">
              Отправятся одним запросом в Gemini, дубли удалятся автоматически
            </p>
            <p className="mt-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
              {bank.hasCreditCard
                ? 'Категории для кредиток распознаются с пометкой (кредитка)'
                : 'Категории только для кредиток будут проигнорированы'}
            </p>
          </div>

          {screenshots.length > 0 && (
            <div className="mt-2.5 space-y-2.5">
              <div className="flex flex-wrap gap-2">
                {screenshots.map((shot) => (
                  <div
                    key={shot.id}
                    className="group relative h-14 w-14 overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900"
                  >
                    <img
                      src={shot.previewUrl}
                      alt={shot.file.name}
                      className="h-full w-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        removeScreenshot(shot.id);
                      }}
                      className="absolute right-0.5 top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-slate-900/75 text-white transition hover:bg-rose-600"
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
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60 dark:hover:bg-indigo-500"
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

                <button
                  type="button"
                  disabled={isRecognizing}
                  onClick={clearScreenshots}
                  className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-600 transition hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                >
                  Очистить
                </button>
              </div>
            </div>
          )}

          {error && (
            <div className="mt-2.5 flex items-start gap-2 rounded-lg bg-rose-50 p-2 text-xs text-rose-700 dark:bg-rose-500/15 dark:text-rose-300">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <div className="flex-1">
                <p>{error}</p>
                {!apiKey.trim() && (
                  <button
                    type="button"
                    onClick={onOpenSettings}
                    className="mt-1 font-semibold underline hover:text-rose-900 dark:hover:text-rose-200"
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
          <p className="rounded-xl border border-dashed border-slate-200 py-5 text-center text-xs text-slate-400 dark:border-slate-700 dark:text-slate-500">
            Категорий пока нет — загрузите скриншоты или добавьте вручную
          </p>
        ) : (
          sortedCategories.map((category) => {
            const overlap = getOverlapInfo(allBanks, bank.id, category);
            const isCovered = overlap?.type === 'covered';
            const isBetterThanSelected = overlap?.type === 'better_than_selected';
            const isBetterAvailable = overlap?.type === 'better_available';

            let rowStyle =
              'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/70 dark:border-slate-800 dark:bg-slate-900/60 dark:hover:border-slate-700 dark:hover:bg-slate-800/70';
            if (category.selected) {
              rowStyle =
                'border-emerald-400 bg-emerald-50/90 shadow-2xs ring-1 ring-emerald-400/40 dark:border-emerald-500/50 dark:bg-emerald-500/15 dark:ring-emerald-500/30';
            } else if (isBetterThanSelected) {
              rowStyle =
                'border-amber-300/90 bg-amber-50/60 hover:border-amber-400 hover:bg-amber-50 dark:border-amber-500/40 dark:bg-amber-500/15 dark:hover:border-amber-400/60 dark:hover:bg-amber-500/20';
            } else if (isCovered) {
              rowStyle =
                'border-slate-200/70 bg-slate-100/85 hover:border-slate-300/80 hover:bg-slate-100 dark:border-slate-800/70 dark:bg-slate-800/40 dark:hover:border-slate-700 dark:hover:bg-slate-800/65';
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
                className={`group flex cursor-pointer flex-col rounded-xl border px-2.5 py-2 transition select-none ${rowStyle}`}
              >
                <div className="flex min-w-0 flex-nowrap items-center justify-between gap-1.5">
                  <div className="flex min-w-0 flex-1 flex-nowrap items-center gap-1.5">
                    {/* Чекбокс-индикатор */}
                    <span
                      className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-md border transition ${
                        category.selected
                          ? 'border-emerald-600 bg-emerald-600 text-white dark:border-emerald-500 dark:bg-emerald-500'
                          : isCovered
                            ? 'border-slate-300/80 bg-slate-50 group-hover:border-slate-400 dark:border-slate-700 dark:bg-slate-800/70 dark:group-hover:border-slate-500'
                            : 'border-slate-300 bg-white group-hover:border-slate-400 dark:border-slate-600 dark:bg-slate-800 dark:group-hover:border-slate-500'
                      }`}
                    >
                      {category.selected && <Check className="h-3 w-3 stroke-[3]" />}
                    </span>

                    <div className="flex min-w-0 flex-1 flex-nowrap items-center gap-1.5">
                      <span
                        title={category.rawName}
                        className={`min-w-0 truncate text-sm font-medium leading-snug ${
                          category.selected
                            ? 'text-emerald-950 dark:text-emerald-100'
                            : isCovered
                              ? 'text-slate-400 dark:text-slate-500'
                              : 'text-slate-800 dark:text-slate-100'
                        }`}
                      >
                        {category.rawName}
                      </span>
                      <span
                        className={`inline-flex shrink-0 items-center gap-0.5 whitespace-nowrap rounded-md px-1.5 py-0.5 text-[11px] font-medium ${
                          category.selected
                            ? 'bg-emerald-100/80 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-200'
                            : isCovered
                              ? 'bg-slate-200/70 text-slate-400 dark:bg-slate-800 dark:text-slate-500'
                              : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300'
                        }`}
                      >
                        <span>{TAG_EMOJI[category.tag]}</span>
                        <span>{category.tag}</span>
                      </span>
                    </div>
                  </div>

                  {/* Процент и кнопки редактирования/удаления */}
                  <div className="flex shrink-0 items-center gap-0.5">
                    <span
                      className={`shrink-0 whitespace-nowrap rounded-lg px-1 py-0.5 text-sm tabular-nums ${
                        category.selected
                          ? 'font-bold text-emerald-700 dark:text-emerald-400'
                          : isBetterThanSelected
                            ? 'font-bold text-amber-700 dark:text-amber-300'
                            : isCovered
                              ? 'font-semibold text-slate-400 dark:text-slate-500'
                              : 'font-bold text-slate-900 dark:text-slate-100'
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
                        className="rounded-md p-1 text-slate-400 transition hover:bg-slate-200/70 hover:text-slate-700 dark:hover:bg-slate-700 dark:hover:text-slate-200"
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
                        className="rounded-md p-1 text-slate-400 transition hover:bg-rose-100 hover:text-rose-600 dark:hover:bg-rose-500/20 dark:hover:text-rose-400"
                        title="Удалить категорию"
                        aria-label={`Удалить ${category.rawName}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>

                {hasSecondaryRow && (
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5 pl-5.5">
                    {limitBadge && (
                      <div
                        className={`inline-flex max-w-full flex-wrap break-words rounded-md px-1.5 py-0.5 text-[11px] font-medium tabular-nums ${
                          isCovered
                            ? 'bg-slate-200/60 text-slate-400 dark:bg-slate-800 dark:text-slate-500'
                            : 'bg-teal-50 text-teal-800 ring-1 ring-teal-200/80 dark:bg-teal-500/15 dark:text-teal-300 dark:ring-teal-500/30'
                        }`}
                      >
                        {limitBadge}
                      </div>
                    )}

                    {category.condition && (
                      <div
                        className={`inline-flex max-w-full flex-wrap break-words rounded-md px-1.5 py-0.5 text-[11px] font-medium ${
                          isCovered
                            ? 'bg-slate-200/60 text-slate-400 dark:bg-slate-800 dark:text-slate-500'
                            : 'bg-violet-50 text-violet-700 ring-1 ring-violet-200/70 dark:bg-violet-500/15 dark:text-violet-300 dark:ring-violet-500/30'
                        }`}
                      >
                        {category.condition}
                      </div>
                    )}

                    {/* Подсветка выгодности / дублей по приоритету */}
                    {isCovered && overlap && (
                      <div className="inline-flex max-w-full flex-wrap rounded-md bg-slate-200/85 px-1.5 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-400">
                        Уже выбрано: {formatPercent(overlap.bestPercent)}% (
                        {overlap.sourceOwner} · {overlap.sourceBankName})
                      </div>
                    )}

                    {isBetterThanSelected && overlap && (
                      <div
                        className="inline-flex max-w-full flex-wrap rounded-md bg-amber-500/15 px-1.5 py-0.5 text-[11px] font-semibold text-amber-800 ring-1 ring-amber-400/50 dark:bg-amber-500/20 dark:text-amber-300 dark:ring-amber-500/40"
                        title={`Сейчас выбрано в: ${overlap.sourceOwner} · ${overlap.sourceBankName}`}
                      >
                        Выгоднее выбранного: {formatPercent(category.percent)}% vs{' '}
                        {formatPercent(overlap.bestPercent)}% (
                        {overlap.sourceOwner} · {overlap.sourceBankName})
                      </div>
                    )}

                    {isBetterAvailable && overlap && (
                      <div className="inline-flex max-w-full flex-wrap rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-sky-900/80 ring-1 ring-sky-200/70 dark:bg-sky-500/15 dark:text-sky-300 dark:ring-sky-500/30">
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
    </article>
  );
}
