export type GameMode = 'cube4' | 'classic9';

export type Difficulty = 'calm' | 'balanced' | 'master';

export type GameThemeId = 'normal' | 'battle' | 'cute';

export type GameState = 'title' | 'playing' | 'paused' | 'gameover';

export type CameraPreset = 'iso' | 'top' | 'front';

export type HubTab = 'profile' | 'stats' | 'ranking' | 'achievements';

export interface CellCoord {
  x: number;
  y: number; // 0..3 for cube4, 0 for classic9
  z: number;
}

export interface CellData {
  id: string;
  x: number;
  y: number;
  z: number;
  value: number; // 0 = empty, 1..maxDigit
  solution: number;
  given: boolean;
  notes: number[];
  conflict: boolean;
}

export interface MoveRecord {
  cellId: string;
  prevValue: number;
  newValue: number;
  prevNotes: number[];
  newNotes: number[];
  prunedPeerNotes: Array<{ cellId: string; removedNote: number }>;
}

export interface PuzzleInstance {
  mode: GameMode;
  difficulty: Difficulty;
  maxDigit: number;
  cells: CellData[];
}

export interface RunSnapshot {
  mode: GameMode;
  difficulty: Difficulty;
  elapsedSeconds: number;
  movesCount: number;
  hintsUsed: number;
  conflictsTriggered: number;
  score?: number;
  isDailyChallenge?: boolean;
  dailyDateKey?: string;
}

export interface UserProfileData {
  uid: string;
  displayName: string;
  photoURL: string;
  preferredTheme: GameThemeId;
  totalGamesWon: number;
  cube4Wins: number;
  classic9Wins: number;
  flawlessWins: number;
  currentStreak: number;
  bestStreak: number;
  totalScore: number;
  bestTimeCube4: number;
  bestTimeClassic9: number;
  totalPlaySeconds: number;
  lastPlayedDate: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface MatchRecordData {
  matchId: string;
  uid: string;
  mode: GameMode;
  difficulty: Difficulty;
  elapsedSeconds: number;
  hintsUsed: number;
  conflictsCount: number;
  score: number;
  isDailyChallenge: boolean;
  dailyDateKey: string;
  createdAtMs: number;
}

export interface LeaderboardEntryData {
  entryId: string;
  uid: string;
  displayName: string;
  photoURL: string;
  mode: GameMode;
  difficulty: Difficulty;
  bestTimeSeconds: number;
  score: number;
  hintsUsed: number;
  flawless: boolean;
  gamesWonInBucket: number;
  rankTier: string;
  visibility: 'public';
  source?: 'cloud' | 'local' | 'benchmark';
  updatedAtMs: number;
}

export interface ArchitectRankInfo {
  tierIndex: number;
  title: string;
  shortCode: string;
  minScore: number;
  nextTierScore: number | null;
  progressPercent: number;
}

export interface AchievementBadge {
  id: string;
  title: string;
  description: string;
  category: 'spatial' | 'precision' | 'mastery' | 'consistency';
  unlocked: boolean;
  progressLabel: string;
}
