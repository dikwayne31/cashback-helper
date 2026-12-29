# AGENTS.md — Семейный кэшбэк (`cashback-helper`)

## 1. Проект и стек
Клиентское SPA/PWA-приложение без собственного бэкенда для семейного подбора кэшбэка и быстрой шпаргалки у кассы.
Стек: React 19 + TypeScript (strict) + Vite 7 + Tailwind CSS v4 + Lucide Icons; облако `@supabase/supabase-js`; OCR и поиск MCC через Gemini REST API; клиентский экспорт через `exceljs` и `pdfmake` (lazy import).
Деплой: GitHub Pages (`https://dikwayne31.github.io/cashback-helper/`) через `.github/workflows/deploy.yml` при push в `main`.

## 2. Команды
- Сборка и проверка типов (обязательна перед коммитом): `npm.cmd run build` (`tsc -b && vite build`; `strict`, `noUnusedLocals`, `noUnusedParameters`).
- Dev-сервер: `npm.cmd run dev` (или `npm run dev`) / предпросмотр: `npm.cmd run preview`.
- Локальный портативный Git (Windows): `& "$env:LOCALAPPDATA\Programs\git\cmd\git.exe" <cmd>`.

## 3. Карта файлов (`src/` и `public/`)
- `index.html` — PWA/iOS meta-теги (`theme-color`, `color-scheme`), относительные иконки `./`, pre-render скрипт темы (`dark` без мигания).
- `public/manifest.json` — PWA-манифест (`start_url: "./"`, `scope: "./"`, `standalone`, `orientation: "any"`, `background_color: "#0B111F"`, иконки `?v=5`, без жёсткого `theme_color`).
- `public/sw.js` — Service Worker (`family-cashback-v9`): `Promise.allSettled` при install, network-first с офлайн-ответом для навигации, Cache-First для `/assets/`, SWR для статики, пропускает внешние API и `/src/`.
- `public/icons/*` — PNG-иконки PWA/iOS/favicon на тёмно-синем фоне (`#0B111F`) с золотым `%` (`192`, `512`, `maskable`, `apple-touch-icon`, `favicon`).
- `src/main.tsx` — точка входа React, обработка `vite:preloadError` и регистрация `${import.meta.env.BASE_URL}sw.js`.
- `src/index.css` — Tailwind v4, `@custom-variant dark`, скроллбары, `.no-scrollbar`, анимация `.animate-sheet-up` и базовые стили темы.
- `src/types.ts` — типы (`Owner`, 19 `NORMALIZED_TAGS`, `LEGACY_TAG_MAP`, `Bank`, `CategoryItem`, `PeriodMode`, `ThemeMode`).
- `src/App.tsx` — корневое состояние (оба месяца, `pinnedIds`, `customMerchants`), стартовая вкладка «Шпаргалка», ленивый `SelectionTab`, offline-first + merge-синхронизация Supabase (включая `visibilitychange`/`pagehide`/`storage`), отступ под нижнюю панель, модалки и `BottomTabBar`.
- `src/hooks/useBodyScrollLock.ts` — счётчик блокировок прокрутки `body` для модалок и шторок (поддержка вложенных окон).
- `src/data/defaultBanks.ts` — `createId()` и стартовый справочник банков Димы и Ани (`createDefaultBanks`).
- `src/data/mccDatabase.ts` — офлайн-справочник ~170 российских магазинов/MCC (включая отдельные записи онлайн-доставок и 4784), маппинг на теги и предупреждения.
- `src/services/gemini.ts` — Gemini REST API v1beta (`x-goog-api-key` в заголовке), `AbortController`/таймаут (45с OCR / 25с MCC), последовательное сжатие, `buildCashbackRecognitionPrompt(hasCreditCard)`, `maxCashback`, валидация `%` в `(0, 100]`, дедупликация по `normalizeCategoryName` + флагу кредитки, ИИ-поиск MCC с `responseSchema`.
- `src/services/supabaseSync.ts` — ленивый импорт `@supabase/supabase-js`, кэшируемый клиент, HTTPS-проверка (кроме `localhost`), `fetchCloudBanks` (`updatedAt`, `presentFields`, пустой `banks: []`) / `saveCloudBanks` в `app_state` (`id = 'main'`).
- `src/services/screenshotCloudSync.ts` — синхронизация распознанных скриншотов через отдельные строки `shot|...` в таблице `app_state` (индекс по `id` без `payload`, батчи по 3 на скачивание и по 50 на удаление, загрузка по одному, перенос/очистка по периодам и банкам, очередь офлайн-удалений и несинхронизированных фото).
- `src/utils/storage.ts` — работа с `localStorage` (включая `baseUpdatedAt`/`dirtyScopes` в `family-cashback-pending-sync-v1`), возврат `boolean` из `save*`, санитизация (`[]` vs `null`, `%` в `(0, 100]`, `prunePinnedCategoryIds`) и миграция тегов/настроек v2 (`sanitize*WithMeta`).
- `src/utils/cloudMerge.ts` — `detectChangedScopes()` и `mergeCloudAndLocalState()` для слияния локальных правок с более новой ревизией облака без затирания данных второго устройства.
- `src/utils/overlap.ts` — `normalizeName()`, `isCreditCardOnlyCategoryName()`, `normalizeCategoryName()`, `formatPercent()`, `formatBanksCountRu()`, `getOverlapInfo()` (пересечения между банками с учётом перекрытия «На всё»).
- `src/utils/cashbackLimit.ts` — парсинг `maxCashback` (с потолком `10_000_000`), расчёт макс. суммы покупок и форматирование бейджей лимита.
- `src/utils/autoSelect.ts` — детерминированный автоподбор: 1-й проход уникальные категории без «На всё», проход 1.5 — лучшая «На всё» на владельца, 2-й дозаполняет оставшиеся слоты лучшими по %.
- `src/utils/mccSearch.ts` — ранжированный поиск (от 2 символов) по встроенной базе (с `matchedAlias`), `customMerchants` и `MCC_CODES` (от 3 символов), единый подбор лучших карт (`findBestPaymentCards` с очисткой `(кредитка)`, стоп-словами и фильтрацией суббрендов).
- `src/utils/imageCompression.ts` — клиентское сжатие скриншотов через Canvas (`compressImageToJpegBase64` до `1200px` / JPEG `0.75` для OCR и `compressImageToJpegBlob` до `1400px` / JPEG `0.78` для хранения/синхронизации, белый фон, async `toBlob`, экспорты `blobToBase64`/`base64ToBlob`).
- `src/utils/screenshotStorage.ts` — локальный кеш распознанных скриншотов в IndexedDB v2 (`family-cashback-screenshots-db`, stores `screenshots` и `pending_deletes`, до 15 скринов на банк/период, `synced`, `buildScreenshotRowId`/`parseScreenshotRowId`, in-memory fallback, очистка/перенос при удалении банка, очистке месяца, переносе следующего месяца и сбросе банков).
- `src/utils/formatChatExport.ts` — форматирование текстовой шпаргалки для мессенджеров с учётом периода и заметок.
- `src/utils/exportHelpers.ts` — расчёт дат/имён файлов (`cashback-YYYY-MM`) для `current`/`next` и `triggerBlobDownload` (`revokeObjectURL` через 40 с).
- `src/utils/exportExcel.ts` — ленивая генерация светлого `.xlsx` (`exceljs`, 2 листа: «Шпаргалка» и «Все категории», формат `0"%"` для целых / `0.##"%"` для дробных).
- `src/utils/exportPdf.ts` — ленивая генерация светлого A4 PDF (`pdfmake` + `vfs_fonts` `Roboto` для кириллицы).
- `src/components/Header.tsx` — липкая шапка (`Cashback`, ширина синхронизирована с вкладкой: `max-w-5xl`/`max-w-7xl`): 1 компактная строка на `< 768px` (без «Очистить месяц», кнопки `34px`), вкладки на `>= 768px` («Шпаргалка» `CreditCard` → «Выбор» `ListChecks`, без счётчика), `SyncStatusBadge`, тема, «Очистить месяц» (десктоп), настройки.
- `src/components/BottomTabBar.tsx` — парящая нижняя панель-таблетка для мобильных (`< 768px`, «Шпаргалка» `CreditCard` → «Выбор» `ListChecks`, без бейджа) с `safe-area-inset-bottom` и `backdrop-blur`.
- `src/components/SelectionTab.tsx` — вкладка «Выбор кэшбэка»: единая компактная верхняя панель (период `Текущий/Следующий`, перенос месяца, сводка, `Автоподбор`/`Банк`/`Сбросить`, фильтр владельцев и мобильная «Очистить месяц»).
- `src/components/BankCard.tsx` — карточка банка: бейдж «Кредитка», сохранённые и облачные распознанные скриншоты (кеш IndexedDB + ленивая дозагрузка из Supabase, превью, просмотрщик, удаление с очередью), загрузка до 5 скринов, категории, лимиты и пересечения.
- `src/components/ScreenshotViewerModal.tsx` — полноэкранный просмотрщик скриншотов через Portal (`z-[60]`): зум, клавиатура (`Escape`, стрелки), свайпы, миниатюры, удаление и панель сверки категорий банка с кнопкой `+ Категория`.
- `src/components/CheatsheetTab.tsx` — компактная «Шпаргалка»: 2 верхние строки (единый поиск + кнопка шторки, `Все/Дима/Аня` + скрываемая при неактивности кнопка свернуть все), плашка следующего месяца, «Закреплённые», плотные строки со сворачиваемыми заметками и 3 сценария поиска (в сценарии А сверху показывается блок «Ваши категории»).
- `src/components/CheatsheetToolsSheet.tsx` — выезжающая снизу шторка (на десктопе модалка): период, сортировка, «Свой магазин», «Все магазины», экспорт Excel/PDF/текст, «Очистить месяц».
- `src/components/MerchantSearchPanel.tsx` — панель найденного магазина/MCC (горизонтальные чипсы с названием MCC, пометка совпавшего алиаса, карточка MCC, склеенные варианты оплаты с бейджем «На всё» при промоуте и сворачиваемым при `> 1` банке аккордеоном «На всё» со сбросом при смене запроса/чипса, ИИ-поиск MCC, общие компоненты заметки банка).
- `src/components/CustomMerchantModal.tsx` — модалка добавления/редактирования своего магазина и MCC (с предзаполнением из поиска).
- `src/components/AllMerchantsModal.tsx` — модалка со списком всех магазинов (встроенная база + «Мои»), поиск и CRUD своих.
- `src/components/SettingsModal.tsx` — ключи Gemini/Supabase, пресеты моделей, 3-позиционная тема, DDL, CRUD банков.
- `src/components/BankFormModal.tsx` — форма банка (владелец, имя, лимит 1–20, заметка, чекбокс «Есть кредитная карта»).
- `src/components/CategoryFormModal.tsx` — форма категории (`rawName`, `%`, тег, `maxCashback`, `condition`).
- `src/components/ConfirmModal.tsx` — единое окно подтверждения с закрытием по `Escape` (сброс выбора, автоподбор, очистка/перенос месяца, удаление банка, категории и своего магазина).

## 4. Жёсткие правила (не ломать)
- **Секреты:** репозиторий публичный — никогда не хардкодить ключи Gemini/Supabase в код, `.env` или документацию; все ключи хранятся только в `localStorage`.
- **Обратная совместимость Supabase:** таблица `app_state`, основная строка `id = 'main'`, JSON `payload` (legacy-массив, `{ banks }`, либо `{ banks, customMerchants, pinnedCategoryIds, nextMonthCategoriesByBank, nextMonthPinnedIds, updatedAt }`). Отдельные строки `id = 'shot|<period>|<bankId>|<ts>|<id>'` хранят распознанные скриншоты (`{ bankId, period, fileName, createdAt, mimeType, data }`) и не затрагивают `main`. Новые поля делать опциональными с санитизацией в `storage.ts`. Текущий месяц — в `banks[i].categories` + `pinnedCategoryIds`, следующий — в `nextMonthCategoriesByBank` + `nextMonthPinnedIds`.
- **Разделение хранилищ (`localStorage`):**
  - *Синхронизируются с Supabase:* `family-cashback-banks-v1`, `family-cashback-custom-merchants-v1`, `family-cashback-pinned-ids-v1`, `family-cashback-next-month-categories-v1`, `family-cashback-next-month-pinned-ids-v1`, а также IndexedDB `family-cashback-screenshots-db` (кеш скриншотов и очередь удалений `pending_deletes`, синхронизируются через отдельные строки `shot|...` в `app_state` при наличии ключей Supabase).
  - *Строго локальные для устройства (НЕ слать в Supabase):* `family-cashback-settings-v1` (ключи/модель), `family-cashback-pending-sync-v1` (dirty-флаг и `updatedAt` несинхронизированных правок), `family-cashback-selection-owners-v1` (фильтр владельцев; `getOverlapInfo()` всё равно проверяет все банки), `family-cashback-collapsed-tags-v1` (свёрнутые группы шпаргалки), `family-cashback-theme-v1` (`light | dark | system`).
- **GitHub Pages и PWA:** сохранять `base: '/cashback-helper/'` в `vite.config.ts`; в HTML/манифесте/SW использовать только относительные пути `./` (и `import.meta.env.BASE_URL` в JS); не кэшировать внешние API в `public/sw.js`.
- **Gemini OCR и пересечения:** дефолтная модель `gemini-3.5-flash-lite`; сжатие Canvas (до 1200px, JPEG 0.75, макс. 5 фото); при `hasCreditCard === false` промпт строго пропускает категории только для кредиток; бренды/магазины/сервисы получают тег `«Бренды»`; для тегов `«Бренды»` и `«Другое»` пересечения и автоподбор срабатывают только при точном совпадении `normalizeCategoryName` (без конфликта по тегу).
- **Экспорт:** PDF и Excel всегда генерируются светлыми и с поддержкой кириллицы (`Roboto` через `vfs_fonts`, `localeCompare(..., 'ru')`, формат `0"%"` для целых / `0.##"%"` для дробных).

## 5. Инструкция для агента
- За глубокими деталями контрактов, схем и UX обращайся к `Информации/Инструкция_для_нейросети.md`, а регламент ведения `history/` смотри в `GEMINI.md`.
- После крупных правок (новые файлы, изменение схемы `payload`, хранилищ или правил) обязательно обновляй `AGENTS.md`, сохраняя его компактным.
