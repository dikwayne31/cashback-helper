import { NORMALIZED_TAGS, NormalizedTag, Owner, TAG_EMOJI } from '../types';
import { formatPercent } from './overlap';

export interface CheatsheetEntry {
  categoryId: string;
  rawName: string;
  percent: number;
  tag: NormalizedTag;
  condition?: string;
  bankId: string;
  bankName: string;
  owner: Owner;
  bankNote: string;
}

export type CheatsheetSortMode = 'tags' | 'percent';
export type OwnerFilter = 'Все' | Owner;

function getCurrentMonthTitle(): string {
  const formatted = new Intl.DateTimeFormat('ru-RU', {
    month: 'long',
    year: 'numeric',
  }).format(new Date());
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

export function formatCheatsheetForChat(
  entries: CheatsheetEntry[],
  sortMode: CheatsheetSortMode,
  ownerFilter: OwnerFilter
): string {
  if (entries.length === 0) return '';

  const ownerSuffix = ownerFilter === 'Все' ? '' : ` · ${ownerFilter}`;
  const lines: string[] = [`💳 Кэшбэк на ${getCurrentMonthTitle()}${ownerSuffix}`, ''];

  if (sortMode === 'tags') {
    const grouped = new Map<NormalizedTag, CheatsheetEntry[]>();
    for (const tag of NORMALIZED_TAGS) {
      grouped.set(tag, []);
    }
    for (const entry of entries) {
      const list = grouped.get(entry.tag) ?? [];
      list.push(entry);
      grouped.set(entry.tag, list);
    }

    for (const tag of NORMALIZED_TAGS) {
      const list = grouped.get(tag);
      if (!list || list.length === 0) continue;
      const sorted = [...list].sort((a, b) => b.percent - a.percent);
      const emoji = TAG_EMOJI[tag];
      lines.push(`${emoji} ${tag}`);
      for (const item of sorted) {
        const condSuffix = item.condition?.trim()
          ? ` [${item.condition.trim()}]`
          : '';
        lines.push(
          `• ${item.rawName}${condSuffix} — ${formatPercent(item.percent)}% (${item.owner} · ${item.bankName})`
        );
      }
      lines.push('');
    }
  } else {
    const sorted = [...entries].sort((a, b) => {
      if (b.percent !== a.percent) return b.percent - a.percent;
      return a.rawName.localeCompare(b.rawName, 'ru');
    });

    for (const item of sorted) {
      const emoji = TAG_EMOJI[item.tag];
      const condSuffix = item.condition?.trim()
        ? ` [${item.condition.trim()}]`
        : '';
      lines.push(
        `${emoji} ${formatPercent(item.percent)}% — ${item.rawName}${condSuffix} (${item.owner} · ${item.bankName})`
      );
    }
    lines.push('');
  }

  // Добавляем уникальные заметки задействованных банков
  const seenBankNotes = new Set<string>();
  const noteLines: string[] = [];
  for (const entry of entries) {
    const trimmedNote = entry.bankNote.trim();
    if (!trimmedNote) continue;
    const key = `${entry.bankId}`;
    if (seenBankNotes.has(key)) continue;
    seenBankNotes.add(key);
    noteLines.push(`• ${entry.owner} · ${entry.bankName}: ${trimmedNote}`);
  }

  if (noteLines.length > 0) {
    lines.push('📌 Заметки по банкам:');
    lines.push(...noteLines);
  }

  return lines.join('\n').trim();
}
