'use client';

import React, { useMemo } from 'react';
import { classifyPeerRelation } from '../game/sudokuEngine';
import { ThemeConfig } from '../game/themes';
import { CellData, FontScale } from '../game/types';

interface FlatSudokuBoardProps {
  cells: CellData[];
  selectedCellId: string | null;
  highlightedDigit: number;
  fontScale: FontScale;
  zoomPercent: number;
  dockCollapsed: boolean;
  theme: ThemeConfig;
  interactive?: boolean;
  onSelectCell: (cellId: string) => void;
  onOpenRadialWheel?: (cellId: string, screenX: number, screenY: number) => void;
}

interface FlatBoardPalette {
  boardGapBg: string;
  boardOuterBorder: string;
  boxBg: string;
  boxActiveRing: string;
  hairline: string;
  cellBaseBg: string;
  cellPeerLineBg: string;
  cellPeerBoxBg: string;
  cellSameDigitBg: string;
  cellSameDigitRing: string;
  cellSelectedBg: string;
  cellSelectedRing: string;
  cellConflictBg: string;
  givenText: string;
  userText: string;
  sameDigitText: string;
  selectedText: string;
  conflictText: string;
  noteText: string;
  noteHighlightBg: string;
  noteHighlightText: string;
}

function getFlatBoardPalette(theme: ThemeConfig): FlatBoardPalette {
  if (theme.id === 'battle') {
    return {
      boardGapBg: '#080c09',
      boardOuterBorder: 'rgba(249, 115, 22, 0.32)',
      boxBg: '#121a15',
      boxActiveRing: 'rgba(249, 115, 22, 0.72)',
      hairline: 'rgba(134, 239, 172, 0.16)',
      cellBaseBg: '#131c16',
      cellPeerLineBg: '#1c2b21',
      cellPeerBoxBg: '#1a251c',
      cellSameDigitBg: '#14532d',
      cellSameDigitRing: '#4ade80',
      cellSelectedBg: '#7c2d12',
      cellSelectedRing: '#fb923c',
      cellConflictBg: '#7f1d1d',
      givenText: '#f3f4f6',
      userText: '#4ade80',
      sameDigitText: '#ffffff',
      selectedText: '#ffffff',
      conflictText: '#fecaca',
      noteText: '#9ca3af',
      noteHighlightBg: '#22c55e',
      noteHighlightText: '#052e16',
    };
  }

  if (theme.id === 'cute') {
    return {
      boardGapBg: '#f4c6de',
      boardOuterBorder: 'rgba(219, 39, 119, 0.34)',
      boxBg: '#fffafd',
      boxActiveRing: 'rgba(219, 39, 119, 0.72)',
      hairline: 'rgba(219, 39, 119, 0.16)',
      cellBaseBg: '#fffafd',
      cellPeerLineBg: '#fce7f3',
      cellPeerBoxBg: '#fdf2f8',
      cellSameDigitBg: '#e9d5ff',
      cellSameDigitRing: '#9333ea',
      cellSelectedBg: '#fbcfe8',
      cellSelectedRing: '#db2777',
      cellConflictBg: '#ffe4e6',
      givenText: '#500724',
      userText: '#db2777',
      sameDigitText: '#4c1d95',
      selectedText: '#500724',
      conflictText: '#be123c',
      noteText: '#9d174d',
      noteHighlightBg: '#9333ea',
      noteHighlightText: '#ffffff',
    };
  }

  // Default: Normal (Studio) — Clean unified dark slate, zero black/white checkerboard
  return {
    boardGapBg: '#070b14',
    boardOuterBorder: 'rgba(148, 163, 184, 0.24)',
    boxBg: '#131c2e',
    boxActiveRing: 'rgba(245, 158, 11, 0.72)',
    hairline: 'rgba(148, 163, 184, 0.18)',
    cellBaseBg: '#141e30',
    cellPeerLineBg: '#1c2c47',
    cellPeerBoxBg: '#1a2740',
    cellSameDigitBg: '#0c4a6e',
    cellSameDigitRing: '#38bdf8',
    cellSelectedBg: '#78350f',
    cellSelectedRing: '#f59e0b',
    cellConflictBg: '#7f1d1d',
    givenText: '#f8fafc',
    userText: '#38bdf8',
    sameDigitText: '#ffffff',
    selectedText: '#ffffff',
    conflictText: '#fecaca',
    noteText: '#94a3b8',
    noteHighlightBg: '#38bdf8',
    noteHighlightText: '#082f49',
  };
}

/**
 * Mode Ringan (2D Datar + Sound) Sudoku 9×9 Board:
 * - Zero WebGL overhead, instant render
 * - Cells inside each 3×3 group touch flush (gap-0, 1px hairline)
 * - Clean subtle gap ONLY between the nine 3×3 groups
 * - Unified surface tone (no chessboard / checkerboard alternating squares)
 * - Maximized viewport playfield with large high-contrast tabular numerals
 */
export default function FlatSudokuBoard({
  cells,
  selectedCellId,
  highlightedDigit,
  fontScale,
  zoomPercent,
  dockCollapsed,
  theme,
  interactive = true,
  onSelectCell,
  onOpenRadialWheel,
}: FlatSudokuBoardProps) {
  const palette = useMemo(() => getFlatBoardPalette(theme), [theme]);

  // Organize 81 cells into 9 boxes (boxRow 0..2, boxCol 0..2), each holding 9 cells in row-major order
  const boxes = useMemo(() => {
    const grid = new Map<string, CellData>();
    for (const c of cells) {
      grid.set(`${c.z}_${c.x}`, c);
    }

    const result: Array<{
      boxIdx: number;
      boxRow: number;
      boxCol: number;
      cells: CellData[];
    }> = [];

    for (let boxRow = 0; boxRow < 3; boxRow++) {
      for (let boxCol = 0; boxCol < 3; boxCol++) {
        const boxCells: CellData[] = [];
        for (let r = 0; r < 3; r++) {
          for (let c = 0; c < 3; c++) {
            const z = boxRow * 3 + r;
            const x = boxCol * 3 + c;
            const cell = grid.get(`${z}_${x}`);
            if (cell) boxCells.push(cell);
          }
        }
        result.push({
          boxIdx: boxRow * 3 + boxCol,
          boxRow,
          boxCol,
          cells: boxCells,
        });
      }
    }
    return result;
  }, [cells]);

  const selectedCell = useMemo(
    () => (selectedCellId ? cells.find((c) => c.id === selectedCellId) || null : null),
    [cells, selectedCellId]
  );

  const selectedBoxIdx = selectedCell
    ? Math.floor(selectedCell.z / 3) * 3 + Math.floor(selectedCell.x / 3)
    : -1;

  const activeDigit =
    selectedCell && selectedCell.value > 0 ? selectedCell.value : highlightedDigit;

  const zoomFactor = Math.max(0.65, Math.min(1.45, zoomPercent / 100));
  const verticalReserve = dockCollapsed ? 112 : 252;
  const isLargeFont = fontScale === 'large';

  // Maximize board footprint cleanly inside the available viewport
  const baseSizeExpr = `min(96vw, calc(100dvh - ${verticalReserve}px), 680px)`;

  return (
    <div
      className="w-full h-full flex items-center justify-center p-1 sm:p-2 overflow-hidden"
      data-testid="flat-board-viewport"
    >
      <div
        data-testid="flat-sudoku-board"
        role="grid"
        aria-label="Papan Sudoku 9×9 Mode Ringan"
        className="aspect-square max-w-full max-h-full grid grid-cols-3 grid-rows-3 gap-[5px] sm:gap-[6px] p-[5px] sm:p-[6px] rounded-2xl shadow-2xl transition-transform duration-150 ease-out"
        style={{
          width: baseSizeExpr,
          height: baseSizeExpr,
          transform: zoomFactor !== 1 ? `scale(${zoomFactor})` : undefined,
          backgroundColor: palette.boardGapBg,
          border: `1.5px solid ${palette.boardOuterBorder}`,
        }}
      >
        {boxes.map((box) => {
          const isActiveBox = interactive && box.boxIdx === selectedBoxIdx;
          return (
            <div
              key={box.boxIdx}
              data-testid={`sudoku-box-${box.boxIdx}`}
              className="grid grid-cols-3 grid-rows-3 gap-0 overflow-hidden rounded-[6px] sm:rounded-[8px] transition-shadow duration-150"
              style={{
                backgroundColor: palette.boxBg,
                boxShadow: isActiveBox
                  ? `0 0 0 2px ${palette.boxActiveRing}`
                  : undefined,
              }}
            >
              {box.cells.map((cell, localIdx) => {
                const localCol = localIdx % 3;
                const localRow = Math.floor(localIdx / 3);
                const isSelected = interactive && cell.id === selectedCellId;
                const peerRelation =
                  interactive && selectedCell
                    ? classifyPeerRelation(selectedCell, cell, 'classic9')
                    : 'none';
                const isPeerLine =
                  peerRelation === 'line' || peerRelation === 'box_line';
                const isPeerBox =
                  peerRelation === 'box' || peerRelation === 'box_line';
                const isSameDigit =
                  interactive &&
                  activeDigit > 0 &&
                  cell.value === activeDigit &&
                  !isSelected;

                let cellBg = palette.cellBaseBg;
                let cellShadow: string | undefined;
                let textColor = cell.given ? palette.givenText : palette.userText;

                if (cell.conflict) {
                  cellBg = palette.cellConflictBg;
                  textColor = palette.conflictText;
                  cellShadow = 'inset 0 0 0 2px #ef4444';
                } else if (isSelected) {
                  cellBg = palette.cellSelectedBg;
                  textColor = palette.selectedText;
                  cellShadow = `inset 0 0 0 2.5px ${palette.cellSelectedRing}`;
                } else if (isSameDigit) {
                  cellBg = palette.cellSameDigitBg;
                  textColor = palette.sameDigitText;
                  cellShadow = `inset 0 0 0 2px ${palette.cellSameDigitRing}, inset 0 0 14px ${palette.cellSameDigitRing}55`;
                } else if (isPeerLine) {
                  cellBg = palette.cellPeerLineBg;
                } else if (isPeerBox) {
                  cellBg = palette.cellPeerBoxBg;
                }

                return (
                  <button
                    key={cell.id}
                    type="button"
                    disabled={!interactive}
                    data-testid={`flat-cell-${cell.z}-${cell.x}`}
                    data-cell-id={cell.id}
                    data-selected={isSelected ? 'true' : 'false'}
                    data-same-digit={isSameDigit ? 'true' : 'false'}
                    data-peer={peerRelation}
                    onClick={() => onSelectCell(cell.id)}
                    onDoubleClick={(e) => {
                      if (!interactive || cell.given || !onOpenRadialWheel) return;
                      const rect = e.currentTarget.getBoundingClientRect();
                      onOpenRadialWheel(
                        cell.id,
                        rect.left + rect.width / 2,
                        rect.top + rect.height / 2
                      );
                    }}
                    onContextMenu={(e) => {
                      if (!interactive || cell.given || !onOpenRadialWheel) return;
                      e.preventDefault();
                      const rect = e.currentTarget.getBoundingClientRect();
                      onOpenRadialWheel(
                        cell.id,
                        rect.left + rect.width / 2,
                        rect.top + rect.height / 2
                      );
                    }}
                    aria-label={`Baris ${cell.z + 1} Kolom ${cell.x + 1}, ${
                      cell.value > 0 ? `Angka ${cell.value}` : 'Kosong'
                    }${cell.given ? ' (Tetap)' : ''}`}
                    aria-pressed={isSelected}
                    className="relative w-full h-full flex items-center justify-center p-0 m-0 select-none focus:outline-none transition-colors duration-100 active:brightness-110 cursor-pointer disabled:cursor-default"
                    style={{
                      backgroundColor: cellBg,
                      boxShadow: cellShadow,
                      borderRight:
                        localCol < 2 ? `1px solid ${palette.hairline}` : 'none',
                      borderBottom:
                        localRow < 2 ? `1px solid ${palette.hairline}` : 'none',
                    }}
                  >
                    {cell.value > 0 ? (
                      <span
                        className="font-mono tabular-nums leading-none"
                        style={{
                          color: textColor,
                          fontWeight: cell.given ? 800 : 700,
                          fontSize: isLargeFont
                            ? 'clamp(1.75rem, 6.8vw, 3.05rem)'
                            : 'clamp(1.55rem, 5.8vw, 2.65rem)',
                          textShadow:
                            isSameDigit || isSelected
                              ? `0 0 12px ${
                                  isSameDigit
                                    ? palette.cellSameDigitRing
                                    : palette.cellSelectedRing
                                }66`
                              : undefined,
                        }}
                      >
                        {cell.value}
                      </span>
                    ) : cell.notes.length > 0 ? (
                      <div className="w-full h-full grid grid-cols-3 grid-rows-3 p-[2px] sm:p-[3px] place-items-center">
                        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => {
                          const hasNote = cell.notes.includes(n);
                          const isNoteGlow =
                            hasNote && interactive && activeDigit === n;
                          return (
                            <span
                              key={n}
                              className="w-full h-full flex items-center justify-center font-mono font-bold leading-none rounded-[3px] tabular-nums"
                              style={{
                                fontSize: isLargeFont
                                  ? 'clamp(0.55rem, 1.9vw, 0.88rem)'
                                  : 'clamp(0.48rem, 1.65vw, 0.78rem)',
                                backgroundColor: isNoteGlow
                                  ? palette.noteHighlightBg
                                  : 'transparent',
                                color: isNoteGlow
                                  ? palette.noteHighlightText
                                  : hasNote
                                  ? palette.noteText
                                  : 'transparent',
                              }}
                            >
                              {hasNote ? n : ''}
                            </span>
                          );
                        })}
                      </div>
                    ) : null}

                    {/* Conflict exclamation dot */}
                    {cell.conflict && (
                      <span
                        aria-hidden="true"
                        className="absolute top-0.5 right-1 text-[10px] sm:text-xs font-extrabold leading-none"
                        style={{ color: '#f87171' }}
                      >
                        !
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}
