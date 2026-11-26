import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  sendEmailVerification,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  onSnapshot,
  query,
  where,
  setDoc,
  updateDoc,
  deleteDoc,
  deleteField,
  writeBatch,
  serverTimestamp,
} from 'firebase/firestore';
import {
  auth,
  db,
  isFirebaseConfigured,
  OperationType,
  handleFirestoreError,
} from '../firebase';
import type {
  ClassItem,
  FullBackupPayload,
  Servant,
  ServiceStatus,
  WeeklyRecord,
} from '../types';
import {
  createInitialDemoDataset,
  DEMO_OWNER_ID,
  type DemoDataset,
} from '../data/demoSeed';
import { getLiturgyStatus } from '../utils/scoring';

const DEMO_STORAGE_KEY = 'grade4_service_demo_v3';
const DEMO_MODE_KEY = 'reaya_demo_mode_active';

function makeSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  const ts = Date.now().toString(36);
  return `${prefix}_${ts}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

function clampString(val: string, maxLen: number): string {
  return val.trim().slice(0, maxLen);
}

function loadDemoDataset(): DemoDataset {
  try {
    const raw = localStorage.getItem(DEMO_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as DemoDataset;
      if (
        Array.isArray(parsed.classes) &&
        Array.isArray(parsed.servants) &&
        Array.isArray(parsed.weeklyRecords)
      ) {
        return parsed;
      }
    }
  } catch {
    // ignore corrupted local storage
  }
  const initial = createInitialDemoDataset();
  try {
    localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(initial));
  } catch {
    // ignore storage quota errors
  }
  return initial;
}

interface UpsertWeeklyInput {
  weekDate: string;
  servant: Servant;
  serviceStatus?: ServiceStatus;
  liturgyAttended?: boolean;
  liturgyStatus?: ServiceStatus;
  lessonPrepared?: boolean;
  visitationDone?: boolean;
  notes?: string;
}

interface AppDataContextValue {
  user: User | null;
  isEmailVerified: boolean;
  authLoading: boolean;
  dataLoading: boolean;
  isDemoMode: boolean;
  isOnline: boolean;
  toastMessage: string | null;
  showToast: (msg: string) => void;
  enterDemoMode: () => void;
  exitDemoMode: () => void;
  resetDemoData: () => void;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  reloadCurrentUser: () => Promise<void>;

  classes: ClassItem[];
  servants: Servant[];
  weeklyRecords: WeeklyRecord[];

  // Class CRUD
  addClass: (name: string, order: number) => Promise<void>;
  seedDefaultGrade4Classes: () => Promise<void>;
  updateClass: (id: string, name: string, order: number) => Promise<void>;
  deleteClass: (id: string) => Promise<void>;

  // Servant CRUD
  addServant: (input: { name: string; classId: string; phone: string }) => Promise<void>;
  updateServant: (
    id: string,
    input: { name: string; classId: string; phone: string; active: boolean }
  ) => Promise<void>;
  updateServantPrivateNotes: (servantId: string, privateNotes: string) => Promise<void>;
  toggleServantActive: (servant: Servant) => Promise<void>;
  deleteServant: (id: string) => Promise<void>;

  // Weekly Records
  saveWeeklyCheckIn: (input: UpsertWeeklyInput) => Promise<void>;
  markAllUnrecordedPresent: (weekDate: string, targetServants: Servant[]) => Promise<void>;
  restoreFullBackup: (payload: FullBackupPayload) => Promise<void>;
}

const AppDataContext = createContext<AppDataContextValue | null>(null);

export function AppDataProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isEmailVerified, setIsEmailVerified] = useState<boolean>(false);
  const [authLoading, setAuthLoading] = useState<boolean>(isFirebaseConfigured);
  const [dataLoading, setDataLoading] = useState<boolean>(false);
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [isDemoMode, setIsDemoMode] = useState<boolean>(false);

  // Ensure Demo Mode is always disabled by default on initial load
  useEffect(() => {
    try {
      localStorage.removeItem(DEMO_MODE_KEY);
    } catch {
      // ignore storage errors
    }
  }, []);

  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [servants, setServants] = useState<Servant[]>([]);
  const [weeklyRecords, setWeeklyRecords] = useState<WeeklyRecord[]>([]);

  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 2400);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Auth listener
  useEffect(() => {
    if (!auth) {
      setAuthLoading(false);
      return;
    }
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setIsEmailVerified(Boolean(nextUser?.emailVerified));
      setAuthLoading(false);
    });
    return () => unsub();
  }, []);

  // Persist demo dataset helper
  const persistDemoState = useCallback((next: DemoDataset) => {
    setClasses(next.classes);
    setServants(next.servants);
    setWeeklyRecords(next.weeklyRecords);
    try {
      localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage quota errors
    }
  }, []);

  // Data loading: either Demo Mode OR Firestore real-time listeners
  useEffect(() => {
    if (isDemoMode) {
      const demo = loadDemoDataset();
      setClasses(demo.classes);
      setServants(demo.servants);
      setWeeklyRecords(demo.weeklyRecords);
      setDataLoading(false);
      return;
    }

    if (!db || !user) {
      setClasses([]);
      setServants([]);
      setWeeklyRecords([]);
      setDataLoading(false);
      return;
    }

    setDataLoading(true);
    const uid = user.uid;
    let loadedCount = 0;
    const markLoaded = () => {
      loadedCount += 1;
      if (loadedCount >= 3) {
        setDataLoading(false);
      }
    };

    const unsubClasses = onSnapshot(
      query(collection(db, 'classes'), where('ownerId', '==', uid)),
      (snap) => {
        const list: ClassItem[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            name: String(data.name ?? ''),
            order: Number(data.order ?? 0),
            ownerId: String(data.ownerId ?? uid),
          };
        });
        list.sort((a, b) => a.order - b.order || a.name.localeCompare(b.name, 'ar'));
        setClasses(list);
        markLoaded();
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'classes')
    );

    const unsubServants = onSnapshot(
      query(collection(db, 'servants'), where('ownerId', '==', uid)),
      (snap) => {
        const list: Servant[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            name: String(data.name ?? ''),
            classId: String(data.classId ?? ''),
            phone: String(data.phone ?? ''),
            active: Boolean(data.active),
            privateNotes: String(data.privateNotes ?? ''),
            ownerId: String(data.ownerId ?? uid),
          };
        });
        list.sort((a, b) => a.name.localeCompare(b.name, 'ar'));
        setServants(list);
        markLoaded();
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'servants')
    );

    const unsubRecords = onSnapshot(
      query(collection(db, 'weekly_records'), where('ownerId', '==', uid)),
      (snap) => {
        const list: WeeklyRecord[] = snap.docs.map((d) => {
          const data = d.data();
          const visitationDone =
            typeof data.visitationDone === 'boolean'
              ? data.visitationDone
              : Array.isArray(data.visitedStudentIds) &&
                data.visitedStudentIds.length > 0;
          const rawLiturgyStatus = data.liturgyStatus;
          const liturgyStatus: ServiceStatus =
            rawLiturgyStatus === 'present' ||
            rawLiturgyStatus === 'excused' ||
            rawLiturgyStatus === 'absent'
              ? rawLiturgyStatus
              : Boolean(data.liturgyAttended)
                ? 'present'
                : 'absent';
          return {
            id: d.id,
            weekDate: String(data.weekDate ?? ''),
            servantId: String(data.servantId ?? ''),
            classId: String(data.classId ?? ''),
            serviceStatus: (data.serviceStatus as ServiceStatus) ?? 'absent',
            liturgyAttended: liturgyStatus === 'present',
            liturgyStatus,
            lessonPrepared: Boolean(data.lessonPrepared),
            visitationDone,
            notes: String(data.notes ?? ''),
            ownerId: String(data.ownerId ?? uid),
          };
        });
        setWeeklyRecords(list);
        markLoaded();
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'weekly_records')
    );

    return () => {
      unsubClasses();
      unsubServants();
      unsubRecords();
    };
  }, [isDemoMode, user]);

  const enterDemoMode = useCallback(() => {
    try {
      localStorage.setItem(DEMO_MODE_KEY, 'true');
    } catch {
      // ignore
    }
    setIsDemoMode(true);
    showToast('تم تفعيل الوضع التجريبي المحلي');
  }, [showToast]);

  const exitDemoMode = useCallback(() => {
    try {
      localStorage.removeItem(DEMO_MODE_KEY);
    } catch {
      // ignore
    }
    setIsDemoMode(false);
  }, []);

  const resetDemoData = useCallback(() => {
    const fresh = createInitialDemoDataset();
    persistDemoState(fresh);
    showToast('تمت إعادة تعيين البيانات التجريبية');
  }, [persistDemoState, showToast]);

  const loginWithEmail = useCallback(async (email: string, password: string) => {
    if (!auth) {
      throw new Error('لم يتم تهيئة إعدادات Firebase بعد.');
    }
    await signInWithEmailAndPassword(auth, email.trim(), password);
    try {
      localStorage.removeItem(DEMO_MODE_KEY);
    } catch {
      // ignore
    }
    setIsDemoMode(false);
  }, []);

  const logout = useCallback(async () => {
    if (isDemoMode) {
      exitDemoMode();
      return;
    }
    if (auth) {
      await signOut(auth);
    }
  }, [isDemoMode, exitDemoMode]);

  const resendVerificationEmail = useCallback(async () => {
    if (!auth?.currentUser) return;
    await sendEmailVerification(auth.currentUser);
    showToast('تم إرسال رابط تأكيد البريد الإلكتروني');
  }, [showToast]);

  const reloadCurrentUser = useCallback(async () => {
    if (!auth?.currentUser) return;
    await auth.currentUser.reload();
    await auth.currentUser.getIdToken(true);
    const verified = Boolean(auth.currentUser.emailVerified);
    setIsEmailVerified(verified);
    if (!verified) {
      showToast('لم يتم تأكيد البريد الإلكتروني بعد — يرجى فتح الرابط في بريدك');
    } else {
      showToast('تم تأكيد البريد الإلكتروني بنجاح');
    }
  }, [showToast]);

  // --- Class CRUD ---
  const addClass = useCallback(
    async (rawName: string, rawOrder: number) => {
      const name = clampString(rawName, 80);
      if (!name) return;
      const order = Math.max(0, Math.min(1000, Math.round(Number(rawOrder) || 0)));

      if (isDemoMode) {
        const nextItem: ClassItem = {
          id: makeSafeId('cls'),
          name,
          order,
          ownerId: DEMO_OWNER_ID,
        };
        const nextClasses = [...classes, nextItem].sort(
          (a, b) => a.order - b.order || a.name.localeCompare(b.name, 'ar')
        );
        persistDemoState({ classes: nextClasses, servants, weeklyRecords });
        showToast('تم إضافة الفصل');
        return;
      }

      if (!db || !user) return;
      const id = makeSafeId('cls');
      const path = `classes/${id}`;
      try {
        await setDoc(doc(db, 'classes', id), {
          name,
          order,
          ownerId: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        showToast('تم إضافة الفصل');
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [isDemoMode, classes, servants, weeklyRecords, persistDemoState, showToast, user]
  );

  const seedDefaultGrade4Classes = useCallback(async () => {
    const defaultClasses = [
      { name: 'فصل رابعة أول', order: 1 },
      { name: 'فصل رابعة تاني', order: 2 },
      { name: 'فصل رابعة تالت', order: 3 },
      { name: 'فصل رابعة رابع', order: 4 },
      { name: 'فصل رابعة خامس', order: 5 },
    ];

    if (isDemoMode) {
      const seeded: ClassItem[] = defaultClasses.map((cls) => ({
        id: `cls_g4_${cls.order}`,
        name: cls.name,
        order: cls.order,
        ownerId: DEMO_OWNER_ID,
      }));
      persistDemoState({ classes: seeded, servants, weeklyRecords });
      showToast('تمت إضافة فصول رابعة ابتدائي الـ 5 بنجاح');
      return;
    }

    if (!db || !user) return;
    const firestoreDb = db;
    const uidSuffix = user.uid.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 8) || 'leader';

    try {
      const batch = writeBatch(firestoreDb);
      defaultClasses.forEach((cls) => {
        const id = `cls_g4_${cls.order}_${uidSuffix}`;
        batch.set(doc(firestoreDb, 'classes', id), {
          name: cls.name,
          order: cls.order,
          ownerId: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });
      await batch.commit();
      showToast('تمت إضافة فصول رابعة ابتدائي الـ 5 بنجاح');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'classes');
    }
  }, [isDemoMode, servants, weeklyRecords, persistDemoState, showToast, user]);

  const updateClass = useCallback(
    async (id: string, rawName: string, rawOrder: number) => {
      const name = clampString(rawName, 80);
      if (!name) return;
      const order = Math.max(0, Math.min(1000, Math.round(Number(rawOrder) || 0)));

      if (isDemoMode) {
        const nextClasses = classes
          .map((c) => (c.id === id ? { ...c, name, order } : c))
          .sort((a, b) => a.order - b.order || a.name.localeCompare(b.name, 'ar'));
        persistDemoState({ classes: nextClasses, servants, weeklyRecords });
        showToast('تم تحديث الفصل');
        return;
      }

      if (!db || !user) return;
      const path = `classes/${id}`;
      try {
        await updateDoc(doc(db, 'classes', id), {
          name,
          order,
          updatedAt: serverTimestamp(),
        });
        showToast('تم تحديث الفصل');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [isDemoMode, classes, servants, weeklyRecords, persistDemoState, showToast, user]
  );

  const deleteClass = useCallback(
    async (id: string) => {
      if (isDemoMode) {
        const nextClasses = classes.filter((c) => c.id !== id);
        persistDemoState({ classes: nextClasses, servants, weeklyRecords });
        showToast('تم حذف الفصل');
        return;
      }

      if (!db || !user) return;
      const path = `classes/${id}`;
      try {
        await deleteDoc(doc(db, 'classes', id));
        showToast('تم حذف الفصل');
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [isDemoMode, classes, servants, weeklyRecords, persistDemoState, showToast, user]
  );

  // --- Servant CRUD ---
  const addServant = useCallback(
    async (input: { name: string; classId: string; phone: string }) => {
      const name = clampString(input.name, 100);
      const phone = clampString(input.phone, 30);
      if (!name || !input.classId) return;

      if (isDemoMode) {
        const nextServant: Servant = {
          id: makeSafeId('srv'),
          name,
          classId: input.classId,
          phone,
          active: true,
          privateNotes: '',
          ownerId: DEMO_OWNER_ID,
        };
        const nextServants = [...servants, nextServant].sort((a, b) =>
          a.name.localeCompare(b.name, 'ar')
        );
        persistDemoState({ classes, servants: nextServants, weeklyRecords });
        showToast('تم إضافة الخادم');
        return;
      }

      if (!db || !user) return;
      const id = makeSafeId('srv');
      const path = `servants/${id}`;
      try {
        await setDoc(doc(db, 'servants', id), {
          name,
          classId: input.classId,
          phone,
          active: true,
          privateNotes: '',
          ownerId: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        showToast('تم إضافة الخادم');
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [isDemoMode, classes, servants, weeklyRecords, persistDemoState, showToast, user]
  );

  const updateServant = useCallback(
    async (
      id: string,
      input: { name: string; classId: string; phone: string; active: boolean }
    ) => {
      const name = clampString(input.name, 100);
      const phone = clampString(input.phone, 30);
      if (!name || !input.classId) return;

      if (isDemoMode) {
        const nextServants = servants
          .map((s) =>
            s.id === id
              ? { ...s, name, classId: input.classId, phone, active: input.active }
              : s
          )
          .sort((a, b) => a.name.localeCompare(b.name, 'ar'));
        persistDemoState({ classes, servants: nextServants, weeklyRecords });
        showToast('تم تحديث بيانات الخادم');
        return;
      }

      if (!db || !user) return;
      const path = `servants/${id}`;
      try {
        await updateDoc(doc(db, 'servants', id), {
          name,
          classId: input.classId,
          phone,
          active: input.active,
          updatedAt: serverTimestamp(),
        });
        showToast('تم تحديث بيانات الخادم');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [isDemoMode, classes, servants, weeklyRecords, persistDemoState, showToast, user]
  );

  const updateServantPrivateNotes = useCallback(
    async (servantId: string, rawNotes: string) => {
      const privateNotes = clampString(rawNotes, 2000);
      if (isDemoMode) {
        const nextServants = servants.map((s) =>
          s.id === servantId ? { ...s, privateNotes } : s
        );
        persistDemoState({ classes, servants: nextServants, weeklyRecords });
        showToast('تم حفظ الملاحظات الخاصة');
        return;
      }

      if (!db || !user) return;
      const path = `servants/${servantId}`;
      try {
        await updateDoc(doc(db, 'servants', servantId), {
          privateNotes,
          updatedAt: serverTimestamp(),
        });
        showToast('تم حفظ الملاحظات الخاصة');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [isDemoMode, classes, servants, weeklyRecords, persistDemoState, showToast, user]
  );

  const toggleServantActive = useCallback(
    async (servant: Servant) => {
      const nextActive = !servant.active;
      if (isDemoMode) {
        const nextServants = servants.map((s) =>
          s.id === servant.id ? { ...s, active: nextActive } : s
        );
        persistDemoState({ classes, servants: nextServants, weeklyRecords });
        showToast(nextActive ? 'تم تفعيل الخادم' : 'تم إيقاف الخادم مؤقتاً');
        return;
      }

      if (!db || !user) return;
      const path = `servants/${servant.id}`;
      try {
        await updateDoc(doc(db, 'servants', servant.id), {
          active: nextActive,
          updatedAt: serverTimestamp(),
        });
        showToast(nextActive ? 'تم تفعيل الخادم' : 'تم إيقاف الخادم مؤقتاً');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [isDemoMode, classes, servants, weeklyRecords, persistDemoState, showToast, user]
  );

  const deleteServant = useCallback(
    async (id: string) => {
      if (isDemoMode) {
        const nextServants = servants.filter((s) => s.id !== id);
        persistDemoState({ classes, servants: nextServants, weeklyRecords });
        showToast('تم حذف الخادم');
        return;
      }

      if (!db || !user) return;
      const path = `servants/${id}`;
      try {
        await deleteDoc(doc(db, 'servants', id));
        showToast('تم حذف الخادم');
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [isDemoMode, classes, servants, weeklyRecords, persistDemoState, showToast, user]
  );

  // --- Weekly Check-in Auto-Save ---
  const saveWeeklyCheckIn = useCallback(
    async (input: UpsertWeeklyInput) => {
      const recordId = `${input.weekDate}_${input.servant.id}`;
      const existing = weeklyRecords.find((r) => r.id === recordId);

      const resolvedLiturgyStatus: ServiceStatus =
        input.liturgyStatus !== undefined
          ? input.liturgyStatus
          : input.liturgyAttended !== undefined
            ? input.liturgyAttended
              ? 'present'
              : 'absent'
            : existing
              ? getLiturgyStatus(existing)
              : 'absent';

      const nextRecord: WeeklyRecord = {
        id: recordId,
        weekDate: input.weekDate,
        servantId: input.servant.id,
        classId: input.servant.classId,
        serviceStatus: input.serviceStatus ?? existing?.serviceStatus ?? 'absent',
        liturgyAttended: resolvedLiturgyStatus === 'present',
        liturgyStatus: resolvedLiturgyStatus,
        lessonPrepared: input.lessonPrepared ?? existing?.lessonPrepared ?? false,
        visitationDone: input.visitationDone ?? existing?.visitationDone ?? false,
        notes: clampString(input.notes ?? existing?.notes ?? '', 1000),
        ownerId: isDemoMode ? DEMO_OWNER_ID : (user?.uid ?? ''),
      };

      if (isDemoMode) {
        const nextRecords = existing
          ? weeklyRecords.map((r) => (r.id === recordId ? nextRecord : r))
          : [...weeklyRecords, nextRecord];
        persistDemoState({ classes, servants, weeklyRecords: nextRecords });
        showToast('تم الحفظ');
        return;
      }

      if (!db || !user) return;
      const path = `weekly_records/${recordId}`;
      try {
        if (existing) {
          const updatePayload: Record<string, unknown> = {
            serviceStatus: nextRecord.serviceStatus,
            liturgyAttended: nextRecord.liturgyAttended,
            liturgyStatus: nextRecord.liturgyStatus,
            lessonPrepared: nextRecord.lessonPrepared,
            visitationDone: nextRecord.visitationDone,
            visitedStudentIds: deleteField(),
            notes: nextRecord.notes,
            updatedAt: serverTimestamp(),
          };
          if (existing.classId !== nextRecord.classId) {
            updatePayload.classId = nextRecord.classId;
          }
          await updateDoc(doc(db, 'weekly_records', recordId), updatePayload);
        } else {
          await setDoc(doc(db, 'weekly_records', recordId), {
            weekDate: nextRecord.weekDate,
            servantId: nextRecord.servantId,
            classId: nextRecord.classId,
            serviceStatus: nextRecord.serviceStatus,
            liturgyAttended: nextRecord.liturgyAttended,
            liturgyStatus: nextRecord.liturgyStatus,
            lessonPrepared: nextRecord.lessonPrepared,
            visitationDone: nextRecord.visitationDone,
            notes: nextRecord.notes,
            ownerId: user.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        showToast('تم الحفظ');
      } catch (err) {
        handleFirestoreError(
          err,
          existing ? OperationType.UPDATE : OperationType.CREATE,
          path
        );
      }
    },
    [isDemoMode, classes, servants, weeklyRecords, persistDemoState, showToast, user]
  );

  const markAllUnrecordedPresent = useCallback(
    async (weekDate: string, targetServants: Servant[]) => {
      const existingIds = new Set(
        weeklyRecords.filter((r) => r.weekDate === weekDate).map((r) => r.servantId)
      );
      const unrecorded = targetServants.filter((s) => !existingIds.has(s.id));
      if (unrecorded.length === 0) return;

      if (isDemoMode) {
        const created: WeeklyRecord[] = unrecorded.map((srv) => ({
          id: `${weekDate}_${srv.id}`,
          weekDate,
          servantId: srv.id,
          classId: srv.classId,
          serviceStatus: 'present',
          liturgyAttended: false,
          liturgyStatus: 'absent',
          lessonPrepared: false,
          visitationDone: false,
          notes: '',
          ownerId: DEMO_OWNER_ID,
        }));
        persistDemoState({
          classes,
          servants,
          weeklyRecords: [...weeklyRecords, ...created],
        });
        showToast(`تم تسجيل حضور ${created.length} خادم`);
        return;
      }

      if (!db || !user) return;
      const firestoreDb = db;
      try {
        const batch = writeBatch(firestoreDb);
        unrecorded.forEach((srv) => {
          const recId = `${weekDate}_${srv.id}`;
          batch.set(doc(firestoreDb, 'weekly_records', recId), {
            weekDate,
            servantId: srv.id,
            classId: srv.classId,
            serviceStatus: 'present',
            liturgyAttended: false,
            liturgyStatus: 'absent',
            lessonPrepared: false,
            visitationDone: false,
            notes: '',
            ownerId: user.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        });
        await batch.commit();
        showToast(`تم تسجيل حضور ${unrecorded.length} خادم`);
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, 'weekly_records');
      }
    },
    [isDemoMode, classes, servants, weeklyRecords, persistDemoState, showToast, user]
  );

  const restoreFullBackup = useCallback(
    async (payload: FullBackupPayload) => {
      if (isDemoMode) {
        const mappedClasses = payload.classes.map((c) => ({
          ...c,
          ownerId: DEMO_OWNER_ID,
        }));
        const mappedServants = payload.servants.map((s) => ({
          ...s,
          ownerId: DEMO_OWNER_ID,
        }));
        const mappedRecords = payload.weeklyRecords.map((r) => ({
          ...r,
          ownerId: DEMO_OWNER_ID,
        }));
        persistDemoState({
          classes: mappedClasses,
          servants: mappedServants,
          weeklyRecords: mappedRecords,
        });
        showToast('تمت استعادة النسخة الاحتياطية بنجاح');
        return;
      }

      if (!db || !user) return;
      const firestoreDb = db;
      const uid = user.uid;
      const existingClassIds = new Set(classes.map((c) => c.id));
      const existingServantIds = new Set(servants.map((s) => s.id));
      const existingRecordIds = new Set(weeklyRecords.map((r) => r.id));

      const commitInChunks = async <T,>(
        items: T[],
        apply: (batch: ReturnType<typeof writeBatch>, item: T) => void
      ) => {
        const chunkSize = 350;
        for (let i = 0; i < items.length; i += chunkSize) {
          const batch = writeBatch(firestoreDb);
          items.slice(i, i + chunkSize).forEach((item) => apply(batch, item));
          await batch.commit();
        }
      };

      try {
        // Strict relational order: classes -> servants -> weekly_records
        await commitInChunks(payload.classes, (batch, cls) => {
          const ref = doc(firestoreDb, 'classes', cls.id);
          if (existingClassIds.has(cls.id)) {
            batch.update(ref, {
              name: cls.name,
              order: cls.order,
              updatedAt: serverTimestamp(),
            });
          } else {
            batch.set(ref, {
              name: cls.name,
              order: cls.order,
              ownerId: uid,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        });

        await commitInChunks(payload.servants, (batch, srv) => {
          const ref = doc(firestoreDb, 'servants', srv.id);
          if (existingServantIds.has(srv.id)) {
            batch.update(ref, {
              name: srv.name,
              classId: srv.classId,
              phone: srv.phone,
              active: srv.active,
              privateNotes: srv.privateNotes,
              updatedAt: serverTimestamp(),
            });
          } else {
            batch.set(ref, {
              name: srv.name,
              classId: srv.classId,
              phone: srv.phone,
              active: srv.active,
              privateNotes: srv.privateNotes,
              ownerId: uid,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        });

        await commitInChunks(payload.weeklyRecords, (batch, rec) => {
          const ref = doc(firestoreDb, 'weekly_records', rec.id);
          const litStatus = getLiturgyStatus(rec);
          if (existingRecordIds.has(rec.id)) {
            batch.update(ref, {
              classId: rec.classId,
              serviceStatus: rec.serviceStatus,
              liturgyAttended: litStatus === 'present',
              liturgyStatus: litStatus,
              lessonPrepared: rec.lessonPrepared,
              visitationDone: rec.visitationDone,
              visitedStudentIds: deleteField(),
              notes: rec.notes,
              updatedAt: serverTimestamp(),
            });
          } else {
            batch.set(ref, {
              weekDate: rec.weekDate,
              servantId: rec.servantId,
              classId: rec.classId,
              serviceStatus: rec.serviceStatus,
              liturgyAttended: litStatus === 'present',
              liturgyStatus: litStatus,
              lessonPrepared: rec.lessonPrepared,
              visitationDone: rec.visitationDone,
              notes: rec.notes,
              ownerId: uid,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        });

        showToast('تمت استعادة النسخة الاحتياطية بنجاح');
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, 'backup_restore');
      }
    },
    [
      isDemoMode,
      classes,
      servants,
      weeklyRecords,
      persistDemoState,
      showToast,
      user,
    ]
  );

  const value = useMemo<AppDataContextValue>(
    () => ({
      user,
      isEmailVerified,
      authLoading,
      dataLoading,
      isDemoMode,
      isOnline,
      toastMessage,
      showToast,
      enterDemoMode,
      exitDemoMode,
      resetDemoData,
      loginWithEmail,
      logout,
      resendVerificationEmail,
      reloadCurrentUser,
      classes,
      servants,
      weeklyRecords,
      addClass,
      seedDefaultGrade4Classes,
      updateClass,
      deleteClass,
      addServant,
      updateServant,
      updateServantPrivateNotes,
      toggleServantActive,
      deleteServant,
      saveWeeklyCheckIn,
      markAllUnrecordedPresent,
      restoreFullBackup,
    }),
    [
      user,
      isEmailVerified,
      authLoading,
      dataLoading,
      isDemoMode,
      isOnline,
      toastMessage,
      showToast,
      enterDemoMode,
      exitDemoMode,
      resetDemoData,
      loginWithEmail,
      logout,
      resendVerificationEmail,
      reloadCurrentUser,
      classes,
      servants,
      weeklyRecords,
      addClass,
      seedDefaultGrade4Classes,
      updateClass,
      deleteClass,
      addServant,
      updateServant,
      updateServantPrivateNotes,
      toggleServantActive,
      deleteServant,
      saveWeeklyCheckIn,
      markAllUnrecordedPresent,
      restoreFullBackup,
    ]
  );

  return <AppDataContext.Provider value={value}>{children}</AppDataContext.Provider>;
}

export function useAppData(): AppDataContextValue {
  const ctx = useContext(AppDataContext);
  if (!ctx) {
    throw new Error('useAppData must be used inside AppDataProvider');
  }
  return ctx;
}
