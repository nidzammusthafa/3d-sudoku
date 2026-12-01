'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import HudOverlay from '../components/HudOverlay';
import RadialWheel from '../components/RadialWheel';
import StatusModal from '../components/StatusModal';
import TitleScreen from '../components/TitleScreen';
import { soundEngine } from '../game/soundEngine';
import {
  applyCellInput,
  applySmartHint,
  createSeededRng,
  generatePuzzle,
  getMaxDigit,
  getRemainingDigitCounts,
  isPuzzleSolved,
  makeCellId,
  undoMove,
} from '../game/sudokuEngine';
import { THEMES, THEME_ORDER, triggerHaptic } from '../game/themes';
import {
  CameraPreset,
  CellData,
  Difficulty,
  GameMode,
  GameState,
  GameThemeId,
  MoveRecord,
  RunSnapshot,
} from '../game/types';
import { SudokuSceneManager } from '../three/SudokuScene';

const CAMERA_PRESETS: CameraPreset[] = ['iso', 'top', 'front'];

export default function KuboGameApp() {
  // Core Configuration & State Machine (SSR-deterministic initial values)
  const [gameState, setGameState] = useState<GameState>('title');
  const [mode, setMode] = useState<GameMode>('cube4');
  const [difficulty, setDifficulty] = useState<Difficulty>('balanced');
  const [themeId, setThemeId] = useState<GameThemeId>('normal');

  // Active Puzzle State (deterministic initial seed so SSR and Client match 100%)
  const [initialPuzzleData] = useState(() =>
    generatePuzzle('cube4', 'balanced', createSeededRng(2026))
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
  const [notesMode, setNotesMode] = useState<boolean>(false);
  const [history, setHistory] = useState<MoveRecord[]>([]);

  // Telemetry & View Controls
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [movesCount, setMovesCount] = useState<number>(0);
  const [hintsUsed, setHintsUsed] = useState<number>(0);
  const [conflictsTriggered, setConflictsTriggered] = useState<number>(0);
  const [muted, setMuted] = useState<boolean>(false);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('iso');
  const [zoomPercent, setZoomPercent] = useState<number>(100);
  const [activeLayer, setActiveLayer] = useState<number | null>(null);
  const [layerSpread, setLayerSpread] = useState<number>(0.42);
  const [dockCollapsed, setDockCollapsed] = useState<boolean>(false);

  // Radial Number Wheel State
  const [wheelState, setWheelState] = useState<{
    open: boolean;
    screenX: number;
    screenY: number;
  }>({ open: false, screenX: 0, screenY: 0 });

  // Frozen Run Snapshot on Victory / Pause
  const [runSnapshot, setRunSnapshot] = useState<RunSnapshot>({
    mode: 'cube4',
    difficulty: 'balanced',
    elapsedSeconds: 0,
    movesCount: 0,
    hintsUsed: 0,
    conflictsTriggered: 0,
  });

  // Stable refs for 3D Canvas & Event Callbacks
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const sceneManagerRef = useRef<SudokuSceneManager | null>(null);
  const stateRef = useRef({
    gameState,
    mode,
    difficulty,
    themeId,
    cells,
    selectedCellId,
    notesMode,
    history,
    elapsedSeconds,
    movesCount,
    hintsUsed,
    conflictsTriggered,
  });

  useEffect(() => {
    stateRef.current = {
      gameState,
      mode,
      difficulty,
      themeId,
      cells,
      selectedCellId,
      notesMode,
      history,
      elapsedSeconds,
      movesCount,
      hintsUsed,
      conflictsTriggered,
    };
  }, [
    gameState,
    mode,
    difficulty,
    themeId,
    cells,
    selectedCellId,
    notesMode,
    history,
    elapsedSeconds,
    movesCount,
    hintsUsed,
    conflictsTriggered,
  ]);

  // Mirror gameState to document.body.dataset.state
  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.body.dataset.state = gameState;
    }
  }, [gameState]);

  // Mount Three.js WebGLRenderer once inside stable ref container
  useEffect(() => {
    const container = canvasMountRef.current;
    if (!container) return;

    const manager = new SudokuSceneManager(container, {
      onSelectCell: (cellId: string) => {
        setSelectedCellId(cellId);
        setWheelState((prev) => (prev.open ? { ...prev, open: false } : prev));
        soundEngine.playSelect();
        triggerHaptic(8);
      },
      onOpenRadialWheel: (cellId: string, screenX: number, screenY: number) => {
        setSelectedCellId(cellId);
        setWheelState({ open: true, screenX, screenY });
        soundEngine.playSelect();
        triggerHaptic([12, 25, 12]);
      },
      onZoomChange: (pct: number) => {
        setZoomPercent(pct);
      },
    });

    sceneManagerRef.current = manager;

    // Load initial board into 3D scene
    if (stateRef.current.cells.length > 0) {
      manager.setTheme(stateRef.current.themeId);
      manager.loadPuzzle(
        stateRef.current.mode,
        stateRef.current.cells,
        stateRef.current.selectedCellId
      );
      manager.setTitleShowcase(stateRef.current.gameState === 'title');
    }

    // Defer client-only URL/localStorage hydration check to animation frame callback
    const initFrame = window.requestAnimationFrame(() => {
      const savedTheme = window.localStorage.getItem(
        'kubo_theme'
      ) as GameThemeId | null;
      if (savedTheme && THEMES[savedTheme]) {
        setThemeId(savedTheme);
        soundEngine.setTheme(savedTheme);
        manager.setTheme(savedTheme);
      }
      setMuted(soundEngine.isMuted());

      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') {
        setGameState('playing');
        document.body.dataset.state = 'playing';
        manager.setTitleShowcase(false);
      }
    });

    return () => {
      window.cancelAnimationFrame(initFrame);
      manager.dispose();
      sceneManagerRef.current = null;
    };
  }, []);

  // Synchronize puzzle cell updates with 3D scene
  useEffect(() => {
    const manager = sceneManagerRef.current;
    if (!manager || cells.length === 0) return;
    manager.updateTilesVisualState(cells, selectedCellId);
  }, [cells, selectedCellId]);

  // Game Clock Timer (1Hz during 'playing')
  useEffect(() => {
    if (gameState !== 'playing') return;
    const interval = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(interval);
  }, [gameState]);

  // Helper: Start or Restart a Puzzle
  const startNewGame = useCallback(
    (targetMode: GameMode, targetDiff: Difficulty) => {
      if (
        typeof document !== 'undefined' &&
        document.activeElement instanceof HTMLElement
      ) {
        document.activeElement.blur();
      }

      const puzzle = generatePuzzle(targetMode, targetDiff);
      const firstEditable =
        puzzle.cells.find((c) => !c.given)?.id || puzzle.cells[0].id;

      setMode(targetMode);
      setDifficulty(targetDiff);
      setCells(puzzle.cells);
      setSelectedCellId(firstEditable);
      setNotesMode(false);
      setHistory([]);
      setElapsedSeconds(0);
      setMovesCount(0);
      setHintsUsed(0);
      setConflictsTriggered(0);
      setActiveLayer(null);
      setZoomPercent(100);
      setWheelState({ open: false, screenX: 0, screenY: 0 });
      setGameState('playing');
      if (typeof document !== 'undefined') {
        document.body.dataset.state = 'playing';
      }

      const manager = sceneManagerRef.current;
      if (manager) {
        manager.resetZoom();
        manager.loadPuzzle(targetMode, puzzle.cells, firstEditable);
        manager.setTitleShowcase(false);
      }
      soundEngine.playSelect();
      triggerHaptic(15);
    },
    []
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

  // Board Zoom In / Out / Reset Handlers
  const handleZoomIn = useCallback(() => {
    const pct = sceneManagerRef.current?.zoomByStep(0.15);
    if (typeof pct === 'number') setZoomPercent(pct);
    soundEngine.playSelect();
    triggerHaptic(6);
  }, []);

  const handleZoomOut = useCallback(() => {
    const pct = sceneManagerRef.current?.zoomByStep(-0.15);
    if (typeof pct === 'number') setZoomPercent(pct);
    soundEngine.playSelect();
    triggerHaptic(6);
  }, []);

  const handleResetZoom = useCallback(() => {
    const pct = sceneManagerRef.current?.resetZoom();
    if (typeof pct === 'number') setZoomPercent(pct);
    soundEngine.playSelect();
    triggerHaptic(10);
  }, []);

  // Place Digit or Toggle Note
  const handlePlaceDigit = useCallback((digit: number) => {
    const {
      cells: curCells,
      selectedCellId: curSelId,
      notesMode: curNotesMode,
      mode: curMode,
      difficulty: curDiff,
      elapsedSeconds: curElapsed,
      movesCount: curMoves,
      hintsUsed: curHints,
      conflictsTriggered: curConflicts,
    } = stateRef.current;

    if (!curSelId) return;

    const res = applyCellInput(
      curCells,
      curSelId,
      digit,
      curNotesMode,
      curMode
    );
    if (!res.moveRecord) return;

    setCells(res.cells);
    setHistory((prev) => [...prev, res.moveRecord!]);
    const nextMoves = curMoves + 1;
    setMovesCount(nextMoves);

    if (res.causedConflict) {
      const nextConf = curConflicts + 1;
      setConflictsTriggered(nextConf);
      soundEngine.playConflict();
      triggerHaptic([35, 50, 45]);
      sceneManagerRef.current?.pulseTile(curSelId, 'conflict');
      return;
    }

    if (digit === 0) {
      soundEngine.playClearOrUndo();
      triggerHaptic(10);
    } else if (res.wasNoteAction) {
      soundEngine.playNote();
      triggerHaptic(8);
    } else {
      soundEngine.playPlace(digit);
      triggerHaptic(14);
      sceneManagerRef.current?.pulseTile(curSelId, 'place');
    }

    // Check Victory Condition
    if (isPuzzleSolved(res.cells, curMode)) {
      setRunSnapshot({
        mode: curMode,
        difficulty: curDiff,
        elapsedSeconds: curElapsed,
        movesCount: nextMoves,
        hintsUsed: curHints,
        conflictsTriggered: curConflicts,
      });
      setGameState('gameover');
      if (typeof document !== 'undefined') {
        document.body.dataset.state = 'gameover';
      }
      soundEngine.playVictory();
      triggerHaptic([25, 40, 25, 40, 60]);
      sceneManagerRef.current?.pulseTile(curSelId, 'victory');
    }
  }, []);

  // Undo Last Move
  const handleUndo = useCallback(() => {
    const {
      cells: curCells,
      history: curHistory,
      mode: curMode,
    } = stateRef.current;
    if (curHistory.length === 0) return;

    const lastRecord = curHistory[curHistory.length - 1];
    const restored = undoMove(curCells, lastRecord, curMode);
    setCells(restored);
    setHistory((prev) => prev.slice(0, -1));
    setSelectedCellId(lastRecord.cellId);
    soundEngine.playClearOrUndo();
    triggerHaptic(10);
  }, []);

  // Smart Hint
  const handleSmartHint = useCallback(() => {
    const {
      cells: curCells,
      selectedCellId: curSelId,
      mode: curMode,
      difficulty: curDiff,
      elapsedSeconds: curElapsed,
      movesCount: curMoves,
      hintsUsed: curHints,
      conflictsTriggered: curConflicts,
    } = stateRef.current;

    const res = applySmartHint(curCells, curSelId, curMode);
    if (!res.hintedCellId || !res.moveRecord) return;

    setCells(res.cells);
    setSelectedCellId(res.hintedCellId);
    setHistory((prev) => [...prev, res.moveRecord!]);
    const nextHints = curHints + 1;
    const nextMoves = curMoves + 1;
    setHintsUsed(nextHints);
    setMovesCount(nextMoves);

    soundEngine.playHint();
    triggerHaptic([15, 30, 20]);
    sceneManagerRef.current?.pulseTile(res.hintedCellId, 'hint');

    if (isPuzzleSolved(res.cells, curMode)) {
      setRunSnapshot({
        mode: curMode,
        difficulty: curDiff,
        elapsedSeconds: curElapsed,
        movesCount: nextMoves,
        hintsUsed: nextHints,
        conflictsTriggered: curConflicts,
      });
      setGameState('gameover');
      if (typeof document !== 'undefined') {
        document.body.dataset.state = 'gameover';
      }
      soundEngine.playVictory();
      sceneManagerRef.current?.pulseTile(res.hintedCellId, 'victory');
    }
  }, []);

  // Pause Game
  const handlePause = useCallback(() => {
    const {
      mode: curMode,
      difficulty: curDiff,
      elapsedSeconds: curElapsed,
      movesCount: curMoves,
      hintsUsed: curHints,
      conflictsTriggered: curConflicts,
    } = stateRef.current;

    setRunSnapshot({
      mode: curMode,
      difficulty: curDiff,
      elapsedSeconds: curElapsed,
      movesCount: curMoves,
      hintsUsed: curHints,
      conflictsTriggered: curConflicts,
    });
    setWheelState({ open: false, screenX: 0, screenY: 0 });
    setGameState('paused');
    if (typeof document !== 'undefined') {
      document.body.dataset.state = 'paused';
    }
    soundEngine.playSelect();
  }, []);

  // Open Radial Wheel from Dock for Currently Selected Cell
  const handleOpenWheelFromDock = useCallback(() => {
    const selId = stateRef.current.selectedCellId;
    if (!selId) return;
    const coords = sceneManagerRef.current?.getTileScreenCoords(selId) || {
      x: typeof window !== 'undefined' ? window.innerWidth / 2 : 200,
      y: typeof window !== 'undefined' ? window.innerHeight * 0.42 : 320,
    };
    setWheelState({ open: true, screenX: coords.x, screenY: coords.y });
    soundEngine.playSelect();
  }, []);

  // Full Desktop Keyboard Navigation & Shortcuts (including Board Zoom + / - / F)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const st = stateRef.current;

      // Global Zoom Shortcuts (+ / = / ] for Zoom In, - / _ / [ for Zoom Out, F or Ctrl+0 for Reset Fit)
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
        handleResetZoom();
        return;
      }

      // Title or Gameover: Enter / Space triggers primary Start CTA
      if (st.gameState === 'title') {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          startNewGame(st.mode, st.difficulty);
        }
        return;
      }

      if (st.gameState === 'gameover') {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          startNewGame(st.mode, st.difficulty);
        }
        return;
      }

      // Pause toggle via Escape or P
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

      // Mute [M]
      if (e.key.toLowerCase() === 'm') {
        e.preventDefault();
        const isNowMuted = soundEngine.toggleMute();
        setMuted(isNowMuted);
        return;
      }

      // Notes [N]
      if (e.key.toLowerCase() === 'n') {
        e.preventDefault();
        setNotesMode((prev) => !prev);
        soundEngine.playSelect();
        return;
      }

      // Undo [Z]
      if (e.key.toLowerCase() === 'z') {
        e.preventDefault();
        handleUndo();
        return;
      }

      // Smart Hint [H]
      if (e.key.toLowerCase() === 'h') {
        e.preventDefault();
        handleSmartHint();
        return;
      }

      // Digit Entry 1..9
      const maxD = getMaxDigit(st.mode);
      if (/^[1-9]$/.test(e.key)) {
        const d = Number(e.key);
        if (d >= 1 && d <= maxD) {
          e.preventDefault();
          handlePlaceDigit(d);
        }
        return;
      }

      // Clear / Erase (Backspace, Delete, 0)
      if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') {
        e.preventDefault();
        handlePlaceDigit(0);
        return;
      }

      // Spatial Cell Navigation (Arrow Keys / WASD + Q/E for Vertical 3D Layer)
      const currentCell =
        st.cells.find((c) => c.id === st.selectedCellId) || st.cells[0];
      if (!currentCell) return;

      const gridMax = st.mode === 'cube4' ? 4 : 9;
      let nx = currentCell.x;
      let ny = currentCell.y;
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
      } else if (st.mode === 'cube4' && e.key.toLowerCase() === 'e') {
        ny = (ny + 1) % 4;
        moved = true;
      } else if (st.mode === 'cube4' && e.key.toLowerCase() === 'q') {
        ny = (ny - 1 + 4) % 4;
        moved = true;
      }

      if (moved) {
        e.preventDefault();
        const nextId = makeCellId(nx, ny, nz);
        setSelectedCellId(nextId);
        soundEngine.playSelect();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    handlePause,
    handlePlaceDigit,
    handleResetZoom,
    handleSmartHint,
    handleUndo,
    handleZoomIn,
    handleZoomOut,
    startNewGame,
  ]);

  const activeTheme = THEMES[themeId];
  const maxDigit = getMaxDigit(mode);
  const selectedCell = cells.find((c) => c.id === selectedCellId) || null;
  const remainingCounts = getRemainingDigitCounts(cells, maxDigit);

  return (
    <main
      className="relative w-screen h-dvh overflow-hidden select-none"
      style={{ backgroundColor: activeTheme.ui.shellBg }}
    >
      {/* Isolated Full-Viewport WebGL Container (React updates never re-create canvas) */}
      <div
        ref={canvasMountRef}
        className="absolute inset-0 w-full h-full z-0"
        aria-label="KUBO 3D Interactive Sudoku Viewport"
      />

      {/* 1. TITLE SCREEN OVERLAY */}
      {gameState === 'title' && (
        <TitleScreen
          mode={mode}
          difficulty={difficulty}
          themeId={themeId}
          theme={activeTheme}
          onSelectMode={(newMode) => {
            setMode(newMode);
            const preview = generatePuzzle(newMode, difficulty);
            const firstId =
              preview.cells.find((c) => !c.given)?.id || preview.cells[0].id;
            setCells(preview.cells);
            setSelectedCellId(firstId);
            sceneManagerRef.current?.loadPuzzle(
              newMode,
              preview.cells,
              firstId
            );
            sceneManagerRef.current?.setTitleShowcase(true);
            soundEngine.playSelect();
          }}
          onSelectDifficulty={(newDiff) => {
            setDifficulty(newDiff);
            soundEngine.playSelect();
          }}
          onSelectTheme={handleSelectTheme}
          onStartGame={() => startNewGame(mode, difficulty)}
        />
      )}

      {/* 2. PLAYING HUD OVERLAY */}
      {gameState !== 'title' && (
        <HudOverlay
          mode={mode}
          difficulty={difficulty}
          theme={activeTheme}
          cells={cells}
          selectedCell={selectedCell}
          elapsedSeconds={elapsedSeconds}
          notesMode={notesMode}
          canUndo={history.length > 0}
          muted={muted}
          cameraPreset={cameraPreset}
          zoomPercent={zoomPercent}
          activeLayer={activeLayer}
          layerSpread={layerSpread}
          dockCollapsed={dockCollapsed}
          remainingCounts={remainingCounts}
          onPlaceDigit={handlePlaceDigit}
          onToggleNotesMode={() => {
            setNotesMode((prev) => !prev);
            soundEngine.playSelect();
            triggerHaptic(8);
          }}
          onUndo={handleUndo}
          onSmartHint={handleSmartHint}
          onOpenWheelFromDock={handleOpenWheelFromDock}
          onCycleTheme={handleCycleTheme}
          onCycleCamera={() => {
            const idx = CAMERA_PRESETS.indexOf(cameraPreset);
            const nextPreset = CAMERA_PRESETS[(idx + 1) % CAMERA_PRESETS.length];
            setCameraPreset(nextPreset);
            sceneManagerRef.current?.setCameraPreset(nextPreset, false);
            soundEngine.playSelect();
          }}
          onZoomIn={handleZoomIn}
          onZoomOut={handleZoomOut}
          onResetZoom={handleResetZoom}
          onToggleMute={() => {
            const nowMuted = soundEngine.toggleMute();
            setMuted(nowMuted);
          }}
          onPause={handlePause}
          onSetActiveLayer={(layer) => {
            setActiveLayer(layer);
            sceneManagerRef.current?.setActiveLayer(layer);
            soundEngine.playSelect();
          }}
          onSetLayerSpread={(spread) => {
            setLayerSpread(spread);
            sceneManagerRef.current?.setLayerSpread(spread);
          }}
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

      {/* 3. 3D-PROJECTED RADIAL NUMBER WHEEL */}
      <RadialWheel
        open={wheelState.open && gameState === 'playing'}
        screenX={wheelState.screenX}
        screenY={wheelState.screenY}
        maxDigit={maxDigit}
        currentValue={selectedCell?.value || 0}
        currentNotes={selectedCell?.notes || []}
        notesMode={notesMode}
        theme={activeTheme}
        onSelectDigit={handlePlaceDigit}
        onToggleNotesMode={() => {
          setNotesMode((prev) => !prev);
          soundEngine.playSelect();
        }}
        onClose={() => setWheelState((prev) => ({ ...prev, open: false }))}
      />

      {/* 4. PAUSE & VICTORY STATUS MODAL */}
      <StatusModal
        gameState={gameState}
        themeId={themeId}
        theme={activeTheme}
        mode={mode}
        snapshot={runSnapshot}
        onSelectTheme={handleSelectTheme}
        onResume={() => {
          setGameState('playing');
          document.body.dataset.state = 'playing';
          soundEngine.playSelect();
        }}
        onRestart={() => startNewGame(mode, difficulty)}
        onSwitchMode={(nextMode) => startNewGame(nextMode, difficulty)}
        onReturnToTitle={() => {
          setGameState('title');
          document.body.dataset.state = 'title';
          sceneManagerRef.current?.setTitleShowcase(true);
          soundEngine.playSelect();
        }}
      />
    </main>
  );
}
