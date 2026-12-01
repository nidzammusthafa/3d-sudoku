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
  assert.equal(hintRes.hintedCellId, emptyCell.id);

  const updatedCell = hintRes.cells.find((c) => c.id === emptyCell.id)!;
  assert.equal(updatedCell.value, emptyCell.solution);

  const afterCounts = getRemainingDigitCounts(hintRes.cells, 4);
  assert.equal(
    afterCounts[emptyCell.solution],
    beforeCounts[emptyCell.solution] - 1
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


