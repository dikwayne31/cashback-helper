import { FormEvent, useEffect, useState } from 'react';
import {
  Cloud,
  Eye,
  EyeOff,
  KeyRound,
  Monitor,
  Moon,
  Pencil,
  Plus,
  RotateCcw,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import {
  AppSettings,
  Bank,
  DEFAULT_GEMINI_MODEL,
  GEMINI_MODEL_PRESETS,
  OWNERS,
  ThemeMode,
} from '../types';

interface SettingsModalProps {
  isOpen: boolean;
  settings: AppSettings;
  banks: Bank[];
  themeMode: ThemeMode;
  onChangeThemeMode: (mode: ThemeMode) => void;
  onSaveSettings: (settings: AppSettings) => void;
  onAddBank: () => void;
  onEditBank: (bank: Bank) => void;
  onDeleteBank: (bank: Bank) => void;
  onResetDefaultBanks: () => void;
  onClose: () => void;
}

const THEME_OPTIONS: Array<{
  mode: ThemeMode;
  label: string;
  icon: typeof Sun;
}> = [
  { mode: 'light', label: 'Светлая', icon: Sun },
  { mode: 'dark', label: 'Тёмная', icon: Moon },
  { mode: 'system', label: 'Авто', icon: Monitor },
];

export function SettingsModal({
  isOpen,
  settings,
  banks,
  themeMode,
  onChangeThemeMode,
  onSaveSettings,
  onAddBank,
  onEditBank,
  onDeleteBank,
  onResetDefaultBanks,
  onClose,
}: SettingsModalProps) {
  const [apiKey, setApiKey] = useState(settings.geminiApiKey);
  const [model, setModel] = useState(settings.geminiModel);
  const [supabaseUrl, setSupabaseUrl] = useState(settings.supabaseUrl);
  const [supabaseAnonKey, setSupabaseAnonKey] = useState(
    settings.supabaseAnonKey
  );
  const [showKey, setShowKey] = useState(false);
  const [showSupabaseKey, setShowSupabaseKey] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setApiKey(settings.geminiApiKey);
    setModel(settings.geminiModel);
    setSupabaseUrl(settings.supabaseUrl);
    setSupabaseAnonKey(settings.supabaseAnonKey);
    setShowKey(false);
    setShowSupabaseKey(false);
  }, [isOpen, settings]);

  if (!isOpen) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSaveSettings({
      geminiApiKey: apiKey.trim(),
      geminiModel: model.trim() || DEFAULT_GEMINI_MODEL,
      supabaseUrl: supabaseUrl.trim().replace(/\/+$/, ''),
      supabaseAnonKey: supabaseAnonKey.trim(),
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs dark:bg-slate-950/75"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-xl ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 dark:border-slate-800">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            Настройки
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

        <div className="flex-1 space-y-6 overflow-y-auto p-5">
          {/* Секция темы оформления (хранится только локально на устройстве) */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/40">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sun className="h-4 w-4 text-amber-500 dark:text-amber-400" />
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Тема оформления
                </h3>
              </div>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Сохраняется только на этом устройстве
              </span>
            </div>

            <div
              className="grid grid-cols-3 rounded-xl bg-slate-200/70 p-1 dark:bg-slate-800"
              role="radiogroup"
              aria-label="Тема оформления"
            >
              {THEME_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const active = themeMode === opt.mode;
                return (
                  <button
                    key={opt.mode}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => onChangeThemeMode(opt.mode)}
                    className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-semibold whitespace-nowrap transition sm:text-sm ${
                      active
                        ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <form id="settings-form" onSubmit={handleSubmit} className="space-y-4">
            {/* Секция Gemini API */}
            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/40">
              <div className="mb-3 flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Gemini API для распознавания скриншотов
                </h3>
              </div>

              <div className="space-y-3.5">
                <div>
                  <label
                    htmlFor="gemini-api-key"
                    className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Gemini API Key (хранится только локально в браузере)
                  </label>
                  <div className="relative">
                    <input
                      id="gemini-api-key"
                      type={showKey ? 'text' : 'password'}
                      value={apiKey}
                      onChange={(e) => setApiKey(e.target.value)}
                      placeholder="AIzaSy..."
                      autoComplete="off"
                      className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-3 pr-10 text-sm text-slate-900 outline-hidden transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500"
                    />
                    <button
                      type="button"
                      onClick={() => setShowKey((prev) => !prev)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                      aria-label={showKey ? 'Скрыть ключ' : 'Показать ключ'}
                    >
                      {showKey ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="gemini-model"
                    className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Модель Gemini
                  </label>
                  <div className="mb-2 flex flex-wrap gap-1.5">
                    {GEMINI_MODEL_PRESETS.map((preset) => {
                      const active = model === preset;
                      return (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setModel(preset)}
                          className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                            active
                              ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:border-indigo-400/60 dark:bg-indigo-500/20 dark:text-indigo-300'
                              : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                          }`}
                        >
                          {preset}
                        </button>
                      );
                    })}
                  </div>
                  <input
                    id="gemini-model"
                    type="text"
                    value={model}
                    onChange={(e) => setModel(e.target.value)}
                    placeholder={DEFAULT_GEMINI_MODEL}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-hidden transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500"
                  />
                </div>
              </div>
            </div>

            {/* Секция Supabase */}
            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/40">
              <div className="mb-3 flex items-center gap-2">
                <Cloud className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Облачная синхронизация (Supabase)
                </h3>
              </div>

              <div className="space-y-3.5">
                <div>
                  <label
                    htmlFor="supabase-url"
                    className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Supabase URL
                  </label>
                  <input
                    id="supabase-url"
                    type="url"
                    value={supabaseUrl}
                    onChange={(e) => setSupabaseUrl(e.target.value)}
                    placeholder="https://your-project.supabase.co"
                    autoComplete="off"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-hidden transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500"
                  />
                </div>

                <div>
                  <label
                    htmlFor="supabase-anon-key"
                    className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Supabase Anon Key
                  </label>
                  <div className="relative">
                    <input
                      id="supabase-anon-key"
                      type={showSupabaseKey ? 'text' : 'password'}
                      value={supabaseAnonKey}
                      onChange={(e) => setSupabaseAnonKey(e.target.value)}
                      placeholder="eyJhbGciOi..."
                      autoComplete="off"
                      className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-3 pr-10 text-sm text-slate-900 outline-hidden transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500"
                    />
                    <button
                      type="button"
                      onClick={() => setShowSupabaseKey((prev) => !prev)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                      aria-label={
                        showSupabaseKey ? 'Скрыть ключ' : 'Показать ключ'
                      }
                    >
                      {showSupabaseKey ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>

                <details className="rounded-xl border border-slate-200/80 bg-white/80 px-3 py-2 text-xs text-slate-600 dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-400">
                  <summary className="cursor-pointer font-medium text-slate-700 dark:text-slate-200">
                    Как подготовить таблицу в Supabase
                  </summary>
                  <pre className="mt-2 overflow-x-auto rounded-lg bg-slate-900 p-2.5 text-[11px] leading-relaxed text-slate-100 dark:bg-slate-950">
{`create table if not exists app_state (
  id text primary key,
  payload jsonb not null
);`}
                  </pre>
                  <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                    Для личного/семейного доступа разрешите чтение и запись по anon-ключу (или отключите RLS на таблице <code>app_state</code>).
                  </p>
                </details>
              </div>
            </div>
          </form>

          {/* Секция справочника банков */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Справочник банков ({banks.length})
              </h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onResetDefaultBanks}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>По умолчанию</span>
                </button>
                <button
                  type="button"
                  onClick={onAddBank}
                  className="inline-flex items-center gap-1 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-slate-800 dark:bg-indigo-600 dark:hover:bg-indigo-500"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Добавить банк</span>
                </button>
              </div>
            </div>

            <div className="space-y-4">
              {OWNERS.map((owner) => {
                const ownerBanks = banks.filter((b) => b.owner === owner);
                return (
                  <div key={owner} className="space-y-1.5">
                    <div className="flex items-center gap-2">
                      <span
                        className={`inline-block h-2 w-2 rounded-full ${
                          owner === 'Дима' ? 'bg-indigo-500' : 'bg-rose-500'
                        }`}
                      />
                      <span className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                        {owner} ({ownerBanks.length})
                      </span>
                    </div>

                    {ownerBanks.length === 0 ? (
                      <p className="rounded-xl border border-dashed border-slate-200 px-3 py-2 text-xs text-slate-400 dark:border-slate-700 dark:text-slate-500">
                        Нет банков
                      </p>
                    ) : (
                      <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900/70">
                        {ownerBanks.map((bank) => (
                          <div
                            key={bank.id}
                            className="flex items-center justify-between gap-3 px-3 py-2"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                                  {bank.name}
                                </span>
                                <span className="shrink-0 rounded-md bg-slate-100 px-1.5 py-0.5 text-xs text-slate-600 tabular-nums dark:bg-slate-800 dark:text-slate-300">
                                  лимит {bank.limit}
                                </span>
                                {bank.hasCreditCard && (
                                  <span className="shrink-0 rounded-md bg-violet-50 px-1.5 py-0.5 text-xs font-medium text-violet-700 ring-1 ring-violet-200/80 dark:bg-violet-500/15 dark:text-violet-300 dark:ring-violet-500/30">
                                    Кредитка
                                  </span>
                                )}
                              </div>
                              {bank.note && (
                                <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                                  {bank.note}
                                </p>
                              )}
                            </div>

                            <div className="flex shrink-0 items-center gap-1">
                              <button
                                type="button"
                                onClick={() => onEditBank(bank)}
                                className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                                title="Редактировать банк"
                              >
                                <Pencil className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteBank(bank)}
                                className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/15 dark:hover:text-rose-400"
                                title="Удалить банк"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-2.5 border-t border-slate-100 bg-slate-50/70 px-5 py-3.5 dark:border-slate-800 dark:bg-slate-900">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            Закрыть
          </button>
          <button
            type="submit"
            form="settings-form"
            className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-800 dark:bg-indigo-600 dark:hover:bg-indigo-500"
          >
            Сохранить настройки
          </button>
        </div>
      </div>
    </div>
  );
}
