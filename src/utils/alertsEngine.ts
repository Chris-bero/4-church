import type { ClassItem, Servant, WeeklyRecord } from '../types';
import { getLiturgyStatus } from './scoring';

export interface SmartAlertItem {
  id: string;
  severity: 'high' | 'medium';
  category: 'service_streak' | 'liturgy_streak' | 'prep_streak' | 'visitation_streak';
  title: string;
  description: string;
  servant: Servant;
  streakWeeks: number;
}

/**
 * Counts consecutive weeks from the most recent weekly records (sorted descending by weekDate)
 * where the predicate evaluates to true.
 */
function countRecentConsecutive(
  sortedDescRecords: WeeklyRecord[],
  predicate: (r: WeeklyRecord) => boolean
): number {
  let count = 0;
  for (const rec of sortedDescRecords) {
    if (predicate(rec)) {
      count += 1;
    } else {
      break;
    }
  }
  return count;
}

export function computeSmartAlerts(
  classes: ClassItem[],
  servants: Servant[],
  weeklyRecords: WeeklyRecord[]
): SmartAlertItem[] {
  const alerts: SmartAlertItem[] = [];
  const classMap = new Map<string, ClassItem>();
  classes.forEach((c) => classMap.set(c.id, c));

  const activeServants = servants.filter((s) => s.active);

  // Group records by servant sorted descending by weekDate
  const recordsByServant = new Map<string, WeeklyRecord[]>();
  weeklyRecords.forEach((rec) => {
    const arr = recordsByServant.get(rec.servantId) ?? [];
    arr.push(rec);
    recordsByServant.set(rec.servantId, arr);
  });
  recordsByServant.forEach((list) =>
    list.sort((a, b) => b.weekDate.localeCompare(a.weekDate))
  );

  // Flag servants for 2+ consecutive weeks of:
  // 1. Service absence / Liturgy missed
  // 2. Lesson Prep missed
  // 3. Visitation missed (visitationDone === false)
  activeServants.forEach((servant) => {
    const recs = recordsByServant.get(servant.id) ?? [];
    if (recs.length < 2) return;

    const className = classMap.get(servant.classId)?.name ?? 'رابعة ابتدائي';

    const serviceAbsentStreak = countRecentConsecutive(
      recs,
      (r) => r.serviceStatus === 'absent'
    );
    const liturgyMissedStreak = countRecentConsecutive(
      recs,
      (r) => getLiturgyStatus(r) === 'absent'
    );
    const prepMissedStreak = countRecentConsecutive(
      recs,
      (r) => !r.lessonPrepared
    );
    const visitationMissedStreak = countRecentConsecutive(
      recs,
      (r) => !r.visitationDone
    );

    if (serviceAbsentStreak >= 2) {
      alerts.push({
        id: `service_${servant.id}`,
        severity: 'high',
        category: 'service_streak',
        title: `${servant.name} — غياب عن الخدمة ${serviceAbsentStreak} أسابيع متتالية`,
        description: `${className} · يفضل الاطمئنان عليه قبل الجمعة القادمة.`,
        servant,
        streakWeeks: serviceAbsentStreak,
      });
    } else if (liturgyMissedStreak >= 2) {
      alerts.push({
        id: `liturgy_${servant.id}`,
        severity: 'medium',
        category: 'liturgy_streak',
        title: `${servant.name} — لم يحضر القداس ${liturgyMissedStreak} أسابيع متتالية`,
        description: `${className} · متابعة روحية وتشجيع على حضور القداس.`,
        servant,
        streakWeeks: liturgyMissedStreak,
      });
    }

    if (visitationMissedStreak >= 2) {
      alerts.push({
        id: `visitation_${servant.id}`,
        severity: 'high',
        category: 'visitation_streak',
        title: `${servant.name} — لم يسجّل افتقاد ${visitationMissedStreak} أسابيع متتالية`,
        description: `${className} · يفضل التذكير بمتابعة وافتقاد مخدومي الفصل.`,
        servant,
        streakWeeks: visitationMissedStreak,
      });
    }

    if (prepMissedStreak >= 2) {
      alerts.push({
        id: `prep_${servant.id}`,
        severity: 'medium',
        category: 'prep_streak',
        title: `${servant.name} — لم يسلّم تحضير الدرس ${prepMissedStreak} أسابيع متتالية`,
        description: `${className} · تأكد من توفر منهج رابعة أو وجود ظروف خاصة.`,
        servant,
        streakWeeks: prepMissedStreak,
      });
    }
  });

  // Sort high-severity alerts first
  alerts.sort((a, b) => {
    if (a.severity !== b.severity) return a.severity === 'high' ? -1 : 1;
    return b.streakWeeks - a.streakWeeks;
  });

  return alerts;
}
