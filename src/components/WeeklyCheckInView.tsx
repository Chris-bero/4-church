import { useMemo, useState } from 'react';
import {
  ChevronRight,
  ChevronLeft,
  Calendar,
  Search,
  Check,
  BookOpenCheck,
  Church,
  HeartHandshake,
  Users,
  MessageCircle,
  UserRound,
  Sparkles,
} from 'lucide-react';
import { useAppData } from '../context/AppDataContext';
import type { Servant, ServiceStatus, WeeklyRecord } from '../types';
import {
  formatArabicDate,
  getMostRecentFriday,
  shiftDateByDays,
} from '../utils/dateUtils';
import {
  buildVisitationReminderMessage,
  buildWhatsAppUrl,
} from '../utils/whatsapp';
import { getLiturgyStatus } from '../utils/scoring';
import { SmartAlertsBanner } from './SmartAlertsBanner';

interface WeeklyCheckInViewProps {
  onGoToDirectory: () => void;
  onOpenServantProfile: (servantId: string) => void;
}

export function WeeklyCheckInView({
  onGoToDirectory,
  onOpenServantProfile,
}: WeeklyCheckInViewProps) {
  const {
    classes,
    servants,
    weeklyRecords,
    dataLoading,
    saveWeeklyCheckIn,
    markAllUnrecordedPresent,
    seedDefaultGrade4Classes,
  } = useAppData();

  const currentFriday = useMemo(() => getMostRecentFriday(), []);
  const [weekDate, setWeekDate] = useState<string>(currentFriday);
  const [selectedClassId, setSelectedClassId] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [seedingClasses, setSeedingClasses] = useState<boolean>(false);

  const handleSeedGrade4Classes = async () => {
    setSeedingClasses(true);
    try {
      await seedDefaultGrade4Classes();
    } finally {
      setSeedingClasses(false);
    }
  };

  const classMap = useMemo(() => {
    const map = new Map<string, string>();
    classes.forEach((c) => map.set(c.id, c.name));
    return map;
  }, [classes]);

  const activeServants = useMemo(
    () => servants.filter((s) => s.active),
    [servants]
  );

  const filteredServants = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return activeServants.filter((s) => {
      if (selectedClassId !== 'all' && s.classId !== selectedClassId) return false;
      if (q && !s.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [activeServants, selectedClassId, searchQuery]);

  const weekRecordsMap = useMemo(() => {
    const map = new Map<string, WeeklyRecord>();
    weeklyRecords.forEach((r) => {
      if (r.weekDate === weekDate) {
        map.set(r.servantId, r);
      }
    });
    return map;
  }, [weeklyRecords, weekDate]);

  const summary = useMemo(() => {
    const total = filteredServants.length;
    let recordedCount = 0;
    let presentCount = 0;
    let excusedCount = 0;
    let absentCount = 0;
    let liturgyPresentCount = 0;
    let liturgyExcusedCount = 0;
    let liturgyAbsentCount = 0;
    let lessonPrepCount = 0;
    let visitationDoneCount = 0;

    filteredServants.forEach((s) => {
      const rec = weekRecordsMap.get(s.id);
      if (!rec) return;
      recordedCount += 1;
      if (rec.serviceStatus === 'present') presentCount += 1;
      else if (rec.serviceStatus === 'excused') excusedCount += 1;
      else absentCount += 1;

      const litStatus = getLiturgyStatus(rec);
      if (litStatus === 'present') liturgyPresentCount += 1;
      else if (litStatus === 'excused') liturgyExcusedCount += 1;
      else liturgyAbsentCount += 1;

      if (rec.lessonPrepared) lessonPrepCount += 1;
      if (rec.visitationDone) visitationDoneCount += 1;
    });

    return {
      total,
      recordedCount,
      unrecordedCount: Math.max(0, total - recordedCount),
      presentCount,
      excusedCount,
      absentCount,
      liturgyPresentCount,
      liturgyExcusedCount,
      liturgyAbsentCount,
      lessonPrepCount,
      visitationDoneCount,
    };
  }, [filteredServants, weekRecordsMap]);

  const handleStatusChange = (servant: Servant, status: ServiceStatus) => {
    void saveWeeklyCheckIn({ weekDate, servant, serviceStatus: status });
  };

  const handleLiturgyStatusChange = (servant: Servant, status: ServiceStatus) => {
    void saveWeeklyCheckIn({
      weekDate,
      servant,
      liturgyStatus: status,
      liturgyAttended: status === 'present',
    });
  };

  const handleToggleLessonPrep = (servant: Servant, currentVal: boolean) => {
    void saveWeeklyCheckIn({ weekDate, servant, lessonPrepared: !currentVal });
  };

  const handleToggleVisitation = (servant: Servant, currentVal: boolean) => {
    void saveWeeklyCheckIn({ weekDate, servant, visitationDone: !currentVal });
  };

  return (
    <div className="space-y-6">
      {/* Smart Alerts Banner (Collapsible) */}
      <SmartAlertsBanner onOpenServantProfile={onOpenServantProfile} />

      {/* Page Title & Week Selector Bar */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#1e293b]">المتابعة الأسبوعية</h1>
          <p className="text-sm text-slate-500 mt-1">{formatArabicDate(weekDate)}</p>
        </div>

        <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2 w-full lg:w-auto">
          <div className="flex items-center justify-between bg-white border border-[#e2e8f0] rounded-xl p-1 w-full sm:w-auto min-w-0">
            <button
              type="button"
              onClick={() => setWeekDate((prev) => shiftDateByDays(prev, -7))}
              aria-label="الأسبوع السابق"
              className="min-h-[44px] px-2.5 sm:px-3 rounded-lg text-slate-700 hover:bg-slate-100 text-xs font-semibold inline-flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4 shrink-0" />
              <span>السابق</span>
            </button>

            <div className="relative flex items-center justify-center px-1.5 sm:px-2 border-x border-[#e2e8f0] flex-1 sm:flex-none min-w-0">
              <Calendar className="w-4 h-4 text-slate-400 ml-1 pointer-events-none shrink-0 hidden sm:block" />
              <input
                type="date"
                aria-label="اختيار تاريخ الأسبوع"
                value={weekDate}
                onChange={(e) => {
                  if (e.target.value) setWeekDate(e.target.value);
                }}
                className="min-h-[44px] w-full max-w-[155px] sm:w-auto bg-transparent text-base md:text-xs font-semibold font-mono-num text-[#1e293b] text-center focus:outline-none cursor-pointer"
              />
            </div>

            <button
              type="button"
              onClick={() => setWeekDate((prev) => shiftDateByDays(prev, 7))}
              aria-label="الأسبوع التالي"
              className="min-h-[44px] px-2.5 sm:px-3 rounded-lg text-slate-700 hover:bg-slate-100 text-xs font-semibold inline-flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>التالي</span>
              <ChevronLeft className="w-4 h-4 shrink-0" />
            </button>
          </div>

          {weekDate !== currentFriday && (
            <button
              type="button"
              onClick={() => setWeekDate(currentFriday)}
              className="min-h-[44px] px-3.5 rounded-xl border border-teal-200 bg-teal-50 text-[#0f766e] text-xs font-semibold hover:bg-teal-100 transition-colors whitespace-nowrap cursor-pointer"
            >
              جمعة هذا الأسبوع
            </button>
          )}
        </div>
      </div>

      {/* Executive 4-Column Summary Strip */}
      <div className="bg-white border border-[#e2e8f0] rounded-2xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-x divide-x-reverse divide-[#e2e8f0] overflow-hidden">
        <div className="p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">حضور الخدمة</p>
          <div className="mt-1.5 flex items-baseline gap-2 flex-wrap">
            <span className="text-2xl font-bold text-[#1e293b] tabular-nums">
              {summary.presentCount}
            </span>
            <span className="text-xs text-slate-400 tabular-nums">
              من {summary.total}
              {summary.excusedCount > 0 ? ` · ${summary.excusedCount} اعتذر` : ''}
              {summary.absentCount > 0 ? ` · ${summary.absentCount} غاب` : ''}
            </span>
          </div>
        </div>

        <div className="p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">حضور القداس</p>
          <div className="mt-1.5 flex items-baseline gap-2 flex-wrap">
            <span className="text-2xl font-bold text-emerald-700 tabular-nums">
              {summary.liturgyPresentCount}
            </span>
            <span className="text-xs text-slate-400 tabular-nums">
              من {summary.total}
              {summary.liturgyExcusedCount > 0
                ? ` · ${summary.liturgyExcusedCount} اعتذر`
                : ''}
              {summary.liturgyAbsentCount > 0
                ? ` · ${summary.liturgyAbsentCount} غاب`
                : ''}
            </span>
          </div>
        </div>

        <div className="p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">تسليم التحضير</p>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-[#0f766e] tabular-nums">
              {summary.lessonPrepCount}
            </span>
            <span className="text-xs text-slate-400 tabular-nums">
              من {summary.total}
            </span>
          </div>
        </div>

        <div className="p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">الافتقاد الأسبوعي</p>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-emerald-700 tabular-nums">
              {summary.visitationDoneCount}
            </span>
            <span className="text-xs text-slate-400 tabular-nums">
              من {summary.total} خادم
            </span>
          </div>
        </div>
      </div>

      {/* Filters & Quick Batch Action Row */}
      <div className="flex flex-col sm:flex-row gap-3">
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
          className="min-h-[44px] sm:w-56 px-3.5 rounded-xl border border-[#e2e8f0] bg-white text-sm font-medium text-[#1e293b] focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-[#0f766e] cursor-pointer"
        >
          <option value="all">كل الفصول ({activeServants.length} خادم)</option>
          {classes.map((cls) => (
            <option key={cls.id} value={cls.id}>
              {cls.name}
            </option>
          ))}
        </select>

        {summary.unrecordedCount > 0 && (
          <button
            type="button"
            onClick={() => void markAllUnrecordedPresent(weekDate, filteredServants)}
            className="min-h-[44px] px-4 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-800 text-xs font-bold hover:bg-emerald-100 transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Check className="w-4 h-4 shrink-0" />
            <span className="tabular-nums">
              تحضير غير المسجلين ({summary.unrecordedCount})
            </span>
          </button>
        )}
      </div>

      {/* Loading / Empty / Single-Row Servant List (1 Servant per Row) */}
      {dataLoading ? (
        <div className="flex flex-col gap-3">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="bg-white border border-[#e2e8f0] rounded-2xl p-4 sm:px-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 animate-pulse"
            >
              <div className="space-y-2">
                <div className="h-5 w-40 bg-slate-200 rounded" />
                <div className="h-3.5 w-32 bg-slate-100 rounded" />
              </div>
              <div className="grid grid-cols-2 lg:flex gap-2">
                <div className="h-11 lg:w-44 bg-slate-100 rounded-xl" />
                <div className="h-11 lg:w-28 bg-slate-100 rounded-xl" />
                <div className="h-11 lg:w-28 bg-slate-100 rounded-xl" />
                <div className="h-11 lg:w-28 bg-slate-100 rounded-xl" />
              </div>
            </div>
          ))}
        </div>
      ) : classes.length === 0 ? (
        <div className="bg-white border border-[#e2e8f0] rounded-2xl p-8 sm:p-10 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-teal-50 text-[#0f766e] flex items-center justify-center mx-auto">
            <Sparkles className="w-6 h-6" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-lg font-bold text-[#1e293b]">
              مرحباً بك في خدمة رابعة ابتدائي
            </h2>
            <p className="text-sm text-slate-500 max-w-md mx-auto leading-relaxed">
              قاعدة البيانات متصلة وجاهزة للعمل. يمكنك إضافة فصول رابعة ابتدائي الخمسة بضغطة واحدة للبدء فوراً في إضافة الخدام وتسجيل المتابعة الأسبوعية.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <button
              type="button"
              disabled={seedingClasses}
              onClick={() => void handleSeedGrade4Classes()}
              className="min-h-[46px] px-5 rounded-xl bg-[#0f766e] text-white text-sm font-bold hover:bg-teal-800 disabled:opacity-60 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Sparkles className="w-4 h-4 shrink-0" />
              <span>
                {seedingClasses
                  ? 'جارٍ إضافة الفصول...'
                  : 'إضافة فصول رابعة ابتدائي الـ 5 تلقائيًا'}
              </span>
            </button>
            <button
              type="button"
              onClick={onGoToDirectory}
              className="min-h-[46px] px-5 rounded-xl border border-[#e2e8f0] bg-white text-slate-700 text-sm font-semibold hover:bg-slate-50 transition-colors cursor-pointer"
            >
              إدارة الفصول يدوياً
            </button>
          </div>
        </div>
      ) : activeServants.length === 0 ? (
        <div className="bg-white border border-[#e2e8f0] rounded-2xl p-10 text-center space-y-3">
          <Users className="w-10 h-10 text-slate-300 mx-auto" />
          <h2 className="text-base font-bold text-[#1e293b]">لا يوجد خدام نشطون بعد</h2>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            تم تجهيز الفصول بنجاح. انتقل الآن إلى تبويب «الفصول والخدام» لإضافة خدام كل فصل لتظهر صفوف المتابعة الأسبوعية هنا.
          </p>
          <button
            type="button"
            onClick={onGoToDirectory}
            className="min-h-[44px] px-5 rounded-xl bg-[#0f766e] text-white text-sm font-semibold hover:bg-teal-800 transition-colors cursor-pointer"
          >
            إضافة الخدام الآن
          </button>
        </div>
      ) : filteredServants.length === 0 ? (
        <div className="bg-white border border-[#e2e8f0] rounded-2xl p-8 text-center text-sm text-slate-500">
          لا توجد نتائج مطابقة للبحث أو الفصل المختار.
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {filteredServants.map((servant) => {
            const record = weekRecordsMap.get(servant.id);
            const serviceStatus = record?.serviceStatus;
            const liturgyStatus = record ? getLiturgyStatus(record) : undefined;
            const lessonPrepared = record?.lessonPrepared ?? false;
            const visitationDone = record?.visitationDone ?? false;
            const className = classMap.get(servant.classId) ?? 'رابعة ابتدائي';
            const waUrl = buildWhatsAppUrl(
              servant.phone,
              buildVisitationReminderMessage(servant)
            );

            return (
              <article
                key={servant.id}
                className="bg-white border border-[#e2e8f0] rounded-2xl p-4 sm:px-5 sm:py-4 flex flex-col xl:flex-row xl:items-center justify-between gap-3.5 xl:gap-4 transition-colors hover:border-slate-300"
              >
                {/* Top Header (Mobile) / Right Side (Desktop RTL): Servant Info + Quick WhatsApp & Profile Icons */}
                <div className="flex items-start sm:items-center justify-between xl:justify-start gap-2.5 min-w-0 xl:flex-1 pb-2.5 border-b border-slate-100 xl:pb-0 xl:border-b-0">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <button
                        type="button"
                        onClick={() => onOpenServantProfile(servant.id)}
                        className="text-right text-[15px] sm:text-base font-bold text-[#1e293b] hover:text-[#0f766e] hover:underline underline-offset-4 transition-colors truncate max-w-full cursor-pointer"
                      >
                        {servant.name}
                      </button>
                      <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-teal-50 text-[#0f766e] text-[11px] font-semibold whitespace-nowrap">
                        {className}
                      </span>
                    </div>

                    <div className="text-xs text-slate-500 mt-1 flex items-center gap-1.5 flex-wrap">
                      {servant.phone ? (
                        <span dir="ltr" className="font-mono-num text-slate-500">
                          {servant.phone}
                        </span>
                      ) : (
                        <span className="text-slate-400">بدون رقم هاتف</span>
                      )}
                      {!record && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-amber-700 font-medium">لم يُسجّل بعد</span>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Quick WhatsApp & Profile Icon Buttons (44px+ on mobile) */}
                  <div className="flex items-center gap-1.5 shrink-0">
                    {waUrl && (
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="تواصل واتساب"
                        aria-label={`واتساب ${servant.name}`}
                        className="min-h-[44px] min-w-[44px] xl:min-h-[40px] xl:min-w-[40px] rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 hover:bg-emerald-600 hover:text-white hover:border-emerald-600 transition-colors inline-flex items-center justify-center"
                      >
                        <MessageCircle className="w-4 h-4" />
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => onOpenServantProfile(servant.id)}
                      title="عرض بروفايل الخادم والملاحظات الخاصة"
                      aria-label={`ملف ${servant.name}`}
                      className="min-h-[44px] min-w-[44px] xl:min-h-[40px] xl:min-w-[40px] rounded-xl border border-[#e2e8f0] bg-white text-slate-600 hover:bg-slate-100 hover:text-[#1e293b] transition-colors inline-flex items-center justify-center cursor-pointer"
                    >
                      <UserRound className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Controls Grid: Mobile vertical stack (Full-width 3-segment pill bars + 2-col Prep/Visitation), Desktop single row */}
                <div className="flex flex-col gap-3 md:grid md:grid-cols-2 md:gap-2.5 xl:flex xl:flex-row xl:items-center xl:gap-2 w-full xl:w-auto xl:shrink-0">
                  {/* 1. حضور الخدمة: 3-state full-width pill bar on mobile */}
                  <div className="flex flex-col gap-1.5 xl:flex-row xl:items-center xl:gap-1.5 xl:bg-slate-100/90 xl:border xl:border-slate-200/70 xl:rounded-xl xl:p-1 xl:min-h-[44px]">
                    <span className="text-xs xl:text-[11px] font-bold text-slate-600 px-0.5 xl:px-1.5 whitespace-nowrap shrink-0">
                      الخدمة
                    </span>
                    <div
                      role="group"
                      aria-label={`حضور خدمة ${servant.name}`}
                      className="grid grid-cols-3 gap-1 p-1 rounded-full xl:p-0 xl:rounded-none xl:gap-0.5 bg-slate-100/90 border border-slate-200/80 xl:bg-transparent xl:border-0 w-full xl:w-[152px]"
                    >
                      <button
                        type="button"
                        onClick={() => handleStatusChange(servant, 'present')}
                        className={`min-h-[44px] xl:min-h-[36px] px-2 xl:px-1.5 rounded-full xl:rounded-lg text-xs xl:text-[11px] font-bold inline-flex items-center justify-center transition-colors whitespace-nowrap cursor-pointer ${
                          serviceStatus === 'present'
                            ? 'bg-emerald-600 text-white shadow-xs'
                            : 'text-slate-600 hover:bg-white/80 hover:text-[#1e293b]'
                        }`}
                      >
                        حضر
                      </button>

                      <button
                        type="button"
                        onClick={() => handleStatusChange(servant, 'excused')}
                        className={`min-h-[44px] xl:min-h-[36px] px-2 xl:px-1.5 rounded-full xl:rounded-lg text-xs xl:text-[11px] font-bold inline-flex items-center justify-center transition-colors whitespace-nowrap cursor-pointer ${
                          serviceStatus === 'excused'
                            ? 'bg-amber-600 text-white shadow-xs'
                            : 'text-slate-600 hover:bg-white/80 hover:text-[#1e293b]'
                        }`}
                      >
                        اعتذر
                      </button>

                      <button
                        type="button"
                        onClick={() => handleStatusChange(servant, 'absent')}
                        className={`min-h-[44px] xl:min-h-[36px] px-2 xl:px-1.5 rounded-full xl:rounded-lg text-xs xl:text-[11px] font-bold inline-flex items-center justify-center transition-colors whitespace-nowrap cursor-pointer ${
                          serviceStatus === 'absent'
                            ? 'bg-rose-600 text-white shadow-xs'
                            : 'text-slate-600 hover:bg-white/80 hover:text-[#1e293b]'
                        }`}
                      >
                        غاب
                      </button>
                    </div>
                  </div>

                  {/* 2. حضور القداس: 3-state full-width pill bar on mobile */}
                  <div className="flex flex-col gap-1.5 xl:flex-row xl:items-center xl:gap-1.5 xl:bg-slate-100/90 xl:border xl:border-slate-200/70 xl:rounded-xl xl:p-1 xl:min-h-[44px]">
                    <span className="text-xs xl:text-[11px] font-bold text-slate-600 px-0.5 xl:px-1.5 inline-flex items-center gap-1 whitespace-nowrap shrink-0">
                      <Church className="w-3.5 h-3.5 xl:w-3 xl:h-3 text-[#0f766e] shrink-0" />
                      <span>القداس</span>
                    </span>
                    <div
                      role="group"
                      aria-label={`حضور قداس ${servant.name}`}
                      className="grid grid-cols-3 gap-1 p-1 rounded-full xl:p-0 xl:rounded-none xl:gap-0.5 bg-slate-100/90 border border-slate-200/80 xl:bg-transparent xl:border-0 w-full xl:w-[152px]"
                    >
                      <button
                        type="button"
                        onClick={() => handleLiturgyStatusChange(servant, 'present')}
                        className={`min-h-[44px] xl:min-h-[36px] px-2 xl:px-1.5 rounded-full xl:rounded-lg text-xs xl:text-[11px] font-bold inline-flex items-center justify-center transition-colors whitespace-nowrap cursor-pointer ${
                          liturgyStatus === 'present'
                            ? 'bg-emerald-600 text-white shadow-xs'
                            : 'text-slate-600 hover:bg-white/80 hover:text-[#1e293b]'
                        }`}
                      >
                        حضر
                      </button>

                      <button
                        type="button"
                        onClick={() => handleLiturgyStatusChange(servant, 'excused')}
                        className={`min-h-[44px] xl:min-h-[36px] px-2 xl:px-1.5 rounded-full xl:rounded-lg text-xs xl:text-[11px] font-bold inline-flex items-center justify-center transition-colors whitespace-nowrap cursor-pointer ${
                          liturgyStatus === 'excused'
                            ? 'bg-amber-600 text-white shadow-xs'
                            : 'text-slate-600 hover:bg-white/80 hover:text-[#1e293b]'
                        }`}
                      >
                        اعتذر
                      </button>

                      <button
                        type="button"
                        onClick={() => handleLiturgyStatusChange(servant, 'absent')}
                        className={`min-h-[44px] xl:min-h-[36px] px-2 xl:px-1.5 rounded-full xl:rounded-lg text-xs xl:text-[11px] font-bold inline-flex items-center justify-center transition-colors whitespace-nowrap cursor-pointer ${
                          liturgyStatus === 'absent'
                            ? 'bg-rose-600 text-white shadow-xs'
                            : 'text-slate-600 hover:bg-white/80 hover:text-[#1e293b]'
                        }`}
                      >
                        غاب
                      </button>
                    </div>
                  </div>

                  {/* 3 & 4. التحضير والافتقاد: Side-by-side 2-column row on mobile */}
                  <div className="grid grid-cols-2 gap-2.5 md:col-span-2 xl:flex xl:items-center xl:gap-2">
                    {/* 3. تحضير الدرس */}
                    <button
                      type="button"
                      onClick={() => handleToggleLessonPrep(servant, lessonPrepared)}
                      aria-pressed={lessonPrepared}
                      className={`min-h-[44px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer xl:min-w-[108px] ${
                        lessonPrepared
                          ? 'bg-emerald-50 border-emerald-300 text-emerald-800 hover:bg-emerald-100/80'
                          : 'bg-white border-[#e2e8f0] text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <BookOpenCheck className="w-4 h-4 xl:w-3.5 xl:h-3.5 shrink-0" />
                      <span>{lessonPrepared ? 'تم التحضير' : 'لم يحضر'}</span>
                    </button>

                    {/* 4. الافتقاد */}
                    <button
                      type="button"
                      onClick={() => handleToggleVisitation(servant, visitationDone)}
                      aria-pressed={visitationDone}
                      className={`min-h-[44px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer xl:min-w-[108px] ${
                        visitationDone
                          ? 'bg-emerald-50 border-emerald-300 text-emerald-800 hover:bg-emerald-100/80'
                          : 'bg-white border-[#e2e8f0] text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <HeartHandshake className="w-4 h-4 xl:w-3.5 xl:h-3.5 shrink-0" />
                      <span>{visitationDone ? 'تم الافتقاد' : 'لم يفتقد'}</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
