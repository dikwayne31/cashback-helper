import type { TableCell, TDocumentDefinitions } from 'pdfmake/interfaces';
import { Bank, PeriodMode } from '../types';
import { formatCheatsheetLimitText } from './cashbackLimit';
import { formatPercent } from './overlap';
import {
  getExportFileBaseName,
  getMonthYearRu,
  triggerBlobDownload,
} from './exportHelpers';

let fontsRegistered = false;

async function getPdfMake() {
  const [pdfMakeModule, vfsFontsModule] = await Promise.all([
    import('pdfmake/build/pdfmake'),
    import('pdfmake/build/vfs_fonts'),
  ]);

  const pdfMake =
    (pdfMakeModule as unknown as { default?: typeof pdfMakeModule }).default ??
    pdfMakeModule;

  if (!fontsRegistered) {
    const rawVfs = vfsFontsModule as unknown as {
      default?: Record<string, string>;
      pdfMake?: { vfs?: Record<string, string> };
    } & Record<string, unknown>;

    const vfsCandidate =
      rawVfs.default ??
      rawVfs.pdfMake?.vfs ??
      (rawVfs as unknown as Record<string, string>);

    if (vfsCandidate && typeof vfsCandidate === 'object') {
      pdfMake.addVirtualFileSystem(vfsCandidate);
    }

    pdfMake.addFonts({
      Roboto: {
        normal: 'Roboto-Regular.ttf',
        bold: 'Roboto-Medium.ttf',
        italics: 'Roboto-Italic.ttf',
        bolditalics: 'Roboto-MediumItalic.ttf',
      },
    });

    fontsRegistered = true;
  }

  return pdfMake;
}

export async function exportCashbackToPdf(
  banks: Bank[],
  period: PeriodMode = 'current'
): Promise<string> {
  const pdfMake = await getPdfMake();
  const monthYear = getMonthYearRu(period);
  const periodSuffix = period === 'next' ? ' (следующий месяц)' : '';

  const rows = banks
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
            rawName: cat.rawName,
            condition: cat.condition?.trim() || '',
            percent: cat.percent,
            ownerBank: `${bank.owner} · ${bank.name}`,
            note: noteText,
          };
        })
    )
    .sort((a, b) => {
      if (b.percent !== a.percent) return b.percent - a.percent;
      return a.rawName.localeCompare(b.rawName, 'ru');
    });

  const tableBody: TableCell[][] = [
    [
      { text: 'Категория', style: 'tableHeader' },
      { text: '%', style: 'tableHeader', alignment: 'right' as const },
      { text: 'Владелец + Банк', style: 'tableHeader' },
      { text: 'Заметка', style: 'tableHeader' },
    ],
    ...rows.map((item, idx): TableCell[] => {
      const fillColor = idx % 2 === 1 ? '#f8fafc' : undefined;
      const categoryCell: TableCell = item.condition
        ? {
            stack: [
              { text: item.rawName, style: 'cellText' },
              { text: `Условие: ${item.condition}`, style: 'cellCondition' },
            ],
            fillColor,
          }
        : { text: item.rawName, style: 'cellText', fillColor };

      return [
        categoryCell,
        {
          text: `${formatPercent(item.percent)}%`,
          style: 'cellPercent',
          alignment: 'right',
          fillColor,
        },
        { text: item.ownerBank, style: 'cellOwner', fillColor },
        { text: item.note, style: 'cellNote', fillColor },
      ];
    }),
  ];

  const docDefinition: TDocumentDefinitions = {
    pageSize: 'A4',
    pageMargins: [28, 28, 28, 28],
    defaultStyle: {
      font: 'Roboto',
      fontSize: 9.5,
      color: '#0f172a',
    },
    content: [
      {
        text: `Шпаргалка по кэшбэку — ${monthYear}${periodSuffix}`,
        style: 'title',
      },
      {
        text: `Выбрано категорий: ${rows.length}`,
        style: 'subtitle',
      },
      {
        table: {
          headerRows: 1,
          widths: ['*', 44, 110, '*'],
          body: tableBody,
        },
        layout: {
          hLineWidth: (i, node) =>
            i === 0 || i === 1 || i === node.table.body.length ? 0.8 : 0.4,
          vLineWidth: () => 0.4,
          hLineColor: (i) => (i <= 1 ? '#059669' : '#cbd5e1'),
          vLineColor: () => '#e2e8f0',
          paddingLeft: () => 7,
          paddingRight: () => 7,
          paddingTop: () => 5,
          paddingBottom: () => 5,
        },
      },
    ],
    styles: {
      title: {
        fontSize: 15,
        bold: true,
        color: '#0f172a',
        margin: [0, 0, 0, 3],
      },
      subtitle: {
        fontSize: 9.5,
        color: '#64748b',
        margin: [0, 0, 0, 12],
      },
      tableHeader: {
        bold: true,
        fontSize: 9.5,
        color: '#ffffff',
        fillColor: '#059669',
      },
      cellText: {
        bold: true,
        fontSize: 9.5,
        color: '#0f172a',
      },
      cellCondition: {
        fontSize: 8,
        color: '#6d28d9',
        margin: [0, 2, 0, 0],
      },
      cellPercent: {
        bold: true,
        fontSize: 10,
        color: '#047857',
      },
      cellOwner: {
        fontSize: 9,
        color: '#334155',
      },
      cellNote: {
        fontSize: 8.5,
        color: '#475569',
      },
    },
  };

  const filename = `${getExportFileBaseName(period)}.pdf`;
  const pdfDoc = pdfMake.createPdf(docDefinition);
  const blob = await pdfDoc.getBlob();
  triggerBlobDownload(blob, filename);

  return filename;
}
