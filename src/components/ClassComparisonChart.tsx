import { useState } from 'react';
import type { ClassComparisonMetric } from '../types';

interface ClassComparisonChartProps {
  metrics: ClassComparisonMetric[];
}

type MetricFocus = 'all' | 'service' | 'liturgy' | 'prep' | 'visitation';

const SERIES = [
  {
    key: 'servicePercent' as const,
    focus: 'service' as const,
    label: 'حضور الخدمة',
    barClass: 'bg-[#0f766e] print-bar-1',
    dotClass: 'bg-[#0f766e] print-bar-1',
  },
  {
    key: 'liturgyPercent' as const,
    focus: 'liturgy' as const,
    label: 'حضور القداس',
    barClass: 'bg-emerald-500 print-bar-2',
    dotClass: 'bg-emerald-500 print-bar-2',
  },
  {
    key: 'lessonPrepPercent' as const,
    focus: 'prep' as const,
    label: 'تحضير الدرس',
    barClass: 'bg-[#1e293b] print-bar-3',
    dotClass: 'bg-[#1e293b] print-bar-3',
  },
  {
    key: 'visitationRatePercent' as const,
    focus: 'visitation' as const,
    label: 'انتظام الافتقاد',
    barClass: 'bg-amber-500 print-bar-4',
    dotClass: 'bg-amber-500 print-bar-4',
  },
];

export function ClassComparisonChart({ metrics }: ClassComparisonChartProps) {
  const [focus, setFocus] = useState<MetricFocus>('all');

  if (metrics.length === 0) {
    return null;
  }

  const activeSeries =
    focus === 'all' ? SERIES : SERIES.filter((s) => s.focus === focus);

  return (
    <section
      aria-label="مقارنة فصول رابعة ابتدائي"
      className="bg-white border border-[#e2e8f0] rounded-2xl p-5 sm:p-6 space-y-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-[#1e293b]">
            مقارنة أداء فصول رابعة ابتدائي
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            مقارنة نسب الخدمة، القداس، التحضير، وانتظام الافتقاد عبر الفصول
          </p>
        </div>

        {/* Metric Focus Filter (hidden in print) */}
        <div className="no-print flex flex-wrap gap-1 p-1 bg-slate-100 rounded-xl w-full sm:w-auto">
          <button
            type="button"
            onClick={() => setFocus('all')}
            className={`min-h-[40px] sm:min-h-[36px] px-2.5 sm:px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              focus === 'all'
                ? 'bg-white text-[#1e293b] shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            الكل
          </button>
          {SERIES.map((s) => (
            <button
              key={s.focus}
              type="button"
              onClick={() => setFocus(s.focus)}
              className={`min-h-[40px] sm:min-h-[36px] px-2.5 sm:px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                focus === s.focus
                  ? 'bg-white text-[#1e293b] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-600">
        {activeSeries.map((s) => (
          <div key={s.key} className="inline-flex items-center gap-1.5 font-medium">
            <span className={`w-3 h-3 rounded-xs shrink-0 ${s.dotClass}`} />
            <span>{s.label}</span>
          </div>
        ))}
      </div>

      {/* Responsive Grouped Vertical Bar Chart (Dedicated Touch Scroller on Mobile) */}
      <div className="pt-2 w-full max-w-full overflow-x-auto touch-scroll-x">
        <div
          className={`relative ${
            focus === 'all' && metrics.length > 3 ? 'min-w-[520px] sm:min-w-0' : ''
          }`}
        >
          {/* Horizontal grid lines */}
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-0 bottom-14 flex flex-col justify-between pointer-events-none"
          >
            {[100, 75, 50, 25, 0].map((tick) => (
              <div
                key={tick}
                className="flex items-center gap-2 border-b border-dashed border-slate-200/80 last:border-solid last:border-slate-300"
              >
                <span className="text-[10px] text-slate-400 tabular-nums w-7 text-left pb-0.5">
                  {tick}%
                </span>
              </div>
            ))}
          </div>

          {/* Bars Container */}
          <div
            className="grid gap-3 sm:gap-4 pr-9 pt-1"
            style={{
              gridTemplateColumns: `repeat(${Math.max(1, metrics.length)}, minmax(0, 1fr))`,
            }}
          >
            {metrics.map((cls) => (
              <div key={cls.classId} className="flex flex-col items-center">
                <div className="w-full h-48 flex items-end justify-center gap-1 sm:gap-2 px-1">
                  {activeSeries.map((s) => {
                    const value = cls[s.key];
                    return (
                      <div
                        key={s.key}
                        className="flex-1 max-w-[28px] h-full flex flex-col items-center justify-end group"
                      >
                        <span className="text-[10px] font-bold text-slate-700 tabular-nums mb-1 whitespace-nowrap">
                          {value}%
                        </span>
                        <div className="w-full bg-slate-100 rounded-t-md overflow-hidden h-full max-h-[160px] flex items-end">
                          <div
                            className={`w-full rounded-t-md transition-all duration-300 ${s.barClass}`}
                            style={{ height: `${Math.max(4, value)}%` }}
                            title={`${cls.className} — ${s.label}: ${value}%`}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Class Axis Label */}
                <div className="h-14 pt-2.5 text-center">
                  <div className="text-xs font-bold text-[#1e293b] leading-tight line-clamp-1">
                    {cls.className.replace(/^فصل\s+/, '')}
                  </div>
                  <div className="text-[11px] text-slate-400 tabular-nums mt-0.5">
                    {cls.servantCount} خادم
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
