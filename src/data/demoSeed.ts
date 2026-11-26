import type { ClassItem, Servant, WeeklyRecord } from '../types';
import { getMostRecentFriday, shiftDateByDays } from '../utils/dateUtils';

export interface DemoDataset {
  classes: ClassItem[];
  servants: Servant[];
  weeklyRecords: WeeklyRecord[];
}

export const DEMO_OWNER_ID = 'demo-leader';

export function createInitialDemoDataset(): DemoDataset {
  const thisFriday = getMostRecentFriday();
  const lastFriday = shiftDateByDays(thisFriday, -7);
  const twoWeeksAgo = shiftDateByDays(thisFriday, -14);

  const classes: ClassItem[] = [
    { id: 'cls_g4_1', name: 'فصل رابعة أول', order: 1, ownerId: DEMO_OWNER_ID },
    { id: 'cls_g4_2', name: 'فصل رابعة تاني', order: 2, ownerId: DEMO_OWNER_ID },
    { id: 'cls_g4_3', name: 'فصل رابعة تالت', order: 3, ownerId: DEMO_OWNER_ID },
    { id: 'cls_g4_4', name: 'فصل رابعة رابع', order: 4, ownerId: DEMO_OWNER_ID },
    { id: 'cls_g4_5', name: 'فصل رابعة خامس', order: 5, ownerId: DEMO_OWNER_ID },
  ];

  const servants: Servant[] = [
    {
      id: 'srv_mina',
      name: 'أ. مينا جرجس',
      classId: 'cls_g4_1',
      phone: '01224567890',
      active: true,
      privateNotes: 'خادم منتظم ومحبوب من الأولاد — يفضل تكليفه بالمسابقات الأسبوعية.',
      ownerId: DEMO_OWNER_ID,
    },
    {
      id: 'srv_mariam',
      name: 'ت. مريم عادل',
      classId: 'cls_g4_1',
      phone: '01093214567',
      active: true,
      privateNotes: 'متميزة في الوسائل الإيضاحية وتتابع بنات الفصل باستمرار.',
      ownerId: DEMO_OWNER_ID,
    },
    {
      id: 'srv_bishoy',
      name: 'أ. بيشوي سامي',
      classId: 'cls_g4_2',
      phone: '01278901234',
      active: true,
      privateNotes: 'لديه ورديات عمل صباحية يوم الجمعة خلال شهر نوفمبر — نتابع معه بديل مؤقت.',
      ownerId: DEMO_OWNER_ID,
    },
    {
      id: 'srv_marina',
      name: 'ت. مارينا نصحي',
      classId: 'cls_g4_2',
      phone: '01145678901',
      active: true,
      privateNotes: '',
      ownerId: DEMO_OWNER_ID,
    },
    {
      id: 'srv_kirollos',
      name: 'أ. كيرلس فؤاد',
      classId: 'cls_g4_3',
      phone: '01201122334',
      active: true,
      privateNotes: 'في فترة امتحانات جامعية حالياً — يحتاج تشجيع ومساندة في تحضير الدروس والافتقاد.',
      ownerId: DEMO_OWNER_ID,
    },
    {
      id: 'srv_fady',
      name: 'أ. فادي روماني',
      classId: 'cls_g4_4',
      phone: '01287654321',
      active: true,
      privateNotes: 'ملتزم جداً بالقداس وتحضير الدرس والافتقاد الأسبوعي.',
      ownerId: DEMO_OWNER_ID,
    },
    {
      id: 'srv_verena',
      name: 'ت. فيرينا مجدي',
      classId: 'cls_g4_4',
      phone: '01012349876',
      active: true,
      privateNotes: '',
      ownerId: DEMO_OWNER_ID,
    },
    {
      id: 'srv_george',
      name: 'أ. جورج نبيل',
      classId: 'cls_g4_5',
      phone: '01122334455',
      active: true,
      privateNotes: 'يتابع حالات الغياب الصعبة في رابعة خامس بصبر.',
      ownerId: DEMO_OWNER_ID,
    },
    {
      id: 'srv_demiana',
      name: 'ت. دميانة هاني',
      classId: 'cls_g4_5',
      phone: '01065544332',
      active: false,
      privateNotes: 'في إجازة خدمة مؤقتة لظروف أسرية.',
      ownerId: DEMO_OWNER_ID,
    },
  ];

  const weeklyRecords: WeeklyRecord[] = [
    // --- Current Friday ---
    { id: `${thisFriday}_srv_mina`, weekDate: thisFriday, servantId: 'srv_mina', classId: 'cls_g4_1', serviceStatus: 'present', liturgyAttended: true, liturgyStatus: 'present', lessonPrepared: true, visitationDone: true, notes: '', ownerId: DEMO_OWNER_ID },
    { id: `${thisFriday}_srv_mariam`, weekDate: thisFriday, servantId: 'srv_mariam', classId: 'cls_g4_1', serviceStatus: 'present', liturgyAttended: true, liturgyStatus: 'present', lessonPrepared: true, visitationDone: true, notes: '', ownerId: DEMO_OWNER_ID },
    { id: `${thisFriday}_srv_bishoy`, weekDate: thisFriday, servantId: 'srv_bishoy', classId: 'cls_g4_2', serviceStatus: 'excused', liturgyAttended: false, liturgyStatus: 'excused', lessonPrepared: false, visitationDone: false, notes: 'اعتذر بسبب وردية العمل.', ownerId: DEMO_OWNER_ID },
    { id: `${thisFriday}_srv_marina`, weekDate: thisFriday, servantId: 'srv_marina', classId: 'cls_g4_2', serviceStatus: 'present', liturgyAttended: true, liturgyStatus: 'present', lessonPrepared: true, visitationDone: true, notes: '', ownerId: DEMO_OWNER_ID },
    { id: `${thisFriday}_srv_kirollos`, weekDate: thisFriday, servantId: 'srv_kirollos', classId: 'cls_g4_3', serviceStatus: 'absent', liturgyAttended: false, liturgyStatus: 'absent', lessonPrepared: false, visitationDone: false, notes: 'مطلوب التواصل والاطمئنان.', ownerId: DEMO_OWNER_ID },
    { id: `${thisFriday}_srv_fady`, weekDate: thisFriday, servantId: 'srv_fady', classId: 'cls_g4_4', serviceStatus: 'present', liturgyAttended: true, liturgyStatus: 'present', lessonPrepared: true, visitationDone: true, notes: '', ownerId: DEMO_OWNER_ID },
    { id: `${thisFriday}_srv_verena`, weekDate: thisFriday, servantId: 'srv_verena', classId: 'cls_g4_4', serviceStatus: 'present', liturgyAttended: true, liturgyStatus: 'present', lessonPrepared: true, visitationDone: true, notes: '', ownerId: DEMO_OWNER_ID },
    { id: `${thisFriday}_srv_george`, weekDate: thisFriday, servantId: 'srv_george', classId: 'cls_g4_5', serviceStatus: 'present', liturgyAttended: false, liturgyStatus: 'absent', lessonPrepared: true, visitationDone: false, notes: '', ownerId: DEMO_OWNER_ID },

    // --- Last Friday ---
    { id: `${lastFriday}_srv_mina`, weekDate: lastFriday, servantId: 'srv_mina', classId: 'cls_g4_1', serviceStatus: 'present', liturgyAttended: true, liturgyStatus: 'present', lessonPrepared: true, visitationDone: true, notes: '', ownerId: DEMO_OWNER_ID },
    { id: `${lastFriday}_srv_mariam`, weekDate: lastFriday, servantId: 'srv_mariam', classId: 'cls_g4_1', serviceStatus: 'present', liturgyAttended: true, liturgyStatus: 'present', lessonPrepared: true, visitationDone: true, notes: '', ownerId: DEMO_OWNER_ID },
    { id: `${lastFriday}_srv_bishoy`, weekDate: lastFriday, servantId: 'srv_bishoy', classId: 'cls_g4_2', serviceStatus: 'present', liturgyAttended: false, liturgyStatus: 'excused', lessonPrepared: false, visitationDone: false, notes: '', ownerId: DEMO_OWNER_ID },
    { id: `${lastFriday}_srv_marina`, weekDate: lastFriday, servantId: 'srv_marina', classId: 'cls_g4_2', serviceStatus: 'present', liturgyAttended: true, liturgyStatus: 'present', lessonPrepared: true, visitationDone: true, notes: '', ownerId: DEMO_OWNER_ID },
    { id: `${lastFriday}_srv_kirollos`, weekDate: lastFriday, servantId: 'srv_kirollos', classId: 'cls_g4_3', serviceStatus: 'absent', liturgyAttended: false, liturgyStatus: 'absent', lessonPrepared: false, visitationDone: false, notes: '', ownerId: DEMO_OWNER_ID },
    { id: `${lastFriday}_srv_fady`, weekDate: lastFriday, servantId: 'srv_fady', classId: 'cls_g4_4', serviceStatus: 'present', liturgyAttended: true, liturgyStatus: 'present', lessonPrepared: true, visitationDone: true, notes: '', ownerId: DEMO_OWNER_ID },
    { id: `${lastFriday}_srv_verena`, weekDate: lastFriday, servantId: 'srv_verena', classId: 'cls_g4_4', serviceStatus: 'present', liturgyAttended: true, liturgyStatus: 'present', lessonPrepared: true, visitationDone: true, notes: '', ownerId: DEMO_OWNER_ID },
    { id: `${lastFriday}_srv_george`, weekDate: lastFriday, servantId: 'srv_george', classId: 'cls_g4_5', serviceStatus: 'present', liturgyAttended: false, liturgyStatus: 'absent', lessonPrepared: true, visitationDone: false, notes: '', ownerId: DEMO_OWNER_ID },

    // --- Two Weeks Ago ---
    { id: `${twoWeeksAgo}_srv_mina`, weekDate: twoWeeksAgo, servantId: 'srv_mina', classId: 'cls_g4_1', serviceStatus: 'present', liturgyAttended: true, liturgyStatus: 'present', lessonPrepared: true, visitationDone: true, notes: '', ownerId: DEMO_OWNER_ID },
    { id: `${twoWeeksAgo}_srv_mariam`, weekDate: twoWeeksAgo, servantId: 'srv_mariam', classId: 'cls_g4_1', serviceStatus: 'present', liturgyAttended: true, liturgyStatus: 'present', lessonPrepared: true, visitationDone: true, notes: '', ownerId: DEMO_OWNER_ID },
    { id: `${twoWeeksAgo}_srv_bishoy`, weekDate: twoWeeksAgo, servantId: 'srv_bishoy', classId: 'cls_g4_2', serviceStatus: 'present', liturgyAttended: true, liturgyStatus: 'present', lessonPrepared: true, visitationDone: true, notes: '', ownerId: DEMO_OWNER_ID },
    { id: `${twoWeeksAgo}_srv_marina`, weekDate: twoWeeksAgo, servantId: 'srv_marina', classId: 'cls_g4_2', serviceStatus: 'excused', liturgyAttended: true, liturgyStatus: 'present', lessonPrepared: true, visitationDone: true, notes: '', ownerId: DEMO_OWNER_ID },
    { id: `${twoWeeksAgo}_srv_kirollos`, weekDate: twoWeeksAgo, servantId: 'srv_kirollos', classId: 'cls_g4_3', serviceStatus: 'present', liturgyAttended: true, liturgyStatus: 'present', lessonPrepared: false, visitationDone: false, notes: '', ownerId: DEMO_OWNER_ID },
    { id: `${twoWeeksAgo}_srv_fady`, weekDate: twoWeeksAgo, servantId: 'srv_fady', classId: 'cls_g4_4', serviceStatus: 'present', liturgyAttended: true, liturgyStatus: 'present', lessonPrepared: true, visitationDone: true, notes: '', ownerId: DEMO_OWNER_ID },
    { id: `${twoWeeksAgo}_srv_verena`, weekDate: twoWeeksAgo, servantId: 'srv_verena', classId: 'cls_g4_4', serviceStatus: 'present', liturgyAttended: true, liturgyStatus: 'present', lessonPrepared: true, visitationDone: true, notes: '', ownerId: DEMO_OWNER_ID },
    { id: `${twoWeeksAgo}_srv_george`, weekDate: twoWeeksAgo, servantId: 'srv_george', classId: 'cls_g4_5', serviceStatus: 'present', liturgyAttended: true, liturgyStatus: 'present', lessonPrepared: true, visitationDone: true, notes: '', ownerId: DEMO_OWNER_ID },
  ];

  return { classes, servants, weeklyRecords };
}
