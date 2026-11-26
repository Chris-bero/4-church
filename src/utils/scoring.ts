import type { ServiceStatus, WeeklyRecord } from '../types';

export type WeeklyScoreTone = 'high' | 'mid' | 'low';

/**
 * Resolves the 3-state liturgy status for a weekly record,
 * falling back cleanly to the legacy boolean `liturgyAttended`.
 */
export function getLiturgyStatus(
  rec: Pick<WeeklyRecord, 'liturgyAttended' | 'liturgyStatus'>
): ServiceStatus {
  if (
    rec.liturgyStatus === 'present' ||
    rec.liturgyStatus === 'excused' ||
    rec.liturgyStatus === 'absent'
  ) {
    return rec.liturgyStatus;
  }
  return rec.liturgyAttended ? 'present' : 'absent';
}

/**
 * Calculates a servant's weekly evaluation score (0 to 100):
 * - الخدمة: present = 25, excused = 12.5, absent = 0
 * - القداس: present = 25, excused = 12.5, absent = 0
 * - التحضير: true = 25, false = 0
 * - الافتقاد: true = 25, false = 0
 */
export function calculateWeeklyScore(
  rec: Pick<
    WeeklyRecord,
    | 'serviceStatus'
    | 'liturgyAttended'
    | 'liturgyStatus'
    | 'lessonPrepared'
    | 'visitationDone'
  >
): number {
  const servicePts =
    rec.serviceStatus === 'present'
      ? 25
      : rec.serviceStatus === 'excused'
        ? 12.5
        : 0;

  const liturgyStatus = getLiturgyStatus(rec);
  const liturgyPts =
    liturgyStatus === 'present'
      ? 25
      : liturgyStatus === 'excused'
        ? 12.5
        : 0;

  const prepPts = rec.lessonPrepared ? 25 : 0;
  const visitationPts = rec.visitationDone ? 25 : 0;

  return Math.round(servicePts + liturgyPts + prepPts + visitationPts);
}

/**
 * Visual tier for weekly evaluation score:
 * - >= 80%: green (high)
 * - 50%–79%: amber (mid)
 * - < 50%: red (low)
 */
export function getWeeklyScoreTone(score: number): WeeklyScoreTone {
  if (score >= 80) return 'high';
  if (score >= 50) return 'mid';
  return 'low';
}
