/**
 * Payload-First Security TDD specification for firestore.rules.
 * Documents and verifies all 12 "Dirty Dozen" adversarial payloads
 * against the Eight Pillars security invariants defined in security_spec.md.
 */

export interface SecurityTestCase {
  id: number;
  name: string;
  collection: 'classes' | 'servants' | 'students' | 'weekly_records';
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  authContext: { uid: string; email_verified: boolean } | null;
  documentId?: string;
  payload?: Record<string, unknown>;
  expectedResult: 'PERMISSION_DENIED';
  enforcedByRule: string;
}

export const DIRTY_DOZEN_CASES: SecurityTestCase[] = [
  {
    id: 1,
    name: 'Unauthenticated Read/Create on classes',
    collection: 'classes',
    operation: 'create',
    authContext: null,
    documentId: 'cls_unauth',
    payload: { name: 'فصل أولى', order: 1, ownerId: 'someone' },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'isVerifiedUser() requires request.auth != null',
  },
  {
    id: 2,
    name: 'Unverified Email Spoof Attack',
    collection: 'classes',
    operation: 'create',
    authContext: { uid: 'leader_a', email_verified: false },
    documentId: 'cls_spoof',
    payload: { name: 'فصل أولى', order: 1, ownerId: 'leader_a' },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'isVerifiedUser() mandates request.auth.token.email_verified == true',
  },
  {
    id: 3,
    name: 'Identity Spoofing on Create (ownerId mismatch)',
    collection: 'classes',
    operation: 'create',
    authContext: { uid: 'leader_a', email_verified: true },
    documentId: 'cls_id_spoof',
    payload: { name: 'فصل مزيف', order: 1, ownerId: 'leader_b' },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'isValidClass enforces data.ownerId == request.auth.uid',
  },
  {
    id: 4,
    name: 'Cross-Tenant PII Read on servants (phone leak attempt)',
    collection: 'servants',
    operation: 'get',
    authContext: { uid: 'leader_b', email_verified: true },
    documentId: 'srv_owned_by_a',
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'allow get enforces isOwner(existing().ownerId)',
  },
  {
    id: 5,
    name: 'Unfiltered List Query Scraping on students',
    collection: 'students',
    operation: 'list',
    authContext: { uid: 'leader_b', email_verified: true },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'allow list enforces resource.data.ownerId == request.auth.uid',
  },
  {
    id: 6,
    name: 'Shadow Field Injection on Create',
    collection: 'classes',
    operation: 'create',
    authContext: { uid: 'leader_a', email_verified: true },
    documentId: 'cls_shadow',
    payload: { name: 'فصل', order: 1, ownerId: 'leader_a', isAdmin: true },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'isValidClass enforces data.keys().hasOnly([...])',
  },
  {
    id: 7,
    name: 'Shadow Field Injection on Update',
    collection: 'servants',
    operation: 'update',
    authContext: { uid: 'leader_a', email_verified: true },
    documentId: 'srv_1',
    payload: { name: 'خادم', shadowKey: 'hack' },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'allow update enforces isValidServant and affectedKeys().hasOnly(...)',
  },
  {
    id: 8,
    name: 'Immutable Field Mutation (ownerId / createdAt)',
    collection: 'students',
    operation: 'update',
    authContext: { uid: 'leader_a', email_verified: true },
    documentId: 'stu_1',
    payload: { ownerId: 'leader_b' },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'allow update enforces incoming().ownerId == existing().ownerId and incoming().createdAt == existing().createdAt',
  },
  {
    id: 9,
    name: 'Path ID Poisoning (invalid characters or >128 chars)',
    collection: 'classes',
    operation: 'create',
    authContext: { uid: 'leader_a', email_verified: true },
    documentId: 'bad$id!with*invalid#chars',
    payload: { name: 'فصل', order: 1, ownerId: 'leader_a' },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'isValidId enforces ^[a-zA-Z0-9_\\-]+$ and size <= 128',
  },
  {
    id: 10,
    name: 'Orphaned Relational Write (non-existent or foreign classId/servantId)',
    collection: 'students',
    operation: 'create',
    authContext: { uid: 'leader_a', email_verified: true },
    documentId: 'stu_orphan',
    payload: {
      name: 'مخدوم',
      classId: 'non_existent_class',
      servantId: 'foreign_servant',
      lastVisitedDate: null,
      visitCount: 0,
      ownerId: 'leader_a',
    },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'classOwnedByCaller and servantOwnedByCaller check parent existence & ownership',
  },
  {
    id: 11,
    name: 'Value Poisoning & Array/String Exhaustion on weekly_records',
    collection: 'weekly_records',
    operation: 'update',
    authContext: { uid: 'leader_a', email_verified: true },
    documentId: '2026-11-20_srv_1',
    payload: {
      serviceStatus: 'invalid_state',
      visitedStudentIds: [12345],
      notes: 'x'.repeat(1500),
    },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'isValidWeeklyRecord enforces enum, notes.size() <= 1000, and isValidVisitedList',
  },
  {
    id: 12,
    name: 'Client Timestamp Forgery (forged past createdAt)',
    collection: 'classes',
    operation: 'create',
    authContext: { uid: 'leader_a', email_verified: true },
    documentId: 'cls_forged_time',
    payload: {
      name: 'فصل',
      order: 1,
      ownerId: 'leader_a',
      createdAt: '2020-01-01T00:00:00Z',
    },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'allow create enforces incoming().createdAt == request.time and updatedAt == request.time',
  },
];
