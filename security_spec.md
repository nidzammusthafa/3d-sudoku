# KUBO — 3D Sudoku Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants & Master Source of Truth

1. **PII Isolation & Profile Ownership (`/users/{userId}`)**:
   - A `UserProfile` document at `/users/{userId}` belongs exclusively to `request.auth.uid == userId`.
   - Write operations require a verified Google account (`request.auth.token.email_verified == true`).
   - Only the owner (`request.auth.uid == userId`) can `get`, `create`, or `update` their profile. Listing all users or deleting user profiles is strictly prohibited (`allow list, delete: if false`).
   - `uid` and `createdAt` are immutable after creation; `createdAt` and `updatedAt` must equal `request.time`.

2. **Master Gate Relational Sync (`/users/{userId}/matches/{matchId}`)**:
   - A `MatchRecord` can only be created or read if the parent `/users/{userId}` document exists and its owner `uid` matches `request.auth.uid` (Pillar 1: Master Gate).
   - `allow list` on `/users/{userId}/matches` explicitly enforces `request.auth.uid == userId && resource.data.uid == request.auth.uid` (Pillar 8: Secure List Queries).
   - Match records are immutable historical logs (`allow update, delete: if false`).

3. **Public Non-PII Global Leaderboard (`/leaderboard/{entryId}`)**:
   - No PII (no `email`, `phone`, or private identifiers) is permitted in `/leaderboard/{entryId}`.
   - Creating or updating a `LeaderboardEntry` requires `request.auth.token.email_verified == true`, `incoming().uid == request.auth.uid`, and `exists(/databases/$(database)/documents/users/$(request.auth.uid))` (Pillar 11: Global Consistency Invariant).
   - `allow list` on `/leaderboard` explicitly evaluates `resource.data.visibility == 'public' && resource.data.score >= 1` (Pillar 8: Secure List Queries — zero blanket reads).
   - `uid`, `entryId`, `mode`, `difficulty`, and `createdAt` are immutable across updates.

---

## 2. The "Dirty Dozen" Adversarial Payloads

1. **Payload 1 — Identity Spoofing on UserProfile Create**:
   - Authenticated as `user_alice`, attempts to create `/users/user_bob` with `uid: "user_bob"`.
   - **Expected**: `PERMISSION_DENIED`.

2. **Payload 2 — Unverified Email Write Attack**:
   - Authenticated as `user_alice` with `email_verified: false`, attempts to create `/users/user_alice`.
   - **Expected**: `PERMISSION_DENIED`.

3. **Payload 3 — Shadow / Ghost Field Injection on UserProfile Update**:
   - Authenticated as `user_alice`, attempts to update `/users/user_alice` adding an unauthorized field `isAdmin: true`.
   - **Expected**: `PERMISSION_DENIED` (blocked by `hasOnly` and `isValidUserProfile`).

4. **Payload 4 — PII / Non-Owner Profile Snooping (`get`)**:
   - Authenticated as `user_mallory`, attempts `get` on `/users/user_alice`.
   - **Expected**: `PERMISSION_DENIED`.

5. **Payload 5 — Blanket User Directory Scraping (`list`)**:
   - Authenticated as `user_mallory`, attempts `list` on `/users`.
   - **Expected**: `PERMISSION_DENIED`.

6. **Payload 6 — Immortal Field Mutation (`createdAt` / `uid` tampering)**:
   - Authenticated as `user_alice`, attempts to update `/users/user_alice` with a modified `createdAt` timestamp.
   - **Expected**: `PERMISSION_DENIED`.

7. **Payload 7 — Resource / Value Poisoning (Oversized `displayName` > 60 chars)**:
   - Authenticated as `user_alice`, attempts to update `displayName` with a 200-character string.
   - **Expected**: `PERMISSION_DENIED`.

8. **Payload 8 — Orphaned Match Creation (Missing Parent `/users/{userId}` Master Gate)**:
   - Authenticated as `user_orphan` (who has no `/users/user_orphan` profile document), attempts to create `/users/user_orphan/matches/match_1`.
   - **Expected**: `PERMISSION_DENIED`.

9. **Payload 9 — Cross-User Match History Scraping (`list`)**:
   - Authenticated as `user_mallory`, attempts to list `/users/user_alice/matches`.
   - **Expected**: `PERMISSION_DENIED`.

10. **Payload 10 — Historical Match Tampering (`update` on immutable match record)**:
    - Authenticated as `user_alice`, attempts to update `score` on `/users/user_alice/matches/match_1`.
    - **Expected**: `PERMISSION_DENIED`.

11. **Payload 11 — Leaderboard Spoofing (Writing score for another UID or without parent UserProfile)**:
    - Authenticated as `user_mallory`, attempts to overwrite `/leaderboard/user_alice_cube4_master` with `uid: "user_alice"`.
    - **Expected**: `PERMISSION_DENIED`.

12. **Payload 12 — Client Timestamp Forgery on Leaderboard Create**:
    - Authenticated as `user_alice`, attempts to create `/leaderboard/user_alice_cube4_balanced` with a backdated or future `createdAt` timestamp instead of `request.time`.
    - **Expected**: `PERMISSION_DENIED`.
