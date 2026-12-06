import { FormEvent, useEffect, useMemo, useState } from 'react';
import { Pencil, Plus, Search, Store, Trash2, X } from 'lucide-react';
import { BUILTIN_MERCHANTS, MCC_CODES } from '../data/mccDatabase';
import {
  CustomMerchant,
  NORMALIZED_TAGS,
  NormalizedTag,
  TAG_EMOJI,
} from '../types';
import { normalizeSearchText } from '../utils/mccSearch';

interface AllMerchantsModalProps {
  isOpen: boolean;
  customMerchants: CustomMerchant[];
  onClose: () => void;
  onSelectMerchant: (merchantName: string) => void;
  onUpdateCustomMerchant: (merchant: CustomMerchant) => void;
  onDeleteCustomMerchant: (id: string) => void;
  onAddCustomClick: () => void;
  onNotify: (message: string, tone?: 'info' | 'warning' | 'success') => void;
}

type ModalFilter = 'all' | 'custom';

interface InlineEditState {
  id: string;
  name: string;
  mcc: string;
  tag: NormalizedTag;
  note: string;
  error: string;
}

interface UnifiedMerchantItem {
  key: string;
  source: 'custom' | 'builtin';
  name: string;
  aliases?: string[];
  mccs: string[];
  tag: NormalizedTag;
  note?: string;
  customMerchant?: CustomMerchant;
}

export function AllMerchantsModal({
  isOpen,
  customMerchants,
  onClose,
  onSelectMerchant,
  onUpdateCustomMerchant,
  onDeleteCustomMerchant,
  onAddCustomClick,
  onNotify,
}: AllMerchantsModalProps) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<ModalFilter>('all');
  const [editing, setEditing] = useState<InlineEditState | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setSearch('');
    setFilter('all');
    setEditing(null);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (editing) {
          setEditing(null);
        } else {
          onClose();
        }
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, editing, onClose]);

  const allItems = useMemo<UnifiedMerchantItem[]>(() => {
    const customItems: UnifiedMerchantItem[] = [...customMerchants]
      .sort((a, b) => a.name.localeCompare(b.name, 'ru'))
      .map((cm) => ({
        key: `custom-${cm.id}`,
        source: 'custom',
        name: cm.name,
        mccs: [cm.mcc],
        tag: cm.tag,
        note: cm.note,
        customMerchant: cm,
      }));

    const builtinItems: UnifiedMerchantItem[] = [...BUILTIN_MERCHANTS]
      .sort((a, b) => a.name.localeCompare(b.name, 'ru'))
      .map((bm) => ({
        key: `builtin-${bm.id}`,
        source: 'builtin',
        name: bm.name,
        aliases: bm.aliases,
        mccs: bm.mccs,
        tag: bm.tag,
        note: bm.warning,
      }));

    return [...customItems, ...builtinItems];
  }, [customMerchants]);

  const filteredItems = useMemo(() => {
    const base =
      filter === 'custom'
        ? allItems.filter((item) => item.source === 'custom')
        : allItems;

    const trimmed = search.trim();
    if (!trimmed) return base;

    const normQuery = normalizeSearchText(trimmed);
    const digitsQuery = trimmed.replace(/\s+/g, '');

    return base.filter((item) => {
      if (digitsQuery && item.mccs.some((code) => code.includes(digitsQuery))) {
        return true;
      }

      const mccNames = item.mccs
        .map((code) => MCC_CODES[code]?.name ?? '')
        .filter(Boolean);

      const searchableFields = [
        item.name,
        item.tag,
        ...(item.aliases ?? []),
        ...mccNames,
      ];

      return searchableFields.some((field) => {
        const norm = normalizeSearchText(field);
        return normQuery.length > 0 && norm.includes(normQuery);
      });
    });
  }, [allItems, filter, search]);

  if (!isOpen) return null;

  const totalCount = customMerchants.length + BUILTIN_MERCHANTS.length;

  const startEdit = (cm: CustomMerchant) => {
    setEditing({
      id: cm.id,
      name: cm.name,
      mcc: cm.mcc,
      tag: cm.tag,
      note: cm.note ?? '',
      error: '',
    });
  };

  const handleSaveEdit = (e: FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const cleanName = editing.name.trim();
    const cleanMcc = editing.mcc.trim();
    if (!cleanName) {
      setEditing({ ...editing, error: 'Укажите название магазина' });
      return;
    }
    if (!/^\d{4}$/.test(cleanMcc)) {
      setEditing({ ...editing, error: 'MCC должен состоять ровно из 4 цифр' });
      return;
    }

    const cleanNote = editing.note.trim();
    onUpdateCustomMerchant({
      id: editing.id,
      name: cleanName,
      mcc: cleanMcc,
      tag: editing.tag,
      ...(cleanNote ? { note: cleanNote } : {}),
    });
    onNotify(`Магазин «${cleanName}» обновлён`, 'success');
    setEditing(null);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-0 backdrop-blur-xs dark:bg-slate-950/75 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Все магазины"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl bg-white shadow-xl ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800 sm:max-h-[85dvh] sm:rounded-2xl"
      >
        {/* Шапка */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3.5 dark:border-slate-800 sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400">
              <Store className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h2 className="truncate text-base font-bold text-slate-900 dark:text-slate-100">
                Все магазины
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Встроенная база: {BUILTIN_MERCHANTS.length} · Мои:{' '}
                {customMerchants.length}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="shrink-0 rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            aria-label="Закрыть список магазинов"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Поиск и фильтр Все / Мои */}
        <div className="space-y-2.5 border-b border-slate-100 bg-slate-50/60 px-4 py-3 dark:border-slate-800 dark:bg-slate-900/60 sm:px-5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-slate-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Поиск по названию, MCC или тегу"
              className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-9 text-sm text-slate-900 outline-hidden transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-700 dark:hover:text-slate-200"
                aria-label="Очистить поиск"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="grid h-9 grid-cols-2 rounded-xl bg-slate-200/70 p-1 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`inline-flex h-full items-center justify-center rounded-lg px-2 text-xs font-semibold whitespace-nowrap transition ${
                filter === 'all'
                  ? 'bg-white text-slate-900 shadow-2xs dark:bg-slate-700 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              Все ({totalCount})
            </button>
            <button
              type="button"
              onClick={() => setFilter('custom')}
              className={`inline-flex h-full items-center justify-center rounded-lg px-2 text-xs font-semibold whitespace-nowrap transition ${
                filter === 'custom'
                  ? 'bg-white text-indigo-700 shadow-2xs dark:bg-slate-700 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              Мои ({customMerchants.length})
            </button>
          </div>
        </div>

        {/* Список магазинов */}
        <div className="flex-1 overflow-y-auto px-4 py-3 sm:px-5">
          {filteredItems.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-8 text-center dark:border-slate-700 dark:bg-slate-800/40">
              <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
                {filter === 'custom' && customMerchants.length === 0
                  ? 'У вас пока нет своих сохранённых магазинов.'
                  : 'По вашему запросу магазины не найдены.'}
              </p>
              {filter === 'custom' && (
                <button
                  type="button"
                  onClick={onAddCustomClick}
                  className="mt-3 inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700 dark:hover:bg-indigo-500"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Добавить свой магазин</span>
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-2">
              {filteredItems.map((item) => {
                const isEditingThis =
                  Boolean(editing) &&
                  item.customMerchant &&
                  editing?.id === item.customMerchant.id;

                if (isEditingThis && editing) {
                  return (
                    <form
                      key={item.key}
                      onSubmit={handleSaveEdit}
                      className="space-y-2.5 rounded-xl border border-indigo-200 bg-indigo-50/40 p-3 dark:border-indigo-500/30 dark:bg-indigo-500/10"
                    >
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                        <div className="sm:col-span-2">
                          <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-300">
                            Название
                          </label>
                          <input
                            type="text"
                            value={editing.name}
                            onChange={(e) =>
                              setEditing({ ...editing, name: e.target.value })
                            }
                            className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm text-slate-900 outline-hidden focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-300">
                            MCC (4 цифры)
                          </label>
                          <input
                            type="text"
                            inputMode="numeric"
                            maxLength={4}
                            value={editing.mcc}
                            onChange={(e) =>
                              setEditing({
                                ...editing,
                                mcc: e.target.value
                                  .replace(/[^\d]/g, '')
                                  .slice(0, 4),
                              })
                            }
                            className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm text-slate-900 tabular-nums outline-hidden focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <div>
                          <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-300">
                            Тег
                          </label>
                          <select
                            value={editing.tag}
                            onChange={(e) =>
                              setEditing({
                                ...editing,
                                tag: e.target.value as NormalizedTag,
                              })
                            }
                            className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm text-slate-900 outline-hidden focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                          >
                            {NORMALIZED_TAGS.map((t) => (
                              <option key={t} value={t}>
                                {TAG_EMOJI[t]} {t}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-300">
                            Заметка
                          </label>
                          <input
                            type="text"
                            maxLength={120}
                            value={editing.note}
                            onChange={(e) =>
                              setEditing({ ...editing, note: e.target.value })
                            }
                            className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm text-slate-900 outline-hidden focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                          />
                        </div>
                      </div>

                      {editing.error && (
                        <p className="rounded-lg bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-600 dark:bg-rose-500/15 dark:text-rose-300">
                          {editing.error}
                        </p>
                      )}

                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditing(null)}
                          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                        >
                          Отмена
                        </button>
                        <button
                          type="submit"
                          className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 dark:hover:bg-indigo-500"
                        >
                          Сохранить
                        </button>
                      </div>
                    </form>
                  );
                }

                return (
                  <div
                    key={item.key}
                    className="flex items-start justify-between gap-2 rounded-xl border border-slate-200/90 bg-white px-3 py-2.5 transition hover:border-slate-300 hover:bg-slate-50/70 dark:border-slate-800 dark:bg-slate-900/70 dark:hover:border-slate-700 dark:hover:bg-slate-800/70"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onSelectMerchant(item.name);
                        onClose();
                      }}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {item.name}
                        </span>
                        {item.source === 'custom' && (
                          <span className="inline-flex items-center whitespace-nowrap rounded-md bg-indigo-50 px-1.5 py-0.5 text-[11px] font-semibold text-indigo-700 ring-1 ring-indigo-200/80 dark:bg-indigo-500/15 dark:text-indigo-300 dark:ring-indigo-500/30">
                            Мой
                          </span>
                        )}
                      </div>

                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                          <span>{TAG_EMOJI[item.tag]}</span>
                          <span>{item.tag}</span>
                        </span>
                        {item.mccs.map((code) => (
                          <span
                            key={code}
                            className="inline-flex items-center whitespace-nowrap rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-800 dark:bg-slate-800 dark:text-slate-200"
                          >
                            MCC {code}
                          </span>
                        ))}
                      </div>

                      {item.note && (
                        <p className="mt-1 text-xs leading-snug text-slate-500 dark:text-slate-400">
                          {item.note}
                        </p>
                      )}
                    </button>

                    {item.customMerchant && (
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => startEdit(item.customMerchant!)}
                          className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                          title="Редактировать"
                          aria-label={`Редактировать ${item.name}`}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteCustomMerchant(item.customMerchant!.id);
                            onNotify(
                              `«${item.customMerchant!.name}» удалён из вашей базы`,
                              'info'
                            );
                          }}
                          className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/15 dark:hover:text-rose-400"
                          title="Удалить"
                          aria-label={`Удалить ${item.name}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
