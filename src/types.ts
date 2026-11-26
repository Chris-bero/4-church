export type ServiceStatus = 'present' | 'absent' | 'excused';

export type AppTab = 'weekly' | 'matrix' | 'directory' | 'reports';

export interface ClassItem {
  id: string;
  name: string;
  order: number;
  ownerId: string;
}

export interface Servant {
  id: string;
  name: string;
  classId: string;
  phone: string;
  active: boolean;
  privateNotes: string;
  ownerId: string;
}

export interface WeeklyRecord {
  id: string;
  weekDate: string; // YYYY-MM-DD (Friday)
  servantId: string;
  classId: string;
  serviceStatus: ServiceStatus;
  liturgyAttended: boolean;
  liturgyStatus?: ServiceStatus;
  lessonPrepared: boolean;
  visitationDone: boolean;
  notes: string;
  ownerId: string;
}

export interface ServantCommitmentSummary {
  servant: Servant;
  className: string;
  weeksTracked: number;
  servicePresentCount: number;
  serviceExcusedCount: number;
  serviceAbsentCount: number;
  servicePercent: number;
  liturgyCount: number;
  liturgyPresentCount: number;
  liturgyExcusedCount: number;
  liturgyAbsentCount: number;
  liturgyPercent: number;
  lessonPrepCount: number;
  lessonPrepPercent: number;
  visitationCount: number;
  visitationPercent: number;
}

export interface ClassComparisonMetric {
  classId: string;
  className: string;
  servantCount: number;
  servicePercent: number;
  liturgyPercent: number;
  lessonPrepPercent: number;
  visitationRatePercent: number;
}

export interface FullBackupPayload {
  version: 2;
  appName: string;
  exportedAt: string;
  classes: ClassItem[];
  servants: Servant[];
  weeklyRecords: WeeklyRecord[];
}
