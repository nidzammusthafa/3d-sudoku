import {
  CellCoord,
  CellData,
  Difficulty,
  GameMode,
  MoveRecord,
  PuzzleInstance,
} from './types';

export function makeCellId(x: number, y: number, z: number): string {
  return `${x}-${y}-${z}`;
}

export function getMaxDigit(mode: GameMode): number {
  return mode === 'cube4' ? 4 : 9;
}

/**
 * Deterministic Mulberry32 PRNG for SSR-safe initial puzzle hydration
 */
export function createSeededRng(seed = 2026): () => number {
  let a = seed >>> 0;
  return () => {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type PeerRelation = 'none' | 'line' | 'box' | 'box_line' | 'pillar';

/**
 * Classifies the exact spatial relationship between the selected cell and a target cell:
 * - 'box_line': shares BOTH the sub-box container (9-cell box in 9x9 / 4-cell box in 4x4x4) AND horizontal/vertical line
 * - 'box': shares the same sub-box container (kotak sewadah)
 * - 'line': shares the same horizontal row (Z) or vertical column (X) on the active layer
 * - 'pillar': shares the same 3D vertical pillar (Y) across layers in Cube 4x4x4
 * - 'none': unrelated or identical coordinate
 */
export function classifyPeerRelation(
  selected: CellCoord,
  target: CellCoord,
  mode: GameMode
): PeerRelation {
  if (
    selected.x === target.x &&
    selected.y === target.y &&
    selected.z === target.z
  ) {
    return 'none';
  }

  const boxSize = mode === 'cube4' ? 2 : 3;

  if (selected.y === target.y) {
    const inLine = selected.x === target.x || selected.z === target.z;
    const inBox =
      Math.floor(selected.x / boxSize) === Math.floor(target.x / boxSize) &&
      Math.floor(selected.z / boxSize) === Math.floor(target.z / boxSize);

    if (inBox && inLine) return 'box_line';
    if (inBox) return 'box';
    if (inLine) return 'line';
    return 'none';
  }

  if (
    mode === 'cube4' &&
    selected.x === target.x &&
    selected.z === target.z
  ) {
    return 'pillar';
  }

  return 'none';
}

/**
 * Returns 1-based sub-box container index (1..9 for Monolith 9x9, 1..4 for Cube 4x4x4 layer)
 */
export function getSubBoxIndex(coord: CellCoord, mode: GameMode): number {
  const boxSize = mode === 'cube4' ? 2 : 3;
  const boxesPerRow = mode === 'cube4' ? 2 : 3;
  return (
    Math.floor(coord.z / boxSize) * boxesPerRow +
    Math.floor(coord.x / boxSize) +
    1
  );
}

/**
 * Returns whether two coordinates are peers (share a constraint unit)
 */
export function arePeers(a: CellCoord, b: CellCoord, mode: GameMode): boolean {
  return classifyPeerRelation(a, b, mode) !== 'none';
}

/**
 * Returns all peer cell IDs for a given cell coordinate
 */
export function getPeerIds(coord: CellCoord, mode: GameMode): string[] {
  const peers: string[] = [];
  if (mode === 'cube4') {
    for (let y = 0; y < 4; y++) {
      for (let z = 0; z < 4; z++) {
        for (let x = 0; x < 4; x++) {
          if (arePeers(coord, { x, y, z }, 'cube4')) {
            peers.push(makeCellId(x, y, z));
          }
        }
      }
    }
  } else {
    for (let z = 0; z < 9; z++) {
      for (let x = 0; x < 9; x++) {
        if (arePeers(coord, { x, y: 0, z }, 'classic9')) {
          peers.push(makeCellId(x, 0, z));
        }
      }
    }
  }
  return peers;
}

/**
 * Shuffles an array in place using Fisher-Yates
 */
function shuffle<T>(arr: T[], rng: () => number = Math.random): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

/**
 * Builds peer index lookup table for fast backtracking solver
 */
function buildPeerIndexTable(coords: CellCoord[], mode: GameMode): number[][] {
  const n = coords.length;
  const table: number[][] = Array.from({ length: n }, () => []);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      if (i !== j && arePeers(coords[i], coords[j], mode)) {
        table[i].push(j);
      }
    }
  }
  return table;
}

/**
 * Counts solutions up to `limit` (usually 2 to verify uniqueness) using MRV heuristic
 */
export function countSolutions(
  values: number[],
  maxDigit: number,
  peerTable: number[][],
  limit = 2
): number {
  const n = values.length;
  const board = values.slice();

  function canPlace(idx: number, val: number): boolean {
    const peers = peerTable[idx];
    for (let i = 0; i < peers.length; i++) {
      if (board[peers[i]] === val) return false;
    }
    return true;
  }

  let solutions = 0;

  function solve(): void {
    if (solutions >= limit) return;

    // Find empty cell with minimum remaining values (MRV)
    let bestIdx = -1;
    let bestCount = maxDigit + 1;
    let bestMask = 0;

    for (let i = 0; i < n; i++) {
      if (board[i] === 0) {
        let mask = 0;
        let count = 0;
        for (let d = 1; d <= maxDigit; d++) {
          if (canPlace(i, d)) {
            mask |= 1 << d;
            count++;
          }
        }
        if (count === 0) return; // Dead end
        if (count < bestCount) {
          bestCount = count;
          bestIdx = i;
          bestMask = mask;
          if (count === 1) break;
        }
      }
    }

    if (bestIdx === -1) {
      solutions++;
      return;
    }

    for (let d = 1; d <= maxDigit; d++) {
      if (bestMask & (1 << d)) {
        board[bestIdx] = d;
        solve();
        if (solutions >= limit) return;
        board[bestIdx] = 0;
      }
    }
  }

  solve();
  return solutions;
}

/**
 * Generates a valid full 4x4x4 solution and applies random isomorphic permutations
 */
function generateFullCube4Solution(rng: () => number = Math.random): number[] {
  // Base Latin + 2x2 Box + 3D Pillar valid 4x4x4 algebraic pattern
  const digits = shuffle([1, 2, 3, 4], rng);
  // Permute rows within bands (0..1, 2..3) and bands themselves
  const permuteBands2 = () => {
    const b0 = rng() < 0.5 ? [0, 1] : [1, 0];
    const b1 = rng() < 0.5 ? [2, 3] : [3, 2];
    return rng() < 0.5 ? [...b0, ...b1] : [...b1, ...b0];
  };

  const xMap = permuteBands2();
  const zMap = permuteBands2();
  const yMap = shuffle([0, 1, 2, 3], rng);

  const solution: number[] = new Array(64).fill(0);
  for (let y = 0; y < 4; y++) {
    for (let z = 0; z < 4; z++) {
      for (let x = 0; x < 4; x++) {
        const xm = xMap[x];
        const zm = zMap[z];
        const ym = yMap[y];
        // Formula: (xm + 2*zm + Math.floor(xm/2) + 2*Math.floor(zm/2) + ym) % 4
        // Actually simpler guaranteed formula for 4x4 with 2x2 boxes:
        // In layer y=0: (xm + 2 * (zm % 2) + Math.floor(zm / 2)) % 4
        // And shifting by ym mod 4 across layers preserves uniqueness in pillar Y!
        const valIdx = (xm + 2 * (zm % 2) + Math.floor(zm / 2) + ym) % 4;
        const idx = y * 16 + z * 4 + x;
        solution[idx] = digits[valIdx];
      }
    }
  }
  return solution;
}

/**
 * Generates a valid full 9x9 solution and applies random isomorphic permutations
 */
function generateFullClassic9Solution(rng: () => number = Math.random): number[] {
  const digits = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9], rng);

  const permuteBands3 = () => {
    const bands = shuffle([0, 1, 2], rng);
    const out: number[] = [];
    for (const b of bands) {
      const inner = shuffle([0, 1, 2], rng);
      for (const i of inner) out.push(b * 3 + i);
    }
    return out;
  };

  const xMap = permuteBands3();
  const zMap = permuteBands3();
  const transpose = rng() < 0.5;

  const solution: number[] = new Array(81).fill(0);
  for (let z = 0; z < 9; z++) {
    for (let x = 0; x < 9; x++) {
      const r = transpose ? xMap[x] : zMap[z];
      const c = transpose ? zMap[z] : xMap[x];
      const valIdx = (c + 3 * (r % 3) + Math.floor(r / 3)) % 9;
      solution[z * 9 + x] = digits[valIdx];
    }
  }
  return solution;
}

/**
 * Clue target counts by mode & difficulty
 */
function getTargetClueCount(mode: GameMode, difficulty: Difficulty): number {
  if (mode === 'cube4') {
    // 64 cells total
    switch (difficulty) {
      case 'calm':
        return 34;
      case 'balanced':
        return 26;
      case 'master':
        return 20;
    }
  } else {
    // 81 cells total
    switch (difficulty) {
      case 'calm':
        return 44;
      case 'balanced':
        return 35;
      case 'master':
        return 28;
    }
  }
}

/**
 * Generates a complete PuzzleInstance with a guaranteed unique solution
 */
export function generatePuzzle(
  mode: GameMode,
  difficulty: Difficulty,
  rng: () => number = Math.random
): PuzzleInstance {
  const maxDigit = getMaxDigit(mode);
  const coords: CellCoord[] = [];

  if (mode === 'cube4') {
    for (let y = 0; y < 4; y++) {
      for (let z = 0; z < 4; z++) {
        for (let x = 0; x < 4; x++) {
          coords.push({ x, y, z });
        }
      }
    }
  } else {
    for (let z = 0; z < 9; z++) {
      for (let x = 0; x < 9; x++) {
        coords.push({ x, y: 0, z });
      }
    }
  }

  const peerTable = buildPeerIndexTable(coords, mode);
  const solution =
    mode === 'cube4'
      ? generateFullCube4Solution(rng)
      : generateFullClassic9Solution(rng);

  const board = solution.slice();
  const targetClues = getTargetClueCount(mode, difficulty);
  const totalCells = coords.length;
  let currentClues = totalCells;

  const indices = shuffle(
    Array.from({ length: totalCells }, (_, i) => i),
    rng
  );

  for (const idx of indices) {
    if (currentClues <= targetClues) break;
    const backup = board[idx];
    board[idx] = 0;

    const solCount = countSolutions(board, maxDigit, peerTable, 2);
    if (solCount !== 1) {
      board[idx] = backup; // Restore to preserve unique solution
    } else {
      currentClues--;
    }
  }

  const cells: CellData[] = coords.map((c, idx) => ({
    id: makeCellId(c.x, c.y, c.z),
    x: c.x,
    y: c.y,
    z: c.z,
    value: board[idx],
    solution: solution[idx],
    given: board[idx] !== 0,
    notes: [],
    conflict: false,
  }));

  return {
    mode,
    difficulty,
    maxDigit,
    cells,
  };
}

/**
 * Evaluates all cells for real-time rule conflicts and returns updated cells + conflict pair list
 */
export function evaluateConflicts(
  cells: CellData[],
  mode: GameMode
): {
  cells: CellData[];
  conflictPairs: Array<[CellData, CellData]>;
  hasConflicts: boolean;
} {
  const conflictIds = new Set<string>();
  const conflictPairs: Array<[CellData, CellData]> = [];

  for (let i = 0; i < cells.length; i++) {
    const a = cells[i];
    if (a.value === 0) continue;
    for (let j = i + 1; j < cells.length; j++) {
      const b = cells[j];
      if (b.value === 0) continue;
      if (a.value === b.value && arePeers(a, b, mode)) {
        conflictIds.add(a.id);
        conflictIds.add(b.id);
        conflictPairs.push([a, b]);
      }
    }
  }

  const nextCells = cells.map((cell) => {
    const isConflict = conflictIds.has(cell.id);
    if (cell.conflict === isConflict) return cell;
    return { ...cell, conflict: isConflict };
  });

  return {
    cells: nextCells,
    conflictPairs,
    hasConflicts: conflictIds.size > 0,
  };
}

/**
 * Places a digit or toggles a note on the target cell, auto-pruning peer notes if a primary digit is placed
 */
export function applyCellInput(
  cells: CellData[],
  targetCellId: string,
  digit: number, // 0 to clear, 1..maxDigit to place/toggle
  notesMode: boolean,
  mode: GameMode
): {
  cells: CellData[];
  moveRecord: MoveRecord | null;
  causedConflict: boolean;
  wasNoteAction: boolean;
} {
  const target = cells.find((c) => c.id === targetCellId);
  if (!target || target.given) {
    return {
      cells,
      moveRecord: null,
      causedConflict: false,
      wasNoteAction: false,
    };
  }

  const prevValue = target.value;
  const prevNotes = [...target.notes];

  // Clearing cell (digit === 0)
  if (digit === 0) {
    if (prevValue === 0 && prevNotes.length === 0) {
      return {
        cells,
        moveRecord: null,
        causedConflict: false,
        wasNoteAction: false,
      };
    }
    const updated = cells.map((c) =>
      c.id === targetCellId ? { ...c, value: 0, notes: [] } : c
    );
    const evaluated = evaluateConflicts(updated, mode);
    return {
      cells: evaluated.cells,
      moveRecord: {
        cellId: targetCellId,
        prevValue,
        newValue: 0,
        prevNotes,
        newNotes: [],
        prunedPeerNotes: [],
      },
      causedConflict: false,
      wasNoteAction: false,
    };
  }

  // Notes mode (only when cell value is empty or we clear value to add note)
  if (notesMode) {
    const hasNote = prevNotes.includes(digit);
    const newNotes = hasNote
      ? prevNotes.filter((n) => n !== digit)
      : [...prevNotes, digit].sort((a, b) => a - b);

    const updated = cells.map((c) =>
      c.id === targetCellId ? { ...c, value: 0, notes: newNotes } : c
    );
    const evaluated = evaluateConflicts(updated, mode);
    return {
      cells: evaluated.cells,
      moveRecord: {
        cellId: targetCellId,
        prevValue,
        newValue: 0,
        prevNotes,
        newNotes,
        prunedPeerNotes: [],
      },
      causedConflict: false,
      wasNoteAction: true,
    };
  }

  // Normal digit placement (toggling same digit clears it)
  const newValue = prevValue === digit ? 0 : digit;
  const prunedPeerNotes: Array<{ cellId: string; removedNote: number }> = [];

  const updated = cells.map((c) => {
    if (c.id === targetCellId) {
      return { ...c, value: newValue, notes: [] };
    }
    // Auto-prune candidate notes in peer cells
    if (newValue !== 0 && arePeers(target, c, mode) && c.notes.includes(newValue)) {
      prunedPeerNotes.push({ cellId: c.id, removedNote: newValue });
      return {
        ...c,
        notes: c.notes.filter((n) => n !== newValue),
      };
    }
    return c;
  });

  const evaluated = evaluateConflicts(updated, mode);
  const updatedTarget = evaluated.cells.find((c) => c.id === targetCellId);

  return {
    cells: evaluated.cells,
    moveRecord: {
      cellId: targetCellId,
      prevValue,
      newValue,
      prevNotes,
      newNotes: [],
      prunedPeerNotes,
    },
    causedConflict: Boolean(updatedTarget?.conflict),
    wasNoteAction: false,
  };
}

/**
 * Reverts a MoveRecord from the undo stack
 */
export function undoMove(
  cells: CellData[],
  record: MoveRecord,
  mode: GameMode
): CellData[] {
  const restored = cells.map((c) => {
    if (c.id === record.cellId) {
      return {
        ...c,
        value: record.prevValue,
        notes: [...record.prevNotes],
      };
    }
    const pruned = record.prunedPeerNotes.find((p) => p.cellId === c.id);
    if (pruned && !c.notes.includes(pruned.removedNote)) {
      return {
        ...c,
        notes: [...c.notes, pruned.removedNote].sort((a, b) => a - b),
      };
    }
    return c;
  });

  return evaluateConflicts(restored, mode).cells;
}

/**
 * Applies a Smart Hint: prioritizes fixing an incorrect user cell, then filling the currently selected empty cell, or an empty cell
 */
export function applySmartHint(
  cells: CellData[],
  selectedCellId: string | null,
  mode: GameMode
): {
  cells: CellData[];
  hintedCellId: string | null;
  moveRecord: MoveRecord | null;
} {
  // 1. Check if selected cell is editable and not yet correct
  let target: CellData | undefined;
  if (selectedCellId) {
    const sel = cells.find((c) => c.id === selectedCellId);
    if (sel && !sel.given && sel.value !== sel.solution) {
      target = sel;
    }
  }

  // 2. Otherwise prioritize any cell with an incorrect non-zero value
  if (!target) {
    target = cells.find((c) => !c.given && c.value !== 0 && c.value !== c.solution);
  }

  // 3. Otherwise pick the first empty cell
  if (!target) {
    target = cells.find((c) => !c.given && c.value === 0);
  }

  if (!target) {
    return { cells, hintedCellId: null, moveRecord: null };
  }

  const res = applyCellInput(cells, target.id, target.solution, false, mode);
  return {
    cells: res.cells,
    hintedCellId: target.id,
    moveRecord: res.moveRecord,
  };
}

/**
 * Checks if the puzzle is completely and validly solved
 */
export function isPuzzleSolved(cells: CellData[], mode: GameMode): boolean {
  for (let i = 0; i < cells.length; i++) {
    if (cells[i].value === 0 || cells[i].conflict) return false;
  }
  const evaluated = evaluateConflicts(cells, mode);
  return !evaluated.hasConflicts && evaluated.cells.every((c) => c.value !== 0);
}

/**
 * Computes remaining instances for each digit 1..maxDigit
 */
export function getRemainingDigitCounts(
  cells: CellData[],
  maxDigit: number
): Record<number, number> {
  const totalPerDigit = modeTotalPerDigit(cells.length, maxDigit);
  const counts: Record<number, number> = {};
  for (let d = 1; d <= maxDigit; d++) {
    counts[d] = totalPerDigit;
  }
  for (const c of cells) {
    if (c.value >= 1 && c.value <= maxDigit) {
      counts[c.value] = Math.max(0, counts[c.value] - 1);
    }
  }
  return counts;
}

function modeTotalPerDigit(totalCells: number, maxDigit: number): number {
  return Math.round(totalCells / maxDigit);
}
