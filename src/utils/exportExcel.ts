import { Bank, PeriodMode } from '../types';
import { formatCheatsheetLimitText } from './cashbackLimit';
import { getExportFileBaseName, triggerBlobDownload } from './exportHelpers';

const HEADER_FILL = {
  type: 'pattern' as const,
  pattern: 'solid' as const,
  fgColor: { argb: 'FF059669' },
};

const HEADER_FONT = {
  bold: true,
  color: { argb: 'FFFFFFFF' },
  size: 11,
};

const SELECTED_ROW_FILL = {
  type: 'pattern' as const,
  pattern: 'solid' as const,
  fgColor: { argb: 'FFDCFCE7' },
};

const THIN_BORDER = {
  top: { style: 'thin' as const, color: { argb: 'FFD1D5DB' } },
  left: { style: 'thin' as const, color: { argb: 'FFD1D5DB' } },
  bottom: { style: 'thin' as const, color: { argb: 'FFD1D5DB' } },
  right: { style: 'thin' as const, color: { argb: 'FFD1D5DB' } },
};

function autoFitColumns(
  worksheet: {
    columns: Array<{ width?: number; eachCell?: (opts: { includeEmpty: boolean }, cb: (cell: { value: unknown }) => void) => void }>;
  },
  minWidths: number[],
  maxWidths: number[]
): void {
  worksheet.columns.forEach((column, idx) => {
    let maxLen = minWidths[idx] ?? 10;
    column.eachCell?.({ includeEmpty: true }, (cell) => {
      const raw = cell.value;
      const text =
        raw === null || raw === undefined
          ? ''
          : typeof raw === 'object' && 'richText' in raw
            ? ''
            : String(raw);
      const longestLine = text
        .split('\n')
        .reduce((acc, line) => Math.max(acc, line.length), 0);
      if (longestLine > maxLen) {
        maxLen = longestLine;
      }
    });
    const cap = maxWidths[idx] ?? 48;
    column.width = Math.min(cap, Math.max(minWidths[idx] ?? 10, maxLen + 3));
  });
}

export async function exportCashbackToExcel(
  banks: Bank[],
  period: PeriodMode = 'current'
): Promise<string> {
  const ExcelJSModule = await import('exceljs');
  const ExcelJS =
    (ExcelJSModule as unknown as { default?: typeof ExcelJSModule }).default ??
    ExcelJSModule;

  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Семейный кэшбэк';
  workbook.created = new Date();

  // Лист 1 — Шпаргалка (только выбранные категории, по убыванию процента)
  const cheatsheetSheet = workbook.addWorksheet('Шпаргалка', {
    views: [{ state: 'frozen', ySplit: 1 }],
  });

  cheatsheetSheet.columns = [
    { header: 'Тег', key: 'tag' },
    { header: 'Категория', key: 'rawName' },
    { header: 'Процент %', key: 'percent' },
    { header: 'Владелец', key: 'owner' },
    { header: 'Банк', key: 'bankName' },
    { header: 'Условие', key: 'condition' },
    { header: 'Заметка', key: 'note' },
  ];

  const selectedRows = banks
    .flatMap((bank) =>
      bank.categories
        .filter((cat) => cat.selected)
        .map((cat) => {
          const limitText = formatCheatsheetLimitText(
            cat.maxCashback,
            cat.percent
          );
          const noteText =
            [limitText, bank.note.trim()].filter(Boolean).join('\n') || '—';
          return {
            tag: cat.tag,
            rawName: cat.rawName,
            percent: cat.percent,
            owner: bank.owner,
            bankName: bank.name,
            condition: cat.condition?.trim() || '—',
            note: noteText,
          };
        })
    )
    .sort((a, b) => {
      if (b.percent !== a.percent) return b.percent - a.percent;
      const tagCmp = a.tag.localeCompare(b.tag, 'ru');
      if (tagCmp !== 0) return tagCmp;
      return a.rawName.localeCompare(b.rawName, 'ru');
    });

  for (const rowData of selectedRows) {
    cheatsheetSheet.addRow(rowData);
  }

  cheatsheetSheet.eachRow((row, rowNumber) => {
    row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
      cell.border = THIN_BORDER;
      if (rowNumber === 1) {
        cell.fill = HEADER_FILL;
        cell.font = HEADER_FONT;
        cell.alignment = { vertical: 'middle', horizontal: colNumber === 3 ? 'right' : 'left' };
      } else {
        cell.alignment = {
          vertical: 'middle',
          horizontal: colNumber === 3 ? 'right' : 'left',
          wrapText: colNumber === 6 || colNumber === 7,
        };
        if (colNumber === 3) {
          cell.numFmt = Number.isInteger(Number(cell.value)) ? '0"%"' : '0.##"%"';
          cell.font = { bold: true, color: { argb: 'FF047857' } };
        }
      }
    });
    if (rowNumber === 1) {
      row.height = 24;
    }
  });

  autoFitColumns(
    cheatsheetSheet,
    [16, 20, 13, 12, 14, 18, 22],
    [28, 34, 15, 14, 20, 32, 48]
  );

  // Лист 2 — Все категории по всем банкам
  const allSheet = workbook.addWorksheet('Все категории', {
    views: [{ state: 'frozen', ySplit: 1 }],
  });

  allSheet.columns = [
    { header: 'Владелец', key: 'owner' },
    { header: 'Банк', key: 'bankName' },
    { header: 'Лимит', key: 'limit' },
    { header: 'Категория', key: 'rawName' },
    { header: '%', key: 'percent' },
    { header: 'Статус', key: 'status' },
    { header: 'Условие', key: 'condition' },
  ];

  const allRows: Array<{
    owner: string;
    bankName: string;
    limit: number;
    rawName: string;
    percent: number;
    status: string;
    condition: string;
    selected: boolean;
  }> = [];

  for (const bank of banks) {
    const sortedCats = [...bank.categories].sort((a, b) => {
      if (b.percent !== a.percent) return b.percent - a.percent;
      return a.rawName.localeCompare(b.rawName, 'ru');
    });

    for (const cat of sortedCats) {
      const limitText = formatCheatsheetLimitText(cat.maxCashback, cat.percent);
      const conditionText =
        [cat.condition?.trim(), limitText].filter(Boolean).join(' · ') || '—';
      allRows.push({
        owner: bank.owner,
        bankName: bank.name,
        limit: bank.limit,
        rawName: cat.rawName,
        percent: cat.percent,
        status: cat.selected ? 'Выбрано' : '—',
        condition: conditionText,
        selected: cat.selected,
      });
    }
  }

  for (const item of allRows) {
    allSheet.addRow({
      owner: item.owner,
      bankName: item.bankName,
      limit: item.limit,
      rawName: item.rawName,
      percent: item.percent,
      status: item.status,
      condition: item.condition,
    });
  }

  allSheet.eachRow((row, rowNumber) => {
    const isSelected = rowNumber > 1 && allRows[rowNumber - 2]?.selected;
    row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
      cell.border = THIN_BORDER;
      if (rowNumber === 1) {
        cell.fill = HEADER_FILL;
        cell.font = HEADER_FONT;
        cell.alignment = {
          vertical: 'middle',
          horizontal: colNumber === 3 || colNumber === 5 ? 'right' : 'left',
        };
      } else {
        if (isSelected) {
          cell.fill = SELECTED_ROW_FILL;
        }
        cell.alignment = {
          vertical: 'middle',
          horizontal: colNumber === 3 || colNumber === 5 ? 'right' : 'left',
          wrapText: colNumber === 7,
        };
        if (colNumber === 5) {
          cell.numFmt = Number.isInteger(Number(cell.value)) ? '0"%"' : '0.##"%"';
          cell.font = isSelected
            ? { bold: true, color: { argb: 'FF166534' } }
            : { bold: true };
        } else if (colNumber === 6 && isSelected) {
          cell.font = { bold: true, color: { argb: 'FF166534' } };
        }
      }
    });
    if (rowNumber === 1) {
      row.height = 24;
    }
  });

  autoFitColumns(allSheet, [12, 14, 9, 22, 9, 12, 18], [16, 22, 12, 36, 12, 14, 32]);

  const buffer = await workbook.xlsx.writeBuffer();
  const filename = `${getExportFileBaseName(period)}.xlsx`;
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  triggerBlobDownload(blob, filename);

  return filename;
}
