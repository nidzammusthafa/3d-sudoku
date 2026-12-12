'use client';

import { onAuthStateChanged, User } from 'firebase/auth';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import CommandHubModal from '../components/CommandHubModal';
import FlatSudokuBoard from '../components/FlatSudokuBoard';
import FtueTutorialModal from '../components/FtueTutorialModal';
import HudOverlay from '../components/HudOverlay';
import RadialWheel from '../components/RadialWheel';
import StatusModal from '../components/StatusModal';
import TitleScreen from '../components/TitleScreen';
import {
  applyMatchWinToProfile,
  calculateMatchScore,
  createInitialUserProfile,
  getArchitectRankTier,
  sanitizeDisplayName,
  sanitizeId,
} from '../game/careerEngine';
import {
  applyAnalyticsEventToKpiState,
  clearActiveGameState,
  createInitialKpiState,
  loadActiveGameState,
  loadLocalKpiState,
  LocalKpiAnalyticsState,
  saveActiveGameState,
  saveLocalKpiState,
} from '../game/kpiEngine';
import { soundEngine } from '../game/soundEngine';
import {
  applyAutoCompleteSingleDigit,
  applyCellInput,
  applySmartHint,
  calculateCellPlacementPoints,
  createSeededRng,
  generatePuzzle,
  getMaxDigit,
  getRemainingDigitCounts,
  getSingleRemainingDigitCompletion,
  isPuzzleSolved,
  makeCellId,
  undoMove,
} from '../game/sudokuEngine';
import { THEMES, THEME_ORDER, triggerHaptic } from '../game/themes';
import {
  AnalyticsEventName,
  CameraPreset,
  CellData,
  Difficulty,
  FontScale,
  GameMode,
  GameState,
  GameThemeId,
  HubTab,
  LeaderboardEntryData,
  MatchRecordData,
  MoveRecord,
  RuleMode,
  RunSnapshot,
  SavedGameState,
  SmartHintExplanation,
  UserProfileData,
  ViewMode,
} from '../game/types';
import {
  auth,
  ensureCloudUserProfile,
  resetCloudUserStatistics,
  signInWithGooglePopup,
  signOutFirebaseUser,
  subscribeToGlobalLeaderboard,
  subscribeToUserMatches,
  subscribeToUserProfile,
  syncMatchWinToCloud,
  updateCloudUserProfileIdentity,
} from '../lib/firebase';
import { SudokuSceneManager } from '../three/SudokuScene';

const CAMERA_PRESETS: CameraPreset[] = ['eye', 'top', 'iso'];
const LOCAL_CAREER_STORAGE_KEY = 'kubo_local_career_v1';
const MAX_STANDARD_MISTAKES = 3;

export default function KuboGameApp() {
  // Core Configuration & State Machine (Default: Sudoku 9x9 + Mode Ringan 2D Datar)
  const mode: GameMode = 'classic9';
  const [gameState, setGameState] = useState<GameState>('title');
  const [viewMode, setViewMode] = useState<ViewMode>('light2d');
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [ruleMode, setRuleMode] = useState<RuleMode>('standard');
  const [fontScale, setFontScale] = useState<FontScale>('normal');
  const [themeId, setThemeId] = useState<GameThemeId>('normal');
  const [isDailyChallenge, setIsDailyChallenge] = useState<boolean>(false);
  const [dailyDateKey, setDailyDateKey] = useState<string>('standard');

  // Active Puzzle State (deterministic initial seed so SSR and Client match 100%)
  const [initialPuzzleData] = useState(() =>
    generatePuzzle('classic9', 'medium', createSeededRng(2026))
  );
  const [cells, setCells] = useState<CellData[]>(
    () => initialPuzzleData.cells
  );
  const [selectedCellId, setSelectedCellId] = useState<string | null>(
    () =>
      initialPuzzleData.cells.find((c) => !c.given)?.id ||
      initialPuzzleData.cells[0]?.id ||
      null
  );
  const [highlightedDigit, setHighlightedDigit] = useState<number>(
    () => initialPuzzleData.cells.find((c) => c.value > 0)?.value || 1
  );
  const [notesMode, setNotesMode] = useState<boolean>(false);
  const [fastInputMode, setFastInputMode] = useState<boolean>(false);
  const [fastInputDigit, setFastInputDigit] = useState<number>(0);
  const [hintExplanation, setHintExplanation] =
    useState<SmartHintExplanation | null>(null);
  const [history, setHistory] = useState<MoveRecord[]>([]);

  // Telemetry, 3-Strikes & Dynamic Combo Scoring
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [movesCount, setMovesCount] = useState<number>(0);
  const [hintsUsed, setHintsUsed] = useState<number>(0);
  const [mistakesCount, setMistakesCount] = useState<number>(0);
  const [conflictsTriggered, setConflictsTriggered] = useState<number>(0);
  const [liveScore, setLiveScore] = useState<number>(0);
  const [comboCount, setComboCount] = useState<number>(0);
  const [maxCombo, setMaxCombo] = useState<number>(0);
  const [muted, setMuted] = useState<boolean>(false);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('eye');
  const [positionLocked, setPositionLocked] = useState<boolean>(false);
  const [zoomPercent, setZoomPercent] = useState<number>(100);
  const [dockCollapsed, setDockCollapsed] = useState<boolean>(false);

  // Local Auto-Save, FTUE Tutorial & Local KPI Analytics State
  const [savedGame, setSavedGame] = useState<SavedGameState | null>(null);
  const [tutorialOpen, setTutorialOpen] = useState<boolean>(false);
  const [kpiState, setKpiState] = useState<LocalKpiAnalyticsState>(() =>
    createInitialKpiState()
  );

  // Auth, Career Statistics & Ranking State
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authBusy, setAuthBusy] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfileData>(() =>
    createInitialUserProfile('local_architect', 'Guest Architect', '', 'normal')
  );
  const [matches, setMatches] = useState<MatchRecordData[]>([]);
  const [localLeaderboard, setLocalLeaderboard] = useState<
    LeaderboardEntryData[]
  >([]);
  const [cloudLeaderboard, setCloudLeaderboard] = useState<
    LeaderboardEntryData[]
  >([]);

  // Command Hub Modal (Profile / Target KPI / Stats / Ranking / Achievements)
  const [hubOpen, setHubOpen] = useState<boolean>(false);
  const [hubTab, setHubTab] = useState<HubTab>('profile');

  // Radial Number Wheel State
  const [wheelState, setWheelState] = useState<{
    open: boolean;
    screenX: number;
    screenY: number;
  }>({ open: false, screenX: 0, screenY: 0 });

  // Frozen Run Snapshot on Victory / Failed / Pause
  const [runSnapshot, setRunSnapshot] = useState<RunSnapshot>({
    mode: 'classic9',
    difficulty: 'medium',
    elapsedSeconds: 0,
    movesCount: 0,
    hintsUsed: 0,
    conflictsTriggered: 0,
    mistakesCount: 0,
    score: 0,
    maxCombo: 0,
    isDailyChallenge: false,
    dailyDateKey: 'standard',
  });

  // Helper to record an analytics event to local KPI state
  const logKpiEvent = useCallback(
    (
      name: AnalyticsEventName,
      params: Record<string, string | number | boolean> = {}
    ) => {
      setKpiState((prev) => {
        const next = applyAnalyticsEventToKpiState(prev, name, params);
        saveLocalKpiState(next);
        return next;
      });
    },
    []
  );

  // Stable refs for 3D Canvas & Event Callbacks
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const sceneManagerRef = useRef<SudokuSceneManager | null>(null);
  const handlePlaceDigitRef = useRef<
    (digit: number, explicitCellId?: string) => void
  >(() => {});

  const stateRef = useRef({
    gameState,
    viewMode,
    mode,
    difficulty,
    ruleMode,
    fontScale,
    themeId,
    isDailyChallenge,
    dailyDateKey,
    cells,
    selectedCellId,
    highlightedDigit,
    notesMode,
    fastInputMode,
    fastInputDigit,
    history,
    elapsedSeconds,
    movesCount,
    hintsUsed,
    mistakesCount,
    conflictsTriggered,
    liveScore,
    comboCount,
    maxCombo,
    cameraPreset,
    positionLocked,
    firebaseUser,
    userProfile,
    matches,
    localLeaderboard,
    hubOpen,
    tutorialOpen,
  });

  useEffect(() => {
    stateRef.current = {
      gameState,
      viewMode,
      mode,
      difficulty,
      ruleMode,
      fontScale,
      themeId,
      isDailyChallenge,
      dailyDateKey,
      cells,
      selectedCellId,
      highlightedDigit,
      notesMode,
      fastInputMode,
      fastInputDigit,
      history,
      elapsedSeconds,
      movesCount,
      hintsUsed,
      mistakesCount,
      conflictsTriggered,
      liveScore,
      comboCount,
      maxCombo,
      cameraPreset,
      positionLocked,
      firebaseUser,
      userProfile,
      matches,
      localLeaderboard,
      hubOpen,
      tutorialOpen,
    };
  }, [
    gameState,
    viewMode,
    mode,
    difficulty,
    ruleMode,
    fontScale,
    themeId,
    isDailyChallenge,
    dailyDateKey,
    cells,
    selectedCellId,
    highlightedDigit,
    notesMode,
    fastInputMode,
    fastInputDigit,
    history,
    elapsedSeconds,
    movesCount,
    hintsUsed,
    mistakesCount,
    conflictsTriggered,
    liveScore,
    comboCount,
    maxCombo,
    cameraPreset,
    positionLocked,
    firebaseUser,
    userProfile,
    matches,
    localLeaderboard,
    hubOpen,
    tutorialOpen,
  ]);

  // Mirror gameState to document.body.dataset.state
  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.body.dataset.state = gameState;
    }
  }, [gameState]);

  // Auto-save active game state whenever board or telemetry changes during 'playing'
  useEffect(() => {
    if (gameState !== 'playing') return;
    const toSave: SavedGameState = {
      mode,
      difficulty,
      ruleMode,
      cells,
      selectedCellId,
      elapsedSeconds,
      movesCount,
      hintsUsed,
      mistakesCount,
      conflictsTriggered,
      liveScore,
      comboCount,
      maxCombo,
      isDailyChallenge,
      dailyDateKey,
      savedAtMs: Date.now(),
    };
    saveActiveGameState(toSave);
  }, [
    gameState,
    mode,
    difficulty,
    ruleMode,
    cells,
    selectedCellId,
    elapsedSeconds,
    movesCount,
    hintsUsed,
    mistakesCount,
    conflictsTriggered,
    liveScore,
    comboCount,
    maxCombo,
    isDailyChallenge,
    dailyDateKey,
  ]);

  // Subscribe to Firebase Auth & Global Leaderboard
  useEffect(() => {
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.removeItem(LOCAL_CAREER_STORAGE_KEY);
      } catch {
        // Ignore storage errors
      }
    }

    let unsubProfile: (() => void) | null = null;
    let unsubMatches: (() => void) | null = null;

    const unsubLb = subscribeToGlobalLeaderboard((entries) => {
      setCloudLeaderboard(entries);
    });

    const unsubAuth = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (unsubProfile) {
        unsubProfile();
        unsubProfile = null;
      }
      if (unsubMatches) {
        unsubMatches();
        unsubMatches = null;
      }

      if (user) {
        try {
          const synced = await ensureCloudUserProfile(
            user,
            stateRef.current.themeId
          );
          setUserProfile(synced);
        } catch {
          // Handled by structured Firestore error logger
        }

        unsubProfile = subscribeToUserProfile(user.uid, (prof) => {
          setUserProfile(prof);
        });

        unsubMatches = subscribeToUserMatches(user.uid, (cloudMatches) => {
          setMatches(cloudMatches);
        });
      } else {
        setUserProfile(
          createInitialUserProfile(
            'local_architect',
            'Guest Architect',
            '',
            stateRef.current.themeId
          )
        );
        setMatches([]);
        setLocalLeaderboard([]);
      }
    });

    return () => {
      unsubAuth();
      unsubLb();
      if (unsubProfile) unsubProfile();
      if (unsubMatches) unsubMatches();
    };
  }, []);

  // Hydrate persisted preferences (theme, viewMode, sound mute, saved 9x9 game, daily dates)
  useEffect(() => {
    const initFrame = window.requestAnimationFrame(() => {
      const savedTheme = window.localStorage.getItem(
        'kubo_theme'
      ) as GameThemeId | null;
      if (savedTheme && THEMES[savedTheme]) {
        setThemeId(savedTheme);
        soundEngine.setTheme(savedTheme);
      }

      const savedViewMode = window.localStorage.getItem(
        'kubo_view_mode'
      ) as ViewMode | null;
      if (savedViewMode === 'light2d' || savedViewMode === '3d') {
        setViewMode(savedViewMode);
      }

      setMuted(soundEngine.isMuted());
      setKpiState(loadLocalKpiState());
      const loadedSave = loadActiveGameState();
      if (
        loadedSave &&
        loadedSave.mode === 'classic9' &&
        loadedSave.cells.length === 81
      ) {
        setSavedGame(loadedSave);
      } else {
        setSavedGame(null);
      }

      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') {
        setGameState('playing');
        document.body.dataset.state = 'playing';
      }
    });

    return () => window.cancelAnimationFrame(initFrame);
  }, []);

  // Unified cell selection handler shared by both Mode Ringan (2D) and Mode 3D
  const handleSelectCell = useCallback((cellId: string) => {
    setSelectedCellId(cellId);
    const st = stateRef.current;
    const tappedCell = st.cells.find((c) => c.id === cellId);

    // If Fast Input Mode is active and a digit is locked, immediately place/note it on the tapped editable cell
    if (
      st.gameState === 'playing' &&
      st.fastInputMode &&
      st.fastInputDigit > 0 &&
      tappedCell &&
      !tappedCell.given
    ) {
      handlePlaceDigitRef.current(st.fastInputDigit, cellId);
      return;
    }

    if (tappedCell && tappedCell.value > 0) {
      setHighlightedDigit(tappedCell.value);
    }
    setWheelState((prev) => (prev.open ? { ...prev, open: false } : prev));
    soundEngine.playSelect();
    triggerHaptic(8);
  }, []);

  const handleOpenRadialWheel = useCallback(
    (cellId: string, screenX: number, screenY: number) => {
      setSelectedCellId(cellId);
      const tappedCell = stateRef.current.cells.find((c) => c.id === cellId);
      if (tappedCell && tappedCell.value > 0) {
        setHighlightedDigit(tappedCell.value);
      }
      setWheelState({ open: true, screenX, screenY });
      soundEngine.playSelect();
      triggerHaptic([12, 25, 12]);
    },
    []
  );

  // Lazy-mount Three.js WebGLRenderer ONLY when viewMode === '3d'; zero WebGL overhead in Mode Ringan 2D
  useEffect(() => {
    if (viewMode !== '3d') {
      if (sceneManagerRef.current) {
        sceneManagerRef.current.dispose();
        sceneManagerRef.current = null;
      }
      return;
    }

    const container = canvasMountRef.current;
    if (!container) return;

    const manager = new SudokuSceneManager(container, {
      onSelectCell: handleSelectCell,
      onOpenRadialWheel: handleOpenRadialWheel,
      onZoomChange: (pct: number) => {
        setZoomPercent(pct);
      },
    });

    sceneManagerRef.current = manager;

    const st = stateRef.current;
    if (st.cells.length > 0) {
      manager.setTheme(st.themeId);
      manager.setFontScale(st.fontScale);
      manager.setPositionLocked(st.positionLocked);
      manager.setCameraPreset(st.cameraPreset, true);
      manager.loadPuzzle(
        'classic9',
        st.cells,
        st.selectedCellId,
        st.highlightedDigit
      );
      manager.setTitleShowcase(st.gameState === 'title');
    }

    return () => {
      manager.dispose();
      sceneManagerRef.current = null;
    };
  }, [viewMode, handleSelectCell, handleOpenRadialWheel]);

  // Synchronize puzzle cell updates with 3D scene
  useEffect(() => {
    const manager = sceneManagerRef.current;
    if (!manager || cells.length === 0) return;
    manager.updateTilesVisualState(cells, selectedCellId, highlightedDigit);
  }, [cells, selectedCellId, highlightedDigit]);

  // Game Clock Timer (1Hz during 'playing' when Hub & Tutorial are closed)
  useEffect(() => {
    if (gameState !== 'playing' || hubOpen || tutorialOpen) return;
    const interval = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(interval);
  }, [gameState, hubOpen, tutorialOpen]);

  // Helper: Start or Restart a Sudoku 9x9 Puzzle (Standard or Seeded Daily Challenge)
  const startNewGame = useCallback(
    (
      targetDiff: Difficulty,
      options?: {
        isDaily?: boolean;
        seed?: number;
        dateKey?: string;
        overrideRuleMode?: RuleMode;
      }
    ) => {
      if (
        typeof document !== 'undefined' &&
        document.activeElement instanceof HTMLElement
      ) {
        document.activeElement.blur();
      }

      const activeRule = options?.overrideRuleMode || stateRef.current.ruleMode;
      if (options?.overrideRuleMode) {
        setRuleMode(options.overrideRuleMode);
      }

      const rng =
        typeof options?.seed === 'number'
          ? createSeededRng(options.seed)
          : undefined;
      const puzzle = generatePuzzle('classic9', targetDiff, rng);
      const firstEditable =
        puzzle.cells.find((c) => !c.given)?.id || puzzle.cells[0].id;
      const firstGivenDigit =
        puzzle.cells.find((c) => c.value > 0)?.value || 1;

      setDifficulty(targetDiff);
      setIsDailyChallenge(Boolean(options?.isDaily));
      setDailyDateKey(options?.dateKey || 'standard');
      setCells(puzzle.cells);
      setSelectedCellId(firstEditable);
      setHighlightedDigit(firstGivenDigit);
      setNotesMode(false);
      setFastInputDigit(0);
      setHintExplanation(null);
      setHistory([]);
      setElapsedSeconds(0);
      setMovesCount(0);
      setHintsUsed(0);
      setMistakesCount(0);
      setConflictsTriggered(0);
      setLiveScore(0);
      setComboCount(0);
      setMaxCombo(0);
      setCameraPreset('eye');
      setZoomPercent(100);
      setWheelState({ open: false, screenX: 0, screenY: 0 });
      setHubOpen(false);
      setGameState('playing');
      if (typeof document !== 'undefined') {
        document.body.dataset.state = 'playing';
      }

      logKpiEvent('puzzle_start', {
        difficulty: targetDiff,
        mode: 'classic9',
        ruleMode: activeRule,
        is_daily: Boolean(options?.isDaily),
        generation_ms: puzzle.generationMs || 8,
      });

      if (options?.isDaily) {
        logKpiEvent('daily_challenge_start', {
          date: options.dateKey || 'today',
          difficulty: targetDiff,
        });
      }

      const manager = sceneManagerRef.current;
      if (manager) {
        manager.setCameraPreset('eye', true);
        manager.resetZoom();
        manager.loadPuzzle(
          'classic9',
          puzzle.cells,
          firstEditable,
          firstGivenDigit
        );
        manager.setTitleShowcase(false);
      }
      soundEngine.playSelect();
      triggerHaptic(15);
    },
    [logKpiEvent]
  );

  // Resume an Auto-Saved 9x9 Game from Title Screen
  const handleResumeSavedGame = useCallback(() => {
    const saved = loadActiveGameState();
    if (!saved || saved.mode !== 'classic9' || saved.cells.length !== 81) return;

    const singleInfo = getSingleRemainingDigitCompletion(
      saved.cells,
      'classic9'
    );
    const resumeHighlight =
      singleInfo?.digit ||
      saved.highlightedDigit ||
      saved.cells.find((c) => c.value > 0)?.value ||
      1;

    setDifficulty(saved.difficulty);
    setRuleMode(saved.ruleMode);
    setCells(saved.cells);
    setSelectedCellId(saved.selectedCellId || saved.cells[0].id);
    setHighlightedDigit(resumeHighlight);
    setElapsedSeconds(saved.elapsedSeconds);
    setMovesCount(saved.movesCount);
    setHintsUsed(saved.hintsUsed);
    setMistakesCount(saved.mistakesCount);
    setConflictsTriggered(saved.conflictsTriggered);
    setLiveScore(saved.liveScore);
    setComboCount(saved.comboCount);
    setMaxCombo(saved.maxCombo);
    setIsDailyChallenge(saved.isDailyChallenge);
    setDailyDateKey(saved.dailyDateKey);
    setHintExplanation(null);
    setGameState('playing');
    if (typeof document !== 'undefined') {
      document.body.dataset.state = 'playing';
    }

    const manager = sceneManagerRef.current;
    if (manager) {
      manager.setCameraPreset('eye', true);
      manager.resetZoom();
      manager.loadPuzzle(
        'classic9',
        saved.cells,
        saved.selectedCellId || saved.cells[0].id,
        resumeHighlight
      );
      manager.setTitleShowcase(false);
    }
    soundEngine.playSelect();
  }, []);

  // Record Victory to Cloud Firestore & Local KPI State
  const recordCompletedPuzzle = useCallback(
    (params: {
      mode: GameMode;
      difficulty: Difficulty;
      elapsedSeconds: number;
      movesCount: number;
      hintsUsed: number;
      conflictsCount: number;
      mistakesCount: number;
      liveCellScore: number;
      maxCombo: number;
      isDailyChallenge: boolean;
      dailyDateKey: string;
    }) => {
      const safeElapsed = Math.max(1, params.elapsedSeconds);
      const score = calculateMatchScore({
        mode: params.mode,
        difficulty: params.difficulty,
        elapsedSeconds: safeElapsed,
        hintsUsed: params.hintsUsed,
        conflictsCount: params.mistakesCount,
        isDailyChallenge: params.isDailyChallenge,
        liveCellScore: params.liveCellScore,
      });

      clearActiveGameState();
      setSavedGame(null);

      logKpiEvent('puzzle_complete', {
        difficulty: params.difficulty,
        mode: params.mode,
        time_spent_sec: safeElapsed,
        mistakes_count: params.mistakesCount,
        hints_used: params.hintsUsed,
        score,
        perfect_clear: params.mistakesCount === 0 && params.hintsUsed === 0,
      });

      if (params.isDailyChallenge) {
        logKpiEvent('daily_challenge_complete', {
          date: params.dailyDateKey,
          difficulty: params.difficulty,
          time_spent_sec: safeElapsed,
        });
      }

      const curUser = stateRef.current.firebaseUser;
      if (!curUser) {
        return score;
      }

      const curProfile = stateRef.current.userProfile;
      const uid = sanitizeId(curUser.uid);
      const now = Date.now();
      const matchId = sanitizeId(`m_${now}_${params.mode}`);

      const matchRecord: MatchRecordData = {
        matchId,
        uid,
        mode: params.mode,
        difficulty: params.difficulty,
        elapsedSeconds: safeElapsed,
        hintsUsed: params.hintsUsed,
        conflictsCount: params.mistakesCount,
        score,
        isDailyChallenge: params.isDailyChallenge,
        dailyDateKey: params.dailyDateKey || 'standard',
        createdAtMs: now,
      };

      const nextProfile = applyMatchWinToProfile(curProfile, matchRecord);
      const nextMatches = [matchRecord, ...stateRef.current.matches].slice(
        0,
        40
      );

      const entryId = sanitizeId(`${uid}_${params.mode}_${params.difficulty}`);
      const prevLb = stateRef.current.localLeaderboard;
      const existingEntry = prevLb.find((e) => e.entryId === entryId);
      const rankTier = getArchitectRankTier(nextProfile.totalScore).title;
      const isFlawless =
        params.hintsUsed === 0 && params.mistakesCount === 0;

      const updatedEntry: LeaderboardEntryData = existingEntry
        ? {
            ...existingEntry,
            displayName: nextProfile.displayName,
            photoURL: nextProfile.photoURL,
            bestTimeSeconds: Math.min(
              existingEntry.bestTimeSeconds,
              safeElapsed
            ),
            score: Math.max(existingEntry.score, score),
            hintsUsed:
              score >= existingEntry.score
                ? params.hintsUsed
                : existingEntry.hintsUsed,
            flawless: existingEntry.flawless || isFlawless,
            gamesWonInBucket: existingEntry.gamesWonInBucket + 1,
            rankTier,
            updatedAtMs: now,
          }
        : {
            entryId,
            uid,
            displayName: nextProfile.displayName,
            photoURL: nextProfile.photoURL,
            mode: params.mode,
            difficulty: params.difficulty,
            bestTimeSeconds: safeElapsed,
            score,
            hintsUsed: params.hintsUsed,
            flawless: isFlawless,
            gamesWonInBucket: 1,
            rankTier,
            visibility: 'public',
            source: 'cloud',
            updatedAtMs: now,
          };

      const nextLocalLb = [
        updatedEntry,
        ...prevLb.filter((e) => e.entryId !== entryId),
      ];

      setUserProfile(nextProfile);
      setMatches(nextMatches);
      setLocalLeaderboard(nextLocalLb);

      void syncMatchWinToCloud({
        user: curUser,
        currentProfile: curProfile,
        match: matchRecord,
        preferredTheme: stateRef.current.themeId,
      });

      return score;
    },
    [logKpiEvent]
  );

  // Switch Theme in Real-Time
  const handleSelectTheme = useCallback((newThemeId: GameThemeId) => {
    setThemeId(newThemeId);
    soundEngine.setTheme(newThemeId);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('kubo_theme', newThemeId);
    }
    sceneManagerRef.current?.setTheme(newThemeId);
    soundEngine.playSelect();
    triggerHaptic(10);
  }, []);

  const handleCycleTheme = useCallback(() => {
    const idx = THEME_ORDER.indexOf(stateRef.current.themeId);
    const nextId = THEME_ORDER[(idx + 1) % THEME_ORDER.length];
    handleSelectTheme(nextId);
  }, [handleSelectTheme]);

  // Switch between Mode Ringan (2D Datar + Sound) and Mode 3D
  const handleSelectViewMode = useCallback((nextView: ViewMode) => {
    setViewMode(nextView);
    setZoomPercent(100);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('kubo_view_mode', nextView);
    }
    soundEngine.playSelect();
    triggerHaptic(10);
  }, []);

  const handleToggleViewMode = useCallback(() => {
    const nextView: ViewMode =
      stateRef.current.viewMode === 'light2d' ? '3d' : 'light2d';
    handleSelectViewMode(nextView);
  }, [handleSelectViewMode]);

  // Board Zoom In / Out / Reset Handlers (Works in both Mode Ringan 2D and Mode 3D)
  const handleZoomIn = useCallback(() => {
    if (stateRef.current.viewMode === 'light2d') {
      setZoomPercent((prev) => Math.min(135, prev + 10));
    } else {
      const pct = sceneManagerRef.current?.zoomByStep(0.15);
      if (typeof pct === 'number') setZoomPercent(pct);
    }
    soundEngine.playSelect();
    triggerHaptic(6);
  }, []);

  const handleZoomOut = useCallback(() => {
    if (stateRef.current.viewMode === 'light2d') {
      setZoomPercent((prev) => Math.max(70, prev - 10));
    } else {
      const pct = sceneManagerRef.current?.zoomByStep(-0.15);
      if (typeof pct === 'number') setZoomPercent(pct);
    }
    soundEngine.playSelect();
    triggerHaptic(6);
  }, []);

  const handleResetZoom = useCallback(() => {
    if (stateRef.current.viewMode === 'light2d') {
      setZoomPercent(100);
    } else {
      const pct = sceneManagerRef.current?.resetZoom();
      if (typeof pct === 'number') setZoomPercent(pct);
    }
    soundEngine.playSelect();
    triggerHaptic(10);
  }, []);

  const handleAlignStraightDefault = useCallback(() => {
    if (stateRef.current.viewMode === 'light2d') {
      setZoomPercent(100);
    } else {
      setCameraPreset('eye');
      sceneManagerRef.current?.setCameraPreset('eye', false);
      const pct = sceneManagerRef.current?.resetZoom();
      if (typeof pct === 'number') setZoomPercent(pct);
    }
    soundEngine.playSelect();
    triggerHaptic(10);
  }, []);

  const handleTogglePositionLock = useCallback(() => {
    setPositionLocked((prev) => {
      const next = !prev;
      sceneManagerRef.current?.setPositionLocked(next);
      return next;
    });
    soundEngine.playSelect();
    triggerHaptic(10);
  }, []);

  const handleToggleFontScale = useCallback(() => {
    setFontScale((prev) => {
      const next: FontScale = prev === 'normal' ? 'large' : 'normal';
      sceneManagerRef.current?.setFontScale(next);
      return next;
    });
    soundEngine.playSelect();
    triggerHaptic(8);
  }, []);

  // Open Command Hub Modal
  const handleOpenHub = useCallback((tab: HubTab) => {
    setHubTab(tab);
    setHubOpen(true);
    setWheelState((prev) => (prev.open ? { ...prev, open: false } : prev));
    soundEngine.playSelect();
  }, []);

  // Open FTUE Interactive Tutorial
  const handleOpenTutorial = useCallback(() => {
    setTutorialOpen(true);
    logKpiEvent('tutorial_start', { mode: stateRef.current.mode });
    soundEngine.playSelect();
  }, [logKpiEvent]);

  // Google Sign-In & Sign-Out Handlers
  const handleGoogleSignIn = useCallback(async () => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      const user = await signInWithGooglePopup();
      const synced = await ensureCloudUserProfile(
        user,
        stateRef.current.themeId
      );
      setUserProfile(synced);
      soundEngine.playVictory();
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Gagal login dengan Google.';
      setAuthError(
        msg.includes('popup-closed-by-user')
          ? 'Jendela login Google ditutup sebelum selesai.'
          : msg
      );
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const handleSignOut = useCallback(async () => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      await signOutFirebaseUser();
      setUserProfile(
        createInitialUserProfile(
          'local_architect',
          'Guest Architect',
          '',
          stateRef.current.themeId
        )
      );
      setMatches([]);
      setLocalLeaderboard([]);
      soundEngine.playSelect();
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const handleUpdateDisplayName = useCallback(async (newName: string) => {
    const cleaned = sanitizeDisplayName(
      newName,
      stateRef.current.userProfile.displayName
    );
    const nextProfile: UserProfileData = {
      ...stateRef.current.userProfile,
      displayName: cleaned,
      updatedAtMs: Date.now(),
    };
    const nextLb = stateRef.current.localLeaderboard.map((e) =>
      e.uid === nextProfile.uid ? { ...e, displayName: cleaned } : e
    );
    setUserProfile(nextProfile);
    setLocalLeaderboard(nextLb);

    if (stateRef.current.firebaseUser) {
      await updateCloudUserProfileIdentity({
        uid: stateRef.current.firebaseUser.uid,
        displayName: cleaned,
        photoURL: nextProfile.photoURL,
        preferredTheme: stateRef.current.themeId,
      });
    }
    soundEngine.playSelect();
  }, []);

  const handleResetStatistics = useCallback(async () => {
    const curUser = stateRef.current.firebaseUser;
    if (curUser) {
      const resetProf = await resetCloudUserStatistics({
        user: curUser,
        currentProfile: stateRef.current.userProfile,
        matches: stateRef.current.matches,
        preferredTheme: stateRef.current.themeId,
      });
      setUserProfile(resetProf);
      setMatches([]);
      setLocalLeaderboard([]);
      setCloudLeaderboard((prev) =>
        prev.filter((e) => e.uid !== sanitizeId(curUser.uid))
      );
    } else {
      setUserProfile(
        createInitialUserProfile(
          'local_architect',
          stateRef.current.userProfile.displayName,
          '',
          stateRef.current.themeId
        )
      );
      setMatches([]);
      setLocalLeaderboard([]);
    }
    soundEngine.playClearOrUndo();
  }, []);

  // Place Digit or Toggle Note (supports Fast Input lock, 3-Strikes mistake check, and Combo Scoring)
  const handlePlaceDigit = useCallback(
    (digit: number, explicitCellId?: string) => {
      const {
        cells: curCells,
        selectedCellId: stateSelId,
        notesMode: curNotesMode,
        fastInputMode: curFastMode,
        mode: curMode,
        difficulty: curDiff,
        ruleMode: curRuleMode,
        isDailyChallenge: curIsDaily,
        dailyDateKey: curDailyKey,
        elapsedSeconds: curElapsed,
        movesCount: curMoves,
        hintsUsed: curHints,
        mistakesCount: curMistakes,
        conflictsTriggered: curConflicts,
        liveScore: curLiveScore,
        comboCount: curCombo,
        maxCombo: curMaxCombo,
      } = stateRef.current;

      const curSelId = explicitCellId || stateSelId;

      if (digit > 0) {
        setHighlightedDigit(digit);
        if (curFastMode && !explicitCellId) {
          setFastInputDigit(digit);
        }
      }

      if (!curSelId) return;

      const selectedObj = curCells.find((c) => c.id === curSelId);
      if (selectedObj && selectedObj.given && digit > 0) {
        const matchingCell =
          curCells.find((c) => c.value === digit && c.y === selectedObj.y) ||
          curCells.find((c) => c.value === digit);
        if (matchingCell) {
          setSelectedCellId(matchingCell.id);
        }
        soundEngine.playSelect();
        triggerHaptic(10);
        return;
      }

      const res = applyCellInput(
        curCells,
        curSelId,
        digit,
        curNotesMode,
        curMode
      );
      if (!res.moveRecord) return;

      const updatedSel = res.cells.find((c) => c.id === curSelId);
      if (updatedSel && updatedSel.value > 0) {
        setHighlightedDigit(updatedSel.value);
      }

      setCells(res.cells);
      setHistory((prev) => [...prev, res.moveRecord!]);
      const nextMoves = curMoves + 1;
      setMovesCount(nextMoves);

      if (res.isMistake || res.causedConflict) {
        const nextConf = curConflicts + 1;
        const nextMistakes = curMistakes + 1;
        setConflictsTriggered(nextConf);
        setMistakesCount(nextMistakes);
        setComboCount(0);

        logKpiEvent('mistake_made', {
          difficulty: curDiff,
          cell_id: curSelId,
          mistakes_so_far: nextMistakes,
        });

        const isFatalThirdStrike =
          curRuleMode === 'standard' && nextMistakes >= MAX_STANDARD_MISTAKES;

        sceneManagerRef.current?.pulseTile(curSelId, 'conflict');

        // Check 3-Strikes Game Over in Standard Rule Mode
        if (isFatalThirdStrike) {
          soundEngine.playDefeat();
          triggerHaptic([80, 70, 80, 70, 180]);
          clearActiveGameState();
          setSavedGame(null);
          const filledCells = res.cells.filter(
            (c) => c.value > 0 && !c.conflict
          ).length;
          logKpiEvent('puzzle_fail', {
            difficulty: curDiff,
            reason: '3_mistakes',
            progress_pct: Math.round((filledCells / res.cells.length) * 100),
            time_spent_sec: curElapsed,
          });
          setRunSnapshot({
            mode: curMode,
            difficulty: curDiff,
            elapsedSeconds: curElapsed,
            movesCount: nextMoves,
            hintsUsed: curHints,
            conflictsTriggered: nextConf,
            mistakesCount: nextMistakes,
            score: curLiveScore,
            maxCombo: curMaxCombo,
            isDailyChallenge: curIsDaily,
            dailyDateKey: curDailyKey,
          });
          setGameState('failed');
          if (typeof document !== 'undefined') {
            document.body.dataset.state = 'failed';
          }
        } else {
          soundEngine.playConflict();
          triggerHaptic([35, 50, 45]);
        }
        return;
      }

      let nextLiveScore = curLiveScore;
      let nextCombo = curCombo;
      let nextMaxCombo = curMaxCombo;

      if (digit === 0) {
        soundEngine.playClearOrUndo();
        triggerHaptic(10);
      } else if (res.wasNoteAction) {
        soundEngine.playNote();
        triggerHaptic(8);
      } else {
        if (res.placedCorrectDigit) {
          const scoreStep = calculateCellPlacementPoints(curDiff, curCombo);
          nextLiveScore = curLiveScore + scoreStep.points;
          nextCombo = scoreStep.nextComboCount;
          nextMaxCombo = Math.max(curMaxCombo, nextCombo);
          setLiveScore(nextLiveScore);
          setComboCount(nextCombo);
          setMaxCombo(nextMaxCombo);
        }
        soundEngine.playPlace(digit);
        triggerHaptic(14);
        sceneManagerRef.current?.pulseTile(curSelId, 'place');
      }

      // Check Victory Condition
      if (isPuzzleSolved(res.cells, curMode)) {
        const earnedScore = recordCompletedPuzzle({
          mode: curMode,
          difficulty: curDiff,
          elapsedSeconds: curElapsed,
          movesCount: nextMoves,
          hintsUsed: curHints,
          conflictsCount: curConflicts,
          mistakesCount: curMistakes,
          liveCellScore: nextLiveScore,
          maxCombo: nextMaxCombo,
          isDailyChallenge: curIsDaily,
          dailyDateKey: curDailyKey,
        });

        setRunSnapshot({
          mode: curMode,
          difficulty: curDiff,
          elapsedSeconds: curElapsed,
          movesCount: nextMoves,
          hintsUsed: curHints,
          conflictsTriggered: curConflicts,
          mistakesCount: curMistakes,
          score: earnedScore,
          maxCombo: nextMaxCombo,
          isDailyChallenge: curIsDaily,
          dailyDateKey: curDailyKey,
        });
        setGameState('gameover');
        if (typeof document !== 'undefined') {
          document.body.dataset.state = 'gameover';
        }
        soundEngine.playVictory();
        triggerHaptic([25, 40, 25, 40, 60]);
        sceneManagerRef.current?.pulseTile(curSelId, 'victory');
      }
    },
    [logKpiEvent, recordCompletedPuzzle]
  );

  useEffect(() => {
    handlePlaceDigitRef.current = handlePlaceDigit;
  }, [handlePlaceDigit]);

  // Undo Last Move
  const handleUndo = useCallback(() => {
    const {
      cells: curCells,
      history: curHistory,
      mode: curMode,
      difficulty: curDiff,
    } = stateRef.current;
    if (curHistory.length === 0) return;

    const lastRecord = curHistory[curHistory.length - 1];
    const restored = undoMove(curCells, lastRecord, curMode);
    setCells(restored);
    setHistory((prev) => prev.slice(0, -1));
    setSelectedCellId(lastRecord.cellId);
    const restoredCell = restored.find((c) => c.id === lastRecord.cellId);
    if (restoredCell && restoredCell.value > 0) {
      setHighlightedDigit(restoredCell.value);
    }
    logKpiEvent('undo_used', { difficulty: curDiff });
    soundEngine.playClearOrUndo();
    triggerHaptic(10);
  }, [logKpiEvent]);

  // Smart Hint with Logical Deduction Explanation
  const handleSmartHint = useCallback(() => {
    const {
      cells: curCells,
      selectedCellId: curSelId,
      mode: curMode,
      difficulty: curDiff,
      isDailyChallenge: curIsDaily,
      dailyDateKey: curDailyKey,
      elapsedSeconds: curElapsed,
      movesCount: curMoves,
      hintsUsed: curHints,
      mistakesCount: curMistakes,
      conflictsTriggered: curConflicts,
      liveScore: curLiveScore,
      maxCombo: curMaxCombo,
    } = stateRef.current;

    const res = applySmartHint(curCells, curSelId, curMode);
    if (!res.hintedCellId || !res.moveRecord) return;

    const hintedCell = res.cells.find((c) => c.id === res.hintedCellId);
    if (hintedCell && hintedCell.value > 0) {
      setHighlightedDigit(hintedCell.value);
    }

    setCells(res.cells);
    setSelectedCellId(res.hintedCellId);
    setHintExplanation(res.explanation);
    setHistory((prev) => [...prev, res.moveRecord!]);
    const nextHints = curHints + 1;
    const nextMoves = curMoves + 1;
    setHintsUsed(nextHints);
    setMovesCount(nextMoves);

    const remainingEmpty = res.cells.filter((c) => c.value === 0).length;
    logKpiEvent('hint_used', {
      difficulty: curDiff,
      remaining_empty_cells: remainingEmpty,
      technique: res.explanation?.technique || 'Smart Hint',
    });

    soundEngine.playHint();
    triggerHaptic([15, 30, 20]);
    sceneManagerRef.current?.pulseTile(res.hintedCellId, 'hint');

    if (isPuzzleSolved(res.cells, curMode)) {
      const earnedScore = recordCompletedPuzzle({
        mode: curMode,
        difficulty: curDiff,
        elapsedSeconds: curElapsed,
        movesCount: nextMoves,
        hintsUsed: nextHints,
        conflictsCount: curConflicts,
        mistakesCount: curMistakes,
        liveCellScore: curLiveScore,
        maxCombo: curMaxCombo,
        isDailyChallenge: curIsDaily,
        dailyDateKey: curDailyKey,
      });

      setRunSnapshot({
        mode: curMode,
        difficulty: curDiff,
        elapsedSeconds: curElapsed,
        movesCount: nextMoves,
        hintsUsed: nextHints,
        conflictsTriggered: curConflicts,
        mistakesCount: curMistakes,
        score: earnedScore,
        maxCombo: curMaxCombo,
        isDailyChallenge: curIsDaily,
        dailyDateKey: curDailyKey,
      });
      setGameState('gameover');
      if (typeof document !== 'undefined') {
        document.body.dataset.state = 'gameover';
      }
      soundEngine.playVictory();
      sceneManagerRef.current?.pulseTile(res.hintedCellId, 'victory');
    }
  }, [logKpiEvent, recordCompletedPuzzle]);

  // Auto-Finish when only 1 unique digit remains on the board (e.g. 3 remaining 9s)
  const handleAutoFinishSingleDigit = useCallback(() => {
    const {
      cells: curCells,
      mode: curMode,
      difficulty: curDiff,
      isDailyChallenge: curIsDaily,
      dailyDateKey: curDailyKey,
      elapsedSeconds: curElapsed,
      movesCount: curMoves,
      hintsUsed: curHints,
      mistakesCount: curMistakes,
      conflictsTriggered: curConflicts,
      liveScore: curLiveScore,
      comboCount: curCombo,
      maxCombo: curMaxCombo,
    } = stateRef.current;

    const autoRes = applyAutoCompleteSingleDigit(curCells, curMode);
    if (!autoRes) return;

    let nextLiveScore = curLiveScore;
    let nextCombo = curCombo;
    let nextMaxCombo = curMaxCombo;
    for (let i = 0; i < autoRes.completedInfo.remainingCount; i++) {
      const step = calculateCellPlacementPoints(curDiff, nextCombo);
      nextLiveScore += step.points;
      nextCombo = step.nextComboCount;
      nextMaxCombo = Math.max(nextMaxCombo, nextCombo);
    }

    const nextMoves = curMoves + autoRes.completedInfo.remainingCount;
    const lastFilledId =
      autoRes.completedInfo.cellIds[autoRes.completedInfo.cellIds.length - 1];

    setCells(autoRes.cells);
    setSelectedCellId(lastFilledId);
    setHighlightedDigit(autoRes.completedInfo.digit);
    setHintExplanation(null);
    setMovesCount(nextMoves);
    setLiveScore(nextLiveScore);
    setComboCount(nextCombo);
    setMaxCombo(nextMaxCombo);
    setWheelState({ open: false, screenX: 0, screenY: 0 });

    const earnedScore = recordCompletedPuzzle({
      mode: curMode,
      difficulty: curDiff,
      elapsedSeconds: curElapsed,
      movesCount: nextMoves,
      hintsUsed: curHints,
      conflictsCount: curConflicts,
      mistakesCount: curMistakes,
      liveCellScore: nextLiveScore,
      maxCombo: nextMaxCombo,
      isDailyChallenge: curIsDaily,
      dailyDateKey: curDailyKey,
    });

    setRunSnapshot({
      mode: curMode,
      difficulty: curDiff,
      elapsedSeconds: curElapsed,
      movesCount: nextMoves,
      hintsUsed: curHints,
      conflictsTriggered: curConflicts,
      mistakesCount: curMistakes,
      score: earnedScore,
      maxCombo: nextMaxCombo,
      isDailyChallenge: curIsDaily,
      dailyDateKey: curDailyKey,
    });
    setGameState('gameover');
    if (typeof document !== 'undefined') {
      document.body.dataset.state = 'gameover';
    }
    soundEngine.playVictory();
    triggerHaptic([25, 40, 25, 40, 60]);
    for (const cid of autoRes.completedInfo.cellIds) {
      sceneManagerRef.current?.pulseTile(cid, 'victory');
    }
  }, [recordCompletedPuzzle]);

  // Pause Game
  const handlePause = useCallback(() => {
    const {
      mode: curMode,
      difficulty: curDiff,
      isDailyChallenge: curIsDaily,
      dailyDateKey: curDailyKey,
      elapsedSeconds: curElapsed,
      movesCount: curMoves,
      hintsUsed: curHints,
      mistakesCount: curMistakes,
      conflictsTriggered: curConflicts,
      liveScore: curLiveScore,
      maxCombo: curMaxCombo,
    } = stateRef.current;

    setRunSnapshot({
      mode: curMode,
      difficulty: curDiff,
      elapsedSeconds: curElapsed,
      movesCount: curMoves,
      hintsUsed: curHints,
      conflictsTriggered: curConflicts,
      mistakesCount: curMistakes,
      score: curLiveScore,
      maxCombo: curMaxCombo,
      isDailyChallenge: curIsDaily,
      dailyDateKey: curDailyKey,
    });
    setWheelState({ open: false, screenX: 0, screenY: 0 });
    setGameState('paused');
    if (typeof document !== 'undefined') {
      document.body.dataset.state = 'paused';
    }
    soundEngine.playSelect();
  }, []);

  const handleOpenWheelFromDock = useCallback(() => {
    const selId = stateRef.current.selectedCellId;
    if (!selId) return;

    let coords = sceneManagerRef.current?.getTileScreenCoords(selId) || null;
    if (!coords && typeof document !== 'undefined') {
      const btn = document.querySelector<HTMLElement>(
        `[data-cell-id="${selId}"]`
      );
      if (btn) {
        const rect = btn.getBoundingClientRect();
        coords = {
          x: rect.left + rect.width / 2,
          y: rect.top + rect.height / 2,
        };
      }
    }
    if (!coords) {
      coords = {
        x: typeof window !== 'undefined' ? window.innerWidth / 2 : 200,
        y: typeof window !== 'undefined' ? window.innerHeight * 0.42 : 320,
      };
    }
    setWheelState({ open: true, screenX: coords.x, screenY: coords.y });
    soundEngine.playSelect();
  }, []);

  // Full Desktop Keyboard Navigation & Shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }

      const st = stateRef.current;
      if (st.tutorialOpen) return;

      if (e.key.toLowerCase() === 'l') {
        e.preventDefault();
        setHubOpen((prev) => !prev);
        soundEngine.playSelect();
        return;
      }

      if (st.hubOpen && e.key === 'Escape') {
        e.preventDefault();
        setHubOpen(false);
        return;
      }

      if (st.hubOpen) return;

      if (
        e.key === '+' ||
        e.key === '=' ||
        e.key === ']' ||
        e.code === 'NumpadAdd'
      ) {
        e.preventDefault();
        handleZoomIn();
        return;
      }
      if (
        e.key === '-' ||
        e.key === '_' ||
        e.key === '[' ||
        e.code === 'NumpadSubtract'
      ) {
        e.preventDefault();
        handleZoomOut();
        return;
      }
      if (
        e.key.toLowerCase() === 'f' ||
        ((e.ctrlKey || e.metaKey) && e.key === '0')
      ) {
        e.preventDefault();
        handleAlignStraightDefault();
        return;
      }

      if (e.key.toLowerCase() === 'k') {
        e.preventDefault();
        handleTogglePositionLock();
        return;
      }

      if (
        st.gameState === 'title' ||
        st.gameState === 'gameover' ||
        st.gameState === 'failed'
      ) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          startNewGame(st.difficulty);
        }
        return;
      }

      if (e.key === 'Escape' || e.key.toLowerCase() === 'p') {
        e.preventDefault();
        if (st.gameState === 'playing') {
          handlePause();
        } else if (st.gameState === 'paused') {
          setGameState('playing');
          document.body.dataset.state = 'playing';
        }
        return;
      }

      if (st.gameState !== 'playing') return;

      if (e.key.toLowerCase() === 'm') {
        e.preventDefault();
        const isNowMuted = soundEngine.toggleMute();
        setMuted(isNowMuted);
        return;
      }

      if (e.key.toLowerCase() === 'n') {
        e.preventDefault();
        setNotesMode((prev) => !prev);
        soundEngine.playSelect();
        return;
      }

      if (e.key.toLowerCase() === 'z') {
        e.preventDefault();
        handleUndo();
        return;
      }

      if (e.key.toLowerCase() === 'h') {
        e.preventDefault();
        handleSmartHint();
        return;
      }

      if (e.key === 'Enter') {
        if (getSingleRemainingDigitCompletion(st.cells, st.mode)) {
          e.preventDefault();
          handleAutoFinishSingleDigit();
          return;
        }
      }

      const maxD = getMaxDigit(st.mode);
      if (/^[1-9]$/.test(e.key)) {
        const d = Number(e.key);
        if (d >= 1 && d <= maxD) {
          e.preventDefault();
          handlePlaceDigit(d);
        }
        return;
      }

      if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') {
        e.preventDefault();
        handlePlaceDigit(0);
        return;
      }

      const currentCell =
        st.cells.find((c) => c.id === st.selectedCellId) || st.cells[0];
      if (!currentCell) return;

      const gridMax = 9;
      let nx = currentCell.x;
      const ny = currentCell.y;
      let nz = currentCell.z;
      let moved = false;

      if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') {
        nx = (nx + 1) % gridMax;
        moved = true;
      } else if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') {
        nx = (nx - 1 + gridMax) % gridMax;
        moved = true;
      } else if (e.key === 'ArrowDown' || e.key.toLowerCase() === 's') {
        nz = (nz + 1) % gridMax;
        moved = true;
      } else if (e.key === 'ArrowUp' || e.key.toLowerCase() === 'w') {
        nz = (nz - 1 + gridMax) % gridMax;
        moved = true;
      }

      if (moved) {
        e.preventDefault();
        const nextId = makeCellId(nx, ny, nz);
        setSelectedCellId(nextId);
        const nextCell = st.cells.find((c) => c.id === nextId);
        if (nextCell && nextCell.value > 0) {
          setHighlightedDigit(nextCell.value);
        }
        soundEngine.playSelect();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    handleAlignStraightDefault,
    handleAutoFinishSingleDigit,
    handlePause,
    handlePlaceDigit,
    handleResetZoom,
    handleSmartHint,
    handleTogglePositionLock,
    handleUndo,
    handleZoomIn,
    handleZoomOut,
    startNewGame,
  ]);

  const activeTheme = THEMES[themeId];
  const maxDigit = getMaxDigit(mode);
  const selectedCell = cells.find((c) => c.id === selectedCellId) || null;
  const remainingCounts = getRemainingDigitCounts(cells, maxDigit);
  const singleRemainingDigit =
    gameState === 'playing'
      ? getSingleRemainingDigitCompletion(cells, mode)
      : null;

  const canvasTopInset = gameState === 'title' ? '0px' : '50px';
  const canvasBottomInset =
    gameState === 'title'
      ? '0px'
      : dockCollapsed
      ? '42px'
      : '188px';

  return (
    <main
      className="relative w-screen h-dvh overflow-hidden select-none"
      style={{ backgroundColor: activeTheme.ui.shellBg }}
      data-view-mode={viewMode}
    >
      {/* Active Playfield: Mode Ringan (2D Datar + Sound) by default, or Lazy-Mounted 3D Canvas */}
      {viewMode === '3d' ? (
        <div
          ref={canvasMountRef}
          className="absolute left-0 right-0 z-0 overflow-hidden"
          style={{
            top: canvasTopInset,
            bottom: canvasBottomInset,
          }}
          aria-label="KUBO 3D Interactive Sudoku Viewport"
        />
      ) : (
        <div
          className="absolute left-0 right-0 z-0 overflow-hidden flex items-center justify-center"
          style={{
            top: canvasTopInset,
            bottom: canvasBottomInset,
          }}
        >
          {gameState === 'title' ? (
            <div className="hidden lg:flex w-full max-w-6xl mx-auto justify-end pr-6 opacity-45 pointer-events-none">
              <div className="w-[460px] h-[460px]">
                <FlatSudokuBoard
                  cells={cells}
                  selectedCellId={null}
                  highlightedDigit={0}
                  fontScale={fontScale}
                  zoomPercent={100}
                  dockCollapsed={true}
                  theme={activeTheme}
                  interactive={false}
                  onSelectCell={() => {}}
                />
              </div>
            </div>
          ) : (
            <FlatSudokuBoard
              cells={cells}
              selectedCellId={selectedCellId}
              highlightedDigit={highlightedDigit}
              fontScale={fontScale}
              zoomPercent={zoomPercent}
              dockCollapsed={dockCollapsed}
              theme={activeTheme}
              interactive={gameState === 'playing'}
              onSelectCell={handleSelectCell}
              onOpenRadialWheel={handleOpenRadialWheel}
            />
          )}
        </div>
      )}

      {/* 1. TITLE SCREEN OVERLAY */}
      {gameState === 'title' && (
        <TitleScreen
          viewMode={viewMode}
          difficulty={difficulty}
          ruleMode={ruleMode}
          themeId={themeId}
          theme={activeTheme}
          isAuthenticated={Boolean(firebaseUser)}
          profile={userProfile}
          savedGame={savedGame}
          onSelectViewMode={handleSelectViewMode}
          onSelectDifficulty={(newDiff) => {
            setDifficulty(newDiff);
            soundEngine.playSelect();
          }}
          onToggleRuleMode={() => {
            setRuleMode((prev) => (prev === 'standard' ? 'zen' : 'standard'));
            soundEngine.playSelect();
          }}
          onSelectTheme={handleSelectTheme}
          onStartGame={() => startNewGame(difficulty)}
          onResumeSavedGame={handleResumeSavedGame}
          onOpenTutorial={handleOpenTutorial}
          onStartDailyChallenge={(dDiff, seed, dateKey) =>
            startNewGame(dDiff, {
              isDaily: true,
              seed,
              dateKey,
            })
          }
          onOpenHub={handleOpenHub}
        />
      )}

      {/* 2. PLAYING HUD OVERLAY */}
      {gameState !== 'title' && (
        <HudOverlay
          viewMode={viewMode}
          difficulty={difficulty}
          ruleMode={ruleMode}
          fontScale={fontScale}
          theme={activeTheme}
          cells={cells}
          selectedCell={selectedCell}
          highlightedDigit={highlightedDigit}
          elapsedSeconds={elapsedSeconds}
          mistakesCount={mistakesCount}
          maxMistakes={MAX_STANDARD_MISTAKES}
          liveScore={liveScore}
          comboCount={comboCount}
          notesMode={notesMode}
          fastInputMode={fastInputMode}
          fastInputDigit={fastInputDigit}
          hintExplanation={hintExplanation}
          canUndo={history.length > 0}
          muted={muted}
          cameraPreset={cameraPreset}
          positionLocked={positionLocked}
          zoomPercent={zoomPercent}
          dockCollapsed={dockCollapsed}
          remainingCounts={remainingCounts}
          singleRemainingDigit={singleRemainingDigit}
          isDailyChallenge={isDailyChallenge}
          isAuthenticated={Boolean(firebaseUser)}
          onToggleViewMode={handleToggleViewMode}
          onPlaceDigit={(digit) => handlePlaceDigit(digit)}
          onAutoFinishSingleDigit={handleAutoFinishSingleDigit}
          onHighlightDigit={(digit) => {
            setHighlightedDigit(digit);
            soundEngine.playSelect();
          }}
          onToggleNotesMode={() => {
            setNotesMode((prev) => {
              const next = !prev;
              logKpiEvent('notes_toggled', { is_on: next });
              return next;
            });
            soundEngine.playSelect();
            triggerHaptic(8);
          }}
          onToggleFastInputMode={() => {
            setFastInputMode((prev) => {
              const next = !prev;
              if (next && fastInputDigit === 0) {
                setFastInputDigit(highlightedDigit || 1);
              }
              return next;
            });
            soundEngine.playSelect();
            triggerHaptic(8);
          }}
          onToggleRuleMode={() => {
            setRuleMode((prev) => (prev === 'standard' ? 'zen' : 'standard'));
            soundEngine.playSelect();
          }}
          onToggleFontScale={handleToggleFontScale}
          onDismissHintExplanation={() => setHintExplanation(null)}
          onUndo={handleUndo}
          onSmartHint={handleSmartHint}
          onOpenWheelFromDock={handleOpenWheelFromDock}
          onCycleTheme={handleCycleTheme}
          onCycleCamera={() => {
            const idx = CAMERA_PRESETS.indexOf(cameraPreset);
            const nextPreset =
              CAMERA_PRESETS[(idx + 1) % CAMERA_PRESETS.length];
            setCameraPreset(nextPreset);
            sceneManagerRef.current?.setCameraPreset(nextPreset, false);
            soundEngine.playSelect();
          }}
          onTogglePositionLock={handleTogglePositionLock}
          onAlignStraightDefault={handleAlignStraightDefault}
          onZoomIn={handleZoomIn}
          onZoomOut={handleZoomOut}
          onResetZoom={handleResetZoom}
          onToggleMute={() => {
            const nowMuted = soundEngine.toggleMute();
            setMuted(nowMuted);
          }}
          onPause={handlePause}
          onOpenHub={handleOpenHub}
          onToggleDockCollapsed={() => {
            setDockCollapsed((prev) => {
              const next = !prev;
              sceneManagerRef.current?.setDockCollapsed(next);
              return next;
            });
            soundEngine.playSelect();
          }}
        />
      )}

      {/* 3. PROJECTED RADIAL NUMBER WHEEL */}
      <RadialWheel
        open={wheelState.open && gameState === 'playing' && !hubOpen}
        screenX={wheelState.screenX}
        screenY={wheelState.screenY}
        maxDigit={maxDigit}
        currentValue={selectedCell?.value || 0}
        currentNotes={selectedCell?.notes || []}
        notesMode={notesMode}
        theme={activeTheme}
        onSelectDigit={(d) => handlePlaceDigit(d)}
        onToggleNotesMode={() => {
          setNotesMode((prev) => !prev);
          soundEngine.playSelect();
        }}
        onClose={() => setWheelState((prev) => ({ ...prev, open: false }))}
      />

      {/* 4. PAUSE, 3-STRIKE FAILED & VICTORY STATUS MODAL */}
      <StatusModal
        gameState={gameState}
        viewMode={viewMode}
        ruleMode={ruleMode}
        themeId={themeId}
        theme={activeTheme}
        snapshot={runSnapshot}
        profile={userProfile}
        isAuthenticated={Boolean(firebaseUser)}
        onSelectTheme={handleSelectTheme}
        onToggleViewMode={handleToggleViewMode}
        onResume={() => {
          setGameState('playing');
          document.body.dataset.state = 'playing';
          soundEngine.playSelect();
        }}
        onRestart={() => startNewGame(difficulty)}
        onSwitchToZenAndRestart={() =>
          startNewGame(difficulty, { overrideRuleMode: 'zen' })
        }
        onReturnToTitle={() => {
          const loadedSave = loadActiveGameState();
          setSavedGame(
            loadedSave &&
              loadedSave.mode === 'classic9' &&
              loadedSave.cells.length === 81
              ? loadedSave
              : null
          );
          setGameState('title');
          document.body.dataset.state = 'title';
          sceneManagerRef.current?.setTitleShowcase(true);
          soundEngine.playSelect();
        }}
        onOpenHub={handleOpenHub}
        onSubmitRating={(stars) => {
          logKpiEvent('rating_submitted', {
            stars,
            difficulty,
            mode: 'classic9',
          });
          soundEngine.playVictory();
        }}
      />

      {/* 5. HUB MODAL: LOGIN, PROFILE, MONTHLY DAILY CALENDAR, STATS, GLOBAL RANKING, ACHIEVEMENTS */}
      <CommandHubModal
        open={hubOpen}
        activeTab={hubTab}
        theme={activeTheme}
        isAuthenticated={Boolean(firebaseUser)}
        userEmail={firebaseUser?.email || null}
        authBusy={authBusy}
        authError={authError}
        profile={userProfile}
        matches={matches}
        cloudLeaderboard={cloudLeaderboard}
        localLeaderboard={localLeaderboard}
        completedDailyDates={kpiState.dailyCompletedDates}
        onClose={() => setHubOpen(false)}
        onChangeTab={(tab) => {
          setHubTab(tab);
          soundEngine.playSelect();
        }}
        onSignInGoogle={handleGoogleSignIn}
        onSignOut={handleSignOut}
        onUpdateDisplayName={handleUpdateDisplayName}
        onResetStatistics={handleResetStatistics}
        onStartDailyChallenge={(dDiff, seed, dateKey) =>
          startNewGame(dDiff, {
            isDaily: true,
            seed,
            dateKey,
          })
        }
      />

      {/* 6. INTERACTIVE FTUE TUTORIAL MODAL (< 90 SECONDS) */}
      <FtueTutorialModal
        open={tutorialOpen}
        theme={activeTheme}
        onStepComplete={(stepNum) => {
          logKpiEvent('tutorial_step_complete', { step: stepNum });
          soundEngine.playPlace(stepNum);
        }}
        onComplete={() => {
          logKpiEvent('tutorial_complete', { duration_target: '<90s' });
          setTutorialOpen(false);
          soundEngine.playVictory();
        }}
        onSkip={() => {
          logKpiEvent('tutorial_skip', {});
          setTutorialOpen(false);
          soundEngine.playSelect();
        }}
      />
    </main>
  );
}
