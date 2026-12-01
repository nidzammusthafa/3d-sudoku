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
