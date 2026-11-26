# Security Specification & Payload-First TDD (`security_spec.md`)

## 1. Data Invariants & Relationship Mapping
- **Master Source of Truth**: Every document in `classes`, `servants`, `students`, and `weekly_records` carries an immutable `ownerId` equal to the verified authenticated leader's `request.auth.uid`.
- **Relational Integrity**:
  - A `servant` cannot be created without an existing `classId` owned by the same `ownerId`.
  - A `student` cannot be created without an existing `classId` and `servantId` both owned by the same `ownerId`.
  - A `weekly_record` cannot be created without an existing `servantId` and `classId` both owned by the same `ownerId`.
- **PII Isolation**: `servants.phone` and student names are strictly isolated to `existing().ownerId == request.auth.uid` on `get`, `list`, `update`, and `delete`. No blanket `isSignedIn()` reads exist.
- **Temporal Integrity**: `createdAt == request.time` on create (immutable thereafter); `updatedAt == request.time` on create and update.
- **Verified Identity**: All reads/writes require `request.auth != null && request.auth.token.email_verified == true`.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return `PERMISSION_DENIED`)
1. **Unauthenticated Read/Write**: Read `/classes` or create `/classes/c1` with `auth == null`.
2. **Unverified Email Spoof**: Authenticated user with `email_verified: false` attempts to read or create `/classes/c1`.
3. **Identity Spoofing on Create**: User A attempts to create `/classes/c1` with `ownerId: "user_B"`.
4. **Cross-Tenant PII Read**: User B attempts `get` on User A's `/servants/s1` (contains `phone`).
5. **Unfiltered List Scraping**: User B attempts `list` on `/students` without `where('ownerId', '==', uid)` or querying User A's docs.
6. **Shadow Field Injection (Create)**: User A creates `/classes/c1` including an extra ghost field `isAdmin: true`.
7. **Shadow Field Injection (Update)**: User A updates `/servants/s1` with `{ name: "New", shadowKey: "hack", updatedAt: serverTimestamp() }`.
8. **Immutable Field Mutation**: User A updates `/students/st1` trying to change `ownerId` or `createdAt`.
9. **Path ID Poisoning**: User A attempts to create `/classes/bad$id!with*invalid#chars` or an ID > 128 chars.
10. **Orphaned Relational Write**: User A creates `/students/st1` referencing a non-existent `classId` or a `servantId` owned by User B.
11. **Value Poisoning & Size Exhaustion**: User A updates `/weekly_records/2026-11-20_s1` with `notes` > 1000 chars, invalid `serviceStatus: "invalid"`, or `visitedStudentIds` > 100 items / non-string first element.
12. **Client Timestamp Forgery**: User A creates `/classes/c1` with a forged past `createdAt` instead of `request.time` (`serverTimestamp()`).
