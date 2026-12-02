import { getDifficultySpec } from './sudokuEngine';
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
  const cleaned = raw
    .replace(/[^a-zA-Z0-9_\-]/g, '_')
    .slice(0, BLUEPRINT_LIMITS.UID_MAX);
  return cleaned.length >= 1 ? cleaned : fallback;
}

export function sanitizeDisplayName(
  raw: string | null | undefined,
  fallback = 'KUBO Architect'
): string {
  const trimmed = (raw || '')
    .trim()
    .slice(0, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX);
  return trimmed.length >= BLUEPRINT_LIMITS.DISPLAY_NAME_MIN
    ? trimmed
    : fallback;
}

export function sanitizePhotoURL(raw: string | null | undefined): string {
  const trimmed = (raw || '').trim();
  if (trimmed.length > BLUEPRINT_LIMITS.PHOTO_URL_MAX) return '';
  return trimmed;
}

/**
 * Maps all 6 GDD difficulties to the 3 Firestore-rule-validated bucket keys ('calm' | 'balanced' | 'master')
 */
export function toCloudDifficulty(
  diff: Difficulty
): 'calm' | 'balanced' | 'master' {
  switch (diff) {
    case 'beginner':
    case 'easy':
    case 'calm':
      return 'calm';
    case 'medium':
    case 'hard':
    case 'balanced':
      return 'balanced';
    case 'expert':
    case 'master':
      return 'master';
  }
}

/**
 * Computes deterministic match performance score (150 .. 100000) following GDD Section 2.6:
 * - Per-cell & combo points (or base difficulty score)
 * - Time Bonus for finishing under target duration
 * - Daily Challenge Bonus
 * - +20% Perfect Clear Bonus when 0 hints and 0 mistakes/conflicts
 */
export function calculateMatchScore(params: {
  mode: GameMode;
  difficulty: Difficulty;
  elapsedSeconds: number;
  hintsUsed: number;
  conflictsCount: number;
  isDailyChallenge?: boolean;
  liveCellScore?: number;
}): number {
  const {
    mode,
    difficulty,
    elapsedSeconds,
    hintsUsed,
    conflictsCount,
    isDailyChallenge = false,
    liveCellScore = 0,
  } = params;

  const spec = getDifficultySpec(difficulty);
  const modeFactor = mode === 'classic9' ? 1.15 : 1.0;
  const base = Math.max(
    liveCellScore,
    Math.round(1100 * spec.scoreMultiplier * modeFactor)
  );
  const par =
    mode === 'cube4'
      ? Math.round(spec.targetSeconds * 0.65)
      : spec.targetSeconds;
  const clampedElapsed = Math.max(
    1,
    Math.min(86400, Math.round(elapsedSeconds))
  );

  // Speed bonus when solved faster than target duration
  const timeRatio = Math.max(0, (par - clampedElapsed) / Math.max(1, par));
  const speedBonus = Math.round(timeRatio * 650 * spec.scoreMultiplier);

  // Daily Challenge bonus
  const dailyBonus = isDailyChallenge ? 300 : 0;

  // Penalties for hints and mistakes
  const hintPenalty = Math.max(0, hintsUsed) * 160;
  const conflictPenalty = Math.max(0, conflictsCount) * 85;

  const subtotal = Math.max(
    150,
    base + speedBonus + dailyBonus - hintPenalty - conflictPenalty
  );

  // GDD Section 2.6: +20% Perfect Clear bonus (0 mistakes & 0 hints)
  const isFlawless = hintsUsed === 0 && conflictsCount === 0;
  const finalScore = isFlawless ? Math.round(subtotal * 1.2) : subtotal;

  return Math.max(150, Math.min(100000, finalScore));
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
  const hasMasterWin = matches.some(
    (m) => m.difficulty === 'master' || m.difficulty === 'expert'
  );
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
      description: 'Conquer any 3D board on Expert or Master difficulty.',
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
 * GDD Section 3.3: Daily Challenge difficulty varies by day of the week
 * (Monday = Easy/Mudah, ramping up to Sunday = Expert/Ahli)
 */
export function getScheduledDailyDifficulty(dateKey?: string): Difficulty {
  const safeKey = (
    dateKey || new Date().toISOString().slice(0, 10)
  ).slice(0, 10);
  const parts = safeKey.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return 'medium';
  const dateObj = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  const dayOfWeek = dateObj.getUTCDay(); // 0 = Sunday, 1 = Monday .. 6 = Saturday
  switch (dayOfWeek) {
    case 1:
      return 'easy'; // Senin: Mudah
    case 2:
      return 'easy'; // Selasa: Mudah
    case 3:
      return 'medium'; // Rabu: Sedang
    case 4:
      return 'medium'; // Kamis: Sedang
    case 5:
      return 'hard'; // Jumat: Sulit
    case 6:
      return 'hard'; // Sabtu: Sulit
    case 0:
    default:
      return 'expert'; // Minggu: Ahli
  }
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
  const dateKey = (dateStr || new Date().toISOString().slice(0, 10)).slice(
    0,
    10
  );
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
    recommendedMode: 'classic9',
    recommendedDifficulty: getScheduledDailyDifficulty(dateKey),
  };
}

/**
 * Builds Monthly Daily Challenge Calendar & Monthly Trophy status (GDD Section 3.3)
 */
export interface DailyCalendarDay {
  dateKey: string;
  dayNumber: number;
  difficulty: Difficulty;
  scheduledDifficulty: Difficulty;
  completed: boolean;
  isToday: boolean;
}

export function getMonthlyDailyCalendar(
  completedDates: string[],
  referenceDateStr?: string
): {
  yearMonth: string;
  monthLabel: string;
  daysInMonth: number;
  completedInMonth: number;
  completedCount: number;
  trophyTier: 'none' | 'bronze' | 'silver' | 'gold';
  trophyLabel: string;
  days: DailyCalendarDay[];
} {
  const todayKey = (
    referenceDateStr || new Date().toISOString().slice(0, 10)
  ).slice(0, 10);
  const [yearStr, monthStr] = todayKey.split('-');
  const year = Number(yearStr) || 2026;
  const month = Number(monthStr) || 12; // 1..12
  const yearMonth = `${year}-${String(month).padStart(2, '0')}`;
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const completedSet = new Set(completedDates);

  const monthNames = [
    'Januari',
    'Februari',
    'Maret',
    'April',
    'Mei',
    'Juni',
    'Juli',
    'Agustus',
    'September',
    'Oktober',
    'November',
    'Desember',
  ];
  const monthLabel = `${monthNames[(month - 1) % 12]} ${year}`;

  const days: DailyCalendarDay[] = [];
  let completedInMonth = 0;

  for (let d = 1; d <= daysInMonth; d++) {
    const dateKey = `${yearMonth}-${String(d).padStart(2, '0')}`;
    const completed = completedSet.has(dateKey);
    if (completed) completedInMonth++;
    const schedDiff = getScheduledDailyDifficulty(dateKey);
    days.push({
      dateKey,
      dayNumber: d,
      difficulty: schedDiff,
      scheduledDifficulty: schedDiff,
      completed,
      isToday: dateKey === todayKey,
    });
  }

  let trophyTier: 'none' | 'bronze' | 'silver' | 'gold' = 'none';
  let trophyLabel = 'Belum Terbuka (Min. 5 Hari)';
  if (completedInMonth >= daysInMonth) {
    trophyTier = 'gold';
    trophyLabel = 'Trofi Emas Bulanan (100% Selesai)';
  } else if (completedInMonth >= 15) {
    trophyTier = 'silver';
    trophyLabel = 'Trofi Perak Bulanan (15+ Hari)';
  } else if (completedInMonth >= 5) {
    trophyTier = 'bronze';
    trophyLabel = 'Trofi Perunggu Bulanan (5+ Hari)';
  }

  return {
    yearMonth,
    monthLabel,
    daysInMonth,
    completedInMonth,
    completedCount: completedInMonth,
    trophyTier,
    trophyLabel,
    days,
  };
}

/**
 * Benchmark leaderboard is empty — only real logged-in player accounts are displayed
 */
export const BENCHMARK_LEADERBOARD: LeaderboardEntryData[] = [];

/**
 * Merges live Firestore entries from authenticated accounts,
 * deduplicating by entryId and sorting by score DESC, then bestTimeSeconds ASC
 */
export function mergeLeaderboardEntries(
  cloudEntries: LeaderboardEntryData[],
  localEntries: LeaderboardEntryData[],
  modeFilter: GameMode | 'all' = 'all',
  difficultyFilter: Difficulty | 'all' = 'all'
): LeaderboardEntryData[] {
  const byId = new Map<string, LeaderboardEntryData>();

  for (const l of localEntries) {
    if (l.uid && l.uid !== 'local_architect') {
      byId.set(l.entryId, { ...l, source: 'cloud' });
    }
  }

  for (const c of cloudEntries) {
    if (c.uid && c.uid !== 'local_architect') {
      byId.set(c.entryId, { ...c, source: 'cloud' });
    }
  }

  return Array.from(byId.values())
    .filter((entry) => {
      if (modeFilter !== 'all' && entry.mode !== modeFilter) return false;
      if (difficultyFilter !== 'all') {
        const entryBucket = toCloudDifficulty(entry.difficulty);
        const filterBucket = toCloudDifficulty(difficultyFilter);
        if (
          entry.difficulty !== difficultyFilter &&
          entryBucket !== filterBucket
        ) {
          return false;
        }
      }
      return true;
    })
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return a.bestTimeSeconds - b.bestTimeSeconds;
    });
}
