import { TouchEvent, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  ListChecks,
  Plus,
  Trash2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { CategoryItem, TAG_EMOJI } from '../types';
import { formatSelectionLimitBadge } from '../utils/cashbackLimit';
import { formatPercent } from '../utils/overlap';
import { useBodyScrollLock } from '../hooks/useBodyScrollLock';

export interface ViewerScreenshotItem {
  id: string;
  previewUrl: string;
  fileName: string;
  createdAt?: number;
}

interface ScreenshotViewerModalProps {
  isOpen: boolean;
  items: ViewerScreenshotItem[];
  initialIndex: number;
  bankName: string;
  categories: CategoryItem[];
  canDelete?: boolean;
  onDelete?: (id: string) => void;
  onAddCategory?: () => void;
  onClose: () => void;
}

function formatScreenshotTimestamp(timestamp?: number): string | null {
  if (!timestamp || !Number.isFinite(timestamp)) return null;
  try {
    return new Intl.DateTimeFormat('ru-RU', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(timestamp));
  } catch {
    return null;
  }
}

export function ScreenshotViewerModal({
  isOpen,
  items,
  initialIndex,
  bankName,
  categories,
  canDelete = false,
  onDelete,
  onAddCategory,
  onClose,
}: ScreenshotViewerModalProps) {
  const [activeIndex, setActiveIndex] = useState(initialIndex);
  const [isZoomed, setIsZoomed] = useState(false);
  const [showCategories, setShowCategories] = useState(false);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const thumbRefs = useRef<Array<HTMLButtonElement | null>>([]);

  useBodyScrollLock(isOpen);

  useEffect(() => {
    if (!isOpen) {
      setIsZoomed(false);
      setShowCategories(false);
      return;
    }
    const clamped =
      items.length > 0
        ? Math.min(Math.max(0, initialIndex), items.length - 1)
        : 0;
    setActiveIndex(clamped);
    setIsZoomed(false);
  }, [isOpen, initialIndex, items.length]);

  useEffect(() => {
    if (!isOpen) return;
    if (items.length === 0) {
      onClose();
      return;
    }
    if (activeIndex >= items.length) {
      setActiveIndex(items.length - 1);
      setIsZoomed(false);
    }
  }, [isOpen, items.length, activeIndex, onClose]);

  useEffect(() => {
    if (!isOpen) return;
    const activeThumb = thumbRefs.current[activeIndex];
    activeThumb?.scrollIntoView({
      behavior: 'smooth',
      inline: 'center',
      block: 'nearest',
    });
  }, [isOpen, activeIndex]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowLeft' && items.length > 1) {
        e.preventDefault();
        setIsZoomed(false);
        setActiveIndex((prev) => (prev - 1 + items.length) % items.length);
      } else if (e.key === 'ArrowRight' && items.length > 1) {
        e.preventDefault();
        setIsZoomed(false);
        setActiveIndex((prev) => (prev + 1) % items.length);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, items.length, onClose]);

  const sortedCategories = useMemo(() => {
    return [...categories].sort((a, b) => {
      if (b.percent !== a.percent) return b.percent - a.percent;
      return a.rawName.localeCompare(b.rawName, 'ru');
    });
  }, [categories]);

  if (!isOpen || items.length === 0 || typeof document === 'undefined') {
    return null;
  }

  const safeIndex = Math.min(Math.max(0, activeIndex), items.length - 1);
  const currentItem = items[safeIndex];
  const timestampLabel = formatScreenshotTimestamp(currentItem.createdAt);

  const goPrev = () => {
    if (items.length <= 1) return;
    setIsZoomed(false);
    setActiveIndex((prev) => (prev - 1 + items.length) % items.length);
  };

  const goNext = () => {
    if (items.length <= 1) return;
    setIsZoomed(false);
    setActiveIndex((prev) => (prev + 1) % items.length);
  };

  const handleTouchStart = (e: TouchEvent<HTMLDivElement>) => {
    if (isZoomed || items.length <= 1 || e.touches.length !== 1) {
      touchStartRef.current = null;
      return;
    }
    const touch = e.touches[0];
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleTouchEnd = (e: TouchEvent<HTMLDivElement>) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (!start || isZoomed || items.length <= 1 || e.changedTouches.length !== 1) {
      return;
    }
    const end = e.changedTouches[0];
    const dx = end.clientX - start.x;
    const dy = end.clientY - start.y;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      if (dx < 0) {
        goNext();
      } else {
        goPrev();
      }
    }
  };

  const handleDeleteCurrent = () => {
    if (!onDelete) return;
    const deletingId = currentItem.id;
    setIsZoomed(false);
    if (items.length === 1) {
      onDelete(deletingId);
      onClose();
      return;
    }
    if (safeIndex >= items.length - 1) {
      setActiveIndex(Math.max(0, items.length - 2));
    }
    onDelete(deletingId);
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[60] flex flex-col bg-black/92 text-white backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={`Скриншоты: ${bankName}`}
      onClick={onClose}
    >
      {/* Верхняя панель */}
      <header
        className="flex shrink-0 items-center justify-between gap-2 border-b border-white/10 bg-black/60 px-3 py-2.5 sm:px-4"
        style={{ paddingTop: 'max(0.625rem, env(safe-area-inset-top))' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h2 className="truncate text-sm font-semibold text-white sm:text-base">
              {bankName}
            </h2>
            <span className="shrink-0 rounded-full bg-white/15 px-2 py-0.5 text-[11px] font-medium tabular-nums text-white/90">
              {safeIndex + 1} из {items.length}
            </span>
          </div>
          {timestampLabel && (
            <p className="truncate text-[11px] text-white/60">
              Загружено {timestampLabel}
            </p>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowCategories((prev) => !prev)}
            className={`inline-flex h-8 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold transition active:scale-95 ${
              showCategories
                ? 'bg-[#0A84FF] text-white'
                : 'bg-white/12 text-white hover:bg-white/20'
            }`}
            title="Показать распознанные категории для сверки"
            aria-pressed={showCategories}
          >
            <ListChecks className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden sm:inline">Категории</span>
            <span className="tabular-nums">({categories.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setIsZoomed((prev) => !prev)}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-white/12 text-white transition hover:bg-white/20 active:scale-95"
            title={isZoomed ? 'Уменьшить' : 'Увеличить'}
            aria-label={isZoomed ? 'Уменьшить' : 'Увеличить'}
          >
            {isZoomed ? (
              <ZoomOut className="h-4 w-4" />
            ) : (
              <ZoomIn className="h-4 w-4" />
            )}
          </button>

          {canDelete && onDelete && (
            <button
              type="button"
              onClick={handleDeleteCurrent}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-white/12 text-white transition hover:bg-[#FF453A] active:scale-95"
              title="Удалить скриншот"
              aria-label="Удалить скриншот"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-white/18 text-white transition hover:bg-white/28 active:scale-95"
            title="Закрыть"
            aria-label="Закрыть"
          >
            <X className="h-4 w-4 stroke-[2.2]" />
          </button>
        </div>
      </header>

      {/* Основная область + панель сверки категорий */}
      <div
        className="flex min-h-0 flex-1 flex-col md:flex-row"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Изображение */}
        <div
          className="relative flex min-h-0 flex-1 items-center justify-center"
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
        >
          {items.length > 1 && (
            <button
              type="button"
              onClick={goPrev}
              className="absolute left-2 top-1/2 z-10 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-black/55 text-white ring-1 ring-white/15 backdrop-blur-xs transition hover:bg-black/75 active:scale-95 sm:flex"
              aria-label="Предыдущий скриншот"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
          )}

          <div
            className={`flex h-full w-full p-2 sm:p-4 ${
              isZoomed
                ? 'items-start justify-start overflow-auto sm:justify-center'
                : 'items-center justify-center overflow-hidden'
            }`}
            onClick={(e) => {
              if (e.target === e.currentTarget) {
                if (isZoomed) {
                  setIsZoomed(false);
                } else {
                  onClose();
                }
              }
            }}
          >
            <img
              src={currentItem.previewUrl}
              alt={currentItem.fileName}
              onClick={() => setIsZoomed((prev) => !prev)}
              className={`rounded-lg transition select-none ${
                isZoomed
                  ? 'h-auto w-[185vw] max-w-none cursor-zoom-out sm:w-[680px]'
                  : 'max-h-[calc(100dvh-160px)] max-w-full cursor-zoom-in object-contain'
              }`}
              draggable={false}
            />
          </div>

          {items.length > 1 && (
            <button
              type="button"
              onClick={goNext}
              className="absolute right-2 top-1/2 z-10 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-black/55 text-white ring-1 ring-white/15 backdrop-blur-xs transition hover:bg-black/75 active:scale-95 sm:flex"
              aria-label="Следующий скриншот"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          )}
        </div>

        {/* Панель сверки категорий */}
        {showCategories && (
          <aside className="flex max-h-[42dvh] shrink-0 flex-col border-t border-white/12 bg-[#1C1C1E] md:max-h-none md:w-80 md:border-l md:border-t-0">
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-white/10 px-3.5 py-2.5">
              <div className="min-w-0">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-white/70">
                  Категории в списке ({categories.length})
                </h3>
              </div>
              {onAddCategory && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onAddCategory();
                  }}
                  className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#0A84FF]/20 px-2.5 py-1 text-xs font-semibold text-[#64D2FF] transition hover:bg-[#0A84FF]/30 active:scale-95"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Категория</span>
                </button>
              )}
            </div>

            <div className="flex-1 space-y-1.5 overflow-y-auto p-3">
              {sortedCategories.length === 0 ? (
                <p className="rounded-xl border border-dashed border-white/15 px-3 py-5 text-center text-xs text-white/55">
                  В этом банке пока нет категорий
                </p>
              ) : (
                sortedCategories.map((cat) => {
                  const limitBadge = formatSelectionLimitBadge(
                    cat.maxCashback,
                    cat.percent
                  );
                  return (
                    <div
                      key={cat.id}
                      className={`rounded-xl px-2.5 py-2 ${
                        cat.selected
                          ? 'bg-[#30D158]/16 ring-1 ring-[#30D158]/40'
                          : 'bg-white/[0.06]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex min-w-0 flex-1 items-center gap-1.5">
                          {cat.selected && (
                            <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#30D158] text-[#052E16]">
                              <Check className="h-2.5 w-2.5 stroke-[3]" />
                            </span>
                          )}
                          <span className="truncate text-xs font-medium text-white">
                            {cat.rawName}
                          </span>
                        </div>
                        <span
                          className={`shrink-0 text-xs font-bold tabular-nums ${
                            cat.selected ? 'text-[#30D158]' : 'text-white'
                          }`}
                        >
                          {formatPercent(cat.percent)}%
                        </span>
                      </div>

                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px]">
                        <span className="rounded-md bg-white/[0.09] px-1.5 py-0.5 text-white/75">
                          {TAG_EMOJI[cat.tag]} {cat.tag}
                        </span>
                        {limitBadge && (
                          <span className="rounded-md bg-[#40C8E0]/18 px-1.5 py-0.5 text-[#64D2FF] tabular-nums">
                            {limitBadge}
                          </span>
                        )}
                        {cat.condition && (
                          <span className="rounded-md bg-[#BF5AF2]/18 px-1.5 py-0.5 text-[#DA8FFF]">
                            {cat.condition}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </aside>
        )}
      </div>

      {/* Нижняя полоса миниатюр */}
      {items.length > 1 && (
        <footer
          className="flex shrink-0 items-center justify-center gap-2 border-t border-white/10 bg-black/70 px-3 py-2"
          style={{ paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom))' }}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={goPrev}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20 active:scale-95 sm:hidden"
            aria-label="Предыдущий скриншот"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <div className="no-scrollbar flex max-w-full items-center gap-2 overflow-x-auto px-1 py-0.5">
            {items.map((item, idx) => {
              const isActive = idx === safeIndex;
              return (
                <button
                  key={item.id}
                  ref={(el) => {
                    thumbRefs.current[idx] = el;
                  }}
                  type="button"
                  onClick={() => {
                    setIsZoomed(false);
                    setActiveIndex(idx);
                  }}
                  className={`relative h-12 w-9 shrink-0 overflow-hidden rounded-md transition ${
                    isActive
                      ? 'ring-2 ring-[#0A84FF] opacity-100'
                      : 'opacity-50 hover:opacity-85'
                  }`}
                  aria-label={`Скриншот ${idx + 1}`}
                  aria-current={isActive ? 'true' : undefined}
                >
                  <img
                    src={item.previewUrl}
                    alt={item.fileName}
                    className="h-full w-full object-cover object-top"
                    draggable={false}
                  />
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={goNext}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20 active:scale-95 sm:hidden"
            aria-label="Следующий скриншот"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </footer>
      )}
    </div>,
    document.body
  );
}
