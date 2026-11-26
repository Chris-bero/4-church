import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  MessageCircle,
  User,
  CheckCircle2,
} from 'lucide-react';
import { useAppData } from '../context/AppDataContext';
import { computeSmartAlerts } from '../utils/alertsEngine';
import {
  buildEncouragementCheckInMessage,
  buildWhatsAppUrl,
} from '../utils/whatsapp';

interface SmartAlertsBannerProps {
  onOpenServantProfile: (servantId: string) => void;
}

export function SmartAlertsBanner({
  onOpenServantProfile,
}: SmartAlertsBannerProps) {
  const { classes, servants, weeklyRecords } = useAppData();
  const [expanded, setExpanded] = useState(true);

  const alerts = useMemo(
    () => computeSmartAlerts(classes, servants, weeklyRecords),
    [classes, servants, weeklyRecords]
  );

  if (alerts.length === 0) {
    return (
      <div className="bg-white border border-[#e2e8f0] rounded-2xl px-5 py-3.5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 text-sm text-emerald-800 font-semibold">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          <span>ممتاز — لا توجد تنبيهات غياب متكرر أو تقصير في الافتقاد أو التحضير حالياً.</span>
        </div>
      </div>
    );
  }

  return (
    <section
      aria-label="لوحة التنبيهات الذكية"
      className="bg-white border border-[#e2e8f0] rounded-2xl overflow-hidden"
    >
      {/* Collapsible Header */}
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        aria-expanded={expanded}
        className="w-full min-h-[54px] px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors cursor-pointer text-right"
      >
        <div className="flex items-center gap-3 min-w-0">
          <span className="w-9 h-9 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-bold text-[#1e293b] truncate">
              لوحة التنبيهات الذكية
            </h2>
            <p className="text-xs text-slate-500 tabular-nums">
              {alerts.length}{' '}
              {alerts.length === 1
                ? 'تنبيه يحتاج متابعة'
                : alerts.length === 2
                  ? 'تنبيهان يحتاجان متابعة'
                  : 'تنبيهات تحتاج متابعة سريعة'}
            </p>
          </div>
        </div>

        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 shrink-0 whitespace-nowrap">
          <span>{expanded ? 'طي القائمة' : 'عرض التنبيهات'}</span>
          {expanded ? (
            <ChevronUp className="w-4 h-4" />
          ) : (
            <ChevronDown className="w-4 h-4" />
          )}
        </span>
      </button>

      {/* Alert Rows */}
      {expanded && (
        <div className="divide-y divide-slate-100 border-t border-slate-200">
          {alerts.map((alert) => {
            const waReason =
              alert.category === 'visitation_streak'
                ? 'visitation'
                : alert.category === 'prep_streak'
                  ? 'prep'
                  : alert.category === 'liturgy_streak'
                    ? 'liturgy'
                    : 'service';
            const waUrl = buildWhatsAppUrl(
              alert.servant.phone,
              buildEncouragementCheckInMessage(alert.servant, waReason)
            );

            return (
              <div
                key={alert.id}
                className="px-5 py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3 hover:bg-slate-50/50 transition-colors"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={`text-xs font-bold whitespace-nowrap ${
                        alert.severity === 'high' ? 'text-rose-700' : 'text-amber-700'
                      }`}
                    >
                      {alert.severity === 'high' ? 'أولوية عالية' : 'متابعة'}
                    </span>
                    <span aria-hidden="true" className="text-slate-300">
                      ·
                    </span>
                    <p className="text-sm font-bold text-[#1e293b]">{alert.title}</p>
                  </div>
                  <p className="text-xs text-slate-500">{alert.description}</p>
                </div>

                {/* Quick Actions */}
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {waUrl && (
                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[44px] sm:min-h-[40px] px-3.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>تواصل واتساب</span>
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => onOpenServantProfile(alert.servant.id)}
                    className="min-h-[44px] sm:min-h-[40px] px-3.5 rounded-xl border border-[#e2e8f0] bg-white text-[#1e293b] text-xs font-semibold hover:bg-slate-50 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    <User className="w-3.5 h-3.5 text-teal-700 shrink-0" />
                    <span>عرض الملف</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
