import React, { useMemo, useRef, useState } from 'react';
import {
  Download,
  Printer,
  Contrast,
  CalendarRange,
  ClipboardList,
  Grid3X3,
  DatabaseBackup,
  Upload,
  AlertCircle,
} from 'lucide-react';
import { useAppData } from '../context/AppDataContext';
import type {
  ClassComparisonMetric,
  FullBackupPayload,
  ServantCommitmentSummary,
  WeeklyRecord,
} from '../types';
import {
  formatArabicShortDate,
  formatFridayDayMonth,
  formatLocalYMD,
  getDateRangePreset,
} from '../utils/dateUtils';
import {
  calculateWeeklyScore,
  getLiturgyStatus,
  getWeeklyScoreTone,
} from '../utils/scoring';
import {
  exportAllWeeksMatrixCsv,
  exportCommitmentReportCsv,
} from '../utils/csvExport';
import {
  exportFullJsonBackup,
  parseAndValidateBackupJson,
} from '../utils/backupUtils';
import { ClassComparisonChart } from './ClassComparisonChart';

type RangePreset = 'this_month' | 'last_3_months' | 'this_year' | 'custom';
type ReportType = 'commitment' | 'matrix';

interface ReportsViewProps {
  onOpenServantProfile: (servantId: string) => void;
}

export function ReportsView({ onOpenServantProfile }: ReportsViewProps) {
  const {
    classes,
    servants,
    weeklyRecords,
    restoreFullBackup,
    showToast,
  } = useAppData();

  const defaultRange = useMemo(() => getDateRangePreset('last_3_months'), []);
  const [reportType, setReportType] = useState<ReportType>('commitment');
  const [preset, setPreset] = useState<RangePreset>('last_3_months');
  const [startDate, setStartDate] = useState<string>(defaultRange.startDate);
  const [endDate, setEndDate] = useState<string>(defaultRange.endDate);
  const [selectedClassId, setSelectedClassId] = useState<string>('all');
  const [bwPrintMode, setBwPrintMode] = useState<boolean>(true);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [pendingRestore, setPendingRestore] = useState<FullBackupPayload | null>(null);
  const [restoreError, setRestoreError] = useState<string | null>(null);
  const [restoring, setRestoring] = useState(false);

  const applyPreset = (next: RangePreset) => {
    setPreset(next);
    if (next !== 'custom') {
      const range = getDateRangePreset(next);
      setStartDate(range.startDate);
      setEndDate(range.endDate);
    }
  };

  const classMap = useMemo(() => {
    const map = new Map<string, string>();
    classes.forEach((c) => map.set(c.id, c.name));
    return map;
  }, [classes]);

  const rangedRecords = useMemo(() => {
    return weeklyRecords.filter(
      (r) => r.weekDate >= startDate && r.weekDate <= endDate
    );
  }, [weeklyRecords, startDate, endDate]);

  const rows = useMemo<ServantCommitmentSummary[]>(() => {
    const targetServants = servants.filter((s) => {
      if (selectedClassId !== 'all' && s.classId !== selectedClassId) return false;
      return true;
    });

    return targetServants
      .map((servant) => {
        const recs = rangedRecords.filter((r) => r.servantId === servant.id);

        const weeksTracked = recs.length;
        let servicePresentCount = 0;
        let serviceExcusedCount = 0;
        let serviceAbsentCount = 0;
        let liturgyPresentCount = 0;
        let liturgyExcusedCount = 0;
        let liturgyAbsentCount = 0;
        let lessonPrepCount = 0;
        let visitationCount = 0;

        recs.forEach((r) => {
          if (r.serviceStatus === 'present') servicePresentCount += 1;
          else if (r.serviceStatus === 'excused') serviceExcusedCount += 1;
          else serviceAbsentCount += 1;

          const litStatus = getLiturgyStatus(r);
          if (litStatus === 'present') liturgyPresentCount += 1;
          else if (litStatus === 'excused') liturgyExcusedCount += 1;
          else liturgyAbsentCount += 1;

          if (r.lessonPrepared) lessonPrepCount += 1;
          if (r.visitationDone) visitationCount += 1;
        });

        const pct = (part: number) =>
          weeksTracked > 0 ? Math.round((part / weeksTracked) * 100) : 0;

        return {
          servant,
          className: classMap.get(servant.classId) ?? 'غير محدد',
          weeksTracked,
          servicePresentCount,
          serviceExcusedCount,
          serviceAbsentCount,
          servicePercent: pct(servicePresentCount),
          liturgyCount: liturgyPresentCount,
          liturgyPresentCount,
          liturgyExcusedCount,
          liturgyAbsentCount,
          liturgyPercent: pct(liturgyPresentCount),
          lessonPrepCount,
          lessonPrepPercent: pct(lessonPrepCount),
          visitationCount,
          visitationPercent: pct(visitationCount),
        };
      })
      .sort((a, b) => {
        if (a.className !== b.className) {
          return a.className.localeCompare(b.className, 'ar');
        }
        return a.servant.name.localeCompare(b.servant.name, 'ar');
      });
  }, [servants, rangedRecords, selectedClassId, classMap]);

  // All-Weeks Matrix data (unique chronologically sorted Friday weekDates in range)
  const matrixWeeks = useMemo(() => {
    const set = new Set<string>();
    rangedRecords.forEach((r) => {
      if (selectedClassId === 'all' || r.classId === selectedClassId) {
        set.add(r.weekDate);
      }
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [rangedRecords, selectedClassId]);

  const recordsByKey = useMemo(() => {
    const map = new Map<string, WeeklyRecord>();
    rangedRecords.forEach((r) => {
      map.set(`${r.weekDate}_${r.servantId}`, r);
    });
    return map;
  }, [rangedRecords]);

  // Side-by-side Class Comparison Metrics for all Grade 4 classes (Visitation % purely from visitationDone)
  const classComparisonMetrics = useMemo<ClassComparisonMetric[]>(() => {
    return classes.map((cls) => {
      const clsServants = servants.filter((s) => s.classId === cls.id && s.active);
      const clsRecords = rangedRecords.filter((r) => r.classId === cls.id);

      const recCount = clsRecords.length;
      const presentCount = clsRecords.filter(
        (r) => r.serviceStatus === 'present'
      ).length;
      const liturgyCount = clsRecords.filter(
        (r) => getLiturgyStatus(r) === 'present'
      ).length;
      const prepCount = clsRecords.filter((r) => r.lessonPrepared).length;
      const visitationCount = clsRecords.filter((r) => r.visitationDone).length;

      const pct = (part: number, total: number) =>
        total > 0 ? Math.round((part / total) * 100) : 0;

      return {
        classId: cls.id,
        className: cls.name,
        servantCount: clsServants.length,
        servicePercent: pct(presentCount, recCount),
        liturgyPercent: pct(liturgyCount, recCount),
        lessonPrepPercent: pct(prepCount, recCount),
        visitationRatePercent: pct(visitationCount, recCount),
      };
    });
  }, [classes, servants, rangedRecords]);

  const totals = useMemo(() => {
    const trackedRows = rows.filter((r) => r.weeksTracked > 0);
    const avg = (getter: (r: ServantCommitmentSummary) => number) =>
      trackedRows.length > 0
        ? Math.round(
            trackedRows.reduce((acc, r) => acc + getter(r), 0) / trackedRows.length
          )
        : 0;

    return {
      avgService: avg((r) => r.servicePercent),
      avgLiturgy: avg((r) => r.liturgyPercent),
      avgPrep: avg((r) => r.lessonPrepPercent),
      avgVisitation: avg((r) => r.visitationPercent),
    };
  }, [rows]);

  const selectedClassName =
    selectedClassId === 'all'
      ? 'كل فصول رابعة ابتدائي'
      : (classMap.get(selectedClassId) ?? 'فصل محدد');

  const todayYmd = formatLocalYMD(new Date());
  const todayFormatted = formatArabicShortDate(todayYmd);

  const handleExportCsv = () => {
    if (reportType === 'commitment') {
      exportCommitmentReportCsv(rows, startDate, endDate);
    } else {
      exportAllWeeksMatrixCsv(
        rows.map((r) => ({ servant: r.servant, className: r.className })),
        matrixWeeks,
        recordsByKey,
        startDate,
        endDate
      );
    }
  };

  const handleExportJsonBackup = () => {
    exportFullJsonBackup({ classes, servants, weeklyRecords });
    showToast('تم تحميل النسخة الاحتياطية الكاملة (JSON)');
  };

  const handleRestoreFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setRestoreError(null);
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const validated = parseAndValidateBackupJson(text);
      setPendingRestore(validated);
    } catch (err) {
      setRestoreError(
        err instanceof Error ? err.message : 'تعذر قراءة ملف النسخة الاحتياطية.'
      );
    }
  };

  const handleConfirmRestore = async () => {
    if (!pendingRestore) return;
    setRestoring(true);
    try {
      await restoreFullBackup(pendingRestore);
      setPendingRestore(null);
    } finally {
      setRestoring(false);
    }
  };

  const canExport =
    reportType === 'commitment'
      ? rows.length > 0
      : rows.length > 0 && matrixWeeks.length > 0;

  return (
    <div className={`space-y-6 print-container ${bwPrintMode ? 'print-bw' : ''}`}>
      {/* Screen Header + Export/Print Controls */}
      <div className="no-print flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#1e293b]">التقارير والنسخ الاحتياطي</h1>
          <p className="text-sm text-slate-500 mt-1">
            مقارنة فصول رابعة ابتدائي، تقارير التزام الخدام، مصفوفة الأسابيع، تصدير Excel، والنسخ الاحتياطي
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={!canExport}
            className="min-h-[44px] px-4 rounded-xl border border-slate-300 bg-white text-[#1e293b] text-xs sm:text-sm font-semibold hover:bg-slate-50 disabled:opacity-50 inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
          >
            <Download className="w-4 h-4 text-emerald-700" />
            <span>تصدير Excel</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="min-h-[44px] px-5 rounded-xl bg-[#0f766e] text-white text-xs sm:text-sm font-semibold hover:bg-teal-800 inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>طباعة التقرير</span>
          </button>
        </div>
      </div>

      {/* Report Mode Switcher + Backup Actions Bar */}
      <div className="no-print flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="grid grid-cols-2 sm:inline-flex gap-1.5 p-1 bg-slate-200/70 rounded-2xl w-full sm:w-fit">
          <button
            type="button"
            onClick={() => setReportType('commitment')}
            className={`min-h-[44px] px-2.5 sm:px-4 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 sm:gap-2 transition-colors whitespace-nowrap cursor-pointer ${
              reportType === 'commitment'
                ? 'bg-white text-[#1e293b] shadow-xs'
                : 'text-slate-600 hover:text-[#1e293b]'
            }`}
          >
            <ClipboardList className="w-4 h-4 shrink-0" />
            <span className="truncate">ملخص التزام الخدام</span>
          </button>

          <button
            type="button"
            onClick={() => setReportType('matrix')}
            className={`min-h-[44px] px-2.5 sm:px-4 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 sm:gap-2 transition-colors whitespace-nowrap cursor-pointer ${
              reportType === 'matrix'
                ? 'bg-white text-[#1e293b] shadow-xs'
                : 'text-slate-600 hover:text-[#1e293b]'
            }`}
          >
            <Grid3X3 className="w-4 h-4 shrink-0" />
            <span className="truncate">مصفوفة الأسابيع</span>
          </button>
        </div>

        {/* Full JSON Backup & Restore Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportJsonBackup}
            className="min-h-[44px] px-3.5 rounded-xl border border-[#e2e8f0] bg-white text-[#1e293b] text-xs font-semibold hover:bg-slate-50 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <DatabaseBackup className="w-4 h-4 text-[#0f766e] shrink-0" />
            <span>نسخة احتياطية (JSON)</span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={(e) => void handleRestoreFileChange(e)}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[44px] px-3.5 rounded-xl border border-[#e2e8f0] bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Upload className="w-4 h-4 text-slate-500 shrink-0" />
            <span>استعادة نسخة</span>
          </button>
        </div>
      </div>

      {restoreError && (
        <div
          role="alert"
          className="no-print p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-center gap-2.5"
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{restoreError}</span>
        </div>
      )}

      {/* Filters Panel (Hidden in Print) */}
      <div className="no-print bg-white border border-[#e2e8f0] rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="grid grid-cols-2 sm:inline-flex gap-1.5 p-1 bg-slate-100 rounded-xl w-full sm:w-auto">
            {(
              [
                { id: 'this_month', label: 'هذا الشهر' },
                { id: 'last_3_months', label: 'آخر ٣ أشهر' },
                { id: 'this_year', label: 'العام الحالي' },
                { id: 'custom', label: 'فترة مخصصة' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => applyPreset(item.id)}
                className={`min-h-[44px] sm:min-h-[40px] px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  preset === item.id
                    ? 'bg-white text-[#1e293b] shadow-xs'
                    : 'text-slate-600 hover:text-[#1e293b]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={bwPrintMode}
            onClick={() => setBwPrintMode((prev) => !prev)}
            className={`min-h-[42px] px-3.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer ${
              bwPrintMode
                ? 'bg-[#1e293b] border-[#1e293b] text-white'
                : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Contrast className="w-4 h-4 shrink-0" />
            <span>وضع الطباعة أبيض وأسود (توفير الحبر)</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="space-y-1">
            <label
              htmlFor="report-start-date"
              className="text-xs font-semibold text-slate-600 flex items-center gap-1"
            >
              <CalendarRange className="w-3.5 h-3.5" />
              <span>من تاريخ</span>
            </label>
            <input
              id="report-start-date"
              type="date"
              value={startDate}
              onChange={(e) => {
                setPreset('custom');
                if (e.target.value) setStartDate(e.target.value);
              }}
              className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 bg-white text-sm font-mono-num text-[#1e293b]"
            />
          </div>

          <div className="space-y-1">
            <label
              htmlFor="report-end-date"
              className="text-xs font-semibold text-slate-600 flex items-center gap-1"
            >
              <CalendarRange className="w-3.5 h-3.5" />
              <span>إلى تاريخ</span>
            </label>
            <input
              id="report-end-date"
              type="date"
              value={endDate}
              onChange={(e) => {
                setPreset('custom');
                if (e.target.value) setEndDate(e.target.value);
              }}
              className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 bg-white text-sm font-mono-num text-[#1e293b]"
            />
          </div>

          <div className="space-y-1">
            <label
              htmlFor="report-class-filter"
              className="block text-xs font-semibold text-slate-600"
            >
              الفصل
            </label>
            <select
              id="report-class-filter"
              value={selectedClassId}
              onChange={(e) => setSelectedClassId(e.target.value)}
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 bg-white text-sm font-medium text-[#1e293b] cursor-pointer"
            >
              <option value="all">كل الفصول</option>
              {classes.map((cls) => (
                <option key={cls.id} value={cls.id}>
                  {cls.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Dedicated A4 Print Header */}
      <div className="print-only border-b-2 border-black pb-3 mb-4">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-xl font-bold text-black">
              {reportType === 'commitment'
                ? 'تقرير التزام الخدام والافتقاد — خدمة رابعة ابتدائي'
                : 'مصفوفة المتابعة الأسبوعية — خدمة رابعة ابتدائي'}
            </h1>
            <p className="text-xs text-black mt-1">
              الفصل: {selectedClassName} · الفترة: من {formatArabicShortDate(startDate)} إلى{' '}
              {formatArabicShortDate(endDate)}
            </p>
          </div>
          <div className="text-xs text-black text-left">
            <div>تاريخ الطباعة: {todayFormatted}</div>
          </div>
        </div>
      </div>

      {/* Grade 4 Classes Side-by-Side Comparison Chart */}
      <ClassComparisonChart metrics={classComparisonMetrics} />

      {/* Commitment Summary Strip */}
      <div className="bg-white border border-[#e2e8f0] rounded-2xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-x divide-x-reverse divide-[#e2e8f0] overflow-hidden">
        <div className="p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">متوسط حضور الخدمة</p>
          <p className="mt-1 text-2xl font-bold text-[#1e293b] tabular-nums">
            {totals.avgService}%
          </p>
        </div>
        <div className="p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">متوسط حضور القداس</p>
          <p className="mt-1 text-2xl font-bold text-emerald-700 tabular-nums">
            {totals.avgLiturgy}%
          </p>
        </div>
        <div className="p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">متوسط تحضير الدروس</p>
          <p className="mt-1 text-2xl font-bold text-[#0f766e] tabular-nums">
            {totals.avgPrep}%
          </p>
        </div>
        <div className="p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">متوسط انتظام الافتقاد</p>
          <p className="mt-1 text-2xl font-bold text-amber-700 tabular-nums">
            {totals.avgVisitation}%
          </p>
        </div>
      </div>

      {reportType === 'commitment' ? (
        /* Servant Commitment Summary Table */
        <div className="bg-white border border-[#e2e8f0] rounded-2xl overflow-hidden">
          {rows.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              لا توجد بيانات خدام لعرضها في هذا النطاق.
            </div>
          ) : (
            <div className="w-full max-w-full overflow-x-auto touch-scroll-x">
              <table className="w-full text-right border-collapse">
                <thead>
                  <tr className="border-b border-[#e2e8f0] bg-slate-50 text-xs font-bold text-slate-600">
                    <th className="sticky right-0 z-20 bg-slate-50 py-3 px-3 sm:py-3.5 sm:px-4 whitespace-nowrap border-l border-[#e2e8f0] shadow-[-4px_0_8px_-4px_rgba(15,23,42,0.06)]">
                      اسم الخادم
                    </th>
                    <th className="py-3 px-3 sm:py-3.5 sm:px-4 whitespace-nowrap">الفصل</th>
                    <th className="py-3 px-2.5 sm:py-3.5 sm:px-3 text-center whitespace-nowrap">الأسابيع</th>
                    <th className="py-3 px-3 sm:py-3.5 sm:px-4 text-center whitespace-nowrap">حضور الخدمة</th>
                    <th className="py-3 px-3 sm:py-3.5 sm:px-4 text-center whitespace-nowrap">حضور القداس</th>
                    <th className="py-3 px-3 sm:py-3.5 sm:px-4 text-center whitespace-nowrap">تحضير الدرس</th>
                    <th className="py-3 px-3 sm:py-3.5 sm:px-4 text-center whitespace-nowrap">نسبة الافتقاد</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                  {rows.map((r) => (
                    <tr key={r.servant.id} className="group hover:bg-slate-50/70">
                      <td className="sticky right-0 z-10 bg-white group-hover:bg-slate-50 py-3 px-3 sm:py-3.5 sm:px-4 font-bold text-[#1e293b] whitespace-nowrap border-l border-[#e2e8f0] shadow-[-4px_0_8px_-4px_rgba(15,23,42,0.06)]">
                        <button
                          type="button"
                          onClick={() => onOpenServantProfile(r.servant.id)}
                          className="hover:text-[#0f766e] hover:underline underline-offset-4 truncate max-w-[125px] sm:max-w-none block cursor-pointer"
                        >
                          {r.servant.name}
                        </button>
                        {!r.servant.active && (
                          <span className="text-[11px] font-normal text-slate-400">
                            (غير نشط)
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 sm:py-3.5 sm:px-4 text-slate-600 whitespace-nowrap">
                        {r.className}
                      </td>
                      <td className="py-3.5 px-3 text-center font-semibold text-slate-700 tabular-nums">
                        {r.weeksTracked}
                      </td>
                      <td className="py-3.5 px-4 text-center tabular-nums">
                        <span
                          className={`font-bold ${
                            r.weeksTracked === 0
                              ? 'text-slate-400'
                              : r.servicePercent >= 75
                                ? 'text-emerald-700'
                                : r.servicePercent >= 50
                                  ? 'text-amber-700'
                                  : 'text-rose-700'
                          }`}
                        >
                          {r.servicePercent}%
                        </span>
                        <span className="block text-[11px] text-slate-400">
                          {r.servicePresentCount} حضر · {r.serviceExcusedCount} اعتذر ·{' '}
                          {r.serviceAbsentCount} غاب
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-center tabular-nums">
                        <span
                          className={`font-bold ${
                            r.weeksTracked === 0
                              ? 'text-slate-400'
                              : r.liturgyPercent >= 75
                                ? 'text-emerald-700'
                                : r.liturgyPercent >= 50
                                  ? 'text-amber-700'
                                  : 'text-rose-700'
                          }`}
                        >
                          {r.liturgyPercent}%
                        </span>
                        <span className="block text-[11px] text-slate-400">
                          {r.liturgyPresentCount} حضر · {r.liturgyExcusedCount} اعتذر ·{' '}
                          {r.liturgyAbsentCount} غاب
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-center tabular-nums">
                        <span className="font-bold text-[#1e293b]">
                          {r.lessonPrepPercent}%
                        </span>
                        <span className="block text-[11px] text-slate-400">
                          {r.lessonPrepCount} من {r.weeksTracked}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-center tabular-nums">
                        <span
                          className={`font-bold ${
                            r.weeksTracked === 0
                              ? 'text-slate-400'
                              : r.visitationPercent >= 75
                                ? 'text-emerald-700'
                                : r.visitationPercent >= 50
                                  ? 'text-amber-700'
                                  : 'text-rose-700'
                          }`}
                        >
                          {r.visitationPercent}%
                        </span>
                        <span className="block text-[11px] text-slate-400">
                          {r.visitationCount} من {r.weeksTracked}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        /* All-Weeks Matrix with Weekly Score (%) + (خ / ق / ت / ف) Sub-Indicators */
        <div className="bg-white border border-[#e2e8f0] rounded-2xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#e2e8f0] bg-slate-50/70 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
            <span className="font-bold text-[#1e293b]">
              شبكة التقييم الأسبوعي ({matrixWeeks.length} جمعة)
            </span>
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-emerald-700 font-semibold tabular-nums">≥ 80%</span>
              <span className="text-amber-700 font-semibold tabular-nums">50–79%</span>
              <span className="text-rose-700 font-semibold tabular-nums">&lt; 50%</span>
              <span aria-hidden="true" className="text-slate-300">|</span>
              <span>
                <strong>خ</strong>: الخدمة · <strong>ق</strong>: القداس ·{' '}
                <strong>ت</strong>: التحضير · <strong>ف</strong>: الافتقاد
              </span>
            </div>
          </div>

          {rows.length === 0 || matrixWeeks.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              لا توجد سجلات أسبوعية في هذا النطاق الزمني.
            </div>
          ) : (
            <div className="w-full max-w-full overflow-x-auto touch-scroll-x">
              <table className="w-full text-right border-collapse">
                <thead>
                  <tr className="border-b border-[#e2e8f0] bg-slate-50 text-xs font-bold text-slate-600">
                    <th className="sticky right-0 z-20 bg-slate-50 py-2.5 px-2.5 sm:py-3 sm:px-4 min-w-[124px] sm:min-w-[175px] whitespace-nowrap border-l border-[#e2e8f0] shadow-[-4px_0_8px_-4px_rgba(15,23,42,0.08)]">
                      الخادم والفصل
                    </th>
                    {matrixWeeks.map((wk) => (
                      <th
                        key={wk}
                        className="py-2.5 px-1.5 sm:py-3 sm:px-2.5 text-center whitespace-nowrap tabular-nums border-l border-slate-100"
                      >
                        {formatFridayDayMonth(wk)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {rows.map((r) => (
                    <tr key={r.servant.id} className="group hover:bg-slate-50/70">
                      <td className="sticky right-0 z-10 bg-white group-hover:bg-slate-50 py-2.5 px-2.5 sm:py-3 sm:px-4 whitespace-nowrap border-l border-[#e2e8f0] shadow-[-4px_0_8px_-4px_rgba(15,23,42,0.08)]">
                        <button
                          type="button"
                          onClick={() => onOpenServantProfile(r.servant.id)}
                          className="font-bold text-[#1e293b] hover:text-[#0f766e] hover:underline underline-offset-4 truncate max-w-[116px] sm:max-w-[165px] block cursor-pointer"
                        >
                          {r.servant.name}
                        </button>
                        <span className="text-[10px] sm:text-[11px] text-slate-500 block mt-0.5 truncate max-w-[116px] sm:max-w-none">
                          {r.className.replace(/^فصل\s+/, '')}
                        </span>
                      </td>
                      {matrixWeeks.map((wk) => {
                        const rec = recordsByKey.get(`${wk}_${r.servant.id}`);
                        if (!rec) {
                          return (
                            <td
                              key={wk}
                              className="py-3 px-2.5 text-center text-slate-300 border-l border-slate-100"
                            >
                              —
                            </td>
                          );
                        }
                        const score = calculateWeeklyScore(rec);
                        const tone = getWeeklyScoreTone(score);
                        const litStatus = getLiturgyStatus(rec);
                        const scoreCls =
                          tone === 'high'
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : tone === 'mid'
                              ? 'bg-amber-50 text-amber-800 border-amber-200'
                              : 'bg-rose-50 text-rose-700 border-rose-200';
                        return (
                          <td
                            key={wk}
                            className="py-2 px-2 text-center whitespace-nowrap border-l border-slate-100"
                          >
                            <div className="inline-flex flex-col items-center gap-1">
                              <span
                                className={`w-full py-0.5 px-2 rounded-md border text-[11px] font-extrabold tabular-nums ${scoreCls}`}
                              >
                                {score}%
                              </span>
                              <div className="inline-flex items-center gap-0.5 font-bold text-[10px]">
                                <span
                                  className={`w-5 h-5 rounded inline-flex items-center justify-center ${
                                    rec.serviceStatus === 'present'
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : rec.serviceStatus === 'excused'
                                        ? 'bg-amber-100 text-amber-800'
                                        : 'bg-rose-100 text-rose-700'
                                  }`}
                                >
                                  خ
                                </span>
                                <span
                                  className={`w-5 h-5 rounded inline-flex items-center justify-center ${
                                    litStatus === 'present'
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : litStatus === 'excused'
                                        ? 'bg-amber-100 text-amber-800'
                                        : 'bg-rose-100 text-rose-700'
                                  }`}
                                >
                                  ق
                                </span>
                                <span
                                  className={`w-5 h-5 rounded inline-flex items-center justify-center ${
                                    rec.lessonPrepared
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : 'bg-rose-100 text-rose-700'
                                  }`}
                                >
                                  ت
                                </span>
                                <span
                                  className={`w-5 h-5 rounded inline-flex items-center justify-center ${
                                    rec.visitationDone
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : 'bg-rose-100 text-rose-700'
                                  }`}
                                >
                                  ف
                                </span>
                              </div>
                            </div>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Print Footer Signature Space */}
      <div className="print-only pt-8 mt-6 border-t border-black flex items-center justify-between text-xs text-black">
        <span>توقيع أمين خدمة رابعة ابتدائي: _______________________</span>
        <span>ملاحظات الاجتماع: _______________________________</span>
      </div>

      {/* Confirm JSON Backup Restore Modal (Bottom Sheet on Mobile) */}
      {pendingRestore && (
        <div
          className="no-print fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="restore-backup-title"
          onClick={(e) => {
            if (e.target === e.currentTarget && !restoring) {
              setPendingRestore(null);
            }
          }}
        >
          <div className="bg-white w-full sm:max-w-md max-h-[90dvh] rounded-t-3xl sm:rounded-2xl border border-[#e2e8f0] flex flex-col overflow-hidden shadow-2xl">
            <div className="sm:hidden pt-2.5 pb-0.5 flex justify-center shrink-0">
              <span className="w-10 h-1.5 rounded-full bg-slate-300" aria-hidden="true" />
            </div>
            <div className="p-5 sm:p-6 overflow-y-auto touch-scroll-y space-y-4 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] sm:pb-6">
              <h3 id="restore-backup-title" className="text-base font-bold text-[#1e293b]">
                تأكيد استعادة النسخة الاحتياطية
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                تم التحقق من ملف النسخة الاحتياطية بنجاح. سيتم استيراد السجلات التالية:
              </p>
              <div className="grid grid-cols-3 gap-2.5 text-xs bg-slate-50 border border-[#e2e8f0] rounded-xl p-4 tabular-nums text-center">
                <div>
                  <div className="text-slate-500">الفصول</div>
                  <strong className="text-base text-[#1e293b]">
                    {pendingRestore.classes.length}
                  </strong>
                </div>
                <div>
                  <div className="text-slate-500">الخدام</div>
                  <strong className="text-base text-[#1e293b]">
                    {pendingRestore.servants.length}
                  </strong>
                </div>
                <div>
                  <div className="text-slate-500">السجلات</div>
                  <strong className="text-base text-[#1e293b]">
                    {pendingRestore.weeklyRecords.length}
                  </strong>
                </div>
              </div>
              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={restoring}
                  onClick={() => setPendingRestore(null)}
                  className="min-h-[44px] px-4 rounded-xl border border-slate-300 text-slate-700 text-sm font-semibold hover:bg-slate-50 cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="button"
                  disabled={restoring}
                  onClick={() => void handleConfirmRestore()}
                  className="min-h-[44px] px-5 rounded-xl bg-[#0f766e] text-white text-sm font-semibold hover:bg-teal-800 disabled:opacity-50 cursor-pointer"
                >
                  {restoring ? 'جارٍ الاستعادة...' : 'تأكيد الاستعادة'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
