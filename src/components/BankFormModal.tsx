import { FormEvent, useEffect, useState } from 'react';
import { CreditCard, X } from 'lucide-react';
import { Bank, OWNERS, Owner } from '../types';
import { useBodyScrollLock } from '../hooks/useBodyScrollLock';

interface BankFormModalProps {
  isOpen: boolean;
  editingBank: Bank | null;
  defaultOwner?: Owner;
  onSave: (data: {
    name: string;
    owner: Owner;
    limit: number;
    note: string;
    hasCreditCard: boolean;
  }) => void;
  onClose: () => void;
}

export function BankFormModal({
  isOpen,
  editingBank,
  defaultOwner = 'Дима',
  onSave,
  onClose,
}: BankFormModalProps) {
  const [name, setName] = useState('');
  const [owner, setOwner] = useState<Owner>(defaultOwner);
  const [limit, setLimit] = useState('3');
  const [note, setNote] = useState('');
  const [hasCreditCard, setHasCreditCard] = useState(false);
  const [error, setError] = useState('');
  useBodyScrollLock(isOpen);

  useEffect(() => {
    if (!isOpen) return;
    if (editingBank) {
      setName(editingBank.name);
      setOwner(editingBank.owner);
      setLimit(String(editingBank.limit));
      setNote(editingBank.note);
      setHasCreditCard(Boolean(editingBank.hasCreditCard));
    } else {
      setName('');
      setOwner(defaultOwner);
      setLimit('3');
      setNote('');
      setHasCreditCard(false);
    }
    setError('');
  }, [isOpen, editingBank, defaultOwner]);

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
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('Введите название банка');
      return;
    }
    const parsedLimit = Number(limit);
    if (!Number.isFinite(parsedLimit) || parsedLimit < 1 || parsedLimit > 20) {
      setError('Лимит категорий должен быть от 1 до 20');
      return;
    }

    onSave({
      name: trimmedName,
      owner,
      limit: Math.round(parsedLimit),
      note: note.trim(),
      hasCreditCard,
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
          <h2 className="text-lg font-bold text-[#1C1C1E] dark:text-[#F5F5F7]">
            {editingBank ? 'Редактировать банк' : 'Добавить банк'}
          </h2>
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
            <label className="mb-1.5 block text-sm font-medium text-[#1C1C1E] dark:text-[#F5F5F7]">
              Владелец карты
            </label>
            <div className="grid grid-cols-2 gap-2">
              {OWNERS.map((item) => {
                const active = owner === item;
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setOwner(item)}
                    className={`rounded-[11px] px-3 py-2 text-sm font-semibold transition active:scale-[0.98] ${
                      active
                        ? item === 'Дима'
                          ? 'bg-[#007AFF]/12 text-[#007AFF] ring-1 ring-[#007AFF]/45 dark:bg-[#0A84FF]/20 dark:text-[#64D2FF] dark:ring-[#0A84FF]/50'
                          : 'bg-[#FF2D55]/12 text-[#D70039] ring-1 ring-[#FF2D55]/45 dark:bg-[#FF375F]/20 dark:text-[#FF6482] dark:ring-[#FF375F]/50'
                        : 'bg-[#767680]/[0.09] text-[#6C6C70] hover:bg-[#767680]/[0.15] dark:bg-[#2C2C2E] dark:text-[#AEAEB2] dark:hover:bg-[#3A3A3C]'
                    }`}
                  >
                    {item}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label
                htmlFor="bank-name"
                className="mb-1.5 block text-sm font-medium text-[#1C1C1E] dark:text-[#F5F5F7]"
              >
                Название банка
              </label>
              <input
                id="bank-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Например: Т-Банк"
                className="w-full rounded-[11px] border border-transparent bg-[#767680]/[0.09] px-3 py-2 text-sm text-[#1C1C1E] outline-hidden transition focus:border-[#007AFF]/40 focus:bg-white focus:ring-2 focus:ring-[#007AFF]/25 dark:bg-[#2C2C2E] dark:text-[#F5F5F7] dark:placeholder:text-[#8E8E93] dark:focus:bg-[#2C2C2E] dark:focus:ring-[#0A84FF]/35"
                autoFocus
              />
            </div>

            <div>
              <label
                htmlFor="bank-limit"
                className="mb-1.5 block text-sm font-medium text-[#1C1C1E] dark:text-[#F5F5F7]"
              >
                Лимит слотов
              </label>
              <input
                id="bank-limit"
                type="number"
                min={1}
                max={20}
                value={limit}
                onChange={(e) => setLimit(e.target.value)}
                className="w-full rounded-[11px] border border-transparent bg-[#767680]/[0.09] px-3 py-2 text-sm text-[#1C1C1E] tabular-nums outline-hidden transition focus:border-[#007AFF]/40 focus:bg-white focus:ring-2 focus:ring-[#007AFF]/25 dark:bg-[#2C2C2E] dark:text-[#F5F5F7] dark:focus:bg-[#2C2C2E] dark:focus:ring-[#0A84FF]/35"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="bank-note"
              className="mb-1.5 block text-sm font-medium text-[#1C1C1E] dark:text-[#F5F5F7]"
            >
              Постоянная заметка (необязательно)
            </label>
            <textarea
              id="bank-note"
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Например: На кредитку действуют все кэшбэки"
              className="w-full resize-none rounded-[11px] border border-transparent bg-[#767680]/[0.09] px-3 py-2 text-sm text-[#1C1C1E] outline-hidden transition focus:border-[#007AFF]/40 focus:bg-white focus:ring-2 focus:ring-[#007AFF]/25 dark:bg-[#2C2C2E] dark:text-[#F5F5F7] dark:placeholder:text-[#8E8E93] dark:focus:bg-[#2C2C2E] dark:focus:ring-[#0A84FF]/35"
            />
          </div>

          <label className="flex cursor-pointer items-start gap-3 rounded-[12px] bg-[#F2F2F7]/90 p-3 transition hover:bg-[#F2F2F7] dark:bg-[#2C2C2E]/70 dark:hover:bg-[#2C2C2E]">
            <input
              type="checkbox"
              checked={hasCreditCard}
              onChange={(e) => setHasCreditCard(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-black/20 accent-[#007AFF] dark:accent-[#0A84FF]"
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 text-sm font-medium text-[#1C1C1E] dark:text-[#F5F5F7]">
                <CreditCard className="h-4 w-4 text-[#AF52DE] dark:text-[#DA8FFF]" />
                <span>Есть кредитная карта</span>
              </div>
              <p className="mt-0.5 text-xs leading-relaxed text-[#8E8E93]">
                Если выключено, категории только для кредиток игнорируются при распознавании
              </p>
            </div>
          </label>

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
              {editingBank ? 'Сохранить' : 'Добавить'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
