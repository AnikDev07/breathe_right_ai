# Firestore Security Specification — BreatheRight.ai

## 1. Data Invariants
1. **Strict Ownership**: Every document under `/users/{userId}` and its subcollections (`savedCities`, `plans`, `actionLogs`) belongs exclusively to `userId` and requires `request.auth != null && request.auth.uid == userId && request.auth.token.email_verified == true`.
2. **PII Isolation**: User profiles containing `email`, `homeLocation`, and `sensitivities` are never readable or listable by any other user (`allow list` on `/users` is denied; subcollection `list` requires `resource.data.uid == request.auth.uid`).
3. **Strict Field Blueprint & Bounds**: Every string field enforces `.size()` limits, every array enforces `.size() <= 6`, document IDs match `^[a-zA-Z0-9_\-]+$` (max 128 chars), and `createdAt`/`updatedAt` must equal `request.time`.
4. **Immutable Ownership & Creation Timestamps**: `uid` and `createdAt` cannot be modified on `update`.

## 2. Adversarial Test Payloads ("Dirty Dozen")
1. **Cross-user profile read**: User B attempts `get(/users/userA)` -> `PERMISSION_DENIED`.
2. **Blanket user listing**: Authenticated user attempts `list(/users)` -> `PERMISSION_DENIED`.
3. **Unverified email write**: User with `email_verified: false` attempts `set(/users/userA)` -> `PERMISSION_DENIED`.
4. **UID spoofing on profile create**: User A sends `{ uid: "userB", ... }` to `/users/userA` -> `PERMISSION_DENIED`.
5. **Shadow/ghost field injection**: User A sends `{ ..., isAdmin: true }` to `/users/userA` -> `PERMISSION_DENIED`.
6. **Oversized string poisoning**: User A sends 2KB `displayName` -> `PERMISSION_DENIED`.
7. **Unbounded array poisoning**: User A sends 50 items in `sensitivities` -> `PERMISSION_DENIED`.
8. **Invalid ageRange enum**: User A sends `ageRange: "superadmin"` -> `PERMISSION_DENIED`.
9. **Client-forged timestamp**: User A sends `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time` -> `PERMISSION_DENIED`.
10. **Immutable field mutation**: User A updates `uid` or `createdAt` on an existing `PlanItem` -> `PERMISSION_DENIED`.
11. **Invalid document ID injection**: User A creates `/users/userA/plans/invalid$id!` -> `PERMISSION_DENIED`.
12. **Subcollection cross-user query**: User B queries `/users/userA/plans` -> `PERMISSION_DENIED`.
