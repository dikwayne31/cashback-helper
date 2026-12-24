import { FormEvent, useEffect, useState } from 'react';
import { Store, X } from 'lucide-react';
import {
  CustomMerchant,
  NORMALIZED_TAGS,
  NormalizedTag,
  TAG_EMOJI,
} from '../types';
import { useBodyScrollLock } from '../hooks/useBodyScrollLock';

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
  useBodyScrollLock(isOpen);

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
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-0 backdrop-blur-[4px] dark:bg-black/65 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={
          editingMerchant ? 'Редактировать магазин' : 'Добавить свой магазин'
        }
        onClick={(e) => e.stopPropagation()}
        className="animate-sheet-up flex max-h-[90dvh] w-full flex-col overflow-hidden rounded-t-[20px] bg-white shadow-2xl ring-1 ring-black/[0.06] pb-[max(1rem,env(safe-area-inset-bottom))] dark:bg-[#1C1C1E] dark:ring-white/[0.1] sm:max-w-md sm:rounded-[20px] sm:pb-0"
      >
        <div className="flex shrink-0 items-center justify-between border-b border-black/[0.07] px-4 py-3.5 dark:border-white/[0.09] sm:px-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-[#007AFF]/12 text-[#007AFF] dark:bg-[#0A84FF]/18 dark:text-[#0A84FF]">
              <Store className="h-4 w-4" />
            </div>
            <h2 className="text-base font-bold text-[#1C1C1E] dark:text-[#F5F5F7]">
              {editingMerchant ? 'Редактировать магазин' : 'Свой магазин и MCC'}
            </h2>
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

        <form onSubmit={handleSubmit} className="flex-1 space-y-3.5 overflow-y-auto p-4 sm:p-5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-[#6C6C70] dark:text-[#AEAEB2]">
                Название магазина
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Например: У дома Пекарня"
                autoFocus
                className="w-full rounded-[11px] border border-transparent bg-[#767680]/[0.09] px-3 py-2 text-sm text-[#1C1C1E] outline-hidden transition focus:border-[#007AFF]/40 focus:bg-white focus:ring-2 focus:ring-[#007AFF]/25 dark:bg-[#2C2C2E] dark:text-[#F5F5F7] dark:placeholder:text-[#8E8E93] dark:focus:bg-[#2C2C2E] dark:focus:ring-[#0A84FF]/35"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[#6C6C70] dark:text-[#AEAEB2]">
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
                className="w-full rounded-[11px] border border-transparent bg-[#767680]/[0.09] px-3 py-2 text-sm text-[#1C1C1E] tabular-nums outline-hidden transition focus:border-[#007AFF]/40 focus:bg-white focus:ring-2 focus:ring-[#007AFF]/25 dark:bg-[#2C2C2E] dark:text-[#F5F5F7] dark:placeholder:text-[#8E8E93] dark:focus:bg-[#2C2C2E] dark:focus:ring-[#0A84FF]/35"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[#6C6C70] dark:text-[#AEAEB2]">
              Тег категории
            </label>
            <select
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

          <div>
            <label className="mb-1 block text-xs font-medium text-[#6C6C70] dark:text-[#AEAEB2]">
              Заметка (необязательно)
            </label>
            <input
              type="text"
              maxLength={120}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Например: терминал иногда бьёт 5499"
              className="w-full rounded-[11px] border border-transparent bg-[#767680]/[0.09] px-3 py-2 text-sm text-[#1C1C1E] outline-hidden transition focus:border-[#007AFF]/40 focus:bg-white focus:ring-2 focus:ring-[#007AFF]/25 dark:bg-[#2C2C2E] dark:text-[#F5F5F7] dark:placeholder:text-[#8E8E93] dark:focus:bg-[#2C2C2E] dark:focus:ring-[#0A84FF]/35"
            />
          </div>

          {error && (
            <p className="rounded-[10px] bg-[#FF3B30]/10 px-3 py-2 text-xs font-medium text-[#C8231A] dark:bg-[#FF453A]/16 dark:text-[#FF6961]">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-1">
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
              {editingMerchant ? 'Сохранить' : 'Добавить'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
