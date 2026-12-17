# ORYVIA Firestore Security Specification

## 1. Data Invariants
1. **Strict Owner Isolation**: Every user document (`/users/{userId}`) and every subcollection (`/settings`, `/notes`, `/projects`, `/tasks`, `/events`, `/games`) may only be read, listed, created, updated, or deleted by the authenticated, email-verified user whose `request.auth.uid == userId`.
2. **Identity & Immutability**: `ownerId` (or `uid` on `/users/{userId}`) must always equal `request.auth.uid` on creation and remain immutable on update. `createdAt` must equal `request.time` on creation and remain immutable on update. `updatedAt` must equal `request.time` on every create and update.
3. **Strict Schema & Bounds**: Every document enforces `hasAll` + `hasOnly` key checks, explicit primitive types, bounded string lengths, and bounded list sizes (`tags.size() <= 10`).
4. **Path Hardening**: All path IDs (`userId`, `settingId`, `noteId`, `projectId`, `taskId`, `eventId`, `gameId`) match `^[a-zA-Z0-9_\-]+$` with length `1..128`.
5. **Relational Task Integrity**: If a task specifies a non-empty `projectId`, the referenced `/users/{userId}/projects/{projectId}` document must exist and belong to the same user.

## 2. Dirty Dozen Adversarial Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated read/write to `/users/u1/notes/n1`.
2. Email-unverified user (`email_verified: false`) writing `/users/u1/notes/n1`.
3. Cross-tenant read/list of `/users/victim/notes` by authenticated user `attacker`.
4. Cross-tenant create under `/users/u1/notes/n1` with `ownerId: "victim"`.
5. Shadow field injection on `/users/u1/notes/n1` adding `isAdmin: true`.
6. Document ID poisoning on `/users/u1/notes/../../etc` or 500-char ID.
7. Oversized `content` string (> 20,000 chars) on `/users/u1/notes/n1` (DoW attempt).
8. Unbounded `tags` array (> 10 items) or non-string first element `[123]` on `/users/u1/notes/n1`.
9. Client-forged `createdAt` or `updatedAt` timestamp not equal to `request.time`.
10. Mutating immutable `ownerId` or `createdAt` during an update on `/users/u1/projects/p1`.
11. Creating a task referencing a non-existent `projectId: "ghost-project"`.
12. Creating `/users/u1/settings/arbitrary_id` instead of `/users/u1/settings/preferences`, or modifying `accentColor` with an invalid non-hex string.
