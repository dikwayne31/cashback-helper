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
import { useBodyScrollLock } from '../hooks/useBodyScrollLock';

interface AllMerchantsModalProps {
  isOpen: boolean;
  customMerchants: CustomMerchant[];
  onClose: () => void;
  onSelectMerchant: (merchantName: string) => void;
  onUpdateCustomMerchant: (merchant: CustomMerchant) => void;
  onDeleteCustomMerchant: (merchant: CustomMerchant) => void;
  onAddCustomClick: () => void;
  disableEscape?: boolean;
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
  disableEscape = false,
  onNotify,
}: AllMerchantsModalProps) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<ModalFilter>('all');
  const [editing, setEditing] = useState<InlineEditState | null>(null);
  useBodyScrollLock(isOpen);

  useEffect(() => {
    if (!isOpen) return;
    setSearch('');
    setFilter('all');
    setEditing(null);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || disableEscape) return;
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
  }, [isOpen, disableEscape, editing, onClose]);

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
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-0 backdrop-blur-[4px] dark:bg-black/65 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Все магазины"
        onClick={(e) => e.stopPropagation()}
        className="animate-sheet-up flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-[20px] bg-[#F2F2F7] shadow-2xl ring-1 ring-black/[0.06] dark:bg-[#1C1C1E] dark:ring-white/[0.1] sm:max-h-[85dvh] sm:rounded-[20px]"
      >
        {/* Шапка */}
        <div className="flex items-center justify-between gap-3 border-b border-black/[0.07] bg-white px-4 py-3.5 dark:border-white/[0.09] dark:bg-[#1C1C1E] sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-[#007AFF]/12 text-[#007AFF] dark:bg-[#0A84FF]/18 dark:text-[#0A84FF]">
              <Store className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h2 className="truncate text-base font-bold text-[#1C1C1E] dark:text-[#F5F5F7]">
                Все магазины
              </h2>
              <p className="text-xs text-[#636366] dark:text-[#AEAEB2]">
                Встроенная база: {BUILTIN_MERCHANTS.length} · Мои:{' '}
                {customMerchants.length}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-black/[0.06] text-[#6C6C70] transition hover:bg-black/[0.12] active:scale-90 dark:bg-white/[0.12] dark:text-[#AEAEB2] dark:hover:bg-white/[0.2]"
            aria-label="Закрыть список магазинов"
          >
            <X className="h-4 w-4 stroke-[2.2]" />
          </button>
        </div>

        {/* Поиск и фильтр Все / Мои */}
        <div className="space-y-2.5 border-b border-black/[0.07] bg-white px-4 py-3 dark:border-white/[0.09] dark:bg-[#1C1C1E] sm:px-5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#636366] dark:text-[#AEAEB2]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Поиск по названию, MCC или тегу"
              className="h-10 w-full rounded-[11px] bg-[#767680]/[0.12] pl-9 pr-9 text-[15px] text-[#1C1C1E] placeholder:text-[#636366] outline-hidden transition-[background-color,box-shadow] focus:bg-white focus:ring-2 focus:ring-[#007AFF]/35 dark:bg-[#2C2C2E] dark:text-[#F5F5F7] dark:placeholder:text-[#98989D] dark:focus:bg-[#2C2C2E] dark:focus:ring-[#0A84FF]/40"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute right-2.5 top-1/2 flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-full bg-[#8E8E93]/40 text-white hover:bg-[#8E8E93]/60 dark:bg-[#636366]"
                aria-label="Очистить поиск"
              >
                <X className="h-3 w-3 stroke-[2.5]" />
              </button>
            )}
          </div>

          <div className="grid h-9 grid-cols-2 rounded-[10px] bg-[#767680]/[0.12] p-[2px] dark:bg-[#2C2C2E]">
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`inline-flex h-full items-center justify-center rounded-[8px] px-2 text-xs font-semibold whitespace-nowrap transition ${
                filter === 'all'
                  ? 'bg-white text-[#1C1C1E] shadow-[0_1px_3px_rgba(0,0,0,0.12)] dark:bg-[#636366]/85 dark:text-white'
                  : 'text-[#6C6C70] hover:text-[#1C1C1E] dark:text-[#AEAEB2] dark:hover:text-white'
              }`}
            >
              Все ({totalCount})
            </button>
            <button
              type="button"
              onClick={() => setFilter('custom')}
              className={`inline-flex h-full items-center justify-center rounded-[8px] px-2 text-xs font-semibold whitespace-nowrap transition ${
                filter === 'custom'
                  ? 'bg-white text-[#007AFF] shadow-[0_1px_3px_rgba(0,0,0,0.12)] dark:bg-[#636366]/85 dark:text-white'
                  : 'text-[#6C6C70] hover:text-[#1C1C1E] dark:text-[#AEAEB2] dark:hover:text-white'
              }`}
            >
              Мои ({customMerchants.length})
            </button>
          </div>
        </div>

        {/* Список магазинов */}
        <div className="flex-1 overflow-y-auto px-4 py-3 sm:px-5">
          {filteredItems.length === 0 ? (
            <div className="rounded-[14px] bg-white px-4 py-8 text-center ring-1 ring-black/[0.04] dark:bg-[#2C2C2E]/60 dark:ring-white/[0.07]">
              <p className="text-sm font-medium text-[#6C6C70] dark:text-[#AEAEB2]">
                {filter === 'custom' && customMerchants.length === 0
                  ? 'У вас пока нет своих сохранённых магазинов.'
                  : 'По вашему запросу магазины не найдены.'}
              </p>
              {filter === 'custom' && (
                <button
                  type="button"
                  onClick={onAddCustomClick}
                  className="mt-3 inline-flex items-center justify-center gap-1.5 rounded-[11px] bg-[#007AFF] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#0066D6] active:scale-[0.98] dark:bg-[#0A84FF] dark:hover:bg-[#409CFF]"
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
                      className="space-y-2.5 rounded-[14px] bg-white p-3 ring-1 ring-[#007AFF]/35 dark:bg-[#2C2C2E] dark:ring-[#0A84FF]/40"
                    >
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                        <div className="sm:col-span-2">
                          <label className="mb-1 block text-[11px] font-medium text-[#6C6C70] dark:text-[#AEAEB2]">
                            Название
                          </label>
                          <input
                            type="text"
                            value={editing.name}
                            onChange={(e) =>
                              setEditing({ ...editing, name: e.target.value })
                            }
                            className="w-full rounded-[9px] border border-transparent bg-[#767680]/[0.09] px-2.5 py-1.5 text-sm text-[#1C1C1E] outline-hidden focus:border-[#007AFF]/40 focus:bg-white focus:ring-2 focus:ring-[#007AFF]/20 dark:bg-[#1C1C1E] dark:text-[#F5F5F7]"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-[11px] font-medium text-[#6C6C70] dark:text-[#AEAEB2]">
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
                            className="w-full rounded-[9px] border border-transparent bg-[#767680]/[0.09] px-2.5 py-1.5 text-sm text-[#1C1C1E] tabular-nums outline-hidden focus:border-[#007AFF]/40 focus:bg-white focus:ring-2 focus:ring-[#007AFF]/20 dark:bg-[#1C1C1E] dark:text-[#F5F5F7]"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <div>
                          <label className="mb-1 block text-[11px] font-medium text-[#6C6C70] dark:text-[#AEAEB2]">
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
                            className="w-full rounded-[9px] border border-transparent bg-[#767680]/[0.09] px-2.5 py-1.5 text-sm text-[#1C1C1E] outline-hidden focus:border-[#007AFF]/40 focus:bg-white focus:ring-2 focus:ring-[#007AFF]/20 dark:bg-[#1C1C1E] dark:text-[#F5F5F7]"
                          >
                            {NORMALIZED_TAGS.map((t) => (
                              <option key={t} value={t}>
                                {TAG_EMOJI[t]} {t}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="mb-1 block text-[11px] font-medium text-[#6C6C70] dark:text-[#AEAEB2]">
                            Заметка
                          </label>
                          <input
                            type="text"
                            maxLength={120}
                            value={editing.note}
                            onChange={(e) =>
                              setEditing({ ...editing, note: e.target.value })
                            }
                            className="w-full rounded-[9px] border border-transparent bg-[#767680]/[0.09] px-2.5 py-1.5 text-sm text-[#1C1C1E] outline-hidden focus:border-[#007AFF]/40 focus:bg-white focus:ring-2 focus:ring-[#007AFF]/20 dark:bg-[#1C1C1E] dark:text-[#F5F5F7]"
                          />
                        </div>
                      </div>

                      {editing.error && (
                        <p className="rounded-[9px] bg-[#FF3B30]/10 px-2.5 py-1 text-xs font-medium text-[#C8231A] dark:bg-[#FF453A]/16 dark:text-[#FF6961]">
                          {editing.error}
                        </p>
                      )}

                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditing(null)}
                          className="rounded-[9px] bg-[#767680]/[0.12] px-3 py-1.5 text-xs font-medium text-[#1C1C1E] hover:bg-[#767680]/[0.18] dark:bg-[#3A3A3C] dark:text-[#F5F5F7]"
                        >
                          Отмена
                        </button>
                        <button
                          type="submit"
                          className="rounded-[9px] bg-[#007AFF] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0066D6] dark:bg-[#0A84FF] dark:hover:bg-[#409CFF]"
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
                    className="flex items-start justify-between gap-2 rounded-[13px] bg-white px-3 py-2.5 ring-1 ring-black/[0.04] transition hover:bg-white/80 dark:bg-[#2C2C2E]/75 dark:ring-white/[0.07] dark:hover:bg-[#2C2C2E]"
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
                        <span className="text-sm font-semibold text-[#1C1C1E] dark:text-[#F5F5F7]">
                          {item.name}
                        </span>
                        {item.source === 'custom' && (
                          <span className="inline-flex items-center whitespace-nowrap rounded-md bg-[#007AFF]/12 px-1.5 py-0.5 text-[11px] font-semibold text-[#007AFF] dark:bg-[#0A84FF]/18 dark:text-[#64D2FF]">
                            Мой
                          </span>
                        )}
                      </div>

                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-md bg-black/[0.05] px-1.5 py-0.5 text-[11px] font-medium text-[#6C6C70] dark:bg-white/[0.08] dark:text-[#AEAEB2]">
                          <span>{TAG_EMOJI[item.tag]}</span>
                          <span>{item.tag}</span>
                        </span>
                        {item.mccs.map((code) => (
                          <span
                            key={code}
                            className="inline-flex items-center whitespace-nowrap rounded-md bg-black/[0.05] px-1.5 py-0.5 text-[11px] font-semibold text-[#1C1C1E] tabular-nums dark:bg-white/[0.08] dark:text-[#F5F5F7]"
                          >
                            MCC {code}
                          </span>
                        ))}
                      </div>

                      {item.note && (
                        <p className="mt-1 text-xs leading-snug text-[#636366] dark:text-[#AEAEB2]">
                          {item.note}
                        </p>
                      )}
                    </button>

                    {item.customMerchant && (
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => startEdit(item.customMerchant!)}
                          className="rounded-lg p-1.5 text-[#636366] transition-colors hover:bg-black/[0.05] hover:text-[#1C1C1E] dark:text-[#AEAEB2] dark:hover:bg-white/[0.08] dark:hover:text-white"
                          title="Редактировать"
                          aria-label={`Редактировать ${item.name}`}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onDeleteCustomMerchant(item.customMerchant!)
                          }
                          className="rounded-lg p-1.5 text-[#636366] transition-colors hover:bg-[#FF3B30]/10 hover:text-[#FF3B30] dark:text-[#AEAEB2] dark:hover:bg-[#FF453A]/15 dark:hover:text-[#FF453A]"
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
