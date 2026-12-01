export type GameMode = 'cube4' | 'classic9';

export type Difficulty = 'calm' | 'balanced' | 'master';

export type GameThemeId = 'normal' | 'battle' | 'cute';

export type GameState = 'title' | 'playing' | 'paused' | 'gameover';

export type CameraPreset = 'iso' | 'top' | 'front';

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
}
