'use client';

import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import {
  applyMatchWinToProfile,
  getArchitectRankTier,
  sanitizeDisplayName,
  sanitizeId,
  sanitizePhotoURL,
  toCloudDifficulty,
} from '../game/careerEngine';
import {
  Difficulty,
  GameMode,
  GameThemeId,
  LeaderboardEntryData,
  MatchRecordData,
  UserProfileData,
} from '../game/types';

// Initialize Firebase App & Services
const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

// ============================================================================
// Mandatory Connection Validation (references/error-handling-and-sdk.md)
// ============================================================================
let connectionTested = false;
export async function testConnection(): Promise<void> {
  if (connectionTested || typeof window === 'undefined') return;
  connectionTested = true;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes('the client is offline')
    ) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

if (typeof window !== 'undefined') {
  void testConnection();
}

// ============================================================================
// Structured Firestore Error Handler (references/error-handling-and-sdk.md)
// ============================================================================
export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

function toMillis(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'number') return val;
  return Date.now();
}

// ============================================================================
// Authentication Actions (Google Popup Auth)
// ============================================================================
export async function signInWithGooglePopup(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutFirebaseUser(): Promise<void> {
  await signOut(auth);
}

// ============================================================================
// User Profile Sync & Update (/users/{userId})
// ============================================================================
export async function ensureCloudUserProfile(
  user: User,
  preferredTheme: GameThemeId,
  localFallback?: UserProfileData
): Promise<UserProfileData> {
  const uid = sanitizeId(user.uid);
  const userPath = `users/${uid}`;
  const userRef = doc(db, 'users', uid);

  let snap;
  try {
    snap = await getDoc(userRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  if (snap.exists()) {
    const data = snap.data();
    return {
      uid: String(data.uid || uid),
      displayName: sanitizeDisplayName(
        String(data.displayName || user.displayName || 'KUBO Architect')
      ),
      photoURL: sanitizePhotoURL(String(data.photoURL ?? user.photoURL ?? '')),
      preferredTheme: (data.preferredTheme as GameThemeId) || preferredTheme,
      totalGamesWon: Number(data.totalGamesWon || 0),
      cube4Wins: Number(data.cube4Wins || 0),
      classic9Wins: Number(data.classic9Wins || 0),
      flawlessWins: Number(data.flawlessWins || 0),
      currentStreak: Number(data.currentStreak || 0),
      bestStreak: Number(data.bestStreak || 0),
      totalScore: Number(data.totalScore || 0),
      bestTimeCube4: Number(data.bestTimeCube4 || 0),
      bestTimeClassic9: Number(data.bestTimeClassic9 || 0),
      totalPlaySeconds: Number(data.totalPlaySeconds || 0),
      lastPlayedDate: String(data.lastPlayedDate || '').slice(0, 16),
      createdAtMs: toMillis(data.createdAt),
      updatedAtMs: toMillis(data.updatedAt),
    };
  }

  // Create initial clean cloud profile for this authenticated user (zero guest stats)
  const displayName = sanitizeDisplayName(
    user.displayName || 'KUBO Architect'
  );
  const photoURL = sanitizePhotoURL(user.photoURL || '');
  const payload = {
    uid,
    displayName,
    photoURL,
    preferredTheme,
    totalGamesWon: 0,
    cube4Wins: 0,
    classic9Wins: 0,
    flawlessWins: 0,
    currentStreak: 0,
    bestStreak: 0,
    totalScore: 0,
    bestTimeCube4: 0,
    bestTimeClassic9: 0,
    totalPlaySeconds: 0,
    lastPlayedDate: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(userRef, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, userPath);
  }

  const now = Date.now();
  return {
    ...payload,
    createdAtMs: now,
    updatedAtMs: now,
  };
}

export async function updateCloudUserProfileIdentity(params: {
  uid: string;
  displayName: string;
  photoURL: string;
  preferredTheme: GameThemeId;
}): Promise<void> {
  const uid = sanitizeId(params.uid);
  const userPath = `users/${uid}`;
  const userRef = doc(db, 'users', uid);

  try {
    await updateDoc(userRef, {
      displayName: sanitizeDisplayName(params.displayName),
      photoURL: sanitizePhotoURL(params.photoURL),
      preferredTheme: params.preferredTheme,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }
}

export async function resetCloudUserStatistics(params: {
  user: User;
  currentProfile: UserProfileData;
  matches: MatchRecordData[];
  preferredTheme: GameThemeId;
}): Promise<UserProfileData> {
  const { user, currentProfile, matches, preferredTheme } = params;
  const uid = sanitizeId(user.uid);
  const userPath = `users/${uid}`;
  const userRef = doc(db, 'users', uid);

  const displayName = sanitizeDisplayName(
    currentProfile.displayName || user.displayName || 'KUBO Architect'
  );
  const photoURL = sanitizePhotoURL(
    currentProfile.photoURL || user.photoURL || ''
  );

  // 1. Delete user's match history records
  for (const m of matches) {
    const mId = sanitizeId(m.matchId);
    const mPath = `users/${uid}/matches/${mId}`;
    try {
      await deleteDoc(doc(db, 'users', uid, 'matches', mId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, mPath);
    }
  }

  // 2. Delete user's leaderboard entries across mode/difficulty buckets
  const modes: GameMode[] = ['cube4', 'classic9'];
  const diffs: Difficulty[] = ['calm', 'balanced', 'master'];
  for (const m of modes) {
    for (const d of diffs) {
      const entryId = sanitizeId(`${uid}_${m}_${d}`);
      const lbPath = `leaderboard/${entryId}`;
      const lbRef = doc(db, 'leaderboard', entryId);
      try {
        const snap = await getDoc(lbRef);
        if (snap.exists()) {
          await deleteDoc(lbRef);
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, lbPath);
      }
    }
  }

  // 3. Reset career statistics counters on /users/{uid} to 0 while keeping the logged-in account
  try {
    await updateDoc(userRef, {
      displayName,
      photoURL,
      preferredTheme,
      totalGamesWon: 0,
      cube4Wins: 0,
      classic9Wins: 0,
      flawlessWins: 0,
      currentStreak: 0,
      bestStreak: 0,
      totalScore: 0,
      bestTimeCube4: 0,
      bestTimeClassic9: 0,
      totalPlaySeconds: 0,
      lastPlayedDate: '',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }

  return {
    ...currentProfile,
    uid,
    displayName,
    photoURL,
    preferredTheme,
    totalGamesWon: 0,
    cube4Wins: 0,
    classic9Wins: 0,
    flawlessWins: 0,
    currentStreak: 0,
    bestStreak: 0,
    totalScore: 0,
    bestTimeCube4: 0,
    bestTimeClassic9: 0,
    totalPlaySeconds: 0,
    lastPlayedDate: '',
    updatedAtMs: Date.now(),
  };
}

// ============================================================================
// Record Completed Match Win to Cloud (/users/{uid}, /matches, /leaderboard)
// ============================================================================
export async function syncMatchWinToCloud(params: {
  user: User;
  currentProfile: UserProfileData;
  match: MatchRecordData;
  preferredTheme: GameThemeId;
}): Promise<UserProfileData> {
  const { user, currentProfile, match, preferredTheme } = params;
  const uid = sanitizeId(user.uid);
  const userPath = `users/${uid}`;
  const userRef = doc(db, 'users', uid);

  // 1. Ensure user document exists first (Master Gate prerequisite)
  await ensureCloudUserProfile(user, preferredTheme, currentProfile);

  // 2. Compute updated profile stats
  const nextProfile = applyMatchWinToProfile(
    {
      ...currentProfile,
      uid,
      displayName: sanitizeDisplayName(
        currentProfile.displayName || user.displayName || 'KUBO Architect'
      ),
      photoURL: sanitizePhotoURL(currentProfile.photoURL || user.photoURL || ''),
      preferredTheme,
    },
    match
  );

  // 3. Update /users/{uid} (Action 1: Career Stats Update)
  try {
    await updateDoc(userRef, {
      displayName: nextProfile.displayName,
      photoURL: nextProfile.photoURL,
      preferredTheme: nextProfile.preferredTheme,
      totalGamesWon: nextProfile.totalGamesWon,
      cube4Wins: nextProfile.cube4Wins,
      classic9Wins: nextProfile.classic9Wins,
      flawlessWins: nextProfile.flawlessWins,
      currentStreak: nextProfile.currentStreak,
      bestStreak: nextProfile.bestStreak,
      totalScore: nextProfile.totalScore,
      bestTimeCube4: nextProfile.bestTimeCube4,
      bestTimeClassic9: nextProfile.bestTimeClassic9,
      totalPlaySeconds: nextProfile.totalPlaySeconds,
      lastPlayedDate: nextProfile.lastPlayedDate.slice(0, 16),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }

  // 4. Create immutable /users/{uid}/matches/{matchId}
  const matchId = sanitizeId(match.matchId, `m_${Date.now()}`);
  const matchPath = `users/${uid}/matches/${matchId}`;
  const matchRef = doc(db, 'users', uid, 'matches', matchId);
  const cloudDifficulty = toCloudDifficulty(match.difficulty);

  try {
    await setDoc(matchRef, {
      matchId,
      uid,
      mode: match.mode,
      difficulty: cloudDifficulty,
      elapsedSeconds: Math.max(1, Math.min(86400, Math.round(match.elapsedSeconds))),
      hintsUsed: Math.max(0, Math.min(100, Math.round(match.hintsUsed))),
      conflictsCount: Math.max(0, Math.min(1000, Math.round(match.conflictsCount))),
      score: Math.max(1, Math.min(100000, Math.round(match.score))),
      isDailyChallenge: Boolean(match.isDailyChallenge),
      dailyDateKey: String(match.dailyDateKey || 'standard').slice(0, 16),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, matchPath);
  }

  // 5. Upsert /leaderboard/{uid}_{mode}_{difficulty}
  const entryId = sanitizeId(`${uid}_${match.mode}_${cloudDifficulty}`);
  const lbPath = `leaderboard/${entryId}`;
  const lbRef = doc(db, 'leaderboard', entryId);
  const rankTier = getArchitectRankTier(nextProfile.totalScore).title.slice(0, 32);
  const isFlawless = match.hintsUsed === 0 && match.conflictsCount === 0;

  let existingLbSnap;
  try {
    existingLbSnap = await getDoc(lbRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, lbPath);
  }

  if (!existingLbSnap.exists()) {
    try {
      await setDoc(lbRef, {
        entryId,
        uid,
        displayName: nextProfile.displayName,
        photoURL: nextProfile.photoURL,
        mode: match.mode,
        difficulty: cloudDifficulty,
        bestTimeSeconds: Math.max(1, Math.min(86400, Math.round(match.elapsedSeconds))),
        score: Math.max(1, Math.min(100000, Math.round(match.score))),
        hintsUsed: Math.max(0, Math.min(100, Math.round(match.hintsUsed))),
        flawless: isFlawless,
        gamesWonInBucket: 1,
        rankTier,
        visibility: 'public',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, lbPath);
    }
  } else {
    const prev = existingLbSnap.data();
    const prevScore = Number(prev.score || 0);
    const prevBestTime = Number(prev.bestTimeSeconds || 86400);
    const isNewBestScore = match.score >= prevScore;

    try {
      await updateDoc(lbRef, {
        displayName: nextProfile.displayName,
        photoURL: nextProfile.photoURL,
        bestTimeSeconds: Math.max(
          1,
          Math.min(86400, Math.min(prevBestTime, Math.round(match.elapsedSeconds)))
        ),
        score: Math.max(1, Math.min(100000, Math.max(prevScore, Math.round(match.score)))),
        hintsUsed: isNewBestScore
          ? Math.max(0, Math.min(100, Math.round(match.hintsUsed)))
          : Number(prev.hintsUsed || 0),
        flawless: Boolean(prev.flawless) || isFlawless,
        gamesWonInBucket: Math.min(1000000, Number(prev.gamesWonInBucket || 1) + 1),
        rankTier,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, lbPath);
    }
  }

  return nextProfile;
}

// ============================================================================
// Real-time Listeners (Only attached when ready, with handleFirestoreError)
// ============================================================================
export function subscribeToUserProfile(
  uid: string,
  onProfile: (profile: UserProfileData) => void
): () => void {
  const cleanUid = sanitizeId(uid);
  const path = `users/${cleanUid}`;
  const userRef = doc(db, 'users', cleanUid);

  return onSnapshot(
    userRef,
    (snap) => {
      if (!snap.exists()) return;
      const data = snap.data();
      onProfile({
        uid: String(data.uid || cleanUid),
        displayName: sanitizeDisplayName(String(data.displayName || 'KUBO Architect')),
        photoURL: sanitizePhotoURL(String(data.photoURL || '')),
        preferredTheme: (data.preferredTheme as GameThemeId) || 'normal',
        totalGamesWon: Number(data.totalGamesWon || 0),
        cube4Wins: Number(data.cube4Wins || 0),
        classic9Wins: Number(data.classic9Wins || 0),
        flawlessWins: Number(data.flawlessWins || 0),
        currentStreak: Number(data.currentStreak || 0),
        bestStreak: Number(data.bestStreak || 0),
        totalScore: Number(data.totalScore || 0),
        bestTimeCube4: Number(data.bestTimeCube4 || 0),
        bestTimeClassic9: Number(data.bestTimeClassic9 || 0),
        totalPlaySeconds: Number(data.totalPlaySeconds || 0),
        lastPlayedDate: String(data.lastPlayedDate || ''),
        createdAtMs: toMillis(data.createdAt),
        updatedAtMs: toMillis(data.updatedAt),
      });
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

export function subscribeToUserMatches(
  uid: string,
  onMatches: (matches: MatchRecordData[]) => void
): () => void {
  const cleanUid = sanitizeId(uid);
  const path = `users/${cleanUid}/matches`;
  // Pillar 8: Query explicitly includes where('uid', '==', cleanUid) to satisfy allow list rule
  const q = query(
    collection(db, 'users', cleanUid, 'matches'),
    where('uid', '==', cleanUid),
    limit(40)
  );

  return onSnapshot(
    q,
    (snap) => {
      const items: MatchRecordData[] = [];
      snap.forEach((docSnap) => {
        const d = docSnap.data();
        items.push({
          matchId: String(d.matchId || docSnap.id),
          uid: String(d.uid || cleanUid),
          mode: (d.mode as GameMode) || 'cube4',
          difficulty: (d.difficulty as Difficulty) || 'balanced',
          elapsedSeconds: Number(d.elapsedSeconds || 1),
          hintsUsed: Number(d.hintsUsed || 0),
          conflictsCount: Number(d.conflictsCount || 0),
          score: Number(d.score || 150),
          isDailyChallenge: Boolean(d.isDailyChallenge),
          dailyDateKey: String(d.dailyDateKey || 'standard'),
          createdAtMs: toMillis(d.createdAt),
        });
      });
      items.sort((a, b) => b.createdAtMs - a.createdAtMs);
      onMatches(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeToGlobalLeaderboard(
  onEntries: (entries: LeaderboardEntryData[]) => void
): () => void {
  const path = 'leaderboard';
  // Pillar 8: Query explicitly filters visibility == 'public' and score >= 1
  const q = query(
    collection(db, 'leaderboard'),
    where('visibility', '==', 'public'),
    where('score', '>=', 1),
    orderBy('score', 'desc'),
    limit(50)
  );

  return onSnapshot(
    q,
    (snap) => {
      const entries: LeaderboardEntryData[] = [];
      snap.forEach((docSnap) => {
        const d = docSnap.data();
        entries.push({
          entryId: String(d.entryId || docSnap.id),
          uid: String(d.uid || ''),
          displayName: sanitizeDisplayName(String(d.displayName || 'Architect')),
          photoURL: sanitizePhotoURL(String(d.photoURL || '')),
          mode: (d.mode as GameMode) || 'cube4',
          difficulty: (d.difficulty as Difficulty) || 'balanced',
          bestTimeSeconds: Number(d.bestTimeSeconds || 1),
          score: Number(d.score || 150),
          hintsUsed: Number(d.hintsUsed || 0),
          flawless: Boolean(d.flawless),
          gamesWonInBucket: Number(d.gamesWonInBucket || 1),
          rankTier: String(d.rankTier || 'Architect'),
          visibility: 'public',
          source: 'cloud',
          updatedAtMs: toMillis(d.updatedAt),
        });
      });
      onEntries(entries);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}
