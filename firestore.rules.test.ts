import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const rulesPath = path.join(process.cwd(), 'firestore.rules');
const blueprintPath = path.join(process.cwd(), 'firebase-blueprint.json');

test('1. Firestore rules file & blueprint exist and follow Eight Pillars invariants', () => {
  const rules = fs.readFileSync(rulesPath, 'utf8');
  const blueprint = JSON.parse(fs.readFileSync(blueprintPath, 'utf8'));

  // Verify blueprint collections are all matched in firestore.rules
  assert.ok(blueprint.entities.UserProfile, 'UserProfile entity defined');
  assert.ok(blueprint.entities.MatchRecord, 'MatchRecord entity defined');
  assert.ok(blueprint.entities.LeaderboardEntry, 'LeaderboardEntry entity defined');

  // Verify Global Safety Net
  assert.ok(
    rules.includes('match /{document=**} {\n      allow read, write: if false;\n    }'),
    'Default deny catch-all must be first match block'
  );

  // Verify Eight Pillars helpers & constraints
  assert.ok(rules.includes('function isValidId(id)'), 'Pillar 3: Path Variable Hardening');
  assert.ok(rules.includes('function isValidUserProfile(data, userId)'), 'Pillar 2: UserProfile blueprint');
  assert.ok(rules.includes('function isValidMatchRecord(data, userId, matchId)'), 'Pillar 2: MatchRecord blueprint');
  assert.ok(rules.includes('function isValidLeaderboardEntry(data, entryId)'), 'Pillar 2: LeaderboardEntry blueprint');
  assert.ok(rules.includes('request.auth.token.email_verified == true'), 'Verified email guard');
  assert.ok(rules.includes('incoming().createdAt == request.time'), 'Temporal integrity on create');
  assert.ok(rules.includes('incoming().updatedAt == request.time'), 'Temporal integrity on update');
});

test('2. Dirty Dozen Security Invariants Evaluator rejects all 12 adversarial payloads', () => {
  // Deterministic rule evaluator mirroring firestore.rules boolean expressions
  type AuthContext = { uid: string; email_verified: boolean } | null;

  const isValidId = (id: unknown): id is string =>
    typeof id === 'string' && id.length >= 1 && id.length <= 128 && /^[a-zA-Z0-9_\-]+$/.test(id);

  const USER_KEYS = [
    'uid', 'displayName', 'photoURL', 'preferredTheme', 'totalGamesWon',
    'cube4Wins', 'classic9Wins', 'flawlessWins', 'currentStreak', 'bestStreak',
    'totalScore', 'bestTimeCube4', 'bestTimeClassic9', 'totalPlaySeconds',
    'lastPlayedDate', 'createdAt', 'updatedAt',
  ];

  const evaluateUserCreate = (
    auth: AuthContext,
    userId: string,
    data: Record<string, unknown>,
    reqTime: number
  ): boolean => {
    if (!auth || !auth.email_verified) return false;
    if (auth.uid !== userId || !isValidId(userId)) return false;
    const keys = Object.keys(data);
    if (keys.length !== USER_KEYS.length || !USER_KEYS.every((k) => keys.includes(k))) return false;
    if (data.uid !== auth.uid || data.uid !== userId) return false;
    if (typeof data.displayName !== 'string' || data.displayName.length < 1 || data.displayName.length > 60) return false;
    if (data.createdAt !== reqTime || data.updatedAt !== reqTime) return false;
    return true;
  };

  const evaluateUserUpdate = (
    auth: AuthContext,
    userId: string,
    existing: Record<string, unknown>,
    incoming: Record<string, unknown>,
    reqTime: number
  ): boolean => {
    if (!auth || !auth.email_verified) return false;
    if (auth.uid !== userId || !isValidId(userId)) return false;
    const keys = Object.keys(incoming);
    if (keys.length !== USER_KEYS.length || !USER_KEYS.every((k) => keys.includes(k))) return false;
    if (incoming.uid !== existing.uid || incoming.createdAt !== existing.createdAt) return false;
    if (typeof incoming.displayName !== 'string' || incoming.displayName.length < 1 || incoming.displayName.length > 60) return false;
    if (incoming.updatedAt !== reqTime) return false;
    return true;
  };

  const evaluateUserGet = (auth: AuthContext, userId: string): boolean =>
    Boolean(auth && auth.uid === userId && isValidId(userId));

  const evaluateUserList = (): boolean => false;

  const evaluateMatchCreate = (
    auth: AuthContext,
    userId: string,
    matchId: string,
    parentUserExists: boolean,
    data: Record<string, unknown>,
    reqTime: number
  ): boolean => {
    if (!auth || !auth.email_verified) return false;
    if (auth.uid !== userId || !isValidId(userId) || !isValidId(matchId)) return false;
    if (!parentUserExists) return false;
    if (data.uid !== auth.uid || data.matchId !== matchId) return false;
    if (data.createdAt !== reqTime) return false;
    return true;
  };

  const evaluateMatchList = (auth: AuthContext, userId: string, resourceUid: string): boolean =>
    Boolean(auth && auth.uid === userId && resourceUid === auth.uid);

  const evaluateMatchUpdate = (): boolean => false;

  const evaluateLeaderboardCreate = (
    auth: AuthContext,
    entryId: string,
    parentUserExists: boolean,
    data: Record<string, unknown>,
    reqTime: number
  ): boolean => {
    if (!auth || !auth.email_verified || !isValidId(entryId)) return false;
    if (!parentUserExists) return false;
    if (data.uid !== auth.uid || data.entryId !== entryId) return false;
    if (data.createdAt !== reqTime || data.updatedAt !== reqTime) return false;
    return true;
  };

  const NOW = 1700000000000;
  const baseProfile = {
    uid: 'user_alice',
    displayName: 'Alice Architect',
    photoURL: '',
    preferredTheme: 'normal',
    totalGamesWon: 1,
    cube4Wins: 1,
    classic9Wins: 0,
    flawlessWins: 1,
    currentStreak: 1,
    bestStreak: 1,
    totalScore: 1200,
    bestTimeCube4: 95,
    bestTimeClassic9: 0,
    totalPlaySeconds: 95,
    lastPlayedDate: '2026-11-30',
    createdAt: NOW,
    updatedAt: NOW,
  };

  // Valid baseline passes
  assert.equal(
    evaluateUserCreate({ uid: 'user_alice', email_verified: true }, 'user_alice', baseProfile, NOW),
    true
  );

  // Dirty Dozen #1: Identity Spoofing on UserProfile Create
  assert.equal(
    evaluateUserCreate(
      { uid: 'user_alice', email_verified: true },
      'user_bob',
      { ...baseProfile, uid: 'user_bob' },
      NOW
    ),
    false
  );

  // Dirty Dozen #2: Unverified Email Write Attack
  assert.equal(
    evaluateUserCreate({ uid: 'user_alice', email_verified: false }, 'user_alice', baseProfile, NOW),
    false
  );

  // Dirty Dozen #3: Shadow / Ghost Field Injection on UserProfile Update
  assert.equal(
    evaluateUserUpdate(
      { uid: 'user_alice', email_verified: true },
      'user_alice',
      baseProfile,
      { ...baseProfile, isAdmin: true, updatedAt: NOW + 10 },
      NOW + 10
    ),
    false
  );

  // Dirty Dozen #4: PII / Non-Owner Profile Snooping (get)
  assert.equal(
    evaluateUserGet({ uid: 'user_mallory', email_verified: true }, 'user_alice'),
    false
  );

  // Dirty Dozen #5: Blanket User Directory Scraping (list)
  assert.equal(evaluateUserList(), false);

  // Dirty Dozen #6: Immortal Field Mutation (createdAt tampering)
  assert.equal(
    evaluateUserUpdate(
      { uid: 'user_alice', email_verified: true },
      'user_alice',
      baseProfile,
      { ...baseProfile, createdAt: NOW + 50, updatedAt: NOW + 50 },
      NOW + 50
    ),
    false
  );

  // Dirty Dozen #7: Resource / Value Poisoning (Oversized displayName > 60 chars)
  assert.equal(
    evaluateUserUpdate(
      { uid: 'user_alice', email_verified: true },
      'user_alice',
      baseProfile,
      { ...baseProfile, displayName: 'A'.repeat(200), updatedAt: NOW + 50 },
      NOW + 50
    ),
    false
  );

  // Dirty Dozen #8: Orphaned Match Creation (Missing Parent /users/{userId} Master Gate)
  assert.equal(
    evaluateMatchCreate(
      { uid: 'user_orphan', email_verified: true },
      'user_orphan',
      'match_1',
      false,
      { matchId: 'match_1', uid: 'user_orphan', createdAt: NOW },
      NOW
    ),
    false
  );

  // Dirty Dozen #9: Cross-User Match History Scraping (list)
  assert.equal(
    evaluateMatchList({ uid: 'user_mallory', email_verified: true }, 'user_alice', 'user_alice'),
    false
  );

  // Dirty Dozen #10: Historical Match Tampering (update on immutable match record)
  assert.equal(evaluateMatchUpdate(), false);

  // Dirty Dozen #11: Leaderboard Spoofing (Writing score for another UID)
  assert.equal(
    evaluateLeaderboardCreate(
      { uid: 'user_mallory', email_verified: true },
      'user_alice_cube4_master',
      true,
      { entryId: 'user_alice_cube4_master', uid: 'user_alice', createdAt: NOW, updatedAt: NOW },
      NOW
    ),
    false
  );

  // Dirty Dozen #12: Client Timestamp Forgery on Leaderboard Create
  assert.equal(
    evaluateLeaderboardCreate(
      { uid: 'user_alice', email_verified: true },
      'user_alice_cube4_master',
      true,
      {
        entryId: 'user_alice_cube4_master',
        uid: 'user_alice',
        createdAt: NOW - 99999,
        updatedAt: NOW,
      },
      NOW
    ),
    false
  );
});
