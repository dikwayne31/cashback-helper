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
import { useBodyScrollLock } from '../hooks/useBodyScrollLock';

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
  disableEscape?: boolean;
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
  disableEscape = false,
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
  useBodyScrollLock(isOpen);

  useEffect(() => {
    if (!isOpen) return;
    setApiKey(settings.geminiApiKey);
    setModel(settings.geminiModel);
    setSupabaseUrl(settings.supabaseUrl);
    setSupabaseAnonKey(settings.supabaseAnonKey);
    setShowKey(false);
    setShowSupabaseKey(false);
  }, [isOpen, settings]);

  useEffect(() => {
    if (!isOpen || disableEscape) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, disableEscape, onClose]);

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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[4px] dark:bg-black/65"
      onClick={onClose}
    >
      <div
        className="animate-ios-modal flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-[20px] bg-white shadow-2xl ring-1 ring-black/[0.06] dark:bg-[#1C1C1E] dark:ring-white/[0.1]"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        <div className="flex items-center justify-between border-b border-black/[0.07] px-5 py-4 dark:border-white/[0.09]">
          <h2 className="text-lg font-bold text-[#1C1C1E] dark:text-[#F5F5F7]">
            Настройки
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

        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {/* Секция темы оформления (хранится только локально на устройстве) */}
          <div className="rounded-[14px] bg-[#F2F2F7]/90 p-4 dark:bg-[#2C2C2E]/65">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sun className="h-4 w-4 text-[#FF9500] dark:text-[#FFD60A]" />
                <h3 className="text-sm font-semibold text-[#1C1C1E] dark:text-[#F5F5F7]">
                  Тема оформления
                </h3>
              </div>
              <span className="text-[11px] text-[#8E8E93]">
                Сохраняется только на этом устройстве
              </span>
            </div>

            <div
              className="grid grid-cols-3 rounded-[10px] bg-[#767680]/[0.12] p-[3px] dark:bg-[#1C1C1E]"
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
                    className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-[8px] px-2 text-xs font-semibold whitespace-nowrap transition sm:text-sm ${
                      active
                        ? 'bg-white text-[#1C1C1E] shadow-[0_1px_3px_rgba(0,0,0,0.12)] dark:bg-[#636366]/85 dark:text-white'
                        : 'text-[#6C6C70] hover:text-[#1C1C1E] dark:text-[#AEAEB2] dark:hover:text-white'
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
            <div className="rounded-[14px] bg-[#F2F2F7]/90 p-4 dark:bg-[#2C2C2E]/65">
              <div className="mb-3 flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-[#007AFF] dark:text-[#0A84FF]" />
                <h3 className="text-sm font-semibold text-[#1C1C1E] dark:text-[#F5F5F7]">
                  Gemini API для распознавания скриншотов
                </h3>
              </div>

              <div className="space-y-3.5">
                <div>
                  <label
                    htmlFor="gemini-api-key"
                    className="mb-1.5 block text-xs font-medium text-[#6C6C70] dark:text-[#AEAEB2]"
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
                      className="w-full rounded-[11px] border border-black/[0.06] bg-white py-2 pl-3 pr-10 text-sm text-[#1C1C1E] outline-hidden transition focus:border-[#007AFF]/50 focus:ring-2 focus:ring-[#007AFF]/25 dark:border-white/[0.08] dark:bg-[#1C1C1E] dark:text-[#F5F5F7] dark:placeholder:text-[#8E8E93] dark:focus:border-[#0A84FF]/60 dark:focus:ring-[#0A84FF]/30"
                    />
                    <button
                      type="button"
                      onClick={() => setShowKey((prev) => !prev)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-[#8E8E93] hover:text-[#1C1C1E] dark:hover:text-white"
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
                    className="mb-1.5 block text-xs font-medium text-[#6C6C70] dark:text-[#AEAEB2]"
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
                          className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                            active
                              ? 'bg-[#007AFF]/14 text-[#007AFF] ring-1 ring-[#007AFF]/40 dark:bg-[#0A84FF]/22 dark:text-[#64D2FF] dark:ring-[#0A84FF]/45'
                              : 'bg-white text-[#6C6C70] ring-1 ring-black/[0.06] hover:bg-black/[0.03] dark:bg-[#1C1C1E] dark:text-[#AEAEB2] dark:ring-white/[0.08] dark:hover:bg-[#3A3A3C]'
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
                    className="w-full rounded-[11px] border border-black/[0.06] bg-white px-3 py-2 text-sm text-[#1C1C1E] outline-hidden transition focus:border-[#007AFF]/50 focus:ring-2 focus:ring-[#007AFF]/25 dark:border-white/[0.08] dark:bg-[#1C1C1E] dark:text-[#F5F5F7] dark:placeholder:text-[#8E8E93] dark:focus:border-[#0A84FF]/60 dark:focus:ring-[#0A84FF]/30"
                  />
                </div>
              </div>
            </div>

            {/* Секция Supabase */}
            <div className="rounded-[14px] bg-[#F2F2F7]/90 p-4 dark:bg-[#2C2C2E]/65">
              <div className="mb-3 flex items-center gap-2">
                <Cloud className="h-4 w-4 text-[#248A3D] dark:text-[#30D158]" />
                <h3 className="text-sm font-semibold text-[#1C1C1E] dark:text-[#F5F5F7]">
                  Облачная синхронизация (Supabase)
                </h3>
              </div>

              <div className="space-y-3.5">
                <div>
                  <label
                    htmlFor="supabase-url"
                    className="mb-1.5 block text-xs font-medium text-[#6C6C70] dark:text-[#AEAEB2]"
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
                    className="w-full rounded-[11px] border border-black/[0.06] bg-white px-3 py-2 text-sm text-[#1C1C1E] outline-hidden transition focus:border-[#007AFF]/50 focus:ring-2 focus:ring-[#007AFF]/25 dark:border-white/[0.08] dark:bg-[#1C1C1E] dark:text-[#F5F5F7] dark:placeholder:text-[#8E8E93] dark:focus:border-[#0A84FF]/60 dark:focus:ring-[#0A84FF]/30"
                  />
                </div>

                <div>
                  <label
                    htmlFor="supabase-anon-key"
                    className="mb-1.5 block text-xs font-medium text-[#6C6C70] dark:text-[#AEAEB2]"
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
                      className="w-full rounded-[11px] border border-black/[0.06] bg-white py-2 pl-3 pr-10 text-sm text-[#1C1C1E] outline-hidden transition focus:border-[#007AFF]/50 focus:ring-2 focus:ring-[#007AFF]/25 dark:border-white/[0.08] dark:bg-[#1C1C1E] dark:text-[#F5F5F7] dark:placeholder:text-[#8E8E93] dark:focus:border-[#0A84FF]/60 dark:focus:ring-[#0A84FF]/30"
                    />
                    <button
                      type="button"
                      onClick={() => setShowSupabaseKey((prev) => !prev)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-[#8E8E93] hover:text-[#1C1C1E] dark:hover:text-white"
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

                <details className="rounded-[11px] bg-white/85 px-3 py-2 text-xs text-[#6C6C70] ring-1 ring-black/[0.05] dark:bg-[#1C1C1E]/85 dark:text-[#AEAEB2] dark:ring-white/[0.07]">
                  <summary className="cursor-pointer font-medium text-[#1C1C1E] dark:text-[#F5F5F7]">
                    Как подготовить таблицу в Supabase
                  </summary>
                  <pre className="mt-2 overflow-x-auto rounded-lg bg-[#1C1C1E] p-2.5 text-[11px] leading-relaxed text-[#F5F5F7] dark:bg-black">
{`create table if not exists app_state (
  id text primary key,
  payload jsonb not null
);`}
                  </pre>
                  <p className="mt-1.5 text-[11px] text-[#8E8E93]">
                    Для личного/семейного доступа разрешите чтение и запись по anon-ключу (или отключите RLS на таблице <code>app_state</code>).
                  </p>
                </details>
              </div>
            </div>
          </form>

          {/* Секция справочника банков */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-[#1C1C1E] dark:text-[#F5F5F7]">
                Справочник банков ({banks.length})
              </h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onResetDefaultBanks}
                  className="inline-flex items-center gap-1.5 rounded-[10px] bg-[#767680]/[0.1] px-3 py-1.5 text-xs font-medium text-[#1C1C1E] transition hover:bg-[#767680]/[0.16] active:scale-95 dark:bg-[#2C2C2E] dark:text-[#F5F5F7] dark:hover:bg-[#3A3A3C]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>По умолчанию</span>
                </button>
                <button
                  type="button"
                  onClick={onAddBank}
                  className="inline-flex items-center gap-1 rounded-[10px] bg-[#007AFF] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#0066D6] active:scale-95 dark:bg-[#0A84FF] dark:hover:bg-[#409CFF]"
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
                          owner === 'Дима'
                            ? 'bg-[#007AFF] dark:bg-[#0A84FF]'
                            : 'bg-[#FF2D55] dark:bg-[#FF375F]'
                        }`}
                      />
                      <span className="text-xs font-semibold uppercase tracking-wide text-[#8E8E93]">
                        {owner} ({ownerBanks.length})
                      </span>
                    </div>

                    {ownerBanks.length === 0 ? (
                      <p className="rounded-[12px] border border-dashed border-black/12 px-3 py-2 text-xs text-[#8E8E93] dark:border-white/12">
                        Нет банков
                      </p>
                    ) : (
                      <div className="divide-y divide-black/[0.07] rounded-[13px] bg-[#F2F2F7]/70 ring-1 ring-black/[0.04] dark:divide-white/[0.08] dark:bg-[#2C2C2E]/60 dark:ring-white/[0.07]">
                        {ownerBanks.map((bank) => (
                          <div
                            key={bank.id}
                            className="flex items-center justify-between gap-3 px-3 py-2"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="truncate text-sm font-medium text-[#1C1C1E] dark:text-[#F5F5F7]">
                                  {bank.name}
                                </span>
                                <span className="shrink-0 rounded-md bg-black/[0.05] px-1.5 py-0.5 text-xs text-[#6C6C70] tabular-nums dark:bg-white/[0.09] dark:text-[#AEAEB2]">
                                  лимит {bank.limit}
                                </span>
                                {bank.hasCreditCard && (
                                  <span className="shrink-0 rounded-md bg-[#AF52DE]/12 px-1.5 py-0.5 text-xs font-medium text-[#7D2CA3] dark:bg-[#BF5AF2]/18 dark:text-[#DA8FFF]">
                                    Кредитка
                                  </span>
                                )}
                              </div>
                              {bank.note && (
                                <p className="mt-0.5 truncate text-xs text-[#8E8E93]">
                                  {bank.note}
                                </p>
                              )}
                            </div>

                            <div className="flex shrink-0 items-center gap-1">
                              <button
                                type="button"
                                onClick={() => onEditBank(bank)}
                                className="rounded-lg p-1.5 text-[#8E8E93] transition hover:bg-black/[0.05] hover:text-[#1C1C1E] dark:hover:bg-white/[0.08] dark:hover:text-white"
                                title="Редактировать банк"
                              >
                                <Pencil className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteBank(bank)}
                                className="rounded-lg p-1.5 text-[#8E8E93] transition hover:bg-[#FF3B30]/10 hover:text-[#FF3B30] dark:hover:bg-[#FF453A]/15 dark:hover:text-[#FF453A]"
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

        <div className="flex justify-end gap-2.5 border-t border-black/[0.07] bg-[#F9F9FB] px-5 py-3.5 dark:border-white/[0.09] dark:bg-[#1C1C1E]">
          <button
            type="button"
            onClick={onClose}
            className="rounded-[11px] bg-[#767680]/[0.12] px-4 py-2 text-sm font-medium text-[#1C1C1E] transition hover:bg-[#767680]/[0.18] active:scale-[0.98] dark:bg-[#2C2C2E] dark:text-[#F5F5F7] dark:hover:bg-[#3A3A3C]"
          >
            Закрыть
          </button>
          <button
            type="submit"
            form="settings-form"
            className="rounded-[11px] bg-[#007AFF] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#0066D6] active:scale-[0.98] dark:bg-[#0A84FF] dark:hover:bg-[#409CFF]"
          >
            Сохранить настройки
          </button>
        </div>
      </div>
    </div>
  );
}
