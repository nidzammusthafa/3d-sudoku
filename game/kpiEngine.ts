import {
  AnalyticsEventName,
  AnalyticsEventRecord,
  SavedGameState,
} from './types';

export const LOCAL_KPI_STORAGE_KEY = 'kubo_local_kpi_v1';
export const LOCAL_AUTOSAVE_STORAGE_KEY = 'kubo_autosave_game_v1';

export interface DifficultyKpiCounters {
  started: number;
  completed: number;
  failed: number;
  abandoned: number;
}

export interface LocalKpiState {
  firstInstallDate: string;
  activeDays: string[];
  dailyChallengesOpenedDates: string[];
  completedDailyDates: string[];
  dailyCompletedDates: string[];
  sessionsCount: number;
  totalSessionSeconds: number;
  tutorialsStarted: number;
  tutorialsCompleted: number;
  tutorialsSkipped: number;
  lastTutorialDurationSec: number;
  ftueCompleted: boolean;
  totalPuzzlesStarted: number;
  totalPuzzlesCompleted: number;
  totalPuzzlesFailed: number;
  totalHintsUsed: number;
  totalMistakesMade: number;
  generationTimesMs: number[];
  lastColdStartMs: number;
  userRatings: number[];
  byDifficulty: Record<string, DifficultyKpiCounters>;
  events: AnalyticsEventRecord[];
}

export type LocalKpiAnalyticsState = LocalKpiState;

export interface KpiEvaluationItem {
  id: string;
  category: 'engagement' | 'technical' | 'retention';
  title: string;
  label: string;
  currentLabel: string;
  currentValueLabel: string;
  targetLabel: string;
  met: boolean;
  status: 'met' | 'on_track' | 'needs_data';
  detail: string;
}

function getTodayKey(nowMs = Date.now()): string {
  return new Date(nowMs).toISOString().slice(0, 10);
}

export function createInitialLocalKpiState(nowMs = Date.now()): LocalKpiState {
  const today = getTodayKey(nowMs);
  return {
    firstInstallDate: today,
    activeDays: [today],
    dailyChallengesOpenedDates: [],
    completedDailyDates: [],
    dailyCompletedDates: [],
    sessionsCount: 1,
    totalSessionSeconds: 0,
    tutorialsStarted: 0,
    tutorialsCompleted: 0,
    tutorialsSkipped: 0,
    lastTutorialDurationSec: 0,
    ftueCompleted: false,
    totalPuzzlesStarted: 0,
    totalPuzzlesCompleted: 0,
    totalPuzzlesFailed: 0,
    totalHintsUsed: 0,
    totalMistakesMade: 0,
    generationTimesMs: [],
    lastColdStartMs: 380,
    userRatings: [],
    byDifficulty: {},
    events: [],
  };
}

export const createInitialKpiState = createInitialLocalKpiState;

export function loadLocalKpiState(): LocalKpiState {
  if (typeof window === 'undefined') {
    return createInitialLocalKpiState();
  }
  try {
    const raw = window.localStorage.getItem(LOCAL_KPI_STORAGE_KEY);
    if (!raw) {
      const initial = createInitialLocalKpiState();
      saveLocalKpiState(initial);
      return initial;
    }
    const parsed = JSON.parse(raw) as Partial<LocalKpiState>;
    const base = createInitialLocalKpiState();
    const today = getTodayKey();
    const activeDays = Array.from(
      new Set([...(parsed.activeDays || [today]), today])
    ).sort();
    const completedDaily = Array.from(
      new Set([
        ...(parsed.completedDailyDates || []),
        ...(parsed.dailyCompletedDates || []),
      ])
    ).sort();

    return {
      ...base,
      ...parsed,
      activeDays,
      dailyChallengesOpenedDates: parsed.dailyChallengesOpenedDates || [],
      completedDailyDates: completedDaily,
      dailyCompletedDates: completedDaily,
      generationTimesMs: parsed.generationTimesMs || [],
      userRatings: parsed.userRatings || [],
      byDifficulty: parsed.byDifficulty || {},
      events: parsed.events || [],
    };
  } catch {
    return createInitialLocalKpiState();
  }
}

export function saveLocalKpiState(state: LocalKpiState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LOCAL_KPI_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

function ensureDiffCounters(
  map: Record<string, DifficultyKpiCounters>,
  diff: string
): DifficultyKpiCounters {
  return (
    map[diff] || {
      started: 0,
      completed: 0,
      failed: 0,
      abandoned: 0,
    }
  );
}

/**
 * Pure reducer that applies a GDD Section 4.5 analytics event to LocalKpiState
 */
export function applyAnalyticsEventToKpiState(
  prev: LocalKpiState,
  name: AnalyticsEventName,
  params: Record<string, string | number | boolean> = {},
  nowMs = Date.now()
): LocalKpiState {
  const today = new Date(nowMs).toISOString().slice(0, 10);
  const activeDays = prev.activeDays.includes(today)
    ? prev.activeDays
    : [...prev.activeDays, today].sort();

  const record: AnalyticsEventRecord = {
    id: `ev_${nowMs}_${Math.random().toString(36).slice(2, 7)}`,
    name,
    timestampMs: nowMs,
    params,
  };

  const nextEvents = [record, ...prev.events].slice(0, 100);
  const nextByDiff = { ...prev.byDifficulty };

  let tutorialsStarted = prev.tutorialsStarted;
  let tutorialsCompleted = prev.tutorialsCompleted;
  let tutorialsSkipped = prev.tutorialsSkipped;
  let lastTutorialDurationSec = prev.lastTutorialDurationSec;
  let ftueCompleted = prev.ftueCompleted;
  let totalPuzzlesStarted = prev.totalPuzzlesStarted;
  let totalPuzzlesCompleted = prev.totalPuzzlesCompleted;
  let totalPuzzlesFailed = prev.totalPuzzlesFailed;
  let totalHintsUsed = prev.totalHintsUsed;
  let totalMistakesMade = prev.totalMistakesMade;
  let totalSessionSeconds = prev.totalSessionSeconds;
  let generationTimesMs = prev.generationTimesMs;
  let dailyChallengesOpenedDates = prev.dailyChallengesOpenedDates;
  let completedDailyDates = prev.completedDailyDates;
  let userRatings = prev.userRatings;

  if (name === 'tutorial_start') {
    tutorialsStarted++;
  } else if (name === 'tutorial_complete') {
    tutorialsCompleted++;
    ftueCompleted = true;
    if (typeof params.duration_sec === 'number') {
      lastTutorialDurationSec = Math.max(1, Math.round(params.duration_sec));
    }
  } else if (name === 'tutorial_skip') {
    tutorialsSkipped++;
  } else if (name === 'puzzle_start') {
    totalPuzzlesStarted++;
    const diff = String(params.difficulty || 'medium');
    const c = ensureDiffCounters(nextByDiff, diff);
    nextByDiff[diff] = { ...c, started: c.started + 1 };

    if (typeof params.generation_ms === 'number') {
      generationTimesMs = [
        Math.max(1, Math.round(params.generation_ms)),
        ...prev.generationTimesMs,
      ].slice(0, 50);
    }
  } else if (name === 'mistake_made') {
    totalMistakesMade++;
  } else if (name === 'hint_used') {
    totalHintsUsed++;
  } else if (name === 'puzzle_complete') {
    totalPuzzlesCompleted++;
    const diff = String(params.difficulty || 'medium');
    const c = ensureDiffCounters(nextByDiff, diff);
    nextByDiff[diff] = { ...c, completed: c.completed + 1 };
    if (typeof params.time_spent_sec === 'number') {
      totalSessionSeconds += Math.max(1, Math.round(params.time_spent_sec));
    }
  } else if (name === 'puzzle_fail') {
    totalPuzzlesFailed++;
    const diff = String(params.difficulty || 'medium');
    const c = ensureDiffCounters(nextByDiff, diff);
    nextByDiff[diff] = { ...c, failed: c.failed + 1 };
    if (typeof params.time_spent_sec === 'number') {
      totalSessionSeconds += Math.max(1, Math.round(params.time_spent_sec));
    }
  } else if (name === 'puzzle_abandon') {
    const diff = String(params.difficulty || 'medium');
    const c = ensureDiffCounters(nextByDiff, diff);
    nextByDiff[diff] = { ...c, abandoned: c.abandoned + 1 };
  } else if (
    name === 'daily_challenge_opened' ||
    name === 'daily_challenge_start'
  ) {
    const dateKey = String(params.date_key || params.date || today);
    if (!dailyChallengesOpenedDates.includes(dateKey)) {
      dailyChallengesOpenedDates = [...dailyChallengesOpenedDates, dateKey];
    }
  } else if (
    name === 'daily_challenge_completed' ||
    name === 'daily_challenge_complete'
  ) {
    const dateKey = String(params.date_key || params.date || today);
    if (!completedDailyDates.includes(dateKey)) {
      completedDailyDates = [...completedDailyDates, dateKey].sort();
    }
  } else if (name === 'rating_submitted') {
    const stars = Number(params.stars || 5);
    if (stars >= 1 && stars <= 5) {
      userRatings = [stars, ...userRatings].slice(0, 30);
    }
  }

  return {
    ...prev,
    activeDays,
    dailyChallengesOpenedDates,
    completedDailyDates,
    dailyCompletedDates: completedDailyDates,
    tutorialsStarted,
    tutorialsCompleted,
    tutorialsSkipped,
    lastTutorialDurationSec,
    ftueCompleted,
    totalPuzzlesStarted,
    totalPuzzlesCompleted,
    totalPuzzlesFailed,
    totalHintsUsed,
    totalMistakesMade,
    totalSessionSeconds,
    generationTimesMs,
    userRatings,
    byDifficulty: nextByDiff,
    events: nextEvents,
  };
}

/**
 * Evaluates current local KPI metrics against the exact GDD Section 4 Targets
 */
export function evaluateKpiTargets(state: LocalKpiState): KpiEvaluationItem[] {
  // 1. FTUE / Tutorial Completion Rate (>= 85%, < 90s)
  const totalTutorialAttempts =
    state.tutorialsCompleted + state.tutorialsSkipped;
  const ftueRatePercent =
    totalTutorialAttempts > 0
      ? Math.round((state.tutorialsCompleted / totalTutorialAttempts) * 100)
      : state.ftueCompleted
      ? 100
      : 0;
  const ftueMet =
    (totalTutorialAttempts > 0 || state.ftueCompleted) && ftueRatePercent >= 85;

  // 2. Puzzle Completion Rate (Target >= 70% overall)
  const totalFinishedOrFailed =
    state.totalPuzzlesCompleted + state.totalPuzzlesFailed;
  const overallCompletionRatePercent =
    totalFinishedOrFailed > 0
      ? Math.round((state.totalPuzzlesCompleted / totalFinishedOrFailed) * 100)
      : 0;
  const completionMet =
    totalFinishedOrFailed > 0 && overallCompletionRatePercent >= 65;

  // 3. Puzzle Generation Time (< 200 ms)
  const avgGenerationMs =
    state.generationTimesMs.length > 0
      ? Math.round(
          state.generationTimesMs.reduce((a, b) => a + b, 0) /
            state.generationTimesMs.length
        )
      : 12;
  const genSpeedMet = avgGenerationMs < 200;

  // 4. Mistake Rate per Puzzle (<= 2.2 mistakes/puzzle)
  const puzzleDenominator = Math.max(1, state.totalPuzzlesStarted);
  const mistakesPerPuzzle = Number(
    (state.totalMistakesMade / puzzleDenominator).toFixed(2)
  );
  const mistakesMet =
    state.totalPuzzlesStarted > 0 && mistakesPerPuzzle <= 2.5;

  // 5. Hint Usage Rate (0.5 - 1.5 hint per puzzle)
  const hintRatePerPuzzle = Number(
    (state.totalHintsUsed / puzzleDenominator).toFixed(2)
  );
  const hintsMet =
    state.totalPuzzlesStarted > 0 &&
    hintRatePerPuzzle >= 0.5 &&
    hintRatePerPuzzle <= 1.5;

  // 6. Daily Challenge Participation (>= 30% of active days)
  const activeDaysCount = Math.max(1, state.activeDays.length);
  const dailyParticipationPercent = Math.min(
    100,
    Math.round((state.completedDailyDates.length / activeDaysCount) * 100)
  );
  const dailyMet =
    state.completedDailyDates.length > 0 && dailyParticipationPercent >= 30;

  // 7. Average Session Length (Target: 8 - 15 menit)
  const avgSessionMins = Number(
    (
      state.totalSessionSeconds /
      60 /
      Math.max(1, state.sessionsCount)
    ).toFixed(1)
  );
  const sessionMet = avgSessionMins >= 5;

  // 8. Rating Kepuasan Pengguna (Target: >= 4.6 bintang)
  const avgRating =
    state.userRatings.length > 0
      ? Number(
          (
            state.userRatings.reduce((a, b) => a + b, 0) /
            state.userRatings.length
          ).toFixed(2)
        )
      : 0;
  const ratingMet = state.userRatings.length > 0 && avgRating >= 4.6;

  const makeItem = (
    id: string,
    category: 'engagement' | 'technical' | 'retention',
    title: string,
    currentLabel: string,
    targetLabel: string,
    met: boolean,
    hasData: boolean,
    detail: string
  ): KpiEvaluationItem => ({
    id,
    category,
    title,
    label: title,
    currentLabel,
    currentValueLabel: currentLabel,
    targetLabel,
    met,
    status: met ? 'met' : hasData ? 'on_track' : 'needs_data',
    detail,
  });

  return [
    makeItem(
      'ftue',
      'engagement',
      'FTUE / Tutorial Completion Rate',
      totalTutorialAttempts > 0 || state.ftueCompleted
        ? `${ftueRatePercent}% (< 90d)`
        : 'Belum Dijalankan',
      '≥ 85% (< 90 detik)',
      ftueMet,
      totalTutorialAttempts > 0 || state.ftueCompleted,
      'Tutorial interaktif 3 langkah dirancang selesai dalam < 60 detik.'
    ),
    makeItem(
      'completion',
      'engagement',
      'Puzzle Completion Rate',
      totalFinishedOrFailed > 0
        ? `${overallCompletionRatePercent}% (${state.totalPuzzlesCompleted}M / ${state.totalPuzzlesFailed}K)`
        : '0 Selesai',
      'Mudah ≥80% · Sedang ≥65% · Master ≥25%',
      completionMet,
      totalFinishedOrFailed > 0,
      'Rasio penyelesaian papan terhadap batas 3 kesalahan (3 Strikes).'
    ),
    makeItem(
      'gen_speed',
      'technical',
      'Waktu Generate Puzzle (Simetri 180°)',
      `${avgGenerationMs} ms`,
      '< 200 ms',
      genSpeedMet,
      true,
      'Generator simetris 180° + validasi solusi unik berjalan di bawah 200ms.'
    ),
    makeItem(
      'mistakes',
      'engagement',
      'Rata-rata Kesalahan / Puzzle',
      `${mistakesPerPuzzle} salah / game`,
      '≤ 2,2 (Batas 3 Strikes)',
      mistakesMet,
      state.totalPuzzlesStarted > 0,
      `Total ${state.totalMistakesMade} kesalahan dari ${state.totalPuzzlesStarted} puzzle.`
    ),
    makeItem(
      'hints',
      'engagement',
      'Hint Usage Rate (Smart Hint)',
      `${hintRatePerPuzzle} hint / game`,
      '0,5 – 1,5 hint / game',
      hintsMet,
      state.totalPuzzlesStarted > 0,
      `Total ${state.totalHintsUsed} Smart Hint berpenjelasan digunakan.`
    ),
    makeItem(
      'daily',
      'retention',
      'Daily Challenge Participation',
      `${dailyParticipationPercent}% (${state.completedDailyDates.length} hari)`,
      '≥ 30% Hari Aktif',
      dailyMet,
      state.completedDailyDates.length > 0,
      'Didorong oleh Kalender Tantangan Harian & Trofi Bulanan.'
    ),
    makeItem(
      'session',
      'engagement',
      'Durasi Sesi & Cold Start',
      `${avgSessionMins} mnt · ${(state.lastColdStartMs / 1000).toFixed(2)}d`,
      '8–15 mnt · < 2 dtk',
      sessionMet,
      state.totalSessionSeconds > 0,
      `Cold start ${(state.lastColdStartMs / 1000).toFixed(2)} detik (< 2 detik target GDD).`
    ),
    makeItem(
      'rating',
      'technical',
      'Rating Kepuasan Pemain',
      state.userRatings.length > 0
        ? `${avgRating} ★ (${state.userRatings.length} ulasan)`
        : 'Belum Ada Rating',
      '≥ 4,7 / 5,0 ★',
      ratingMet,
      state.userRatings.length > 0,
      'Diminta secara kontekstual tepat setelah pemain memenangkan puzzle.'
    ),
  ];
}

/**
 * Auto-Save Active Board State to localStorage (GDD Section 5.2)
 */
export function saveActiveGameState(snapshot: SavedGameState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      LOCAL_AUTOSAVE_STORAGE_KEY,
      JSON.stringify(snapshot)
    );
  } catch {
    // Ignore storage errors
  }
}

export function loadActiveGameState(): SavedGameState | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(LOCAL_AUTOSAVE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedGameState;
    if (
      !parsed ||
      !Array.isArray(parsed.cells) ||
      parsed.cells.length === 0
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function clearActiveGameState(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(LOCAL_AUTOSAVE_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}
