import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyCellInput,
  applySmartHint,
  arePeers,
  evaluateConflicts,
  generatePuzzle,
  getRemainingDigitCounts,
  isPuzzleSolved,
  undoMove,
} from './sudokuEngine';
import { THEMES, THEME_ORDER } from './themes';

test('1. Cube 4x4x4 generator creates 64 cells with valid unique 4-axis solution', () => {
  const puzzle = generatePuzzle('cube4', 'balanced');
  assert.equal(puzzle.cells.length, 64);
  assert.equal(puzzle.maxDigit, 4);

  // Verify full solution satisfies Row (X), Column (Z), 2x2 Box, and Vertical Pillar (Y)
  const solvedCells = puzzle.cells.map((c) => ({ ...c, value: c.solution }));
  const evaluated = evaluateConflicts(solvedCells, 'cube4');
  assert.equal(evaluated.hasConflicts, false);
  assert.equal(isPuzzleSolved(solvedCells, 'cube4'), true);
});

test('2. Monolith 9x9 generator creates 81 cells with valid unique 3-axis solution', () => {
  const puzzle = generatePuzzle('classic9', 'balanced');
  assert.equal(puzzle.cells.length, 81);
  assert.equal(puzzle.maxDigit, 9);

  const solvedCells = puzzle.cells.map((c) => ({ ...c, value: c.solution }));
  const evaluated = evaluateConflicts(solvedCells, 'classic9');
  assert.equal(evaluated.hasConflicts, false);
  assert.equal(isPuzzleSolved(solvedCells, 'classic9'), true);
});

test('3. 3D Pillar constraint detects vertical Y-axis conflicts in Cube 4x4x4', () => {
  assert.equal(
    arePeers({ x: 2, y: 0, z: 1 }, { x: 2, y: 3, z: 1 }, 'cube4'),
    true,
    'Cells sharing X and Z across layers L1 and L4 must be peers'
  );

  const puzzle = generatePuzzle('cube4', 'calm');
  // Clear all cells and place identical digits at (1,0,1) and (1,2,1)
  const blank = puzzle.cells.map((c) => ({ ...c, given: false, value: 0 }));
  const step1 = applyCellInput(blank, '1-0-1', 3, false, 'cube4');
  assert.equal(step1.causedConflict, false);

  const step2 = applyCellInput(step1.cells, '1-2-1', 3, false, 'cube4');
  assert.equal(step2.causedConflict, true);
});

test('4. Notes mode toggles candidates and auto-prunes peer notes upon digit placement + Undo restores them', () => {
  const puzzle = generatePuzzle('cube4', 'calm');
  const blank = puzzle.cells.map((c) => ({ ...c, given: false, value: 0, notes: [] }));

  // Add candidate note 4 on peer cell (1,0,0)
  const noteRes = applyCellInput(blank, '1-0-0', 4, true, 'cube4');
  const peerBefore = noteRes.cells.find((c) => c.id === '1-0-0')!;
  assert.deepEqual(peerBefore.notes, [4]);

  // Place main digit 4 on (0,0,0) which is in the same row & 2x2 box
  const placeRes = applyCellInput(noteRes.cells, '0-0-0', 4, false, 'cube4');
  const peerAfter = placeRes.cells.find((c) => c.id === '1-0-0')!;
  assert.deepEqual(peerAfter.notes, [], 'Peer note 4 should be auto-pruned');

  // Undo placement and verify peer note 4 is restored
  const undoneCells = undoMove(placeRes.cells, placeRes.moveRecord!, 'cube4');
  const peerRestored = undoneCells.find((c) => c.id === '1-0-0')!;
  assert.deepEqual(peerRestored.notes, [4], 'Undo must restore auto-pruned peer note');
});

test('5. Smart Hint fills correct solution digit and remaining digit counter updates accurately', () => {
  const puzzle = generatePuzzle('cube4', 'master');
  const emptyCell = puzzle.cells.find((c) => !c.given && c.value === 0)!;
  const beforeCounts = getRemainingDigitCounts(puzzle.cells, 4);

  const hintRes = applySmartHint(puzzle.cells, emptyCell.id, 'cube4');
  assert.ok(hintRes.hintedCellId, 'Smart Hint must select a target cell');

  const updatedCell = hintRes.cells.find((c) => c.id === hintRes.hintedCellId)!;
  assert.equal(updatedCell.value, updatedCell.solution);

  const afterCounts = getRemainingDigitCounts(hintRes.cells, 4);
  assert.equal(
    afterCounts[updatedCell.solution],
    beforeCounts[updatedCell.solution] - 1
  );
});

test('6. Theme registry contains complete 3D & UI configurations for Normal, Battle, and Cute', () => {
  assert.deepEqual(THEME_ORDER, ['normal', 'battle', 'cute']);
  for (const id of THEME_ORDER) {
    const theme = THEMES[id];
    assert.equal(theme.id, id);
    assert.ok(theme.name.length > 0);
    assert.ok(theme.world.faceGivenBg.startsWith('#'));
    assert.ok(theme.ui.accentBg.startsWith('#'));
  }
  assert.equal(THEMES.normal.world.ornamentStyle, 'chamfer');
  assert.equal(THEMES.battle.world.ornamentStyle, 'crosshair');
  assert.equal(THEMES.cute.world.ornamentStyle, 'sparkle');
});

test('7. Career score calculator and Architect Rank Tier progression evaluate accurately', async () => {
  const {
    calculateMatchScore,
    getArchitectRankTier,
  } = await import('./careerEngine');

  const flawlessFastScore = calculateMatchScore({
    mode: 'cube4',
    difficulty: 'master',
    elapsedSeconds: 90,
    hintsUsed: 0,
    conflictsCount: 0,
    isDailyChallenge: true,
  });

  const penalizedSlowScore = calculateMatchScore({
    mode: 'cube4',
    difficulty: 'master',
    elapsedSeconds: 600,
    hintsUsed: 3,
    conflictsCount: 4,
    isDailyChallenge: false,
  });

  assert.ok(flawlessFastScore > penalizedSlowScore, 'Flawless fast daily run must score higher');
  assert.ok(flawlessFastScore >= 3000);
  assert.ok(penalizedSlowScore >= 150);

  const tier1 = getArchitectRankTier(500);
  assert.equal(tier1.title, 'Apprentice Drafter');
  assert.equal(tier1.tierIndex, 1);

  const tier5 = getArchitectRankTier(25000);
  assert.equal(tier5.title, 'Grand Architect');
  assert.equal(tier5.tierIndex, 5);
  assert.equal(tier5.progressPercent, 100);
});

test('8. Profile match win aggregation and 10 achievements evaluation unlock expected medals', async () => {
  const {
    applyMatchWinToProfile,
    createInitialUserProfile,
    evaluateAchievements,
  } = await import('./careerEngine');

  const initial = createInitialUserProfile('user_123', 'Nidzam Architect', '', 'normal');
  const match = {
    matchId: 'm_1',
    uid: 'user_123',
    mode: 'cube4' as const,
    difficulty: 'master' as const,
    elapsedSeconds: 95,
    hintsUsed: 0,
    conflictsCount: 0,
    score: 3400,
    isDailyChallenge: true,
    dailyDateKey: '2026-11-30',
    createdAtMs: 1732920000000,
  };

  const updated = applyMatchWinToProfile(initial, match);
  assert.equal(updated.totalGamesWon, 1);
  assert.equal(updated.cube4Wins, 1);
  assert.equal(updated.flawlessWins, 1);
  assert.equal(updated.bestTimeCube4, 95);
  assert.equal(updated.totalScore, 3400);

  const achievements = evaluateAchievements(updated, [match]);
  assert.equal(achievements.length, 10);
  const byId = Object.fromEntries(achievements.map((a) => [a.id, a.unlocked]));
  assert.equal(byId.first_blueprint, true);
  assert.equal(byId.flawless_precision, true);
  assert.equal(byId.sonic_resonator, true);
  assert.equal(byId.daily_synod, true);
  assert.equal(byId.master_tactician, true);
});

test('9. Daily 3D Challenge seed generator and global leaderboard merger sort and filter deterministically', async () => {
  const {
    getDailyChallengeInfo,
    mergeLeaderboardEntries,
  } = await import('./careerEngine');

  const d1 = getDailyChallengeInfo('2026-11-30');
  const d2 = getDailyChallengeInfo('2026-11-30');
  const d3 = getDailyChallengeInfo('2026-12-01');
  assert.equal(d1.seedCube4, d2.seedCube4);
  assert.notEqual(d1.seedCube4, d3.seedCube4);

  const merged = mergeLeaderboardEntries(
    [
      {
        entryId: 'cloud_top_cube4_master',
        uid: 'cloud_top',
        displayName: 'Cloud Champion',
        photoURL: '',
        mode: 'cube4',
        difficulty: 'master',
        bestTimeSeconds: 70,
        score: 9999,
        hintsUsed: 0,
        flawless: true,
        gamesWonInBucket: 5,
        rankTier: 'Grand Architect',
        visibility: 'public',
        updatedAtMs: 1732920000000,
      },
    ],
    [
      {
        entryId: 'local_architect_cube4_master',
        uid: 'local_architect',
        displayName: 'Guest Architect',
        photoURL: '',
        mode: 'cube4',
        difficulty: 'master',
        bestTimeSeconds: 80,
        score: 5000,
        hintsUsed: 0,
        flawless: true,
        gamesWonInBucket: 1,
        rankTier: 'Apprentice Drafter',
        visibility: 'public',
        updatedAtMs: 1732920000000,
      },
    ],
    'cube4',
    'master'
  );

  assert.equal(merged.length, 1, 'Only logged-in accounts must remain in leaderboard');
  assert.equal(merged[0].displayName, 'Cloud Champion');
  assert.equal(merged[0].score, 9999);
});

test('10. Peer relation classifier and sub-box container indexer accurately mark horizontal/vertical lines and 9-cell/4-cell boxes', async () => {
  const {
    classifyPeerRelation,
    getSubBoxIndex,
  } = await import('./sudokuEngine');

  // In Monolith 9x9: selected cell at (4, 0, 4) -> center of middle 3x3 box (Box 5)
  const sel9 = { x: 4, y: 0, z: 4 };
  assert.equal(getSubBoxIndex(sel9, 'classic9'), 5);
  assert.equal(getSubBoxIndex({ x: 0, y: 0, z: 0 }, 'classic9'), 1);
  assert.equal(getSubBoxIndex({ x: 8, y: 0, z: 8 }, 'classic9'), 9);

  // Same row & same 3x3 box -> 'box_line'
  assert.equal(classifyPeerRelation(sel9, { x: 3, y: 0, z: 4 }, 'classic9'), 'box_line');
  // Same 3x3 box (9 cells container), different row & col -> 'box'
  assert.equal(classifyPeerRelation(sel9, { x: 3, y: 0, z: 3 }, 'classic9'), 'box');
  // Same horizontal row outside 3x3 box -> 'line'
  assert.equal(classifyPeerRelation(sel9, { x: 0, y: 0, z: 4 }, 'classic9'), 'line');
  // Same vertical column outside 3x3 box -> 'line'
  assert.equal(classifyPeerRelation(sel9, { x: 4, y: 0, z: 8 }, 'classic9'), 'line');
  // Unrelated cell -> 'none'
  assert.equal(classifyPeerRelation(sel9, { x: 0, y: 0, z: 0 }, 'classic9'), 'none');

  // In Cube 4x4x4: selected cell at (1, 0, 1) -> Box 1 on Layer 1
  const sel4 = { x: 1, y: 0, z: 1 };
  assert.equal(getSubBoxIndex(sel4, 'cube4'), 1);
  assert.equal(getSubBoxIndex({ x: 3, y: 0, z: 3 }, 'cube4'), 4);
  assert.equal(classifyPeerRelation(sel4, { x: 0, y: 0, z: 0 }, 'cube4'), 'box');
  assert.equal(classifyPeerRelation(sel4, { x: 3, y: 0, z: 1 }, 'cube4'), 'line');
  assert.equal(classifyPeerRelation(sel4, { x: 1, y: 2, z: 1 }, 'cube4'), 'pillar');
});

test('11. All 6 GDD difficulties enforce 180-degree rotational symmetry, >=17 clues, and <200ms generation time on Monolith 9x9', async () => {
  const {
    GDD_DIFFICULTIES,
    getDifficultySpec,
    verifyRotationalSymmetry180,
    createSeededRng,
  } = await import('./sudokuEngine');

  assert.equal(GDD_DIFFICULTIES.length, 6);
  for (const diff of GDD_DIFFICULTIES) {
    const spec = getDifficultySpec(diff);
    const p = generatePuzzle('classic9', diff, createSeededRng(4242));
    const givenCount = p.cells.filter((c) => c.given).length;
    assert.ok(givenCount >= 17, `Difficulty ${diff} must have at least 17 clues`);
    assert.equal(
      verifyRotationalSymmetry180(p.cells),
      true,
      `Difficulty ${diff} must satisfy 180-degree rotational symmetry`
    );
    assert.ok(
      (p.generationMs || 0) < 200,
      `Generation time (${p.generationMs}ms) must be under 200ms KPI target`
    );
    assert.ok(spec.scoreMultiplier >= 1.0 && spec.scoreMultiplier <= 4.0);
  }
});

test('12. Smart Hint returns a human logical deduction technique explanation and per-cell combo scoring scales up to 2.0x', async () => {
  const { calculateCellPlacementPoints } = await import('./sudokuEngine');

  const puzzle = generatePuzzle('classic9', 'beginner');
  const emptyCell = puzzle.cells.find((c) => !c.given && c.value === 0)!;
  const hintRes = applySmartHint(puzzle.cells, emptyCell.id, 'classic9');
  assert.ok(hintRes.explanation, 'Smart hint must include logical explanation');
  assert.equal(hintRes.explanation!.cellId, hintRes.hintedCellId);
  const hintedCell = hintRes.cells.find((c) => c.id === hintRes.hintedCellId)!;
  assert.equal(hintRes.explanation!.digit, hintedCell.solution);
  assert.ok(hintRes.explanation!.technique.length > 0);
  assert.ok(hintRes.explanation!.explanation.includes(String(hintedCell.solution)));

  // Per-cell combo scoring: 1st move = 1.0x, 11th consecutive move caps at 2.0x
  const step1 = calculateCellPlacementPoints('medium', 0); // medium = 1.5x -> 50 * 1.5 * 1.0 = 75
  assert.equal(step1.points, 75);
  assert.equal(step1.comboMultiplier, 1.0);

  const stepMax = calculateCellPlacementPoints('medium', 12); // caps at 2.0x -> 50 * 1.5 * 2.0 = 150
  assert.equal(stepMax.points, 150);
  assert.equal(stepMax.comboMultiplier, 2.0);
});

test('13. Local KPI analytics reducer and target evaluator track FTUE, completion rate, mistakes, hints, and rating targets', async () => {
  const {
    createInitialKpiState,
    applyAnalyticsEventToKpiState,
    evaluateKpiTargets,
  } = await import('./kpiEngine');

  let state = createInitialKpiState(1733000000000);
  state = applyAnalyticsEventToKpiState(state, 'tutorial_start', {}, 1733000001000);
  state = applyAnalyticsEventToKpiState(state, 'tutorial_step_complete', { step: 1 }, 1733000005000);
  state = applyAnalyticsEventToKpiState(state, 'tutorial_complete', {}, 1733000015000);
  state = applyAnalyticsEventToKpiState(
    state,
    'puzzle_start',
    { difficulty: 'medium', generation_ms: 14 },
    1733000020000
  );
  state = applyAnalyticsEventToKpiState(state, 'mistake_made', { difficulty: 'medium' }, 1733000040000);
  state = applyAnalyticsEventToKpiState(state, 'hint_used', { difficulty: 'medium' }, 1733000050000);
  state = applyAnalyticsEventToKpiState(
    state,
    'puzzle_complete',
    {
      difficulty: 'medium',
      time_spent_sec: 420,
      mistakes_count: 1,
      hints_used: 1,
      score: 2800,
    },
    1733000440000
  );
  state = applyAnalyticsEventToKpiState(state, 'rating_submitted', { stars: 5 }, 1733000450000);

  const targets = evaluateKpiTargets(state);
  assert.equal(targets.length, 8);
  const byId = Object.fromEntries(targets.map((t) => [t.id, t]));
  assert.equal(byId.ftue.met, true);
  assert.equal(byId.completion.met, true);
  assert.equal(byId.gen_speed.met, true);
  assert.equal(byId.mistakes.met, true);
  assert.equal(byId.hints.met, true);
  assert.equal(byId.rating.met, true);
});

test('14. Single-remaining-digit detector and auto-finish complete the puzzle when only 1 unique digit (e.g. three 9s) remains', async () => {
  const {
    getSingleRemainingDigitCompletion,
    applyAutoCompleteSingleDigit,
    createSeededRng,
  } = await import('./sudokuEngine');

  const puzzle = generatePuzzle('classic9', 'medium', createSeededRng(777));
  // Fill every cell with its solution EXCEPT 3 cells whose solution is 9
  let clearedNines = 0;
  const threeNinesLeft = puzzle.cells.map((c) => {
    if (c.solution === 9 && clearedNines < 3) {
      clearedNines++;
      return { ...c, value: 0, given: false, notes: [9], conflict: false };
    }
    return { ...c, value: c.solution, conflict: false };
  });
  assert.equal(clearedNines, 3);

  // Should detect exactly 3 remaining 9s
  const detected = getSingleRemainingDigitCompletion(threeNinesLeft, 'classic9');
  assert.ok(detected, 'Should detect single remaining digit completion');
  assert.equal(detected!.digit, 9);
  assert.equal(detected!.remainingCount, 3);
  assert.equal(detected!.cellIds.length, 3);

  // Should NOT trigger if a second distinct digit (e.g. 8) is also empty
  const twoDigitsLeft = threeNinesLeft.map((c, idx) =>
    c.solution === 8 && idx === threeNinesLeft.findIndex((x) => x.solution === 8)
      ? { ...c, value: 0, given: false }
      : c
  );
  assert.equal(
    getSingleRemainingDigitCompletion(twoDigitsLeft, 'classic9'),
    null,
    'Must not trigger when more than 1 unique digit remains'
  );

  // Auto-completing the three 9s solves the entire puzzle cleanly
  const autoRes = applyAutoCompleteSingleDigit(threeNinesLeft, 'classic9');
  assert.ok(autoRes);
  assert.equal(autoRes!.completedInfo.digit, 9);
  assert.equal(autoRes!.completedInfo.remainingCount, 3);
  assert.equal(isPuzzleSolved(autoRes!.cells, 'classic9'), true);
  for (const cid of detected!.cellIds) {
    const filled = autoRes!.cells.find((c) => c.id === cid)!;
    assert.equal(filled.value, 9);
    assert.deepEqual(filled.notes, []);
  }

  // Also works on Cube 4x4x4 when only 2 cells of digit 4 remain
  const cube = generatePuzzle('cube4', 'balanced', createSeededRng(888));
  let clearedFours = 0;
  const twoFoursLeft = cube.cells.map((c) => {
    if (c.solution === 4 && clearedFours < 2) {
      clearedFours++;
      return { ...c, value: 0, given: false, notes: [], conflict: false };
    }
    return { ...c, value: c.solution, conflict: false };
  });
  const cubeAuto = applyAutoCompleteSingleDigit(twoFoursLeft, 'cube4');
  assert.ok(cubeAuto);
  assert.equal(cubeAuto!.completedInfo.digit, 4);
  assert.equal(cubeAuto!.completedInfo.remainingCount, 2);
  assert.equal(isPuzzleSolved(cubeAuto!.cells, 'cube4'), true);
});

test('15. Sound engine supports celebratory playVictory and disappointing playDefeat cues across all themes', async () => {
  const { soundEngine } = await import('./soundEngine');

  for (const theme of THEME_ORDER) {
    soundEngine.setTheme(theme);
    soundEngine.playVictory();
    assert.equal(soundEngine.getLastPlayedCue(), 'victory');
    soundEngine.playDefeat();
    assert.equal(soundEngine.getLastPlayedCue(), 'defeat');
  }
});




