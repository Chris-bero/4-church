import type { Servant, ServantCommitmentSummary, WeeklyRecord } from '../types';
import { formatArabicDayMonth } from './dateUtils';

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function downloadUtf8BomCsv(filename: string, lines: string[]): void {
  // UTF-8 BOM (\uFEFF) ensures Excel detects Arabic UTF-8 encoding automatically
  const csvContent = '\uFEFF' + lines.join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Exports servant commitment report to a UTF-8 BOM CSV file so Arabic renders cleanly in Microsoft Excel.
 */
export function exportCommitmentReportCsv(
  rows: ServantCommitmentSummary[],
  startDate: string,
  endDate: string
): void {
  const headers = [
    'اسم الخادم',
    'الفصل',
    'الأسابيع المسجلة',
    'حضر الخدمة',
    'اعتذر',
    'غاب',
    'نسبة حضور الخدمة (%)',
    'عدد مرات القداس',
    'نسبة حضور القداس (%)',
    'عدد مرات التحضير',
    'نسبة تحضير الدرس (%)',
    'عدد مرات الافتقاد',
    'نسبة الافتقاد (%)',
  ];

  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((r) =>
      [
        r.servant.name,
        r.className,
        r.weeksTracked,
        r.servicePresentCount,
        r.serviceExcusedCount,
        r.serviceAbsentCount,
        `${r.servicePercent}%`,
        r.liturgyCount,
        `${r.liturgyPercent}%`,
        r.lessonPrepCount,
        `${r.lessonPrepPercent}%`,
        r.visitationCount,
        `${r.visitationPercent}%`,
      ]
        .map(escapeCsvCell)
        .join(',')
    ),
  ];

  downloadUtf8BomCsv(
    `تقرير-التزام-الخدام_${startDate}_إلى_${endDate}.csv`,
    lines
  );
}

/**
 * Exports the All-Weeks Matrix to UTF-8 BOM CSV with compact Arabic status tokens (خ/ق/ت/ف).
 */
export function exportAllWeeksMatrixCsv(
  servants: Array<{ servant: Servant; className: string }>,
  weekDates: string[],
  recordsByKey: Map<string, WeeklyRecord>,
  startDate: string,
  endDate: string
): void {
  const headers = [
    'اسم الخادم',
    'الفصل',
    ...weekDates.map((d) => formatArabicDayMonth(d)),
  ];

  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...servants.map(({ servant, className }) => {
      const cells = weekDates.map((d) => {
        const rec = recordsByKey.get(`${d}_${servant.id}`);
        if (!rec) return '—';
        const parts: string[] = [];
        if (rec.serviceStatus === 'present') parts.push('خ:حضر');
        else if (rec.serviceStatus === 'excused') parts.push('خ:اعتذر');
        else parts.push('خ:غاب');
        if (rec.liturgyAttended) parts.push('ق');
        if (rec.lessonPrepared) parts.push('ت');
        if (rec.visitationDone) parts.push('ف');
        return parts.join(' | ');
      });
      return [servant.name, className, ...cells].map(escapeCsvCell).join(',');
    }),
  ];

  downloadUtf8BomCsv(
    `مصفوفة-الأسابيع_${startDate}_إلى_${endDate}.csv`,
    lines
  );
}
