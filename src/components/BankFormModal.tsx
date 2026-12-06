import { FormEvent, useEffect, useState } from 'react';
import { CreditCard, X } from 'lucide-react';
import { Bank, OWNERS, Owner } from '../types';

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
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            {editingBank ? 'Редактировать банк' : 'Добавить банк'}
          </h2>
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
            <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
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
                    className={`rounded-xl border px-3 py-2 text-sm font-medium transition ${
                      active
                        ? item === 'Дима'
                          ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:border-indigo-400/60 dark:bg-indigo-500/20 dark:text-indigo-200'
                          : 'border-rose-500 bg-rose-50 text-rose-700 dark:border-rose-400/60 dark:bg-rose-500/20 dark:text-rose-200'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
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
                className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                Название банка
              </label>
              <input
                id="bank-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Например: Т-Банк"
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-hidden transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500"
                autoFocus
              />
            </div>

            <div>
              <label
                htmlFor="bank-limit"
                className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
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
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 tabular-nums outline-hidden transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="bank-note"
              className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Постоянная заметка (необязательно)
            </label>
            <textarea
              id="bank-note"
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Например: На кредитку действуют все кэшбэки"
              className="w-full resize-none rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-hidden transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500"
            />
          </div>

          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3 transition hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/60 dark:hover:border-slate-600 dark:hover:bg-slate-800">
            <input
              type="checkbox"
              checked={hasCreditCard}
              onChange={(e) => setHasCreditCard(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-900"
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 text-sm font-medium text-slate-800 dark:text-slate-100">
                <CreditCard className="h-4 w-4 text-violet-600 dark:text-violet-400" />
                <span>Есть кредитная карта</span>
              </div>
              <p className="mt-0.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                Если выключено, категории только для кредиток игнорируются при распознавании
              </p>
            </div>
          </label>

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
              {editingBank ? 'Сохранить' : 'Добавить'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
