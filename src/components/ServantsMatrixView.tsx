import React, { useEffect, useMemo, useState } from 'react';
import {
  Search,
  Download,
  Printer,
  CalendarPlus,
  X,
  Check,
  Church,
  BookOpenCheck,
  HeartHandshake,
  Users,
  Grid3X3,
} from 'lucide-react';
import { useAppData } from '../context/AppDataContext';
import type { Servant, ServiceStatus, WeeklyRecord } from '../types';
import {
  formatArabicDate,
  formatFridayDayMonth,
  getMostRecentFriday,
} from '../utils/dateUtils';
import {
  calculateWeeklyScore,
  getLiturgyStatus,
  getWeeklyScoreTone,
} from '../utils/scoring';
import { exportAllWeeksMatrixCsv } from '../utils/csvExport';

type MatrixRangeFilter = 'last_4' | 'last_8' | 'all';

interface QuickEditTarget {
  servant: Servant;
  className: string;
  weekDate: string;
  record: WeeklyRecord | null;
}

interface ServantsMatrixViewProps {
  onGoToDirectory: () => void;
  onOpenServantProfile: (servantId: string) => void;
}

export function ServantsMatrixView({
  onGoToDirectory,
  onOpenServantProfile,
}: ServantsMatrixViewProps) {
  const { classes, servants, weeklyRecords, dataLoading, saveWeeklyCheckIn } =
    useAppData();

  const [selectedClassId, setSelectedClassId] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [rangeFilter, setRangeFilter] = useState<MatrixRangeFilter>('all');
  const [showInactive, setShowInactive] = useState<boolean>(false);
  const [customWeeks, setCustomWeeks] = useState<string[]>([]);
  const [newWeekDate, setNewWeekDate] = useState<string>(() =>
    getMostRecentFriday()
  );
  const [showAddWeek, setShowAddWeek] = useState<boolean>(false);

  // Quick-Edit Modal State
  const [editTarget, setEditTarget] = useState<QuickEditTarget | null>(null);
  const [draftService, setDraftService] = useState<ServiceStatus>('present');
  const [draftLiturgy, setDraftLiturgy] = useState<ServiceStatus>('present');
  const [draftPrep, setDraftPrep] = useState<boolean>(true);
  const [draftVisitation, setDraftVisitation] = useState<boolean>(true);
  const [draftNotes, setDraftNotes] = useState<string>('');
  const [savingEdit, setSavingEdit] = useState<boolean>(false);

  const classMap = useMemo(() => {
    const map = new Map<string, { name: string; order: number }>();
    classes.forEach((c) => map.set(c.id, { name: c.name, order: c.order }));
    return map;
  }, [classes]);

  const filteredServants = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return servants
      .filter((s) => {
        if (!showInactive && !s.active) return false;
        if (selectedClassId !== 'all' && s.classId !== selectedClassId) {
          return false;
        }
        if (q && !s.name.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => {
        const clsA = classMap.get(a.classId);
        const clsB = classMap.get(b.classId);
        const orderDiff = (clsA?.order ?? 999) - (clsB?.order ?? 999);
        if (orderDiff !== 0) return orderDiff;
        return a.name.localeCompare(b.name, 'ar');
      });
  }, [servants, showInactive, selectedClassId, searchQuery, classMap]);

  // Lookup map for all records by `${weekDate}_${servantId}`
  const recordsByKey = useMemo(() => {
    const map = new Map<string, WeeklyRecord>();
    weeklyRecords.forEach((r) => {
      map.set(`${r.weekDate}_${r.servantId}`, r);
    });
    return map;
  }, [weeklyRecords]);

  // Chronological Friday columns (oldest -> newest), sliced by week range selector
  const chronologicalWeeks = useMemo(() => {
    const set = new Set<string>(customWeeks);
    weeklyRecords.forEach((r) => {
      if (selectedClassId !== 'all' && r.classId !== selectedClassId) return;
      set.add(r.weekDate);
    });
    const allSorted = Array.from(set).sort((a, b) => a.localeCompare(b));
    if (rangeFilter === 'last_4') return allSorted.slice(-4);
    if (rangeFilter === 'last_8') return allSorted.slice(-8);
    return allSorted;
  }, [weeklyRecords, selectedClassId, rangeFilter, customWeeks]);

  // Per-week column average scores across visible servants
  const weekAverages = useMemo(() => {
    const map = new Map<string, { avg: number; count: number }>();
    chronologicalWeeks.forEach((wk) => {
      let sum = 0;
      let count = 0;
      filteredServants.forEach((srv) => {
        const rec = recordsByKey.get(`${wk}_${srv.id}`);
        if (rec) {
          sum += calculateWeeklyScore(rec);
          count += 1;
        }
      });
      map.set(wk, {
        avg: count > 0 ? Math.round(sum / count) : 0,
        count,
      });
    });
    return map;
  }, [chronologicalWeeks, filteredServants, recordsByKey]);

  // Overall summary stats across visible matrix
  const summaryStats = useMemo(() => {
    let totalScoreSum = 0;
    let totalRecordedCells = 0;

    filteredServants.forEach((srv) => {
      chronologicalWeeks.forEach((wk) => {
        const rec = recordsByKey.get(`${wk}_${srv.id}`);
        if (rec) {
          totalScoreSum += calculateWeeklyScore(rec);
          totalRecordedCells += 1;
        }
      });
    });

    const latestWeek =
      chronologicalWeeks.length > 0
        ? chronologicalWeeks[chronologicalWeeks.length - 1]
        : null;
    const latestAvg = latestWeek ? weekAverages.get(latestWeek) : null;

    return {
      servantsCount: filteredServants.length,
      weeksCount: chronologicalWeeks.length,
      overallAvg:
        totalRecordedCells > 0
          ? Math.round(totalScoreSum / totalRecordedCells)
          : 0,
      recordedCells: totalRecordedCells,
      latestWeekLabel: latestWeek ? formatFridayDayMonth(latestWeek) : '—',
      latestWeekAvg: latestAvg && latestAvg.count > 0 ? latestAvg.avg : null,
    };
  }, [filteredServants, chronologicalWeeks, recordsByKey, weekAverages]);

  const openQuickEdit = (servant: Servant, weekDate: string) => {
    const existing = recordsByKey.get(`${weekDate}_${servant.id}`) ?? null;
    const className = classMap.get(servant.classId)?.name ?? 'رابعة ابتدائي';
    setEditTarget({ servant, className, weekDate, record: existing });
    setDraftService(existing?.serviceStatus ?? 'present');
    setDraftLiturgy(existing ? getLiturgyStatus(existing) : 'present');
    setDraftPrep(existing?.lessonPrepared ?? false);
    setDraftVisitation(existing?.visitationDone ?? false);
    setDraftNotes(existing?.notes ?? '');
  };

  useEffect(() => {
    if (!editTarget) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !savingEdit) {
        setEditTarget(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [editTarget, savingEdit]);

  const draftWeeklyScore = useMemo(() => {
    return calculateWeeklyScore({
      serviceStatus: draftService,
      liturgyAttended: draftLiturgy === 'present',
      liturgyStatus: draftLiturgy,
      lessonPrepared: draftPrep,
      visitationDone: draftVisitation,
    });
  }, [draftService, draftLiturgy, draftPrep, draftVisitation]);

  const draftTone = getWeeklyScoreTone(draftWeeklyScore);

  const handleSaveQuickEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget) return;
    setSavingEdit(true);
    try {
      await saveWeeklyCheckIn({
        weekDate: editTarget.weekDate,
        servant: editTarget.servant,
        serviceStatus: draftService,
        liturgyStatus: draftLiturgy,
        liturgyAttended: draftLiturgy === 'present',
        lessonPrepared: draftPrep,
        visitationDone: draftVisitation,
        notes: draftNotes,
      });
      setEditTarget(null);
    } finally {
      setSavingEdit(false);
    }
  };

  const handleAddWeekColumn = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWeekDate) return;
    setCustomWeeks((prev) =>
      prev.includes(newWeekDate) ? prev : [...prev, newWeekDate]
    );
    setShowAddWeek(false);
  };

  const handleExportCsv = () => {
    if (filteredServants.length === 0 || chronologicalWeeks.length === 0) return;
    const start = chronologicalWeeks[0];
    const end = chronologicalWeeks[chronologicalWeeks.length - 1];
    exportAllWeeksMatrixCsv(
      filteredServants.map((servant) => ({
        servant,
        className: classMap.get(servant.classId)?.name ?? 'رابعة ابتدائي',
      })),
      chronologicalWeeks,
      recordsByKey,
      start,
      end
    );
  };

  return (
    <div className="space-y-6">
      {/* Page Header & Actions */}
      <div className="no-print flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#1e293b]">شبكة المتابعة الكلية</h1>
          <p className="text-sm text-slate-500 mt-1">
            متابعة وتقييم جميع الخدام عبر الجمع المسجلة بالترتيب الزمني — اضغط على أي خلية للتعديل السريع
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowAddWeek((prev) => !prev)}
            className="min-h-[44px] px-3.5 rounded-xl border border-[#e2e8f0] bg-white text-[#1e293b] text-xs font-semibold hover:bg-slate-50 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <CalendarPlus className="w-4 h-4 text-[#0f766e] shrink-0" />
            <span>إضافة عمود جمعة</span>
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={
              filteredServants.length === 0 || chronologicalWeeks.length === 0
            }
            className="min-h-[44px] px-3.5 rounded-xl border border-[#e2e8f0] bg-white text-[#1e293b] text-xs font-semibold hover:bg-slate-50 disabled:opacity-50 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Download className="w-4 h-4 text-emerald-700 shrink-0" />
            <span>تصدير Excel</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="min-h-[44px] px-4 rounded-xl bg-[#0f766e] text-white text-xs font-semibold hover:bg-teal-800 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Printer className="w-4 h-4 shrink-0" />
            <span>طباعة</span>
          </button>
        </div>
      </div>

      {/* Inline Add Friday Column Bar */}
      {showAddWeek && (
        <form
          onSubmit={handleAddWeekColumn}
          className="no-print bg-white border border-teal-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex flex-wrap items-center gap-3">
            <label
              htmlFor="matrix-add-friday"
              className="text-xs font-bold text-[#1e293b] whitespace-nowrap"
            >
              اختر تاريخ الجمعة لإضافته كعمود في الشبكة:
            </label>
            <input
              id="matrix-add-friday"
              type="date"
              value={newWeekDate}
              onChange={(e) => setNewWeekDate(e.target.value)}
              className="min-h-[42px] px-3 rounded-xl border border-slate-300 bg-white text-xs font-semibold font-mono-num text-[#1e293b]"
            />
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowAddWeek(false)}
              className="min-h-[40px] px-3.5 rounded-xl border border-slate-300 text-slate-600 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              className="min-h-[40px] px-4 rounded-xl bg-[#0f766e] text-white text-xs font-semibold hover:bg-teal-800 cursor-pointer"
            >
              إضافة العمود
            </button>
          </div>
        </form>
      )}

      {/* Executive 4-Column Summary Strip */}
      <div className="bg-white border border-[#e2e8f0] rounded-2xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-x divide-x-reverse divide-[#e2e8f0] overflow-hidden">
        <div className="p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">الخدام المعروضون</p>
          <p className="mt-1.5 text-2xl font-bold text-[#1e293b] tabular-nums">
            {summaryStats.servantsCount}
          </p>
        </div>

        <div className="p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">الجمع المسجلة</p>
          <p className="mt-1.5 text-2xl font-bold text-[#0f766e] tabular-nums">
            {summaryStats.weeksCount}
          </p>
        </div>

        <div className="p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">متوسط التقييم العام</p>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span
              className={`text-2xl font-bold tabular-nums ${
                summaryStats.recordedCells === 0
                  ? 'text-slate-400'
                  : summaryStats.overallAvg >= 80
                    ? 'text-emerald-700'
                    : summaryStats.overallAvg >= 50
                      ? 'text-amber-700'
                      : 'text-rose-700'
              }`}
            >
              {summaryStats.recordedCells > 0 ? `${summaryStats.overallAvg}%` : '—'}
            </span>
            {summaryStats.recordedCells > 0 && (
              <span className="text-xs text-slate-400 tabular-nums">
                ({summaryStats.recordedCells} تقييم)
              </span>
            )}
          </div>
        </div>

        <div className="p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">
            أحدث جمعة ({summaryStats.latestWeekLabel})
          </p>
          <p
            className={`mt-1.5 text-2xl font-bold tabular-nums ${
              summaryStats.latestWeekAvg === null
                ? 'text-slate-400'
                : summaryStats.latestWeekAvg >= 80
                  ? 'text-emerald-700'
                  : summaryStats.latestWeekAvg >= 50
                    ? 'text-amber-700'
                    : 'text-rose-700'
            }`}
          >
            {summaryStats.latestWeekAvg !== null
              ? `${summaryStats.latestWeekAvg}%`
              : '—'}
          </p>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="no-print bg-white border border-[#e2e8f0] rounded-2xl p-4 space-y-3">
        <div className="flex flex-col lg:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ابحث باسم الخادم..."
              className="w-full min-h-[44px] pr-10 pl-4 rounded-xl border border-[#e2e8f0] bg-white text-sm text-[#1e293b] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-[#0f766e]"
            />
          </div>

          <select
            aria-label="تصفية حسب الفصل"
            value={selectedClassId}
            onChange={(e) => setSelectedClassId(e.target.value)}
            className="min-h-[44px] lg:w-52 px-3.5 rounded-xl border border-[#e2e8f0] bg-white text-sm font-medium text-[#1e293b] focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-[#0f766e] cursor-pointer"
          >
            <option value="all">كل الفصول</option>
            {classes.map((cls) => (
              <option key={cls.id} value={cls.id}>
                {cls.name}
              </option>
            ))}
          </select>

          <div className="grid grid-cols-3 lg:inline-flex gap-1 p-1 bg-slate-100 rounded-xl w-full lg:w-auto">
            {(
              [
                { id: 'last_4', label: 'آخر 4 أسابيع' },
                { id: 'last_8', label: 'آخر 8 أسابيع' },
                { id: 'all', label: 'كل الأسابيع' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setRangeFilter(opt.id)}
                className={`min-h-[44px] lg:min-h-[38px] px-2 sm:px-3 rounded-lg text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  rangeFilter === opt.id
                    ? 'bg-white text-[#1e293b] shadow-xs'
                    : 'text-slate-600 hover:text-[#1e293b]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Legend & Inactive Toggle */}
        <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
            <span className="font-semibold text-slate-700">دليل التقييم:</span>
            <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold tabular-nums">
              ≥ 80% ممتاز
            </span>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <span className="inline-flex items-center gap-1 text-amber-700 font-semibold tabular-nums">
              50%–79% متوسط
            </span>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <span className="inline-flex items-center gap-1 text-rose-700 font-semibold tabular-nums">
              &lt; 50% متابعة
            </span>
            <span aria-hidden="true" className="hidden sm:inline text-slate-300">
              |
            </span>
            <span className="text-slate-500">
              <strong>خ</strong> خدمة · <strong>ق</strong> قداس ·{' '}
              <strong>ت</strong> تحضير · <strong>ف</strong> افتقاد
            </span>
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={showInactive}
              onChange={(e) => setShowInactive(e.target.checked)}
              className="rounded border-slate-300 text-[#0f766e] focus:ring-[#0f766e]"
            />
            <span>إظهار غير النشطين</span>
          </label>
        </div>
      </div>

      {/* Matrix Table Container */}
      {dataLoading ? (
        <div className="bg-white border border-[#e2e8f0] rounded-2xl p-6 space-y-3 animate-pulse">
          {[1, 2, 3, 4, 5].map((n) => (
            <div key={n} className="h-14 bg-slate-100 rounded-xl" />
          ))}
        </div>
      ) : servants.length === 0 ? (
        <div className="bg-white border border-[#e2e8f0] rounded-2xl p-10 text-center space-y-3">
          <Users className="w-10 h-10 text-slate-300 mx-auto" />
          <h2 className="text-base font-bold text-[#1e293b]">لا يوجد خدام مسجلون بعد</h2>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            أضف فصول رابعة ابتدائي والخدام أولاً لتظهر شبكة التقييم الأسبوعي هنا.
          </p>
          <button
            type="button"
            onClick={onGoToDirectory}
            className="min-h-[44px] px-5 rounded-xl bg-[#0f766e] text-white text-sm font-semibold hover:bg-teal-800 transition-colors cursor-pointer"
          >
            إضافة الفصول والخدام
          </button>
        </div>
      ) : chronologicalWeeks.length === 0 ? (
        <div className="bg-white border border-[#e2e8f0] rounded-2xl p-10 text-center space-y-4">
          <Grid3X3 className="w-10 h-10 text-slate-300 mx-auto" />
          <div className="space-y-1">
            <h2 className="text-base font-bold text-[#1e293b]">
              لا توجد أسابيع مسجلة في هذا النطاق بعد
            </h2>
            <p className="text-sm text-slate-500 max-w-md mx-auto">
              سجّل أول جمعة من «المتابعة الأسبوعية» أو أضف عمود جمعة الآن لتسجيل التقييمات مباشرة من الشبكة.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              const friday = getMostRecentFriday();
              setCustomWeeks((prev) =>
                prev.includes(friday) ? prev : [...prev, friday]
              );
            }}
            className="min-h-[44px] px-5 rounded-xl bg-[#0f766e] text-white text-sm font-semibold hover:bg-teal-800 transition-colors inline-flex items-center gap-2 cursor-pointer"
          >
            <CalendarPlus className="w-4 h-4" />
            <span>إضافة جمعة هذا الأسبوع ({formatFridayDayMonth(getMostRecentFriday())})</span>
          </button>
        </div>
      ) : filteredServants.length === 0 ? (
        <div className="bg-white border border-[#e2e8f0] rounded-2xl p-8 text-center text-sm text-slate-500">
          لا توجد نتائج مطابقة للبحث أو الفصل المختار.
        </div>
      ) : (
        <div className="bg-white border border-[#e2e8f0] rounded-2xl overflow-hidden max-w-full">
          <div className="sm:hidden px-3.5 py-2 border-b border-slate-100 bg-slate-50/70 text-[11px] text-slate-500 flex items-center justify-between">
            <span>اسحب الجدول أفقياً لعرض باقي الأسابيع</span>
            <span className="font-semibold text-[#0f766e] tabular-nums">
              {chronologicalWeeks.length} أسبوع
            </span>
          </div>
          <div className="w-full max-w-full overflow-x-auto touch-scroll-x">
            <table className="w-full text-right border-collapse">
              <thead>
                <tr className="border-b border-[#e2e8f0] bg-slate-50 text-xs font-bold text-slate-600">
                  {/* Sticky Right Servant + Class Header (RTL) */}
                  <th className="sticky right-0 z-20 bg-slate-50 py-2.5 px-2.5 sm:py-3.5 sm:px-4 min-w-[128px] max-w-[144px] sm:min-w-[205px] sm:max-w-none border-l border-[#e2e8f0] shadow-[-4px_0_8px_-4px_rgba(15,23,42,0.08)]">
                    <span className="block text-[#1e293b] text-xs sm:text-xs">الخادم والفصل</span>
                    <span className="block text-[10px] sm:text-[11px] font-normal text-slate-400 mt-0.5 tabular-nums">
                      {filteredServants.length} خادم
                    </span>
                  </th>

                  {/* Chronological Friday Columns */}
                  {chronologicalWeeks.map((wk) => {
                    const wkAvg = weekAverages.get(wk);
                    return (
                      <th
                        key={wk}
                        className="py-2.5 px-1.5 sm:py-3 sm:px-2.5 text-center whitespace-nowrap min-w-[96px] sm:min-w-[122px] border-l border-slate-100"
                      >
                        <span className="block text-[11px] sm:text-xs font-bold text-[#1e293b] tabular-nums">
                          {formatFridayDayMonth(wk)}
                        </span>
                        <span
                          className={`block text-[10px] sm:text-[11px] font-semibold mt-0.5 tabular-nums ${
                            !wkAvg || wkAvg.count === 0
                              ? 'text-slate-300'
                              : wkAvg.avg >= 80
                                ? 'text-emerald-700'
                                : wkAvg.avg >= 50
                                  ? 'text-amber-700'
                                  : 'text-rose-700'
                          }`}
                        >
                          {wkAvg && wkAvg.count > 0 ? `متوسط ${wkAvg.avg}%` : 'بدون سجل'}
                        </span>
                      </th>
                    );
                  })}

                  {/* Trailing Overall Servant Average */}
                  <th className="py-2.5 px-2.5 sm:py-3 sm:px-3.5 text-center whitespace-nowrap min-w-[78px] sm:min-w-[92px] bg-slate-100/70">
                    <span className="block text-[11px] sm:text-xs font-bold text-[#1e293b]">
                      المتوسط
                    </span>
                    <span className="block text-[10px] sm:text-[11px] font-normal text-slate-400 mt-0.5">
                      للخادم
                    </span>
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredServants.map((servant) => {
                  const clsName =
                    classMap.get(servant.classId)?.name ?? 'رابعة ابتدائي';
                  const shortClassName = clsName.replace(/^فصل\s+/, '');

                  let servantScoreSum = 0;
                  let servantScoreCount = 0;

                  chronologicalWeeks.forEach((wk) => {
                    const rec = recordsByKey.get(`${wk}_${servant.id}`);
                    if (rec) {
                      servantScoreSum += calculateWeeklyScore(rec);
                      servantScoreCount += 1;
                    }
                  });

                  const servantAvg =
                    servantScoreCount > 0
                      ? Math.round(servantScoreSum / servantScoreCount)
                      : null;

                  return (
                    <tr
                      key={servant.id}
                      className="group hover:bg-slate-50/70 transition-colors"
                    >
                      {/* Sticky Right Servant + Class Cell (RTL) */}
                      <td className="sticky right-0 z-10 bg-white group-hover:bg-slate-50 py-2.5 px-2.5 sm:py-3 sm:px-4 border-l border-[#e2e8f0] shadow-[-4px_0_8px_-4px_rgba(15,23,42,0.08)] transition-colors">
                        <div className="min-w-0">
                          <button
                            type="button"
                            onClick={() => onOpenServantProfile(servant.id)}
                            className={`text-right text-xs sm:text-sm font-bold hover:text-[#0f766e] hover:underline underline-offset-4 transition-colors truncate block max-w-[116px] sm:max-w-[180px] cursor-pointer ${
                              servant.active
                                ? 'text-[#1e293b]'
                                : 'text-slate-400 line-through'
                            }`}
                          >
                            {servant.name}
                          </button>
                          <div className="text-[10px] sm:text-[11px] text-slate-500 mt-0.5 flex items-center gap-1 whitespace-nowrap truncate max-w-[116px] sm:max-w-none">
                            <span>{shortClassName}</span>
                            {!servant.active && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="text-slate-400">غير نشط</span>
                              </>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Chronological Friday Evaluation Cells */}
                      {chronologicalWeeks.map((wk) => {
                        const rec = recordsByKey.get(`${wk}_${servant.id}`);
                        if (!rec) {
                          return (
                            <td
                              key={wk}
                              className="p-1 sm:p-1.5 text-center border-l border-slate-100 align-middle"
                            >
                              <button
                                type="button"
                                onClick={() => openQuickEdit(servant, wk)}
                                title={`تسجيل تقييم ${servant.name} — ${formatFridayDayMonth(wk)}`}
                                className="w-full min-h-[54px] sm:min-h-[60px] rounded-xl text-slate-300 hover:text-[#0f766e] hover:bg-teal-50/60 border border-transparent hover:border-teal-200 transition-colors flex items-center justify-center text-base font-medium cursor-pointer"
                              >
                                —
                              </button>
                            </td>
                          );
                        }

                        const score = calculateWeeklyScore(rec);
                        const tone = getWeeklyScoreTone(score);
                        const litStatus = getLiturgyStatus(rec);

                        const scoreBadgeClasses =
                          tone === 'high'
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : tone === 'mid'
                              ? 'bg-amber-50 text-amber-800 border-amber-200'
                              : 'bg-rose-50 text-rose-700 border-rose-200';

                        return (
                          <td
                            key={wk}
                            className="p-1 sm:p-1.5 text-center border-l border-slate-100 align-middle"
                          >
                            <button
                              type="button"
                              onClick={() => openQuickEdit(servant, wk)}
                              title={`تعديل تقييم ${servant.name} — ${formatFridayDayMonth(wk)} (${score}%)`}
                              className="w-full min-h-[54px] sm:min-h-[60px] rounded-xl p-1 sm:p-1.5 border border-transparent hover:border-[#0f766e]/40 hover:bg-teal-50/30 transition-colors flex flex-col items-center justify-center gap-1 sm:gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0f766e]"
                            >
                              {/* Prominent Weekly Score Badge */}
                              <span
                                className={`w-full py-0.5 sm:py-1 px-1.5 sm:px-2 rounded-lg border text-[11px] sm:text-xs font-extrabold tabular-nums leading-none ${scoreBadgeClasses}`}
                              >
                                {score}%
                              </span>

                              {/* Compact Sub-Indicators (خ / ق / ت / ف) */}
                              <div className="flex items-center justify-center gap-0.5 sm:gap-1 text-[9px] sm:text-[10px] font-bold">
                                <span
                                  title={
                                    rec.serviceStatus === 'present'
                                      ? 'الخدمة: حضر (25)'
                                      : rec.serviceStatus === 'excused'
                                        ? 'الخدمة: اعتذر (12.5)'
                                        : 'الخدمة: غاب (0)'
                                  }
                                  className={`w-[18px] h-[18px] sm:w-5 sm:h-5 rounded inline-flex items-center justify-center ${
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
                                  title={
                                    litStatus === 'present'
                                      ? 'القداس: حضر (25)'
                                      : litStatus === 'excused'
                                        ? 'القداس: اعتذر (12.5)'
                                        : 'القداس: غاب (0)'
                                  }
                                  className={`w-[18px] h-[18px] sm:w-5 sm:h-5 rounded inline-flex items-center justify-center ${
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
                                  title={
                                    rec.lessonPrepared
                                      ? 'التحضير: تم (25)'
                                      : 'التحضير: لم يحضر (0)'
                                  }
                                  className={`w-[18px] h-[18px] sm:w-5 sm:h-5 rounded inline-flex items-center justify-center ${
                                    rec.lessonPrepared
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : 'bg-rose-100 text-rose-700'
                                  }`}
                                >
                                  ت
                                </span>

                                <span
                                  title={
                                    rec.visitationDone
                                      ? 'الافتقاد: تم (25)'
                                      : 'الافتقاد: لم يفتقد (0)'
                                  }
                                  className={`w-[18px] h-[18px] sm:w-5 sm:h-5 rounded inline-flex items-center justify-center ${
                                    rec.visitationDone
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : 'bg-rose-100 text-rose-700'
                                  }`}
                                >
                                  ف
                                </span>
                              </div>
                            </button>
                          </td>
                        );
                      })}

                      {/* Trailing Servant Average Cell */}
                      <td className="py-2.5 px-2 sm:py-3 sm:px-3 text-center bg-slate-50/50 tabular-nums align-middle">
                        {servantAvg === null ? (
                          <span className="text-slate-300">—</span>
                        ) : (
                          <div>
                            <span
                              className={`text-xs sm:text-sm font-extrabold ${
                                servantAvg >= 80
                                  ? 'text-emerald-700'
                                  : servantAvg >= 50
                                    ? 'text-amber-700'
                                    : 'text-rose-700'
                              }`}
                            >
                              {servantAvg}%
                            </span>
                            <span className="block text-[10px] text-slate-400 mt-0.5">
                              {servantScoreCount} أسبوع
                            </span>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Quick-Edit Week Evaluation Modal */}
      {editTarget && (
        <div
          className="no-print fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="quick-edit-matrix-title"
          onClick={(e) => {
            if (e.target === e.currentTarget && !savingEdit) {
              setEditTarget(null);
            }
          }}
        >
          <form
            onSubmit={handleSaveQuickEdit}
            className="bg-white w-full sm:max-w-md max-h-[92dvh] rounded-t-3xl sm:rounded-2xl border border-[#e2e8f0] flex flex-col overflow-hidden shadow-2xl"
          >
            {/* Mobile Grab Handle */}
            <div className="sm:hidden bg-[#f8fafc] pt-2.5 pb-0.5 flex justify-center shrink-0">
              <span className="w-10 h-1.5 rounded-full bg-slate-300" aria-hidden="true" />
            </div>

            {/* Modal Header */}
            <div className="px-5 py-3.5 sm:py-4 border-b border-[#e2e8f0] bg-[#f8fafc] flex items-start justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <h2
                  id="quick-edit-matrix-title"
                  className="text-base font-bold text-[#1e293b] truncate"
                >
                  {editTarget.servant.name}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-1.5 flex-wrap">
                  <span>{editTarget.className}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-semibold text-[#0f766e] tabular-nums">
                    {formatFridayDayMonth(editTarget.weekDate)}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{formatArabicDate(editTarget.weekDate)}</span>
                </p>
              </div>
              <button
                type="button"
                disabled={savingEdit}
                onClick={() => setEditTarget(null)}
                aria-label="إغلاق"
                className="min-h-[44px] min-w-[44px] rounded-xl text-slate-500 hover:bg-slate-200/70 hover:text-slate-900 inline-flex items-center justify-center shrink-0 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Scrollable Body */}
            <div className="flex-1 overflow-y-auto touch-scroll-y p-5 space-y-4">
              {/* Live Calculated Score Preview */}
              <div
                className={`rounded-xl border px-4 py-3 flex items-center justify-between ${
                  draftTone === 'high'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : draftTone === 'mid'
                      ? 'bg-amber-50 border-amber-200 text-amber-900'
                      : 'bg-rose-50 border-rose-200 text-rose-900'
                }`}
              >
                <div>
                  <p className="text-xs font-semibold opacity-80">
                    تقييم هذا الأسبوع
                  </p>
                  <p className="text-[11px] opacity-75 mt-0.5">
                    الخدمة + القداس + التحضير + الافتقاد
                  </p>
                </div>
                <span className="text-2xl font-extrabold tabular-nums">
                  {draftWeeklyScore}%
                </span>
              </div>

              {/* 1. حضور الخدمة (3-state) */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-[#1e293b]">1. حضور الخدمة</span>
                  <span className="text-slate-400 tabular-nums">
                    {draftService === 'present'
                      ? '25 / 25'
                      : draftService === 'excused'
                        ? '12.5 / 25'
                        : '0 / 25'}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-full sm:rounded-xl">
                  {(
                    [
                      { id: 'present', label: 'حضر', activeCls: 'bg-emerald-600 text-white' },
                      { id: 'excused', label: 'اعتذر', activeCls: 'bg-amber-600 text-white' },
                      { id: 'absent', label: 'غاب', activeCls: 'bg-rose-600 text-white' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setDraftService(opt.id)}
                      className={`min-h-[44px] sm:min-h-[40px] rounded-full sm:rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                        draftService === opt.id
                          ? `${opt.activeCls} shadow-xs`
                          : 'text-slate-600 hover:bg-white/80'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* 2. حضور القداس (3-state) */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-[#1e293b] inline-flex items-center gap-1.5">
                    <Church className="w-3.5 h-3.5 text-[#0f766e]" />
                    <span>2. حضور القداس</span>
                  </span>
                  <span className="text-slate-400 tabular-nums">
                    {draftLiturgy === 'present'
                      ? '25 / 25'
                      : draftLiturgy === 'excused'
                        ? '12.5 / 25'
                        : '0 / 25'}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-full sm:rounded-xl">
                  {(
                    [
                      { id: 'present', label: 'حضر', activeCls: 'bg-emerald-600 text-white' },
                      { id: 'excused', label: 'اعتذر', activeCls: 'bg-amber-600 text-white' },
                      { id: 'absent', label: 'غاب', activeCls: 'bg-rose-600 text-white' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setDraftLiturgy(opt.id)}
                      className={`min-h-[44px] sm:min-h-[40px] rounded-full sm:rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                        draftLiturgy === opt.id
                          ? `${opt.activeCls} shadow-xs`
                          : 'text-slate-600 hover:bg-white/80'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* 3 & 4. التحضير والافتقاد */}
              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  aria-pressed={draftPrep}
                  onClick={() => setDraftPrep((prev) => !prev)}
                  className={`min-h-[48px] px-3 rounded-xl border text-xs font-bold flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
                    draftPrep
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5">
                    <BookOpenCheck className="w-3.5 h-3.5 shrink-0" />
                    <span>{draftPrep ? 'تم التحضير' : 'لم يحضر الدرس'}</span>
                  </span>
                  <span className="text-[10px] font-semibold opacity-75 tabular-nums">
                    {draftPrep ? '25 / 25' : '0 / 25'}
                  </span>
                </button>

                <button
                  type="button"
                  aria-pressed={draftVisitation}
                  onClick={() => setDraftVisitation((prev) => !prev)}
                  className={`min-h-[48px] px-3 rounded-xl border text-xs font-bold flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
                    draftVisitation
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5">
                    <HeartHandshake className="w-3.5 h-3.5 shrink-0" />
                    <span>{draftVisitation ? 'تم الافتقاد' : 'لم يفتقد'}</span>
                  </span>
                  <span className="text-[10px] font-semibold opacity-75 tabular-nums">
                    {draftVisitation ? '25 / 25' : '0 / 25'}
                  </span>
                </button>
              </div>

              {/* Optional Notes */}
              <div className="space-y-1">
                <label
                  htmlFor="quick-edit-notes"
                  className="block text-xs font-semibold text-slate-600"
                >
                  ملاحظات الأسبوع (اختياري)
                </label>
                <input
                  id="quick-edit-notes"
                  type="text"
                  maxLength={1000}
                  value={draftNotes}
                  onChange={(e) => setDraftNotes(e.target.value)}
                  placeholder="سبب الاعتذار أو ملاحظة سريعة..."
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 text-base sm:text-sm text-[#1e293b] focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-[#0f766e]"
                />
              </div>
            </div>

            {/* Modal Footer with iPhone Home Indicator Safe-Area */}
            <div className="px-5 pt-3.5 pb-[calc(0.875rem+env(safe-area-inset-bottom,0px))] sm:pb-3.5 border-t border-[#e2e8f0] bg-slate-50 flex items-center justify-end gap-2.5 shrink-0">
              <button
                type="button"
                disabled={savingEdit}
                onClick={() => setEditTarget(null)}
                className="min-h-[44px] px-4 rounded-xl border border-slate-300 bg-white text-slate-700 text-sm font-semibold hover:bg-slate-50 cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={savingEdit}
                className="min-h-[44px] px-5 rounded-xl bg-[#0f766e] text-white text-sm font-semibold hover:bg-teal-800 disabled:opacity-60 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Check className="w-4 h-4" />
                <span>{savingEdit ? 'جارٍ الحفظ...' : 'حفظ التقييم'}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
