import type {
  ClassItem,
  FullBackupPayload,
  Servant,
  ServiceStatus,
  WeeklyRecord,
} from '../types';
import { formatLocalYMD } from './dateUtils';

const SAFE_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;
const DATE_REGEX = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;
const VALID_STATUSES: ServiceStatus[] = ['present', 'absent', 'excused'];

export function exportFullJsonBackup(data: {
  classes: ClassItem[];
  servants: Servant[];
  weeklyRecords: WeeklyRecord[];
}): void {
  const now = new Date();
  const ymd = formatLocalYMD(now);
  const timeStamp = `${String(now.getHours()).padStart(2, '0')}-${String(now.getMinutes()).padStart(2, '0')}`;

  const payload: FullBackupPayload = {
    version: 2,
    appName: 'متابعة رابعة ابتدائي',
    exportedAt: now.toISOString(),
    classes: data.classes,
    servants: data.servants,
    weeklyRecords: data.weeklyRecords,
  };

  const json = JSON.stringify(payload, null, 2);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8;' });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `نسخة-احتياطية-رابعة-ابتدائي_${ymd}_${timeStamp}.json`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function parseAndValidateBackupJson(rawText: string): FullBackupPayload {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('ملف JSON غير صالح أو تالف.');
  }

  if (typeof parsed !== 'object' || parsed === null) {
    throw new Error('بنية ملف النسخة الاحتياطية غير صحيحة.');
  }

  const obj = parsed as Record<string, unknown>;
  if (
    !Array.isArray(obj.classes) ||
    !Array.isArray(obj.servants) ||
    !Array.isArray(obj.weeklyRecords)
  ) {
    throw new Error(
      'الملف لا يحتوي على الجداول الأساسية المطلوبة (الفصول، الخدام، السجلات الأسبوعية).'
    );
  }

  const classes: ClassItem[] = obj.classes
    .filter((c): c is Record<string, unknown> => typeof c === 'object' && c !== null)
    .map((c, idx) => {
      const id =
        typeof c.id === 'string' && SAFE_ID_REGEX.test(c.id)
          ? c.id
          : `cls_imp_${idx}`;
      return {
        id,
        name: String(c.name ?? '').trim().slice(0, 80) || `فصل ${idx + 1}`,
        order: Math.max(0, Math.min(1000, Math.round(Number(c.order ?? idx + 1)))),
        ownerId: String(c.ownerId ?? ''),
      };
    });

  const validClassIds = new Set(classes.map((c) => c.id));

  const servants: Servant[] = obj.servants
    .filter((s): s is Record<string, unknown> => typeof s === 'object' && s !== null)
    .map((s, idx) => {
      const id =
        typeof s.id === 'string' && SAFE_ID_REGEX.test(s.id)
          ? s.id
          : `srv_imp_${idx}`;
      const classId = String(s.classId ?? '');
      return {
        id,
        name: String(s.name ?? '').trim().slice(0, 100) || `خادم ${idx + 1}`,
        classId: validClassIds.has(classId) ? classId : (classes[0]?.id ?? ''),
        phone: String(s.phone ?? '').trim().slice(0, 30),
        active: s.active !== false,
        privateNotes: String(s.privateNotes ?? '').trim().slice(0, 2000),
        ownerId: String(s.ownerId ?? ''),
      };
    })
    .filter((s) => s.classId !== '');

  const validServantIds = new Set(servants.map((s) => s.id));

  const weeklyRecords: WeeklyRecord[] = obj.weeklyRecords
    .filter((r): r is Record<string, unknown> => typeof r === 'object' && r !== null)
    .map((r) => {
      const weekDate = String(r.weekDate ?? '');
      const servantId = String(r.servantId ?? '');
      const classId = String(r.classId ?? '');
      const rawStatus = String(r.serviceStatus ?? 'absent') as ServiceStatus;
      const serviceStatus: ServiceStatus = VALID_STATUSES.includes(rawStatus)
        ? rawStatus
        : 'absent';

      // Support both v2 boolean visitationDone and legacy v1 visitedStudentIds array
      const visitationDone =
        typeof r.visitationDone === 'boolean'
          ? r.visitationDone
          : Array.isArray(r.visitedStudentIds) && r.visitedStudentIds.length > 0;

      const rawLiturgy = String(r.liturgyStatus ?? '') as ServiceStatus;
      const liturgyStatus: ServiceStatus = VALID_STATUSES.includes(rawLiturgy)
        ? rawLiturgy
        : Boolean(r.liturgyAttended)
          ? 'present'
          : 'absent';

      return {
        id: `${weekDate}_${servantId}`,
        weekDate,
        servantId,
        classId: validClassIds.has(classId) ? classId : (classes[0]?.id ?? ''),
        serviceStatus,
        liturgyAttended: liturgyStatus === 'present',
        liturgyStatus,
        lessonPrepared: Boolean(r.lessonPrepared),
        visitationDone,
        notes: String(r.notes ?? '').trim().slice(0, 1000),
        ownerId: String(r.ownerId ?? ''),
      };
    })
    .filter(
      (r) =>
        DATE_REGEX.test(r.weekDate) &&
        validServantIds.has(r.servantId) &&
        r.classId !== ''
    );

  return {
    version: 2,
    appName: String(obj.appName ?? 'متابعة رابعة ابتدائي'),
    exportedAt: String(obj.exportedAt ?? new Date().toISOString()),
    classes,
    servants,
    weeklyRecords,
  };
}
