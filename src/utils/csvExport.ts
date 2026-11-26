import type { Servant, ServantCommitmentSummary, WeeklyRecord } from '../types';
import { formatFridayDayMonth } from './dateUtils';
import { calculateWeeklyScore, getLiturgyStatus } from './scoring';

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
    'اعتذر عن الخدمة',
    'غاب عن الخدمة',
    'نسبة حضور الخدمة (%)',
    'حضر القداس',
    'اعتذر عن القداس',
    'غاب عن القداس',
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
        r.liturgyPresentCount,
        r.liturgyExcusedCount,
        r.liturgyAbsentCount,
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
 * Exports the All-Servants Weekly Matrix to UTF-8 BOM CSV with weekly score % and compact (خ/ق/ت/ف) breakdown.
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
    ...weekDates.map((d) => formatFridayDayMonth(d)),
    'متوسط التقييم (%)',
  ];

  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...servants.map(({ servant, className }) => {
      let scoreSum = 0;
      let scoreCount = 0;

      const cells = weekDates.map((d) => {
        const rec = recordsByKey.get(`${d}_${servant.id}`);
        if (!rec) return '—';
        const score = calculateWeeklyScore(rec);
        scoreSum += score;
        scoreCount += 1;

        const litStatus = getLiturgyStatus(rec);
        const parts: string[] = [
          `${score}%`,
          rec.serviceStatus === 'present'
            ? 'خ:✓'
            : rec.serviceStatus === 'excused'
              ? 'خ:ع'
              : 'خ:✗',
          litStatus === 'present'
            ? 'ق:✓'
            : litStatus === 'excused'
              ? 'ق:ع'
              : 'ق:✗',
          rec.lessonPrepared ? 'ت:✓' : 'ت:✗',
          rec.visitationDone ? 'ف:✓' : 'ف:✗',
        ];
        return parts.join(' ');
      });

      const avg = scoreCount > 0 ? `${Math.round(scoreSum / scoreCount)}%` : '—';
      return [servant.name, className, ...cells, avg]
        .map(escapeCsvCell)
        .join(',');
    }),
  ];

  downloadUtf8BomCsv(
    `شبكة-الخدام_${startDate}_إلى_${endDate}.csv`,
    lines
  );
}
