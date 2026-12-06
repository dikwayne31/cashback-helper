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
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs dark:bg-slate-950/75"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              {editingCategory ? 'Редактировать категорию' : 'Новая категория'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {bankTitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            aria-label="Закрыть"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label
              htmlFor="cat-name"
              className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Название категории
            </label>
            <input
              id="cat-name"
              type="text"
              value={rawName}
              onChange={(e) => setRawName(e.target.value)}
              placeholder="Например: Аптеки или Супермаркеты"
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-hidden transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500"
              autoFocus
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label
                htmlFor="cat-percent"
                className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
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
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 tabular-nums outline-hidden transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="cat-tag"
                className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                Нормализованный тег
              </label>
              <select
                id="cat-tag"
                value={tag}
                onChange={(e) => setTag(e.target.value as NormalizedTag)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-hidden transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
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
              className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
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
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 tabular-nums outline-hidden transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500"
            />
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Если есть ограничение именно на эту категорию, например 1000
              {previewMaxSpend !== null && previewMaxSpend > 0 && (
                <span className="font-medium text-teal-700 dark:text-teal-300">
                  {' '}
                  · покупки до {formatRubles(previewMaxSpend)}
                </span>
              )}
            </p>
          </div>

          <div>
            <label
              htmlFor="cat-condition"
              className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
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
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-hidden transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500"
            />
          </div>

          {error && (
            <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-600 dark:bg-rose-500/15 dark:text-rose-300">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              Отмена
            </button>
            <button
              type="submit"
              className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-800 dark:bg-indigo-600 dark:hover:bg-indigo-500"
            >
              {editingCategory ? 'Сохранить' : 'Добавить'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
