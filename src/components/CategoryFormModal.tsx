import { FormEvent, useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  CategoryItem,
  NORMALIZED_TAGS,
  NormalizedTag,
  TAG_EMOJI,
} from '../types';
import {
  calculateMaxSpend,
  formatRubles,
  parseMaxCashback,
} from '../utils/cashbackLimit';
import { useBodyScrollLock } from '../hooks/useBodyScrollLock';

interface CategoryFormModalProps {
  isOpen: boolean;
  bankTitle: string;
  editingCategory: CategoryItem | null;
  onSave: (data: {
    rawName: string;
    percent: number;
    tag: NormalizedTag;
    condition?: string;
    maxCashback?: number | null;
  }) => void;
  onClose: () => void;
}

export function CategoryFormModal({
  isOpen,
  bankTitle,
  editingCategory,
  onSave,
  onClose,
}: CategoryFormModalProps) {
  const [rawName, setRawName] = useState('');
  const [percent, setPercent] = useState('5');
  const [tag, setTag] = useState<NormalizedTag>('Супермаркеты');
  const [maxCashback, setMaxCashback] = useState('');
  const [condition, setCondition] = useState('');
  const [error, setError] = useState('');
  useBodyScrollLock(isOpen);

  useEffect(() => {
    if (!isOpen) return;
    if (editingCategory) {
      setRawName(editingCategory.rawName);
      setPercent(String(editingCategory.percent));
      setTag(editingCategory.tag);
      setMaxCashback(
        editingCategory.maxCashback && editingCategory.maxCashback > 0
          ? String(editingCategory.maxCashback)
          : ''
      );
      setCondition(editingCategory.condition ?? '');
    } else {
      setRawName('');
      setPercent('5');
      setTag('Супермаркеты');
      setMaxCashback('');
      setCondition('');
    }
    setError('');
  }, [isOpen, editingCategory]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const parsedPreviewPercent = Number(percent.replace(',', '.'));
  const parsedPreviewLimit = parseMaxCashback(maxCashback);
  const previewMaxSpend =
    Number.isFinite(parsedPreviewPercent) && parsedPreviewPercent > 0
      ? calculateMaxSpend(parsedPreviewLimit, parsedPreviewPercent)
      : null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = rawName.trim();
    if (!trimmed) {
      setError('Введите название категории');
      return;
    }
    const normalizedPercent = Number(percent.replace(',', '.'));
    if (!Number.isFinite(normalizedPercent) || normalizedPercent <= 0 || normalizedPercent > 100) {
      setError('Укажите корректный процент (больше 0 и до 100)');
      return;
    }

    const trimmedMaxCashback = maxCashback.trim();
    const parsedMaxCashback = trimmedMaxCashback
      ? parseMaxCashback(trimmedMaxCashback)
      : null;
    if (trimmedMaxCashback && parsedMaxCashback === null) {
      setError(
        'Укажите корректный лимит кэшбэка (целое число больше 0) или оставьте поле пустым'
      );
      return;
    }

    const trimmedCondition = condition.trim();
    onSave({
      rawName: trimmed,
      percent: Math.round(normalizedPercent * 100) / 100,
      tag,
      maxCashback: parsedMaxCashback,
      ...(trimmedCondition ? { condition: trimmedCondition } : {}),
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[4px] dark:bg-black/65"
      onClick={onClose}
    >
      <div
        className="animate-ios-modal flex max-h-[90dvh] w-full max-w-md flex-col overflow-hidden rounded-[20px] bg-white shadow-2xl ring-1 ring-black/[0.06] dark:bg-[#1C1C1E] dark:ring-white/[0.1]"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        <div className="flex shrink-0 items-center justify-between border-b border-black/[0.07] px-5 pb-3 pt-5 dark:border-white/[0.09]">
          <div>
            <h2 className="text-lg font-bold text-[#1C1C1E] dark:text-[#F5F5F7]">
              {editingCategory ? 'Редактировать категорию' : 'Новая категория'}
            </h2>
            <p className="text-xs text-[#8E8E93]">
              {bankTitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-7 w-7 items-center justify-center rounded-full bg-black/[0.06] text-[#6C6C70] transition hover:bg-black/[0.12] active:scale-90 dark:bg-white/[0.12] dark:text-[#AEAEB2] dark:hover:bg-white/[0.2]"
            aria-label="Закрыть"
          >
            <X className="h-4 w-4 stroke-[2.2]" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 space-y-4 overflow-y-auto px-5 pb-5 pt-4">
          <div>
            <label
              htmlFor="cat-name"
              className="mb-1.5 block text-sm font-medium text-[#1C1C1E] dark:text-[#F5F5F7]"
            >
              Название категории
            </label>
            <input
              id="cat-name"
              type="text"
              value={rawName}
              onChange={(e) => setRawName(e.target.value)}
              placeholder="Например: Аптеки или Супермаркеты"
              className="w-full rounded-[11px] border border-transparent bg-[#767680]/[0.09] px-3 py-2 text-sm text-[#1C1C1E] outline-hidden transition focus:border-[#007AFF]/40 focus:bg-white focus:ring-2 focus:ring-[#007AFF]/25 dark:bg-[#2C2C2E] dark:text-[#F5F5F7] dark:placeholder:text-[#8E8E93] dark:focus:bg-[#2C2C2E] dark:focus:ring-[#0A84FF]/35"
              autoFocus
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label
                htmlFor="cat-percent"
                className="mb-1.5 block text-sm font-medium text-[#1C1C1E] dark:text-[#F5F5F7]"
              >
                Процент (%)
              </label>
              <input
                id="cat-percent"
                type="text"
                inputMode="decimal"
                value={percent}
                onChange={(e) => setPercent(e.target.value)}
                placeholder="5"
                className="w-full rounded-[11px] border border-transparent bg-[#767680]/[0.09] px-3 py-2 text-sm text-[#1C1C1E] tabular-nums outline-hidden transition focus:border-[#007AFF]/40 focus:bg-white focus:ring-2 focus:ring-[#007AFF]/25 dark:bg-[#2C2C2E] dark:text-[#F5F5F7] dark:focus:bg-[#2C2C2E] dark:focus:ring-[#0A84FF]/35"
              />
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="cat-tag"
                className="mb-1.5 block text-sm font-medium text-[#1C1C1E] dark:text-[#F5F5F7]"
              >
                Нормализованный тег
              </label>
              <select
                id="cat-tag"
                value={tag}
                onChange={(e) => setTag(e.target.value as NormalizedTag)}
                className="w-full rounded-[11px] border border-transparent bg-[#767680]/[0.09] px-3 py-2 text-sm text-[#1C1C1E] outline-hidden transition focus:border-[#007AFF]/40 focus:bg-white focus:ring-2 focus:ring-[#007AFF]/25 dark:bg-[#2C2C2E] dark:text-[#F5F5F7] dark:focus:bg-[#2C2C2E] dark:focus:ring-[#0A84FF]/35"
              >
                {NORMALIZED_TAGS.map((t) => (
                  <option key={t} value={t}>
                    {TAG_EMOJI[t]} {t}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="cat-max-cashback"
              className="mb-1.5 block text-sm font-medium text-[#1C1C1E] dark:text-[#F5F5F7]"
            >
              Лимит кэшбэка по категории, ₽
            </label>
            <input
              id="cat-max-cashback"
              type="text"
              inputMode="numeric"
              value={maxCashback}
              onChange={(e) => setMaxCashback(e.target.value)}
              placeholder="Например: 1000"
              className="w-full rounded-[11px] border border-transparent bg-[#767680]/[0.09] px-3 py-2 text-sm text-[#1C1C1E] tabular-nums outline-hidden transition focus:border-[#007AFF]/40 focus:bg-white focus:ring-2 focus:ring-[#007AFF]/25 dark:bg-[#2C2C2E] dark:text-[#F5F5F7] dark:placeholder:text-[#8E8E93] dark:focus:bg-[#2C2C2E] dark:focus:ring-[#0A84FF]/35"
            />
            <p className="mt-1 text-xs text-[#8E8E93]">
              Если есть ограничение именно на эту категорию, например 1000
              {previewMaxSpend !== null && previewMaxSpend > 0 && (
                <span className="font-medium text-[#0B6E82] dark:text-[#64D2FF]">
                  {' '}
                  · покупки до {formatRubles(previewMaxSpend)}
                </span>
              )}
            </p>
          </div>

          <div>
            <label
              htmlFor="cat-condition"
              className="mb-1.5 block text-sm font-medium text-[#1C1C1E] dark:text-[#F5F5F7]"
            >
              Комментарий / условие (необязательно)
            </label>
            <input
              id="cat-condition"
              type="text"
              maxLength={120}
              value={condition}
              onChange={(e) => setCondition(e.target.value)}
              placeholder="Например: от 1 000 ₽, до 3 000 ₽, только по QR / СБП"
              className="w-full rounded-[11px] border border-transparent bg-[#767680]/[0.09] px-3 py-2 text-sm text-[#1C1C1E] outline-hidden transition focus:border-[#007AFF]/40 focus:bg-white focus:ring-2 focus:ring-[#007AFF]/25 dark:bg-[#2C2C2E] dark:text-[#F5F5F7] dark:placeholder:text-[#8E8E93] dark:focus:bg-[#2C2C2E] dark:focus:ring-[#0A84FF]/35"
            />
          </div>

          {error && (
            <p className="rounded-[10px] bg-[#FF3B30]/10 px-3 py-2 text-xs font-medium text-[#C8231A] dark:bg-[#FF453A]/16 dark:text-[#FF6961]">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-[11px] bg-[#767680]/[0.12] px-4 py-2 text-sm font-medium text-[#1C1C1E] transition hover:bg-[#767680]/[0.18] active:scale-[0.98] dark:bg-[#2C2C2E] dark:text-[#F5F5F7] dark:hover:bg-[#3A3A3C]"
            >
              Отмена
            </button>
            <button
              type="submit"
              className="rounded-[11px] bg-[#007AFF] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#0066D6] active:scale-[0.98] dark:bg-[#0A84FF] dark:hover:bg-[#409CFF]"
            >
              {editingCategory ? 'Сохранить' : 'Добавить'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
