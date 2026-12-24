import { useEffect } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { useBodyScrollLock } from '../hooks/useBodyScrollLock';

interface ConfirmModalProps {
  isOpen: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'warning';
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmModal({
  isOpen,
  title,
  description,
  confirmLabel = 'Подтвердить',
  cancelLabel = 'Отмена',
  variant = 'danger',
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  useBodyScrollLock(isOpen);
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCancel();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onCancel]);

  if (!isOpen) return null;

  const confirmClasses =
    variant === 'danger'
      ? 'bg-[#FF3B30] hover:bg-[#D70015] text-white dark:bg-[#FF453A] dark:hover:bg-[#FF6961]'
      : 'bg-[#FF9500] hover:bg-[#D97706] text-white dark:bg-[#FF9F0A] dark:text-[#1C1C1E] dark:hover:bg-[#FFB340]';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[4px] dark:bg-black/65"
      onClick={onCancel}
    >
      <div
        className="animate-ios-modal w-full max-w-md rounded-[20px] bg-white p-5 shadow-2xl ring-1 ring-black/[0.06] dark:bg-[#1C1C1E] dark:ring-white/[0.1]"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div
              className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] ${
                variant === 'danger'
                  ? 'bg-[#FF3B30]/12 text-[#FF3B30] dark:bg-[#FF453A]/18 dark:text-[#FF453A]'
                  : 'bg-[#FF9500]/14 text-[#FF9500] dark:bg-[#FF9F0A]/18 dark:text-[#FF9F0A]'
              }`}
            >
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#1C1C1E] dark:text-[#F5F5F7]">
                {title}
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[#6C6C70] dark:text-[#AEAEB2]">
                {description}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-black/[0.06] text-[#6C6C70] transition hover:bg-black/[0.12] active:scale-90 dark:bg-white/[0.12] dark:text-[#AEAEB2] dark:hover:bg-white/[0.2]"
            aria-label="Закрыть"
          >
            <X className="h-4 w-4 stroke-[2.2]" />
          </button>
        </div>

        <div className="mt-5 flex justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-[11px] bg-[#767680]/[0.12] px-4 py-2 text-sm font-medium text-[#1C1C1E] transition hover:bg-[#767680]/[0.18] active:scale-[0.98] dark:bg-[#2C2C2E] dark:text-[#F5F5F7] dark:hover:bg-[#3A3A3C]"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`rounded-[11px] px-4 py-2 text-sm font-semibold transition active:scale-[0.98] ${confirmClasses}`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
