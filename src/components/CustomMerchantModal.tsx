import { FormEvent, useEffect, useState } from 'react';
import { Store, X } from 'lucide-react';
import {
  CustomMerchant,
  NORMALIZED_TAGS,
  NormalizedTag,
  TAG_EMOJI,
} from '../types';

interface CustomMerchantModalProps {
  isOpen: boolean;
  editingMerchant: CustomMerchant | null;
  initialQuery?: string;
  onSave: (data: {
    editingId: string | null;
    name: string;
    mcc: string;
    tag: NormalizedTag;
    note?: string;
  }) => void;
  onClose: () => void;
}

export function CustomMerchantModal({
  isOpen,
  editingMerchant,
  initialQuery = '',
  onSave,
  onClose,
}: CustomMerchantModalProps) {
  const [name, setName] = useState('');
  const [mcc, setMcc] = useState('');
  const [tag, setTag] = useState<NormalizedTag>('Супермаркеты');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    if (editingMerchant) {
      setName(editingMerchant.name);
      setMcc(editingMerchant.mcc);
      setTag(editingMerchant.tag);
      setNote(editingMerchant.note ?? '');
    } else {
      const trimmed = initialQuery.trim();
      const digitsOnly = trimmed.replace(/\s+/g, '');
      const isMcc = /^\d{4}$/.test(digitsOnly);
      setName(isMcc ? '' : trimmed);
      setMcc(isMcc ? digitsOnly : '');
      setTag('Супермаркеты');
      setNote('');
    }
    setError('');
  }, [isOpen, editingMerchant, initialQuery]);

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

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    const cleanMcc = mcc.trim();
    if (!cleanName) {
      setError('Укажите название магазина');
      return;
    }
    if (!/^\d{4}$/.test(cleanMcc)) {
      setError('MCC должен состоять ровно из 4 цифр');
      return;
    }

    const cleanNote = note.trim();
    onSave({
      editingId: editingMerchant ? editingMerchant.id : null,
      name: cleanName,
      mcc: cleanMcc,
      tag,
      ...(cleanNote ? { note: cleanNote } : {}),
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-0 backdrop-blur-xs dark:bg-slate-950/75 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={
          editingMerchant ? 'Редактировать магазин' : 'Добавить свой магазин'
        }
        onClick={(e) => e.stopPropagation()}
        className="animate-sheet-up w-full overflow-hidden rounded-t-2xl bg-white shadow-xl ring-1 ring-slate-200 pb-[max(1rem,env(safe-area-inset-bottom))] dark:bg-slate-900 dark:ring-slate-800 sm:max-w-md sm:rounded-2xl sm:pb-0"
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3.5 dark:border-slate-800 sm:px-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400">
              <Store className="h-4 w-4" />
            </div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              {editingMerchant ? 'Редактировать магазин' : 'Свой магазин и MCC'}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            aria-label="Закрыть"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5 p-4 sm:p-5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Название магазина
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Например: У дома Пекарня"
                autoFocus
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-hidden focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                MCC (4 цифры)
              </label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={4}
                value={mcc}
                onChange={(e) =>
                  setMcc(e.target.value.replace(/[^\d]/g, '').slice(0, 4))
                }
                placeholder="5499"
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 tabular-nums outline-hidden focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Тег категории
            </label>
            <select
              value={tag}
              onChange={(e) => setTag(e.target.value as NormalizedTag)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-hidden focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              {NORMALIZED_TAGS.map((t) => (
                <option key={t} value={t}>
                  {TAG_EMOJI[t]} {t}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Заметка (необязательно)
            </label>
            <input
              type="text"
              maxLength={120}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Например: терминал иногда бьёт 5499"
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-hidden focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500"
            />
          </div>

          {error && (
            <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-600 dark:bg-rose-500/15 dark:text-rose-300">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              Отмена
            </button>
            <button
              type="submit"
              className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700 dark:hover:bg-indigo-500"
            >
              {editingMerchant ? 'Сохранить' : 'Добавить'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
