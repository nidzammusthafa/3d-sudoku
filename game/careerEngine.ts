import {
  AchievementBadge,
  ArchitectRankInfo,
  Difficulty,
  GameMode,
  GameThemeId,
  LeaderboardEntryData,
  MatchRecordData,
  UserProfileData,
} from './types';

/**
 * Blueprint-synchronized sanitization constants (must match firebase-blueprint.json & firestore.rules)
 */
export const BLUEPRINT_LIMITS = {
  UID_MAX: 128,
  DISPLAY_NAME_MIN: 1,
  DISPLAY_NAME_MAX: 60,
  PHOTO_URL_MAX: 500,
  RANK_TIER_MAX: 32,
  DATE_KEY_MAX: 16,
  ID_REGEX: /^[a-zA-Z0-9_\-]+$/,
} as const;

export function sanitizeId(raw: string, fallback = 'guest_user'): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, BLUEPRINT_LIMITS.UID_MAX);
  return cleaned.length >= 1 ? cleaned : fallback;
}

export function sanitizeDisplayName(raw: string | null | undefined, fallback = 'KUBO Architect'): string {
  const trimmed = (raw || '').trim().slice(0, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX);
  return trimmed.length >= BLUEPRINT_LIMITS.DISPLAY_NAME_MIN ? trimmed : fallback;
}

export function sanitizePhotoURL(raw: string | null | undefined): string {
  const trimmed = (raw || '').trim();
  if (trimmed.length > BLUEPRINT_LIMITS.PHOTO_URL_MAX) return '';
  return trimmed;
}

/**
 * Computes deterministic match performance score (150 .. 100000)
 */
export function calculateMatchScore(params: {
  mode: GameMode;
  difficulty: Difficulty;
  elapsedSeconds: number;
  hintsUsed: number;
  conflictsCount: number;
  isDailyChallenge?: boolean;
}): number {
  const {
    mode,
    difficulty,
    elapsedSeconds,
    hintsUsed,
    conflictsCount,
    isDailyChallenge = false,
  } = params;

  const baseScores: Record<GameMode, Record<Difficulty, number>> = {
    cube4: {
      calm: 900,
      balanced: 1450,
      master: 2150,
    },
    classic9: {
      calm: 1250,
      balanced: 1950,
      master: 2850,
    },
  };

  const parSecondsMap: Record<GameMode, Record<Difficulty, number>> = {
    cube4: {
      calm: 240,
      balanced: 360,
      master: 500,
    },
    classic9: {
      calm: 420,
      balanced: 650,
      master: 960,
    },
  };

  const base = baseScores[mode][difficulty];
  const par = parSecondsMap[mode][difficulty];
  const clampedElapsed = Math.max(1, Math.min(86400, Math.round(elapsedSeconds)));

  // Speed bonus up to +850 points when solved faster than par
  const timeRatio = Math.max(0, (par - clampedElapsed) / par);
  const speedBonus = Math.round(timeRatio * 850);

  // Flawless precision bonus
  const isFlawless = hintsUsed === 0 && conflictsCount === 0;
  const flawlessBonus = isFlawless ? 350 : 0;

  // Daily 3D Challenge bonus
  const dailyBonus = isDailyChallenge ? 250 : 0;

  // Penalties
  const hintPenalty = Math.max(0, hintsUsed) * 160;
  const conflictPenalty = Math.max(0, conflictsCount) * 65;

  const rawScore =
    base + speedBonus + flawlessBonus + dailyBonus - hintPenalty - conflictPenalty;

  return Math.max(150, Math.min(100000, Math.round(rawScore)));
}

/**
 * Architectural Rank Tiers based on cumulative career totalScore
 */
const RANK_TIERS: Array<{
  title: string;
  shortCode: string;
  minScore: number;
}> = [
  { title: 'Apprentice Drafter', shortCode: 'TIER I', minScore: 0 },
  { title: 'Spatial Tactician', shortCode: 'TIER II', minScore: 1500 },
  { title: 'Master Sculptor', shortCode: 'TIER III', minScore: 4500 },
  { title: 'Voxel Sovereign', shortCode: 'TIER IV', minScore: 10000 },
  { title: 'Grand Architect', shortCode: 'TIER V', minScore: 22000 },
];

export function getArchitectRankTier(totalScore: number): ArchitectRankInfo {
  const safeScore = Math.max(0, Math.round(totalScore));
  let tierIdx = 0;
  for (let i = 0; i < RANK_TIERS.length; i++) {
    if (safeScore >= RANK_TIERS[i].minScore) {
      tierIdx = i;
    }
  }

  const current = RANK_TIERS[tierIdx];
  const next = tierIdx < RANK_TIERS.length - 1 ? RANK_TIERS[tierIdx + 1] : null;

  let progressPercent = 100;
  if (next) {
    const span = Math.max(1, next.minScore - current.minScore);
    const earnedInTier = Math.max(0, safeScore - current.minScore);
    progressPercent = Math.min(100, Math.round((earnedInTier / span) * 100));
  }

  return {
    tierIndex: tierIdx + 1,
    title: current.title,
    shortCode: current.shortCode,
    minScore: current.minScore,
    nextTierScore: next ? next.minScore : null,
    progressPercent,
  };
}

/**
 * Creates a default zeroed UserProfileData object
 */
export function createInitialUserProfile(
  uid = 'local_architect',
  displayName = 'Guest Architect',
  photoURL = '',
  preferredTheme: GameThemeId = 'normal'
): UserProfileData {
  const now = Date.now();
  return {
    uid: sanitizeId(uid, 'local_architect'),
    displayName: sanitizeDisplayName(displayName, 'Guest Architect'),
    photoURL: sanitizePhotoURL(photoURL),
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
    createdAtMs: now,
    updatedAtMs: now,
  };
}

/**
 * Applies a completed match win to a UserProfileData immutably
 */
export function applyMatchWinToProfile(
  profile: UserProfileData,
  match: MatchRecordData
): UserProfileData {
  const isFlawless = match.hintsUsed === 0 && match.conflictsCount === 0;
  const totalGamesWon = Math.min(1000000, profile.totalGamesWon + 1);
  const cube4Wins =
    match.mode === 'cube4'
      ? Math.min(1000000, profile.cube4Wins + 1)
      : profile.cube4Wins;
  const classic9Wins =
    match.mode === 'classic9'
      ? Math.min(1000000, profile.classic9Wins + 1)
      : profile.classic9Wins;
  const flawlessWins = isFlawless
    ? Math.min(1000000, profile.flawlessWins + 1)
    : profile.flawlessWins;

  const currentStreak = Math.min(100000, profile.currentStreak + 1);
  const bestStreak = Math.min(
    100000,
    Math.max(profile.bestStreak, currentStreak)
  );
  const totalScore = Math.min(100000000, profile.totalScore + match.score);

  let bestTimeCube4 = profile.bestTimeCube4;
  if (match.mode === 'cube4') {
    bestTimeCube4 =
      bestTimeCube4 === 0
        ? match.elapsedSeconds
        : Math.min(bestTimeCube4, match.elapsedSeconds);
  }

  let bestTimeClassic9 = profile.bestTimeClassic9;
  if (match.mode === 'classic9') {
    bestTimeClassic9 =
      bestTimeClassic9 === 0
        ? match.elapsedSeconds
        : Math.min(bestTimeClassic9, match.elapsedSeconds);
  }

  const totalPlaySeconds = Math.min(
    100000000,
    profile.totalPlaySeconds + match.elapsedSeconds
  );

  const dateKey =
    match.dailyDateKey && match.dailyDateKey !== 'standard'
      ? match.dailyDateKey
      : new Date(match.createdAtMs).toISOString().slice(0, 10);

  return {
    ...profile,
    totalGamesWon,
    cube4Wins,
    classic9Wins,
    flawlessWins,
    currentStreak,
    bestStreak,
    totalScore,
    bestTimeCube4,
    bestTimeClassic9,
    totalPlaySeconds,
    lastPlayedDate: dateKey.slice(0, 16),
    updatedAtMs: match.createdAtMs,
  };
}

/**
 * Evaluates 10 architectural achievements against user profile & match history
 */
export function evaluateAchievements(
  profile: UserProfileData,
  matches: MatchRecordData[]
): AchievementBadge[] {
  const hasMasterWin = matches.some((m) => m.difficulty === 'master');
  const hasDailyWin = matches.some((m) => m.isDailyChallenge);
  const fastCube4 =
    profile.bestTimeCube4 > 0 && profile.bestTimeCube4 <= 120;

  return [
    {
      id: 'first_blueprint',
      title: 'First Blueprint',
      description: 'Complete your first 3D Sudoku structure.',
      category: 'spatial',
      unlocked: profile.totalGamesWon >= 1,
      progressLabel: `${Math.min(1, profile.totalGamesWon)} / 1 Win`,
    },
    {
      id: 'pillar_virtuoso',
      title: '4D Pillar Virtuoso',
      description: 'Solve 3 Volumetric Cube 4×4×4 puzzles.',
      category: 'spatial',
      unlocked: profile.cube4Wins >= 3,
      progressLabel: `${Math.min(3, profile.cube4Wins)} / 3 Cube Wins`,
    },
    {
      id: 'monolith_carver',
      title: 'Monolith Carver',
      description: 'Solve 3 Sculpted Monolith 9×9 puzzles.',
      category: 'spatial',
      unlocked: profile.classic9Wins >= 3,
      progressLabel: `${Math.min(3, profile.classic9Wins)} / 3 Monolith Wins`,
    },
    {
      id: 'flawless_precision',
      title: 'Zero-Defect Precision',
      description: 'Complete a puzzle with 0 hints and 0 constraint conflicts.',
      category: 'precision',
      unlocked: profile.flawlessWins >= 1,
      progressLabel: `${Math.min(1, profile.flawlessWins)} / 1 Flawless`,
    },
    {
      id: 'sonic_resonator',
      title: 'Sonic Resonator',
      description: 'Solve a Cube 4×4×4 puzzle in under 2 minutes (120s).',
      category: 'precision',
      unlocked: fastCube4,
      progressLabel:
        profile.bestTimeCube4 > 0
          ? `Best: ${profile.bestTimeCube4}s`
          : 'Target: ≤120s',
    },
    {
      id: 'daily_synod',
      title: 'Daily Synod',
      description: 'Complete an official seeded Daily 3D Challenge.',
      category: 'consistency',
      unlocked: hasDailyWin,
      progressLabel: hasDailyWin ? 'Completed' : '0 / 1 Daily',
    },
    {
      id: 'harmonic_triad',
      title: 'Harmonic Triad',
      description: 'Achieve a streak of 3 consecutive puzzle wins.',
      category: 'consistency',
      unlocked: profile.bestStreak >= 3,
      progressLabel: `${Math.min(3, profile.bestStreak)} / 3 Streak`,
    },
    {
      id: 'master_tactician',
      title: 'Master Tactician',
      description: 'Conquer any 3D board on Master difficulty.',
      category: 'mastery',
      unlocked: hasMasterWin,
      progressLabel: hasMasterWin ? 'Unlocked' : '0 / 1 Master Win',
    },
    {
      id: 'high_rise_monument',
      title: 'High-Rise Monument',
      description: 'Accumulate 5,000+ total Architect Rating points.',
      category: 'mastery',
      unlocked: profile.totalScore >= 5000,
      progressLabel: `${Math.min(5000, profile.totalScore).toLocaleString()} / 5,000 pts`,
    },
    {
      id: 'deca_structor',
      title: 'Deca-Structor',
      description: 'Complete 10 total 3D Sudoku puzzles across any mode.',
      category: 'mastery',
      unlocked: profile.totalGamesWon >= 10,
      progressLabel: `${Math.min(10, profile.totalGamesWon)} / 10 Wins`,
    },
  ];
}

/**
 * Generates deterministic Daily 3D Challenge metadata & numeric seed from a date string YYYY-MM-DD
 */
export function getDailyChallengeInfo(dateStr?: string): {
  dateKey: string;
  seedCube4: number;
  seedClassic9: number;
  recommendedMode: GameMode;
  recommendedDifficulty: Difficulty;
} {
  const dateKey = (dateStr || new Date().toISOString().slice(0, 10)).slice(0, 10);
  let hash = 2166136261;
  for (let i = 0; i < dateKey.length; i++) {
    hash ^= dateKey.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const unsigned = hash >>> 0;
  return {
    dateKey,
    seedCube4: (unsigned ^ 0x4b554234) >>> 0,
    seedClassic9: (unsigned ^ 0x4b554239) >>> 0,
    recommendedMode: unsigned % 2 === 0 ? 'cube4' : 'classic9',
    recommendedDifficulty: 'balanced',
  };
}

/**
 * Baseline Architectural Benchmark Leaderboard Records so the Ranking board is rich even before multiple cloud users populate every filter bucket
 */
export const BENCHMARK_LEADERBOARD: LeaderboardEntryData[] = [
  {
    entryId: 'bench_kenzo_cube4_master',
    uid: 'bench_kenzo',
    displayName: 'Kenzo Tange · Studio',
    photoURL: '',
    mode: 'cube4',
    difficulty: 'master',
    bestTimeSeconds: 94,
    score: 3210,
    hintsUsed: 0,
    flawless: true,
    gamesWonInBucket: 18,
    rankTier: 'Grand Architect',
    visibility: 'public',
    source: 'benchmark',
    updatedAtMs: 1732920000000,
  },
  {
    entryId: 'bench_zaha_classic9_master',
    uid: 'bench_zaha',
    displayName: 'Zaha Voxel · Monolith',
    photoURL: '',
    mode: 'classic9',
    difficulty: 'master',
    bestTimeSeconds: 265,
    score: 3815,
    hintsUsed: 0,
    flawless: true,
    gamesWonInBucket: 24,
    rankTier: 'Grand Architect',
    visibility: 'public',
    source: 'benchmark',
    updatedAtMs: 1732915000000,
  },
  {
    entryId: 'bench_nadia_cube4_balanced',
    uid: 'bench_nadia',
    displayName: 'Nadia Arsitek · ID',
    photoURL: '',
    mode: 'cube4',
    difficulty: 'balanced',
    bestTimeSeconds: 88,
    score: 2442,
    hintsUsed: 0,
    flawless: true,
    gamesWonInBucket: 14,
    rankTier: 'Voxel Sovereign',
    visibility: 'public',
    source: 'benchmark',
    updatedAtMs: 1732910000000,
  },
  {
    entryId: 'bench_bima_classic9_balanced',
    uid: 'bench_bima',
    displayName: 'Cmdr. Bima · Tactical',
    photoURL: '',
    mode: 'classic9',
    difficulty: 'balanced',
    bestTimeSeconds: 240,
    score: 2836,
    hintsUsed: 0,
    flawless: true,
    gamesWonInBucket: 11,
    rankTier: 'Voxel Sovereign',
    visibility: 'public',
    source: 'benchmark',
    updatedAtMs: 1732905000000,
  },
  {
    entryId: 'bench_sora_cube4_calm',
    uid: 'bench_sora',
    displayName: 'Sora Pastel · Chime',
    photoURL: '',
    mode: 'cube4',
    difficulty: 'calm',
    bestTimeSeconds: 62,
    score: 1880,
    hintsUsed: 0,
    flawless: true,
    gamesWonInBucket: 9,
    rankTier: 'Master Sculptor',
    visibility: 'public',
    source: 'benchmark',
    updatedAtMs: 1732900000000,
  },
  {
    entryId: 'bench_reza_classic9_calm',
    uid: 'bench_reza',
    displayName: 'Reza Pratama · JKT',
    photoURL: '',
    mode: 'classic9',
    difficulty: 'calm',
    bestTimeSeconds: 195,
    score: 2055,
    hintsUsed: 0,
    flawless: true,
    gamesWonInBucket: 7,
    rankTier: 'Spatial Tactician',
    visibility: 'public',
    source: 'benchmark',
    updatedAtMs: 1732895000000,
  },
];

/**
 * Merges live Firestore entries, local player records, and benchmark entries,
 * deduplicating by entryId and sorting by score DESC, then bestTimeSeconds ASC
 */
export function mergeLeaderboardEntries(
  cloudEntries: LeaderboardEntryData[],
  localEntries: LeaderboardEntryData[],
  modeFilter: GameMode | 'all' = 'all',
  difficultyFilter: Difficulty | 'all' = 'all'
): LeaderboardEntryData[] {
  const byId = new Map<string, LeaderboardEntryData>();

  for (const b of BENCHMARK_LEADERBOARD) {
    byId.set(b.entryId, { ...b, source: 'benchmark' });
  }

  for (const l of localEntries) {
    byId.set(l.entryId, { ...l, source: 'local' });
  }

  for (const c of cloudEntries) {
    byId.set(c.entryId, { ...c, source: 'cloud' });
  }

  return Array.from(byId.values())
    .filter((entry) => {
      if (modeFilter !== 'all' && entry.mode !== modeFilter) return false;
      if (difficultyFilter !== 'all' && entry.difficulty !== difficultyFilter) {
        return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return a.bestTimeSeconds - b.bestTimeSeconds;
    });
}
