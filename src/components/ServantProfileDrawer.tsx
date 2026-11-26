import React, { useEffect, useMemo, useState } from 'react';
import { X, Phone, MessageCircle, Lock, Save } from 'lucide-react';
import { useAppData } from '../context/AppDataContext';
import { formatFridayDayMonth } from '../utils/dateUtils';
import {
  calculateWeeklyScore,
  getLiturgyStatus,
  getWeeklyScoreTone,
} from '../utils/scoring';
import {
  buildEncouragementCheckInMessage,
  buildVisitationReminderMessage,
  buildWhatsAppUrl,
} from '../utils/whatsapp';

interface ServantProfileDrawerProps {
  servantId: string | null;
  onClose: () => void;
}

export function ServantProfileDrawer({
  servantId,
  onClose,
}: ServantProfileDrawerProps) {
  const { classes, servants, weeklyRecords, updateServantPrivateNotes } = useAppData();

  const servant = useMemo(
    () => (servantId ? servants.find((s) => s.id === servantId) ?? null : null),
    [servants, servantId]
  );

  const [notesDraft, setNotesDraft] = useState('');
  const [savingNotes, setSavingNotes] = useState(false);

  useEffect(() => {
    setNotesDraft(servant?.privateNotes ?? '');
  }, [servant?.id, servant?.privateNotes]);

  useEffect(() => {
    if (!servantId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [servantId, onClose]);

  const className = useMemo(() => {
    if (!servant) return '';
    return classes.find((c) => c.id === servant.classId)?.name ?? 'رابعة ابتدائي';
  }, [classes, servant]);

  const servantRecordsDesc = useMemo(() => {
    if (!servant) return [];
    return weeklyRecords
      .filter((r) => r.servantId === servant.id)
      .sort((a, b) => b.weekDate.localeCompare(a.weekDate));
  }, [weeklyRecords, servant]);

  const kpis = useMemo(() => {
    const weeks = servantRecordsDesc.length;
    const present = servantRecordsDesc.filter((r) => r.serviceStatus === 'present').length;
    const liturgy = servantRecordsDesc.filter(
      (r) => getLiturgyStatus(r) === 'present'
    ).length;
    const prep = servantRecordsDesc.filter((r) => r.lessonPrepared).length;
    const visitation = servantRecordsDesc.filter((r) => r.visitationDone).length;
    const pct = (n: number) => (weeks > 0 ? Math.round((n / weeks) * 100) : 0);

    return {
      weeks,
      servicePct: pct(present),
      liturgyPct: pct(liturgy),
      prepPct: pct(prep),
      visitationPct: pct(visitation),
      visitationCount: visitation,
    };
  }, [servantRecordsDesc]);

  if (!servant) return null;

  const waReminderUrl = buildWhatsAppUrl(
    servant.phone,
    buildVisitationReminderMessage(servant)
  );
  const waEncouragementUrl = buildWhatsAppUrl(
    servant.phone,
    buildEncouragementCheckInMessage(servant, 'general')
  );

  const notesChanged = notesDraft.trim() !== (servant.privateNotes ?? '').trim();

  const handleSaveNotes = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingNotes(true);
    try {
      await updateServantPrivateNotes(servant.id, notesDraft);
    } finally {
      setSavingNotes(false);
    }
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex items-end sm:items-stretch sm:justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby="servant-drawer-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {/* Mobile Bottom Sheet / Desktop Slide-Over Panel */}
      <div className="bg-white w-full sm:max-w-lg h-[92dvh] sm:h-full rounded-t-3xl sm:rounded-none sm:border-r border-[#e2e8f0] flex flex-col overflow-hidden shadow-2xl">
        {/* Mobile Drag Handle */}
        <div className="sm:hidden bg-[#f8fafc] pt-2.5 pb-0.5 flex justify-center shrink-0">
          <span className="w-10 h-1.5 rounded-full bg-slate-300" aria-hidden="true" />
        </div>

        {/* Drawer Header */}
        <div className="px-5 sm:px-6 py-4 sm:py-5 border-b border-[#e2e8f0] flex items-start justify-between gap-4 bg-[#f8fafc] shrink-0">
          <div className="min-w-0">
            <h2
              id="servant-drawer-title"
              className="text-lg sm:text-xl font-bold text-[#1e293b] truncate"
            >
              {servant.name}
            </h2>
            <p className="text-xs text-slate-500 mt-1 flex items-center gap-1.5 flex-wrap">
              <span className="font-semibold text-teal-800">{className}</span>
              <span aria-hidden="true">·</span>
              <span>{servant.active ? 'خادم نشط' : 'غير نشط حالياً'}</span>
              {servant.phone && (
                <>
                  <span aria-hidden="true">·</span>
                  <span dir="ltr" className="font-mono-num text-slate-600">
                    {servant.phone}
                  </span>
                </>
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق الملف"
            className="min-h-[44px] min-w-[44px] rounded-xl text-slate-500 hover:bg-slate-200/70 hover:text-slate-900 inline-flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content with Safe-Area Bottom Padding */}
        <div className="flex-1 overflow-y-auto touch-scroll-y p-5 sm:p-6 pb-[calc(1.75rem+env(safe-area-inset-bottom,0px))] space-y-6">
          {/* Direct Contact Actions */}
          {servant.phone ? (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <a
                href={`tel:${servant.phone}`}
                className="min-h-[44px] px-3 rounded-xl border border-[#e2e8f0] bg-white text-[#1e293b] text-xs font-semibold hover:bg-slate-50 transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <Phone className="w-4 h-4 text-teal-700 shrink-0" />
                <span>اتصال مباشر</span>
              </a>

              {waReminderUrl && (
                <a
                  href={waReminderUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[44px] px-3 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                >
                  <MessageCircle className="w-4 h-4 shrink-0" />
                  <span>تذكير افتقاد</span>
                </a>
              )}

              {waEncouragementUrl && (
                <a
                  href={waEncouragementUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[44px] px-3 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-800 text-xs font-semibold hover:bg-emerald-100 transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                >
                  <MessageCircle className="w-4 h-4 shrink-0" />
                  <span>رسالة اطمئنان</span>
                </a>
              )}
            </div>
          ) : (
            <p className="text-xs text-slate-500 bg-slate-50 border border-[#e2e8f0] rounded-xl px-4 py-3">
              لم يتم تسجيل رقم هاتف لهذا الخادم بعد — أضفه من «الفصول والخدام» لتفعيل الاتصال وواتساب السريع.
            </p>
          )}

          {/* 4 Commitment KPIs (including Boolean Visitation %) */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#1e293b]">مؤشرات الالتزام</h3>
              <span className="text-xs text-slate-500 tabular-nums">
                بناءً على {kpis.weeks} أسابيع مسجلة
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {[
                {
                  label: 'حضور الخدمة',
                  value: `${kpis.servicePct}%`,
                  pct: kpis.servicePct,
                  color: 'bg-[#0f766e]',
                },
                {
                  label: 'حضور القداس',
                  value: `${kpis.liturgyPct}%`,
                  pct: kpis.liturgyPct,
                  color: 'bg-emerald-600',
                },
                {
                  label: 'تحضير الدروس',
                  value: `${kpis.prepPct}%`,
                  pct: kpis.prepPct,
                  color: 'bg-[#1e293b]',
                },
                {
                  label: 'نسبة الافتقاد',
                  value: `${kpis.visitationPct}%`,
                  pct: kpis.visitationPct,
                  color: 'bg-amber-500',
                },
              ].map((kpi) => (
                <div
                  key={kpi.label}
                  className="border border-[#e2e8f0] rounded-xl p-3.5 space-y-2 bg-white"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-xs text-slate-500">{kpi.label}</span>
                    <span className="text-lg font-bold text-[#1e293b] tabular-nums">
                      {kpi.value}
                    </span>
                  </div>
                  <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${kpi.color}`}
                      style={{ width: `${Math.min(100, kpi.pct)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Private Leader Notes */}
          <form onSubmit={handleSaveNotes} className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="servant-private-notes"
                className="text-sm font-bold text-[#1e293b] flex items-center gap-1.5"
              >
                <Lock className="w-4 h-4 text-teal-700 shrink-0" />
                <span>ملاحظات خاصة لأمين الخدمة</span>
              </label>
              <span className="text-[11px] text-slate-400">سرية ولا تظهر للآخرين</span>
            </div>

            <textarea
              id="servant-private-notes"
              rows={4}
              maxLength={2000}
              value={notesDraft}
              onChange={(e) => setNotesDraft(e.target.value)}
              placeholder="سجّل هنا الظروف الخاصة بالخادم (امتحانات، ورديات عمل، طلبات صلاة، متابعة روحية)..."
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-3 text-sm text-[#1e293b] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-[#0f766e] resize-y leading-relaxed"
            />

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingNotes || !notesChanged}
                className="min-h-[42px] px-4 rounded-xl bg-[#0f766e] text-white text-xs font-semibold hover:bg-teal-800 disabled:opacity-45 transition-colors inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5 shrink-0" />
                <span>{savingNotes ? 'جارٍ الحفظ...' : 'حفظ الملاحظات الخاصة'}</span>
              </button>
            </div>
          </form>

          {/* Recent Weeks Commitment History (خ / ق / ت / ف badges) */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#1e293b]">
                سجل الأسابيع الأخيرة ({servantRecordsDesc.length})
              </h3>
              <span className="text-[11px] text-slate-400">
                خ: خدمة · ق: قداس · ت: تحضير · ف: افتقاد
              </span>
            </div>

            {servantRecordsDesc.length === 0 ? (
              <div className="border border-dashed border-slate-200 rounded-xl p-6 text-center text-xs text-slate-500">
                لم يتم تسجيل أي أسابيع لهذا الخادم بعد.
              </div>
            ) : (
              <div className="border border-[#e2e8f0] rounded-xl divide-y divide-slate-100 overflow-hidden">
                {servantRecordsDesc.slice(0, 8).map((rec) => {
                  const score = calculateWeeklyScore(rec);
                  const tone = getWeeklyScoreTone(score);
                  const litStatus = getLiturgyStatus(rec);
                  return (
                    <div
                      key={rec.id}
                      className="px-4 py-3 flex items-center justify-between gap-3 bg-white"
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="text-xs font-semibold text-slate-700 tabular-nums">
                          {formatFridayDayMonth(rec.weekDate)}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-md border text-[11px] font-extrabold tabular-nums ${
                            tone === 'high'
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                              : tone === 'mid'
                                ? 'bg-amber-50 text-amber-800 border-amber-200'
                                : 'bg-rose-50 text-rose-700 border-rose-200'
                          }`}
                        >
                          {score}%
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 text-[11px] font-bold">
                        <span
                          title={
                            rec.serviceStatus === 'present'
                              ? 'حضر الخدمة'
                              : rec.serviceStatus === 'excused'
                                ? 'اعتذر عن الخدمة'
                                : 'غاب عن الخدمة'
                          }
                          className={`w-7 h-7 rounded-lg inline-flex items-center justify-center ${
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
                              ? 'حضر القداس'
                              : litStatus === 'excused'
                                ? 'اعتذر عن القداس'
                                : 'لم يحضر القداس'
                          }
                          className={`w-7 h-7 rounded-lg inline-flex items-center justify-center ${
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
                          title={rec.lessonPrepared ? 'تم التحضير' : 'لم يحضر الدرس'}
                          className={`w-7 h-7 rounded-lg inline-flex items-center justify-center ${
                            rec.lessonPrepared
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-rose-100 text-rose-700'
                          }`}
                        >
                          ت
                        </span>
                        <span
                          title={rec.visitationDone ? 'تم الافتقاد' : 'لم يفتقد'}
                          className={`w-7 h-7 rounded-lg inline-flex items-center justify-center ${
                            rec.visitationDone
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-rose-100 text-rose-700'
                          }`}
                        >
                          ف
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
