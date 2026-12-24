import { PeriodMode } from '../types';

export function getDateForPeriod(period: PeriodMode = 'current'): Date {
  const now = new Date();
  if (period === 'next') {
    return new Date(now.getFullYear(), now.getMonth() + 1, 1);
  }
  return now;
}

export function getExportFileBaseName(period: PeriodMode = 'current'): string {
  const target = getDateForPeriod(period);
  const year = target.getFullYear();
  const month = String(target.getMonth() + 1).padStart(2, '0');
  return `cashback-${year}-${month}`;
}

export function getMonthYearRu(period: PeriodMode = 'current'): string {
  const formatted = new Intl.DateTimeFormat('ru-RU', {
    month: 'long',
    year: 'numeric',
  })
    .format(getDateForPeriod(period))
    .replace(/\s*г\.$/i, '')
    .trim();

  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

export function getCurrentMonthYearRu(): string {
  return getMonthYearRu('current');
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 40_000);
}
