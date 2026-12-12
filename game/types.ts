export type GameMode = 'cube4' | 'classic9';

export type Difficulty =
  | 'beginner'
  | 'easy'
  | 'medium'
  | 'hard'
  | 'expert'
  | 'master'
  | 'calm'
  | 'balanced';

export type GameThemeId = 'normal' | 'battle' | 'cute';

export type GameState = 'title' | 'playing' | 'paused' | 'gameover' | 'failed';

export type RuleMode = 'standard' | 'zen';

export type FontScale = 'normal' | 'large';

export type ViewMode = 'light2d' | '3d';

export type CameraPreset = 'eye' | 'top' | 'iso';

export type HubTab = 'profile' | 'stats' | 'ranking' | 'achievements';

export interface DifficultySpec {
  id: Difficulty;
  label: string;
  englishLabel: string;
  clueRangeLabel: string;
  minClues9x9: number;
  maxClues9x9: number;
  targetClues9x9: number;
  targetClues4x4: number;
  scoreMultiplier: number;
  targetDurationLabel: string;
  targetSeconds: number;
  mainTechnique: string;
  designPurpose: string;
}

export interface SmartHintExplanation {
  cellId: string;
  digit: number;
  technique: string;
  explanation: string;
}

export interface SingleRemainingDigitInfo {
  digit: number;
  remainingCount: number;
  cellIds: string[];
}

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
  generationMs?: number;
  isSymmetric180?: boolean;
}

export interface RunSnapshot {
  mode: GameMode;
  difficulty: Difficulty;
  ruleMode?: RuleMode;
  elapsedSeconds: number;
  movesCount: number;
  hintsUsed: number;
  conflictsTriggered: number;
  mistakesCount?: number;
  maxMistakes?: number;
  liveScore?: number;
  maxCombo?: number;
  timeBonus?: number;
  perfectClearBonus?: number;
  score?: number;
  isDailyChallenge?: boolean;
  dailyDateKey?: string;
  failedByStrikes?: boolean;
}

export interface SavedGameState {
  version?: number;
  mode: GameMode;
  difficulty: Difficulty;
  ruleMode: RuleMode;
  isDailyChallenge: boolean;
  dailyDateKey: string;
  cells: CellData[];
  selectedCellId: string | null;
  highlightedDigit?: number;
  notesMode?: boolean;
  fastInputMode?: boolean;
  fastInputDigit?: number;
  history?: MoveRecord[];
  elapsedSeconds: number;
  movesCount: number;
  hintsUsed: number;
  conflictsTriggered: number;
  mistakesCount: number;
  liveScore: number;
  comboCount: number;
  maxCombo: number;
  savedAtMs: number;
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

export type AnalyticsEventName =
  | 'tutorial_start'
  | 'tutorial_step_complete'
  | 'tutorial_complete'
  | 'tutorial_skip'
  | 'puzzle_start'
  | 'mistake_made'
  | 'hint_used'
  | 'undo_used'
  | 'notes_toggled'
  | 'puzzle_complete'
  | 'puzzle_fail'
  | 'puzzle_abandon'
  | 'daily_challenge_start'
  | 'daily_challenge_complete'
  | 'daily_challenge_opened'
  | 'daily_challenge_completed'
  | 'streak_updated'
  | 'rating_submitted';

export interface AnalyticsEventRecord {
  id: string;
  name: AnalyticsEventName;
  timestampMs: number;
  params: Record<string, string | number | boolean>;
}
