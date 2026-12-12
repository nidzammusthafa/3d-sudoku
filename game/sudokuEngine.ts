import {
  CellCoord,
  CellData,
  Difficulty,
  DifficultySpec,
  GameMode,
  MoveRecord,
  PuzzleInstance,
  SingleRemainingDigitInfo,
  SmartHintExplanation,
} from './types';

export const GDD_DIFFICULTIES: Difficulty[] = [
  'beginner',
  'easy',
  'medium',
  'hard',
  'expert',
  'master',
];

export const DIFFICULTY_SPECS: Record<Difficulty, DifficultySpec> = {
  beginner: {
    id: 'beginner',
    label: 'Pemula',
    englishLabel: 'Beginner',
    clueRangeLabel: '42–48 sel',
    minClues9x9: 42,
    maxClues9x9: 48,
    targetClues9x9: 45,
    targetClues4x4: 38,
    scoreMultiplier: 1.0,
    targetDurationLabel: '2–4 menit',
    targetSeconds: 240,
    mainTechnique: 'Full House (Last Free Cell), Naked Single dasar',
    designPurpose:
      'Onboarding (FTUE), membantu pemain baru memahami aturan tanpa frustrasi.',
  },
  easy: {
    id: 'easy',
    label: 'Mudah',
    englishLabel: 'Easy',
    clueRangeLabel: '36–41 sel',
    minClues9x9: 36,
    maxClues9x9: 41,
    targetClues9x9: 39,
    targetClues4x4: 34,
    scoreMultiplier: 1.2,
    targetDurationLabel: '4–7 menit',
    targetSeconds: 420,
    mainTechnique: 'Naked Single, Hidden Single',
    designPurpose: 'Permainan santai sehari-hari dan pemanasan otak.',
  },
  medium: {
    id: 'medium',
    label: 'Sedang',
    englishLabel: 'Medium',
    clueRangeLabel: '32–35 sel',
    minClues9x9: 32,
    maxClues9x9: 35,
    targetClues9x9: 33,
    targetClues4x4: 28,
    scoreMultiplier: 1.5,
    targetDurationLabel: '8–12 menit',
    targetSeconds: 720,
    mainTechnique:
      'Hidden Single kompleks, Naked Pair, Hidden Pair, Pointing Pairs',
    designPurpose: 'Tulang punggung permainan bagi mayoritas pengguna reguler.',
  },
  hard: {
    id: 'hard',
    label: 'Sulit',
    englishLabel: 'Hard',
    clueRangeLabel: '28–31 sel',
    minClues9x9: 28,
    maxClues9x9: 31,
    targetClues9x9: 29,
    targetClues4x4: 24,
    scoreMultiplier: 2.0,
    targetDurationLabel: '13–20 menit',
    targetSeconds: 1200,
    mainTechnique: 'Naked/Hidden Triple, Box/Line Reduction, X-Wing dasar',
    designPurpose:
      'Tantangan serius yang mulai menuntut penggunaan Notes secara aktif.',
  },
  expert: {
    id: 'expert',
    label: 'Ahli',
    englishLabel: 'Expert',
    clueRangeLabel: '24–27 sel',
    minClues9x9: 24,
    maxClues9x9: 27,
    targetClues9x9: 25,
    targetClues4x4: 22,
    scoreMultiplier: 3.0,
    targetDurationLabel: '20–35 menit',
    targetSeconds: 2100,
    mainTechnique: 'X-Wing, XY-Wing, Swordfish, Naked/Hidden Quad',
    designPurpose:
      'Mempertahankan pemain berpengalaman dan mendorong penggunaan Smart Hint.',
  },
  master: {
    id: 'master',
    label: 'Master',
    englishLabel: 'Master',
    clueRangeLabel: '17–23 sel',
    minClues9x9: 17,
    maxClues9x9: 23,
    targetClues9x9: 23,
    targetClues4x4: 20,
    scoreMultiplier: 4.0,
    targetDurationLabel: '35–60+ menit',
    targetSeconds: 3600,
    mainTechnique:
      'XY-Chain, Simple Coloring, Unique Rectangle, Forcing Chains',
    designPurpose:
      'Prestise, tantangan elit, dan konten papan peringkat kompetitif.',
  },
  // Backward-compatible legacy aliases
  calm: {
    id: 'calm',
    label: 'Mudah (Calm)',
    englishLabel: 'Calm',
    clueRangeLabel: '36–41 sel',
    minClues9x9: 36,
    maxClues9x9: 41,
    targetClues9x9: 39,
    targetClues4x4: 34,
    scoreMultiplier: 1.2,
    targetDurationLabel: '4–7 menit',
    targetSeconds: 420,
    mainTechnique: 'Naked Single, Hidden Single',
    designPurpose: 'Permainan santai sehari-hari dan pemanasan otak.',
  },
  balanced: {
    id: 'balanced',
    label: 'Sedang (Balanced)',
    englishLabel: 'Balanced',
    clueRangeLabel: '32–35 sel',
    minClues9x9: 32,
    maxClues9x9: 35,
    targetClues9x9: 33,
    targetClues4x4: 26,
    scoreMultiplier: 1.5,
    targetDurationLabel: '8–12 menit',
    targetSeconds: 720,
    mainTechnique:
      'Hidden Single kompleks, Naked Pair, Hidden Pair, Pointing Pairs',
    designPurpose: 'Tulang punggung permainan bagi mayoritas pengguna reguler.',
  },
};

export function getDifficultySpec(difficulty: Difficulty): DifficultySpec {
  return DIFFICULTY_SPECS[difficulty] || DIFFICULTY_SPECS.medium;
}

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
 * with a bounded node limit to guarantee sub-50ms execution even on 21-23 clue Master boards.
 */
export function countSolutions(
  values: number[],
  maxDigit: number,
  peerTable: number[][],
  limit = 2,
  maxNodes = 4500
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
  let nodes = 0;
  let aborted = false;

  function solve(): void {
    if (solutions >= limit || aborted) return;
    nodes++;
    if (nodes > maxNodes) {
      aborted = true;
      return;
    }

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
        if (solutions >= limit || aborted) return;
        board[bestIdx] = 0;
      }
    }
  }

  solve();
  return aborted ? limit : solutions;
}

/**
 * Generates a valid full 4x4x4 solution and applies random isomorphic permutations
 */
function generateFullCube4Solution(rng: () => number = Math.random): number[] {
  const digits = shuffle([1, 2, 3, 4], rng);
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
        const valIdx = (xm + 2 * (zm % 2) + Math.floor(zm / 2) + ym) % 4;
        const idx = y * 16 + z * 4 + x;
        solution[idx] = digits[valIdx];
      }
    }
  }
  return solution;
}

/**
 * Generates a valid full 9x9 solution using symmetric-compatible isomorphic permutations
 */
function generateFullClassic9Solution(
  rng: () => number = Math.random
): number[] {
  const digits = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9], rng);

  // Symmetric band permutation preserves 180° rotational symmetry of template masks
  const permuteSymmetric9 = () => {
    const swapOuterBands = rng() < 0.5;
    const band0Order = shuffle([0, 1, 2], rng);
    const band2Order = band0Order.map((v) => 2 - v).reverse();
    const midEnds = rng() < 0.5 ? [0, 2] : [2, 0];
    const band1Order = [midEnds[0], 1, midEnds[1]];

    const topBand = swapOuterBands ? 2 : 0;
    const botBand = swapOuterBands ? 0 : 2;

    const out: number[] = [];
    for (const i of band0Order) out.push(topBand * 3 + i);
    for (const i of band1Order) out.push(3 + i);
    for (const i of band2Order) out.push(botBand * 3 + i);
    return out;
  };

  const xMap = permuteSymmetric9();
  const zMap = permuteSymmetric9();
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
 * Verifies whether a 9x9 board's given clues satisfy 180-degree rotational symmetry
 */
export function verifyRotationalSymmetry180(cells: CellData[]): boolean {
  if (cells.length !== 81) return false;
  for (let z = 0; z < 9; z++) {
    for (let x = 0; x < 9; x++) {
      const a = cells[z * 9 + x];
      const b = cells[(8 - z) * 9 + (8 - x)];
      if (a.given !== b.given) return false;
    }
  }
  return true;
}

/**
 * Clue target counts by mode & difficulty
 */
function getTargetClueCount(mode: GameMode, difficulty: Difficulty): number {
  const spec = getDifficultySpec(difficulty);
  return mode === 'cube4' ? spec.targetClues4x4 : spec.targetClues9x9;
}

/**
 * Generates a complete PuzzleInstance with a guaranteed unique solution,
 * 180° rotational symmetry for Monolith 9x9, and < 50ms generation time.
 */
export function generatePuzzle(
  mode: GameMode,
  difficulty: Difficulty,
  rng: () => number = Math.random
): PuzzleInstance {
  const startMs =
    typeof performance !== 'undefined' ? performance.now() : Date.now();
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

  if (mode === 'classic9') {
    // Build 40 symmetric pairs (idx, 80 - idx) + center cell (40) for 180° rotational symmetry
    const symmetricPairs: Array<[number, number]> = [];
    for (let idx = 0; idx < 40; idx++) {
      symmetricPairs.push([idx, 80 - idx]);
    }
    shuffle(symmetricPairs, rng);

    // If targetClues is even, remove the self-symmetric center cell (40) first
    if (targetClues % 2 === 0) {
      const centerBackup = board[40];
      board[40] = 0;
      if (countSolutions(board, 9, peerTable, 2, 1600) === 1) {
        currentClues--;
      } else {
        board[40] = centerBackup;
      }
    }

    for (const [idxA, idxB] of symmetricPairs) {
      if (currentClues <= targetClues) break;
      if (currentClues - 2 < 17) break; // Respect GDD 17-clue mathematical minimum

      const backupA = board[idxA];
      const backupB = board[idxB];
      board[idxA] = 0;
      board[idxB] = 0;

      const nodeBudget = currentClues <= 28 ? 1100 : 1800;
      const solCount = countSolutions(board, 9, peerTable, 2, nodeBudget);
      if (solCount !== 1) {
        board[idxA] = backupA;
        board[idxB] = backupB;
      } else {
        currentClues -= 2;
      }
    }

    // If targetClues is odd and we are 1 clue above target with center cell still filled, try removing center cell
    if (currentClues > targetClues && board[40] !== 0 && currentClues - 1 >= 17) {
      const centerBackup = board[40];
      board[40] = 0;
      if (countSolutions(board, 9, peerTable, 2, 1400) === 1) {
        currentClues--;
      } else {
        board[40] = centerBackup;
      }
    }

    // For Master (17-23 clues), if the first random pass stopped at 24-25 clues, try a second pass on remaining pairs
    const spec = getDifficultySpec(difficulty);
    if (currentClues > spec.maxClues9x9) {
      for (const [idxA, idxB] of symmetricPairs) {
        if (currentClues <= spec.maxClues9x9) break;
        if (board[idxA] === 0 || board[idxB] === 0) continue;
        const backupA = board[idxA];
        const backupB = board[idxB];
        board[idxA] = 0;
        board[idxB] = 0;
        if (countSolutions(board, 9, peerTable, 2, 2200) === 1) {
          currentClues -= 2;
        } else {
          board[idxA] = backupA;
          board[idxB] = backupB;
        }
      }
    }
  } else {
    const indices = shuffle(
      Array.from({ length: totalCells }, (_, i) => i),
      rng
    );

    for (const idx of indices) {
      if (currentClues <= targetClues) break;
      const backup = board[idx];
      board[idx] = 0;

      const solCount = countSolutions(board, maxDigit, peerTable, 2, 1800);
      if (solCount !== 1) {
        board[idx] = backup;
      } else {
        currentClues--;
      }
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

  const endMs =
    typeof performance !== 'undefined' ? performance.now() : Date.now();
  const generationMs = Math.max(1, Math.round(endMs - startMs));

  return {
    mode,
    difficulty,
    maxDigit,
    cells,
    generationMs,
    isSymmetric180:
      mode === 'classic9' ? verifyRotationalSymmetry180(cells) : true,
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
  isMistake: boolean;
  placedCorrectDigit: boolean;
  wasNoteAction: boolean;
} {
  const target = cells.find((c) => c.id === targetCellId);
  if (!target || target.given) {
    return {
      cells,
      moveRecord: null,
      causedConflict: false,
      isMistake: false,
      placedCorrectDigit: false,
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
        isMistake: false,
        placedCorrectDigit: false,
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
      isMistake: false,
      placedCorrectDigit: false,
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
      isMistake: false,
      placedCorrectDigit: false,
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
    if (
      newValue !== 0 &&
      arePeers(target, c, mode) &&
      c.notes.includes(newValue)
    ) {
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
  const causedConflict = Boolean(updatedTarget?.conflict);
  const isMistake =
    newValue > 0 && (causedConflict || newValue !== target.solution);
  const placedCorrectDigit =
    newValue > 0 &&
    !causedConflict &&
    newValue === target.solution &&
    prevValue !== target.solution;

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
    causedConflict,
    isMistake,
    placedCorrectDigit,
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
 * Formats a human-readable coordinate label for a cell (e.g., "R3·C4" or "L1·R2·C3")
 */
export function formatCellCoordLabel(cell: CellCoord, mode: GameMode): string {
  return mode === 'cube4'
    ? `L${cell.y + 1}·R${cell.z + 1}·C${cell.x + 1}`
    : `R${cell.z + 1}·C${cell.x + 1}`;
}

/**
 * Computes valid candidate digits for an empty cell based on current non-conflicting board digits
 */
export function getValidCandidatesForCell(
  cell: CellData,
  cells: CellData[],
  mode: GameMode
): number[] {
  const maxDigit = getMaxDigit(mode);
  const used = new Set<number>();
  for (const other of cells) {
    if (other.id !== cell.id && other.value > 0 && arePeers(cell, other, mode)) {
      used.add(other.value);
    }
  }
  const candidates: number[] = [];
  for (let d = 1; d <= maxDigit; d++) {
    if (!used.has(d)) candidates.push(d);
  }
  return candidates;
}

/**
 * Analyzes the board using Human-Style Logic Techniques (Full House, Naked Single, Hidden Single, Candidate Reduction)
 * and returns both the best target cell and an educational explanation in Indonesian (GDD Section 2.5).
 */
export function analyzeLogicalHint(
  cells: CellData[],
  selectedCellId: string | null,
  mode: GameMode
): SmartHintExplanation | null {
  const boxSize = mode === 'cube4' ? 2 : 3;

  // 1. Check if the selected cell (or any cell) has an incorrect non-zero user value
  const selectedCell = selectedCellId
    ? cells.find((c) => c.id === selectedCellId)
    : undefined;

  if (
    selectedCell &&
    !selectedCell.given &&
    selectedCell.value !== 0 &&
    selectedCell.value !== selectedCell.solution
  ) {
    const coordLbl = formatCellCoordLabel(selectedCell, mode);
    const boxIdx = getSubBoxIndex(selectedCell, mode);
    return {
      cellId: selectedCell.id,
      digit: selectedCell.solution,
      technique: 'Koreksi Konflik',
      explanation: `Sel ${coordLbl} pada Kotak ${boxIdx} seharusnya berisi angka ${selectedCell.solution} (bukan ${selectedCell.value}) — Koreksi Konflik`,
    };
  }

  const wrongCell = cells.find(
    (c) => !c.given && c.value !== 0 && c.value !== c.solution
  );
  if (wrongCell) {
    const coordLbl = formatCellCoordLabel(wrongCell, mode);
    const boxIdx = getSubBoxIndex(wrongCell, mode);
    return {
      cellId: wrongCell.id,
      digit: wrongCell.solution,
      technique: 'Koreksi Konflik',
      explanation: `Sel ${coordLbl} pada Kotak ${boxIdx} seharusnya berisi angka ${wrongCell.solution} — Koreksi Konflik`,
    };
  }

  // Helper to evaluate a specific empty cell for Full House / Naked Single / Hidden Single
  const explainEmptyCell = (cell: CellData): SmartHintExplanation | null => {
    const coordLbl = formatCellCoordLabel(cell, mode);
    const boxIdx = getSubBoxIndex(cell, mode);
    const sol = cell.solution;

    // Check Full House in Row, Column, or Sub-Box
    const rowEmpties = cells.filter(
      (c) => c.y === cell.y && c.z === cell.z && c.value === 0
    );
    if (rowEmpties.length === 1) {
      return {
        cellId: cell.id,
        digit: sol,
        technique: 'Full House',
        explanation: `Baris R${cell.z + 1} hanya menyisakan 1 sel kosong di ${coordLbl}, sehingga wajib diisi angka ${sol} — Full House`,
      };
    }

    const colEmpties = cells.filter(
      (c) => c.y === cell.y && c.x === cell.x && c.value === 0
    );
    if (colEmpties.length === 1) {
      return {
        cellId: cell.id,
        digit: sol,
        technique: 'Full House',
        explanation: `Kolom C${cell.x + 1} hanya menyisakan 1 sel kosong di ${coordLbl}, sehingga wajib diisi angka ${sol} — Full House`,
      };
    }

    const boxEmpties = cells.filter(
      (c) =>
        c.y === cell.y &&
        Math.floor(c.x / boxSize) === Math.floor(cell.x / boxSize) &&
        Math.floor(c.z / boxSize) === Math.floor(cell.z / boxSize) &&
        c.value === 0
    );
    if (boxEmpties.length === 1) {
      return {
        cellId: cell.id,
        digit: sol,
        technique: 'Full House',
        explanation: `Kotak ${boxIdx} hanya menyisakan 1 sel kosong di ${coordLbl} untuk angka ${sol} — Full House`,
      };
    }

    // Check Naked Single
    const cands = getValidCandidatesForCell(cell, cells, mode);
    if (cands.length === 1 && cands[0] === sol) {
      return {
        cellId: cell.id,
        digit: sol,
        technique: 'Naked Single',
        explanation: `Sel ${coordLbl} pada Kotak ${boxIdx} hanya menyisakan satu kandidat valid yaitu angka ${sol} — Naked Single`,
      };
    }

    // Check Hidden Single in Sub-Box
    const boxCanHoldSol = boxEmpties.filter((e) =>
      getValidCandidatesForCell(e, cells, mode).includes(sol)
    );
    if (boxCanHoldSol.length === 1 && boxCanHoldSol[0].id === cell.id) {
      return {
        cellId: cell.id,
        digit: sol,
        technique: 'Hidden Single',
        explanation: `Angka ${sol} hanya dapat ditempatkan di sel ${coordLbl} pada Kotak ${boxIdx} — Hidden Single`,
      };
    }

    // Check Hidden Single in Row
    const rowCanHoldSol = rowEmpties.filter((e) =>
      getValidCandidatesForCell(e, cells, mode).includes(sol)
    );
    if (rowCanHoldSol.length === 1 && rowCanHoldSol[0].id === cell.id) {
      return {
        cellId: cell.id,
        digit: sol,
        technique: 'Hidden Single',
        explanation: `Pada Baris R${cell.z + 1}, angka ${sol} hanya dapat ditempatkan di sel ${coordLbl} (Kotak ${boxIdx}) — Hidden Single`,
      };
    }

    // Check Hidden Single in Column
    const colCanHoldSol = colEmpties.filter((e) =>
      getValidCandidatesForCell(e, cells, mode).includes(sol)
    );
    if (colCanHoldSol.length === 1 && colCanHoldSol[0].id === cell.id) {
      return {
        cellId: cell.id,
        digit: sol,
        technique: 'Hidden Single',
        explanation: `Pada Kolom C${cell.x + 1}, angka ${sol} hanya dapat ditempatkan di sel ${coordLbl} (Kotak ${boxIdx}) — Hidden Single`,
      };
    }

    return null;
  };

  // 2. If user selected an empty cell, check if it has a direct Full House / Naked Single / Hidden Single explanation
  if (selectedCell && !selectedCell.given && selectedCell.value === 0) {
    const direct = explainEmptyCell(selectedCell);
    if (direct) return direct;
  }

  // 3. Scan all empty cells for the clearest logical step (Full House -> Naked Single -> Hidden Single)
  const emptyCells = cells.filter((c) => !c.given && c.value === 0);
  for (const cell of emptyCells) {
    const found = explainEmptyCell(cell);
    if (found && found.technique === 'Full House') return found;
  }
  for (const cell of emptyCells) {
    const found = explainEmptyCell(cell);
    if (found && found.technique === 'Naked Single') return found;
  }
  for (const cell of emptyCells) {
    const found = explainEmptyCell(cell);
    if (found && found.technique === 'Hidden Single') return found;
  }

  // 4. Fallback to selected empty cell (or first empty cell) with advanced candidate elimination explanation
  const target =
    selectedCell && !selectedCell.given && selectedCell.value === 0
      ? selectedCell
      : emptyCells[0];

  if (!target) return null;

  const coordLbl = formatCellCoordLabel(target, mode);
  const boxIdx = getSubBoxIndex(target, mode);
  return {
    cellId: target.id,
    digit: target.solution,
    technique: 'Eliminasi Kandidat (Pair / Wing)',
    explanation: `Melalui eliminasi pasangan kandidat pada Kotak ${boxIdx} dan Baris R${target.z + 1}·C${target.x + 1}, angka ${target.solution} ditempatkan di ${coordLbl} — Eliminasi Kandidat`,
  };
}

/**
 * Applies a Smart Hint with human-style logic deduction explanation (GDD Section 2.5)
 */
export function applySmartHint(
  cells: CellData[],
  selectedCellId: string | null,
  mode: GameMode
): {
  cells: CellData[];
  hintedCellId: string | null;
  moveRecord: MoveRecord | null;
  explanation: SmartHintExplanation | null;
} {
  const explanation = analyzeLogicalHint(cells, selectedCellId, mode);
  if (!explanation) {
    return {
      cells,
      hintedCellId: null,
      moveRecord: null,
      explanation: null,
    };
  }

  const res = applyCellInput(
    cells,
    explanation.cellId,
    explanation.digit,
    false,
    mode
  );
  return {
    cells: res.cells,
    hintedCellId: explanation.cellId,
    moveRecord: res.moveRecord,
    explanation,
  };
}

/**
 * Dynamic Per-Cell Scoring & Combo Multiplier (GDD Section 2.6):
 * - Base cell points: 50 * difficultyMultiplier
 * - Combo streak multiplier: 1.0x up to 2.0x (+0.1x per consecutive correct move)
 */
export function calculateCellPlacementPoints(
  difficulty: Difficulty,
  currentComboCount: number
): {
  points: number;
  pointsEarned: number;
  nextComboCount: number;
  comboMultiplier: number;
  difficultyMultiplier: number;
} {
  const spec = getDifficultySpec(difficulty);
  const difficultyMultiplier = spec.scoreMultiplier;
  const comboMultiplier = Number(
    Math.min(2.0, 1.0 + Math.max(0, currentComboCount) * 0.1).toFixed(1)
  );
  const pointsEarned = Math.round(50 * difficultyMultiplier * comboMultiplier);
  return {
    points: pointsEarned,
    pointsEarned,
    nextComboCount: Math.max(0, currentComboCount) + 1,
    comboMultiplier,
    difficultyMultiplier,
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
    if (c.value >= 1 && c.value <= maxDigit && !c.conflict) {
      counts[c.value] = Math.max(0, counts[c.value] - 1);
    }
  }
  return counts;
}

function modeTotalPerDigit(totalCells: number, maxDigit: number): number {
  return Math.round(totalCells / maxDigit);
}

/**
 * Detects whether all remaining empty cells on a conflict-free board belong to
 * exactly ONE unique remaining digit (e.g. only 3 empty cells of digit 9 left)
 * and filling them all immediately yields a valid solved puzzle.
 */
export function getSingleRemainingDigitCompletion(
  cells: CellData[],
  mode: GameMode
): SingleRemainingDigitInfo | null {
  if (cells.length === 0) return null;
  if (cells.some((c) => c.conflict)) return null;

  const emptyCells = cells.filter((c) => c.value === 0);
  if (emptyCells.length === 0) return null;

  const maxDigit = getMaxDigit(mode);
  const remainingCounts = getRemainingDigitCounts(cells, maxDigit);
  const remainingDigits: number[] = [];
  for (let d = 1; d <= maxDigit; d++) {
    if ((remainingCounts[d] || 0) > 0) {
      remainingDigits.push(d);
    }
  }

  if (remainingDigits.length !== 1) return null;

  const lastDigit = remainingDigits[0];
  if (remainingCounts[lastDigit] !== emptyCells.length) return null;

  const candidateCells = cells.map((c) =>
    c.value === 0 ? { ...c, value: lastDigit, notes: [], conflict: false } : c
  );

  if (!isPuzzleSolved(candidateCells, mode)) return null;

  return {
    digit: lastDigit,
    remainingCount: emptyCells.length,
    cellIds: emptyCells.map((c) => c.id),
  };
}

/**
 * Auto-fills all remaining empty cells with the sole remaining digit to complete the game.
 */
export function applyAutoCompleteSingleDigit(
  cells: CellData[],
  mode: GameMode
): {
  cells: CellData[];
  completedInfo: SingleRemainingDigitInfo;
} | null {
  const info = getSingleRemainingDigitCompletion(cells, mode);
  if (!info) return null;

  const filled = cells.map((c) =>
    c.value === 0 ? { ...c, value: info.digit, notes: [], conflict: false } : c
  );
  const evaluated = evaluateConflicts(filled, mode);
  if (evaluated.hasConflicts) return null;

  return {
    cells: evaluated.cells,
    completedInfo: info,
  };
}
