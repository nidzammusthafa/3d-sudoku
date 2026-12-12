'use client';

import React from 'react';
import { getDifficultySpec, getSubBoxIndex } from '../game/sudokuEngine';
import { ThemeConfig } from '../game/themes';
import {
  CameraPreset,
  CellData,
  Difficulty,
  FontScale,
  GameMode,
  HubTab,
  RuleMode,
  SingleRemainingDigitInfo,
  SmartHintExplanation,
} from '../game/types';

interface HudOverlayProps {
  mode: GameMode;
  difficulty: Difficulty;
  ruleMode: RuleMode;
  fontScale: FontScale;
  theme: ThemeConfig;
  cells: CellData[];
  selectedCell: CellData | null;
  highlightedDigit: number;
  elapsedSeconds: number;
  mistakesCount: number;
  maxMistakes: number;
  liveScore: number;
  comboCount: number;
  notesMode: boolean;
  fastInputMode: boolean;
  fastInputDigit: number;
  hintExplanation: SmartHintExplanation | null;
  canUndo: boolean;
  muted: boolean;
  cameraPreset: CameraPreset;
  positionLocked: boolean;
  zoomPercent: number;
  activeLayer: number | null;
  layerSpread: number;
  dockCollapsed: boolean;
  remainingCounts: Record<number, number>;
  singleRemainingDigit?: SingleRemainingDigitInfo | null;
  isDailyChallenge?: boolean;
  isAuthenticated?: boolean;
  onPlaceDigit: (digit: number) => void;
  onAutoFinishSingleDigit?: () => void;
  onHighlightDigit?: (digit: number) => void;
  onToggleNotesMode: () => void;
  onToggleFastInputMode: () => void;
  onToggleRuleMode: () => void;
  onToggleFontScale: () => void;
  onDismissHintExplanation: () => void;
  onUndo: () => void;
  onSmartHint: () => void;
  onOpenWheelFromDock: () => void;
  onCycleTheme: () => void;
  onCycleCamera: () => void;
  onTogglePositionLock: () => void;
  onAlignStraightDefault: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetZoom: () => void;
  onToggleMute: () => void;
  onPause: () => void;
  onOpenHub: (tab: HubTab) => void;
  onSetActiveLayer: (layer: number | null) => void;
  onSetLayerSpread: (spread: number) => void;
  onToggleDockCollapsed: () => void;
}

export function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function getCameraPresetLabel(preset: CameraPreset): string {
  if (preset === 'eye') return 'LURUS';
  if (preset === 'top') return 'ATAS';
  return '3D';
}

export default function HudOverlay({
  mode,
  difficulty,
  ruleMode,
  fontScale,
  theme,
  cells,
  selectedCell,
  highlightedDigit,
  elapsedSeconds,
  mistakesCount,
  maxMistakes,
  liveScore,
  comboCount,
  notesMode,
  fastInputMode,
  fastInputDigit,
  hintExplanation,
  canUndo,
  muted,
  cameraPreset,
  positionLocked,
  zoomPercent,
  activeLayer,
  layerSpread,
  dockCollapsed,
  remainingCounts,
  singleRemainingDigit = null,
  isDailyChallenge = false,
  isAuthenticated = false,
  onPlaceDigit,
  onAutoFinishSingleDigit,
  onHighlightDigit,
  onToggleNotesMode,
  onToggleFastInputMode,
  onToggleRuleMode,
  onToggleFontScale,
  onDismissHintExplanation,
  onUndo,
  onSmartHint,
  onOpenWheelFromDock,
  onCycleTheme,
  onCycleCamera,
  onTogglePositionLock,
  onAlignStraightDefault,
  onZoomIn,
  onZoomOut,
  onResetZoom,
  onToggleMute,
  onPause,
  onOpenHub,
  onSetActiveLayer,
  onSetLayerSpread,
  onToggleDockCollapsed,
}: HudOverlayProps) {
  const maxDigit = mode === 'cube4' ? 4 : 9;
  const totalCells = cells.length;
  const filledCells = cells.filter((c) => c.value > 0 && !c.conflict).length;
  const conflictCount = cells.filter((c) => c.conflict).length;
  const digits = Array.from({ length: maxDigit }, (_, i) => i + 1);
  const presetLabel = getCameraPresetLabel(cameraPreset);
  const activeDigit = fastInputMode && fastInputDigit > 0
    ? fastInputDigit
    : selectedCell && selectedCell.value > 0
    ? selectedCell.value
    : highlightedDigit;
  const subBoxIndex = selectedCell ? getSubBoxIndex(selectedCell, mode) : null;
  const diffSpec = getDifficultySpec(difficulty);
  const comboMultiplier = Math.min(2.0, 1.0 + Math.max(0, comboCount - 1) * 0.1);

  return (
    <div
      className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between"
      style={{
        paddingTop: 'max(0.35rem, env(safe-area-inset-top))',
        paddingBottom: 'max(0.35rem, env(safe-area-inset-bottom))',
        paddingLeft: 'max(0.35rem, env(safe-area-inset-left))',
        paddingRight: 'max(0.35rem, env(safe-area-inset-right))',
      }}
    >
      {/* TOP PERIMETER BAR */}
      <div
        data-testid="hud-top-header"
        className="pointer-events-auto w-full max-w-5xl mx-auto flex items-center justify-between gap-1 px-0.5 overflow-x-auto touch-pan-x"
        style={{ scrollbarWidth: 'none' }}
      >
        {/* Left Telemetry Cluster: Progress, Timer, Mistakes (3 Strikes / Zen), Live Score & Combo */}
        <div
          className="shrink-0 flex items-center gap-1.5 px-2 py-1 rounded-xl shadow-lg min-h-[38px]"
          style={{
            backgroundColor: theme.ui.panelBg,
            border: `1.5px solid ${theme.ui.panelBorder}`,
            color: theme.ui.textPrimary,
          }}
        >
          <svg
            viewBox="0 0 24 24"
            className="w-4 h-4 shrink-0"
            aria-hidden="true"
          >
            <polygon points="12,2 21,7 12,12 3,7" fill={theme.ui.accentBg} />
            <polygon
              points="3,7 12,12 12,22 3,17"
              fill={theme.ui.buttonBg}
              stroke={theme.ui.accentBorder}
              strokeWidth="1.5"
            />
            <polygon
              points="21,7 12,12 12,22 21,17"
              fill={theme.ui.panelBgSolid}
              stroke={theme.ui.accentBorder}
              strokeWidth="1.5"
            />
          </svg>

          <div className="flex items-center gap-1 text-[11px] sm:text-xs font-mono tabular-nums whitespace-nowrap">
            <span
              className="font-bold"
              data-testid="hud-progress"
              aria-label="Solved Cells Progress"
            >
              {filledCells}/{totalCells}
            </span>
            <span aria-hidden="true" style={{ color: theme.ui.textMuted }}>
              ·
            </span>
            <span
              className="font-bold"
              data-testid="hud-timer"
              aria-label="Elapsed Time"
            >
              {formatDuration(elapsedSeconds)}
            </span>
            <span aria-hidden="true" style={{ color: theme.ui.textMuted }}>
              ·
            </span>
            <button
              type="button"
              tabIndex={-1}
              data-testid="hud-mistakes-badge"
              title="Klik untuk beralih antara Mode Standar (Batas 3 Kesalahan) dan Mode Zen"
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleRuleMode();
              }}
              className="px-1.5 py-0.5 rounded text-[10px] sm:text-[11px] font-mono font-bold tabular-nums transition-transform active:scale-95"
              style={{
                backgroundColor:
                  ruleMode === 'standard' && mistakesCount > 0
                    ? theme.ui.dangerBg
                    : theme.ui.buttonBg,
                color:
                  ruleMode === 'standard' && mistakesCount > 0
                    ? theme.ui.dangerText
                    : theme.ui.textPrimary,
                border: `1px solid ${
                  ruleMode === 'standard' && mistakesCount > 0
                    ? theme.ui.dangerBorder
                    : theme.ui.panelBorder
                }`,
              }}
            >
              {ruleMode === 'standard'
                ? `✕ ${mistakesCount}/${maxMistakes}`
                : 'Zen ∞'}
            </button>

            <span
              data-testid="hud-live-score"
              className="hidden sm:inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-mono font-bold tabular-nums"
              style={{
                backgroundColor: theme.ui.accentSoftBg,
                color: theme.ui.textPrimary,
              }}
            >
              <span>{liveScore.toLocaleString()} pts</span>
              {comboCount > 1 && (
                <span style={{ color: theme.ui.accentBg }}>
                  {comboMultiplier.toFixed(1)}x
                </span>
              )}
            </span>

            <span
              className="hidden md:inline px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold"
              style={{
                backgroundColor: theme.ui.buttonBg,
                color: theme.ui.textSecondary,
              }}
            >
              {diffSpec.label}
            </span>

            {isDailyChallenge && (
              <span
                className="hidden sm:inline px-1.5 py-0.5 rounded text-[10px] font-mono font-bold"
                style={{
                  backgroundColor: theme.ui.accentSoftBg,
                  color: theme.ui.accentBg,
                }}
              >
                DAILY
              </span>
            )}
          </div>

          {conflictCount > 0 && (
            <div
              className="px-1.5 py-0.5 rounded text-[10px] font-bold font-mono tabular-nums whitespace-nowrap"
              style={{
                backgroundColor: theme.ui.dangerBg,
                color: theme.ui.dangerText,
                border: `1px solid ${theme.ui.dangerBorder}`,
              }}
              role="status"
            >
              !{conflictCount}
            </div>
          )}
        </div>

        {/* Right Quick Utility Controls */}
        <div
          data-testid="hud-header-controls"
          className="flex items-center gap-1 p-1 rounded-xl shadow-lg overflow-x-auto touch-pan-x max-w-full"
          style={{
            backgroundColor: theme.ui.panelBg,
            border: `1.5px solid ${theme.ui.panelBorder}`,
            scrollbarWidth: 'none',
          }}
        >
          {/* Desktop Quick Board Zoom Controls (- / 100% Fit / +) */}
          <div
            className="hidden md:flex items-center gap-0.5 pr-1 mr-0.5 border-r shrink-0"
            style={{ borderColor: theme.ui.panelBorder }}
            role="group"
            aria-label="Board Zoom Controls"
          >
            <button
              type="button"
              tabIndex={-1}
              title="Perkecil Papan (Shortcut: -)"
              onClick={(e) => {
                e.currentTarget.blur();
                onZoomOut();
              }}
              aria-label="Zoom Out Board"
              className="min-h-[30px] min-w-[28px] px-1.5 rounded-lg text-sm font-mono font-bold flex items-center justify-center transition-transform active:scale-95"
              style={{
                backgroundColor: theme.ui.buttonBg,
                color: theme.ui.buttonText,
              }}
            >
              −
            </button>

            <button
              type="button"
              tabIndex={-1}
              title="Reset Posisi Lurus 100% (Shortcut: F)"
              onClick={(e) => {
                e.currentTarget.blur();
                onResetZoom();
              }}
              aria-label="Reset Board Zoom"
              data-testid="hud-zoom-percent"
              className="min-h-[30px] min-w-[44px] px-1.5 rounded-lg text-xs font-mono font-semibold tabular-nums flex items-center justify-center transition-transform active:scale-95 whitespace-nowrap"
              style={{
                backgroundColor:
                  zoomPercent !== 100
                    ? theme.ui.accentSoftBg
                    : theme.ui.buttonBg,
                color: theme.ui.textPrimary,
              }}
            >
              {zoomPercent}%
            </button>

            <button
              type="button"
              tabIndex={-1}
              title="Perbesar Papan (Shortcut: +)"
              onClick={(e) => {
                e.currentTarget.blur();
                onZoomIn();
              }}
              aria-label="Zoom In Board"
              className="min-h-[30px] min-w-[28px] px-1.5 rounded-lg text-sm font-mono font-bold flex items-center justify-center transition-transform active:scale-95"
              style={{
                backgroundColor: theme.ui.buttonBg,
                color: theme.ui.buttonText,
              }}
            >
              +
            </button>
          </div>

          {/* Accessibility Font Scaling Toggle (A / A+) */}
          <button
            type="button"
            tabIndex={-1}
            data-testid="hud-font-scale"
            title="Perbesar Ukuran Huruf Angka di Papan (Aksesibilitas Font Scaling)"
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleFontScale();
            }}
            aria-pressed={fontScale === 'large'}
            aria-label="Toggle Large Board Font Scale"
            className="shrink-0 min-h-[28px] sm:min-h-[30px] px-1.5 rounded-lg text-[10px] sm:text-[11px] font-mono font-bold flex items-center justify-center transition-transform active:scale-95 whitespace-nowrap"
            style={{
              backgroundColor:
                fontScale === 'large'
                  ? theme.ui.buttonActiveBg
                  : theme.ui.buttonBg,
              color:
                fontScale === 'large'
                  ? theme.ui.buttonActiveText
                  : theme.ui.buttonText,
              border: `1px solid ${
                fontScale === 'large' ? theme.ui.accentBorder : 'transparent'
              }`,
            }}
          >
            {fontScale === 'large' ? 'A+' : 'A'}
          </button>

          {/* Lock Board Position Toggle */}
          <button
            type="button"
            tabIndex={-1}
            data-testid="hud-lock-position"
            title="Kunci Posisi Papan Agar Tidak Bergoyang (Shortcut: K)"
            onClick={(e) => {
              e.currentTarget.blur();
              onTogglePositionLock();
            }}
            aria-pressed={positionLocked}
            aria-label={
              positionLocked
                ? 'Unlock Board Position (Currently Locked)'
                : 'Lock Board Position to Prevent Wobble'
            }
            className="shrink-0 min-h-[28px] sm:min-h-[30px] px-1.5 sm:px-2 rounded-lg text-[10px] sm:text-[11px] font-mono font-bold flex items-center justify-center gap-0.5 transition-transform active:scale-95 whitespace-nowrap"
            style={{
              backgroundColor: positionLocked
                ? theme.ui.buttonActiveBg
                : theme.ui.buttonBg,
              color: positionLocked
                ? theme.ui.buttonActiveText
                : theme.ui.buttonText,
              border: `1px solid ${
                positionLocked ? theme.ui.accentBorder : 'transparent'
              }`,
            }}
          >
            <span>{positionLocked ? 'Kunci ON' : 'Kunci'}</span>
          </button>

          {/* Camera View Preset Cycle */}
          <button
            type="button"
            tabIndex={-1}
            data-testid="hud-camera-preset"
            title="Ganti Sudut Pandang Kamera (LURUS / ATAS / 3D)"
            onClick={(e) => {
              e.currentTarget.blur();
              onCycleCamera();
            }}
            aria-label={`Switch Camera View (Current: ${presetLabel})`}
            className="shrink-0 min-h-[28px] sm:min-h-[30px] px-1.5 sm:px-2 rounded-lg text-[10px] sm:text-[11px] font-mono font-bold flex items-center justify-center gap-1 transition-transform active:scale-95 whitespace-nowrap"
            style={{
              backgroundColor: theme.ui.buttonBg,
              color: theme.ui.buttonText,
            }}
          >
            <span>{presetLabel}</span>
          </button>

          {/* Theme Switcher */}
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onCycleTheme();
            }}
            aria-label={`Switch Theme (Current: ${theme.shortLabel})`}
            className="shrink-0 min-h-[28px] sm:min-h-[30px] min-w-[28px] sm:min-w-[30px] px-1 rounded-lg text-xs font-semibold flex items-center justify-center gap-1 transition-transform active:scale-95 whitespace-nowrap"
            style={{
              backgroundColor: theme.ui.buttonBg,
              color: theme.ui.buttonText,
            }}
          >
            <svg
              viewBox="0 0 24 24"
              className="w-3.5 h-3.5 shrink-0"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <circle cx="12" cy="12" r="9" />
              <path d="M12 3a9 9 0 0 1 0 18Z" fill="currentColor" />
            </svg>
            <span className="hidden lg:inline">{theme.shortLabel}</span>
          </button>

          {/* Audio Mute */}
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            aria-label={muted ? 'Unmute Audio' : 'Mute Audio'}
            aria-pressed={muted}
            className="shrink-0 min-h-[28px] sm:min-h-[30px] min-w-[28px] sm:min-w-[30px] rounded-lg flex items-center justify-center transition-transform active:scale-95"
            style={{
              backgroundColor: muted
                ? theme.ui.accentSoftBg
                : theme.ui.buttonBg,
              color: theme.ui.buttonText,
            }}
          >
            {muted ? (
              <svg
                viewBox="0 0 24 24"
                className="w-3.5 h-3.5"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path d="M11 5L6 9H2v6h4l5 4V5z" />
                <line x1="23" y1="9" x2="17" y2="15" />
                <line x1="17" y1="9" x2="23" y2="15" />
              </svg>
            ) : (
              <svg
                viewBox="0 0 24 24"
                className="w-3.5 h-3.5"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path d="M11 5L6 9H2v6h4l5 4V5z" />
                <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
              </svg>
            )}
          </button>

          {/* Ranking & KPI Hub */}
          <button
            type="button"
            tabIndex={-1}
            title="Login, Statistik, Target KPI & Papan Ranking (Shortcut: L)"
            data-testid="hud-open-hub"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenHub('ranking');
            }}
            aria-label="Open Ranking and Statistics Hub"
            className="shrink-0 min-h-[28px] sm:min-h-[30px] min-w-[28px] sm:min-w-[30px] px-1 rounded-lg text-xs font-semibold flex items-center justify-center gap-1 transition-transform active:scale-95 whitespace-nowrap"
            style={{
              backgroundColor: isAuthenticated
                ? theme.ui.accentSoftBg
                : theme.ui.buttonBg,
              color: theme.ui.buttonText,
              border: isAuthenticated
                ? `1px solid ${theme.ui.accentBorder}`
                : '1px solid transparent',
            }}
          >
            <svg
              viewBox="0 0 24 24"
              className="w-3.5 h-3.5 shrink-0"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" />
              <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
              <path d="M4 22h16" />
              <path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" />
              <path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" />
              <path d="M18 2H6v7a6 6 0 0 0 12 0V2Z" />
            </svg>
            <span className="hidden xl:inline">Hub</span>
          </button>

          {/* Pause Game */}
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onPause();
            }}
            aria-label="Pause Game"
            className="shrink-0 min-h-[28px] sm:min-h-[30px] min-w-[28px] sm:min-w-[30px] rounded-lg flex items-center justify-center transition-transform active:scale-95"
            style={{
              backgroundColor: theme.ui.buttonBg,
              color: theme.ui.buttonText,
            }}
          >
            <svg
              viewBox="0 0 24 24"
              className="w-3.5 h-3.5"
              fill="currentColor"
              aria-hidden="true"
            >
              <rect x="6" y="4" width="4" height="16" rx="1" />
              <rect x="14" y="4" width="4" height="16" rx="1" />
            </svg>
          </button>
        </div>
      </div>

      {/* BOTTOM COLLAPSIBLE TOUCH DOCK */}
      <div
        data-testid="hud-bottom-dock"
        className="w-full max-w-2xl mx-auto flex flex-col items-center px-1"
      >
        {/* Smart Hint Logical Technique Explanation Banner (GDD Section 2.4) */}
        {hintExplanation && (
          <div
            data-testid="hud-smart-hint-banner"
            className="pointer-events-auto w-full mb-1.5 px-3 py-2 rounded-xl shadow-xl flex items-start justify-between gap-2"
            style={{
              backgroundColor: theme.ui.panelBgSolid,
              border: `1.5px solid ${theme.ui.accentBorder}`,
              color: theme.ui.textPrimary,
            }}
            role="status"
          >
            <div className="text-xs leading-snug">
              <div className="font-mono font-bold flex items-center gap-1.5">
                <span style={{ color: theme.ui.accentBg }}>
                  💡 Smart Hint · {hintExplanation.technique}
                </span>
                <span
                  className="px-1.5 py-0.2 rounded text-[10px]"
                  style={{
                    backgroundColor: theme.ui.accentSoftBg,
                    color: theme.ui.textPrimary,
                  }}
                >
                  Angka {hintExplanation.digit}
                </span>
              </div>
              <p
                className="mt-0.5 text-[11px] sm:text-xs"
                style={{ color: theme.ui.textSecondary }}
              >
                {hintExplanation.explanation}
              </p>
            </div>
            <button
              type="button"
              onClick={onDismissHintExplanation}
              aria-label="Tutup Penjelasan Hint"
              className="shrink-0 px-2 py-0.5 rounded-lg text-xs font-mono font-bold"
              style={{
                backgroundColor: theme.ui.buttonBg,
                color: theme.ui.textSecondary,
              }}
            >
              ✕
            </button>
          </div>
        )}

        {/* Single Remaining Digit Instant Finish Banner */}
        {singleRemainingDigit && onAutoFinishSingleDigit && (
          <div
            data-testid="hud-auto-finish-banner"
            className="pointer-events-auto w-full mb-1.5 px-3 py-2 rounded-xl shadow-xl flex items-center justify-between gap-2.5"
            style={{
              backgroundColor: theme.ui.panelBgSolid,
              border: `1.5px solid ${theme.ui.accentBorder}`,
              color: theme.ui.textPrimary,
              boxShadow: `0 6px 24px ${theme.ui.accentSoftBg}`,
            }}
            role="status"
          >
            <div className="min-w-0 text-xs leading-snug">
              <div className="font-mono font-bold flex items-center gap-1.5">
                <span style={{ color: theme.ui.accentBg }}>
                  ✨ Tersisa {singleRemainingDigit.remainingCount}× Angka{' '}
                  {singleRemainingDigit.digit}
                </span>
              </div>
              <p
                className="mt-0.5 text-[11px] leading-tight"
                style={{ color: theme.ui.textSecondary }}
              >
                1 angka tersisa · Langsung selesaikan papan
              </p>
            </div>
            <button
              type="button"
              tabIndex={-1}
              data-testid="hud-auto-finish-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onAutoFinishSingleDigit();
              }}
              aria-label={`Selesaikan Permainan Isi ${singleRemainingDigit.remainingCount} Angka ${singleRemainingDigit.digit}`}
              className="shrink-0 min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-mono font-extrabold tracking-wide shadow-md transition-transform active:scale-95 whitespace-nowrap"
              style={{
                backgroundColor: theme.ui.accentBg,
                color: theme.ui.accentText,
                border: `1.5px solid ${theme.ui.accentBorder}`,
              }}
            >
              Selesaikan ({singleRemainingDigit.remainingCount}×{' '}
              {singleRemainingDigit.digit})
            </button>
          </div>
        )}

        {/* Slim Utility Strip */}
        <div className="pointer-events-auto w-full flex items-center justify-between gap-1 mb-1">
          <div
            className="flex items-center gap-1 overflow-x-auto"
            style={{ scrollbarWidth: 'none' }}
          >
            {selectedCell && (
              <div
                data-testid="hud-cell-inspector"
                className="min-h-[28px] sm:min-h-[30px] px-1.5 sm:px-2 py-0.5 rounded-lg text-[10px] sm:text-[11px] font-mono tabular-nums shadow flex items-center gap-1 whitespace-nowrap"
                style={{
                  backgroundColor: theme.ui.panelBg,
                  color: theme.ui.textSecondary,
                  border: `1px solid ${theme.ui.panelBorder}`,
                }}
              >
                <span
                  className="font-bold"
                  style={{ color: theme.ui.textPrimary }}
                >
                  {mode === 'cube4'
                    ? `L${selectedCell.y + 1}·R${selectedCell.z + 1}·C${
                        selectedCell.x + 1
                      }`
                    : `R${selectedCell.z + 1}·C${selectedCell.x + 1}`}
                </span>
                {subBoxIndex !== null && (
                  <span
                    className="px-1 py-0.2 rounded text-[9px] sm:text-[10px] font-semibold"
                    style={{
                      backgroundColor: theme.ui.accentSoftBg,
                      color: theme.ui.textPrimary,
                    }}
                  >
                    Kotak {subBoxIndex}
                  </span>
                )}
              </div>
            )}

            {/* Fast Input / Number-First Mode Toggle (GDD Section 2.4) */}
            <button
              type="button"
              tabIndex={-1}
              data-testid="hud-fast-input-toggle"
              title="Mode Input Cepat (Kunci angka di numpad lalu ketuk beberapa sel beruntun)"
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleFastInputMode();
              }}
              aria-pressed={fastInputMode}
              className="min-h-[28px] sm:min-h-[30px] px-1.5 sm:px-2 py-0.5 rounded-lg text-[10px] sm:text-[11px] font-mono font-bold shadow flex items-center gap-1 active:scale-95 whitespace-nowrap"
              style={{
                backgroundColor: fastInputMode
                  ? theme.ui.buttonActiveBg
                  : theme.ui.panelBg,
                color: fastInputMode
                  ? theme.ui.buttonActiveText
                  : theme.ui.textPrimary,
                border: `1px solid ${
                  fastInputMode ? theme.ui.accentBorder : theme.ui.panelBorder
                }`,
              }}
            >
              <span>
                {fastInputMode
                  ? `⚡ Fast ON${fastInputDigit > 0 ? ` (${fastInputDigit})` : ''}`
                  : '⚡ Fast Input'}
              </span>
            </button>

            {activeDigit > 0 && (
              <button
                type="button"
                tabIndex={-1}
                data-testid="hud-glowing-digit-badge"
                title="Angka yang sedang menyala di papan untuk membantu mengingat (Klik untuk ganti/matikan sorotan)"
                onClick={(e) => {
                  e.currentTarget.blur();
                  const nextD = activeDigit >= maxDigit ? 0 : activeDigit + 1;
                  onHighlightDigit?.(nextD);
                }}
                className="min-h-[28px] sm:min-h-[30px] px-1.5 sm:px-2 py-0.5 rounded-lg text-[10px] sm:text-[11px] font-mono font-bold shadow flex items-center gap-0.5 active:scale-95 whitespace-nowrap"
                style={{
                  backgroundColor: theme.ui.buttonActiveBg,
                  color: theme.ui.buttonActiveText,
                  border: `1.5px solid ${theme.ui.accentBorder}`,
                  boxShadow: `0 0 10px ${theme.ui.accentSoftBg}`,
                }}
              >
                <span>✦ Angka {activeDigit}</span>
              </button>
            )}

            <button
              type="button"
              tabIndex={-1}
              data-testid="hud-align-straight"
              onClick={(e) => {
                e.currentTarget.blur();
                onAlignStraightDefault();
              }}
              aria-label="Reset Board to Straight Eye-Level Position"
              className="min-h-[28px] sm:min-h-[30px] px-1.5 sm:px-2 py-0.5 rounded-lg text-[10px] sm:text-[11px] font-mono font-bold shadow flex items-center gap-0.5 active:scale-95 whitespace-nowrap"
              style={{
                backgroundColor:
                  cameraPreset === 'eye' && zoomPercent === 100
                    ? theme.ui.panelBg
                    : theme.ui.accentSoftBg,
                color: theme.ui.textPrimary,
                border: `1px solid ${
                  cameraPreset === 'eye' && zoomPercent === 100
                    ? theme.ui.panelBorder
                    : theme.ui.accentBorder
                }`,
              }}
            >
              <span>⌖ Lurus</span>
            </button>
          </div>

          {/* Mobile Thumb-Friendly Zoom Controls */}
          <div
            className="md:hidden flex items-center gap-0.5 p-0.5 rounded-lg shadow shrink-0"
            style={{
              backgroundColor: theme.ui.panelBg,
              border: `1px solid ${theme.ui.panelBorder}`,
            }}
            role="group"
            aria-label="Mobile Board Zoom Controls"
          >
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onZoomOut();
              }}
              aria-label="Zoom Out"
              className="min-h-[28px] min-w-[26px] rounded-md text-xs font-mono font-bold flex items-center justify-center active:scale-95"
              style={{
                backgroundColor: theme.ui.buttonBg,
                color: theme.ui.buttonText,
              }}
            >
              −
            </button>
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onResetZoom();
              }}
              aria-label="Reset Zoom"
              className="min-h-[28px] px-1 rounded-md text-[10px] font-mono font-semibold tabular-nums flex items-center justify-center active:scale-95"
              style={{
                backgroundColor:
                  zoomPercent !== 100 ? theme.ui.accentSoftBg : 'transparent',
                color: theme.ui.textSecondary,
              }}
            >
              {zoomPercent}%
            </button>
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onZoomIn();
              }}
              aria-label="Zoom In"
              className="min-h-[28px] min-w-[26px] rounded-md text-xs font-mono font-bold flex items-center justify-center active:scale-95"
              style={{
                backgroundColor: theme.ui.buttonBg,
                color: theme.ui.buttonText,
              }}
            >
              +
            </button>
          </div>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleDockCollapsed();
            }}
            aria-expanded={!dockCollapsed}
            aria-label={
              dockCollapsed ? 'Show Controls Dock' : 'Hide Controls Dock'
            }
            className="shrink-0 min-h-[30px] px-2 py-0.5 rounded-lg text-[10px] sm:text-[11px] font-semibold shadow flex items-center gap-1 transition-transform active:scale-95 whitespace-nowrap"
            style={{
              backgroundColor: theme.ui.panelBg,
              color: theme.ui.textSecondary,
              border: `1px solid ${theme.ui.panelBorder}`,
            }}
          >
            <span>{dockCollapsed ? '▴ Tampilkan' : '▾ Tutup'}</span>
          </button>
        </div>

        {/* Main Touch Dock Container */}
        {!dockCollapsed && (
          <div
            className="pointer-events-auto w-full rounded-2xl p-2 sm:p-2.5 shadow-2xl flex flex-col gap-1.5"
            style={{
              backgroundColor: theme.ui.panelBg,
              border: `1.5px solid ${theme.ui.panelBorder}`,
              color: theme.ui.textPrimary,
            }}
          >
            {/* Row 1 (Cube 4x4x4 Only): Layer Focus & Vertical Layer Spread Slider */}
            {mode === 'cube4' && (
              <div className="flex items-center justify-between gap-2 pb-1 border-b border-current/10">
                <div
                  className="flex items-center gap-1"
                  role="group"
                  aria-label="3D Layer Isolation"
                >
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onSetActiveLayer(null);
                    }}
                    aria-pressed={activeLayer === null}
                    className="min-h-[32px] px-2 rounded-lg text-xs font-mono font-semibold transition-colors whitespace-nowrap"
                    style={{
                      backgroundColor:
                        activeLayer === null
                          ? theme.ui.buttonActiveBg
                          : theme.ui.buttonBg,
                      color:
                        activeLayer === null
                          ? theme.ui.buttonActiveText
                          : theme.ui.buttonText,
                    }}
                  >
                    All
                  </button>
                  {[0, 1, 2, 3].map((layerIdx) => (
                    <button
                      key={layerIdx}
                      type="button"
                      tabIndex={-1}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onSetActiveLayer(
                          activeLayer === layerIdx ? null : layerIdx
                        );
                      }}
                      aria-pressed={activeLayer === layerIdx}
                      aria-label={`Isolate Layer ${layerIdx + 1}`}
                      className="min-h-[32px] min-w-[32px] px-1.5 rounded-lg text-xs font-mono font-semibold transition-colors whitespace-nowrap"
                      style={{
                        backgroundColor:
                          activeLayer === layerIdx
                            ? theme.ui.buttonActiveBg
                            : theme.ui.buttonBg,
                        color:
                          activeLayer === layerIdx
                            ? theme.ui.buttonActiveText
                            : theme.ui.buttonText,
                      }}
                    >
                      L{layerIdx + 1}
                    </button>
                  ))}
                </div>

                <label className="flex items-center gap-1.5 flex-1 min-w-[110px] max-w-[210px] text-[11px] font-mono">
                  <span
                    className="whitespace-nowrap"
                    style={{ color: theme.ui.textSecondary }}
                  >
                    Jarak
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round(layerSpread * 100)}
                    onChange={(e) =>
                      onSetLayerSpread(Number(e.target.value) / 100)
                    }
                    aria-label="Vertical Layer Spread Percentage"
                    className="kubo-slider w-full"
                    style={{
                      color: theme.ui.sliderThumb,
                      backgroundColor: theme.ui.sliderTrack,
                      borderRadius: '999px',
                      height: '6px',
                    }}
                  />
                  <span
                    className="w-7 text-right tabular-nums"
                    style={{ color: theme.ui.textMuted }}
                  >
                    {Math.round(layerSpread * 100)}%
                  </span>
                </label>
              </div>
            )}

            {/* Row 2: Tactical Play Assistance Bar (Notes, Undo, Erase, Wheel, Smart Hint) */}
            <div className="grid grid-cols-5 gap-1.5">
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onToggleNotesMode();
                }}
                aria-pressed={notesMode}
                aria-label="Toggle Pencil Notes Mode"
                className="min-h-[38px] sm:min-h-[42px] px-1 py-1 rounded-xl text-[11px] sm:text-xs font-semibold flex items-center justify-center gap-1 transition-transform active:scale-95 overflow-hidden whitespace-nowrap"
                style={{
                  backgroundColor: notesMode
                    ? theme.ui.buttonActiveBg
                    : theme.ui.buttonBg,
                  color: notesMode
                    ? theme.ui.buttonActiveText
                    : theme.ui.buttonText,
                  border: `1.5px solid ${
                    notesMode ? theme.ui.accentBorder : theme.ui.panelBorder
                  }`,
                }}
              >
                <svg
                  viewBox="0 0 24 24"
                  className="w-3.5 h-3.5 shrink-0"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <path d="M12 20h9" />
                  <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
                </svg>
                <span>{notesMode ? 'Notes ON' : 'Notes'}</span>
              </button>

              <button
                type="button"
                tabIndex={-1}
                disabled={!canUndo}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onUndo();
                }}
                aria-label="Undo Last Move"
                className="min-h-[38px] sm:min-h-[42px] px-1 py-1 rounded-xl text-[11px] sm:text-xs font-semibold flex items-center justify-center gap-1 transition-transform active:scale-95 disabled:opacity-40 overflow-hidden whitespace-nowrap"
                style={{
                  backgroundColor: theme.ui.buttonBg,
                  color: theme.ui.buttonText,
                  border: `1px solid ${theme.ui.panelBorder}`,
                }}
              >
                <svg
                  viewBox="0 0 24 24"
                  className="w-3.5 h-3.5 shrink-0"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <path d="M3 7v6h6" />
                  <path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13" />
                </svg>
                <span>Undo</span>
              </button>

              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onPlaceDigit(0);
                }}
                aria-label="Erase Selected Cell"
                className="min-h-[38px] sm:min-h-[42px] px-1 py-1 rounded-xl text-[11px] sm:text-xs font-semibold flex items-center justify-center gap-1 transition-transform active:scale-95 overflow-hidden whitespace-nowrap"
                style={{
                  backgroundColor: theme.ui.buttonBg,
                  color: theme.ui.buttonText,
                  border: `1px solid ${theme.ui.panelBorder}`,
                }}
              >
                <svg
                  viewBox="0 0 24 24"
                  className="w-3.5 h-3.5 shrink-0"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <path d="M20 20H7L3 16C2 15 2 13 3 12L13 2L22 11L20 20Z" />
                  <line x1="6" y1="11" x2="13" y2="18" />
                </svg>
                <span>Erase</span>
              </button>

              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onOpenWheelFromDock();
                }}
                aria-label="Open Radial Number Wheel"
                className="min-h-[38px] sm:min-h-[42px] px-1 py-1 rounded-xl text-[11px] sm:text-xs font-semibold flex items-center justify-center gap-1 transition-transform active:scale-95 overflow-hidden whitespace-nowrap"
                style={{
                  backgroundColor: theme.ui.buttonBg,
                  color: theme.ui.buttonText,
                  border: `1px solid ${theme.ui.panelBorder}`,
                }}
              >
                <svg
                  viewBox="0 0 24 24"
                  className="w-3.5 h-3.5 shrink-0"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <circle cx="12" cy="12" r="9" />
                  <circle cx="12" cy="12" r="3" />
                </svg>
                <span>Wheel</span>
              </button>

              <button
                type="button"
                tabIndex={-1}
                data-testid="hud-smart-hint-button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onSmartHint();
                }}
                aria-label="Use Smart Hint"
                className="min-h-[38px] sm:min-h-[42px] px-1 py-1 rounded-xl text-[11px] sm:text-xs font-semibold flex items-center justify-center gap-1 transition-transform active:scale-95 overflow-hidden whitespace-nowrap"
                style={{
                  backgroundColor: theme.ui.accentSoftBg,
                  color: theme.ui.textPrimary,
                  border: `1.5px solid ${theme.ui.accentBorder}`,
                }}
              >
                <svg
                  viewBox="0 0 24 24"
                  className="w-3.5 h-3.5 shrink-0"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <path d="M9 18h6" />
                  <path d="M10 22h4" />
                  <path d="M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z" />
                </svg>
                <span>Hint</span>
              </button>
            </div>

            {/* Row 3: Ergonomic Digit Keypad with Auto-Disable when remaining === 0 */}
            <div
              className={
                mode === 'cube4'
                  ? 'grid grid-cols-4 gap-1.5'
                  : 'grid grid-cols-5 sm:grid-cols-9 gap-1.5'
              }
              role="group"
              aria-label="Number Input Keypad"
            >
              {digits.map((digit) => {
                const remaining = remainingCounts[digit] ?? 0;
                const isCompleted = remaining === 0;
                const isSelectedVal =
                  selectedCell && !notesMode && selectedCell.value === digit;
                const isNoteVal =
                  selectedCell &&
                  notesMode &&
                  selectedCell.notes.includes(digit);
                const isFastLocked = fastInputMode && fastInputDigit === digit;
                const isMemoryGlow = activeDigit === digit;
                const isActive = Boolean(
                  isSelectedVal || isNoteVal || isFastLocked
                );

                return (
                  <button
                    key={digit}
                    type="button"
                    tabIndex={-1}
                    disabled={isCompleted && !isSelectedVal}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onPlaceDigit(digit);
                    }}
                    aria-label={`Place Digit ${digit} (${remaining} remaining)`}
                    className="relative min-h-[42px] sm:min-h-[48px] rounded-xl font-mono flex flex-col items-center justify-center transition-all active:scale-95 shadow-sm disabled:cursor-not-allowed"
                    style={{
                      backgroundColor: isActive
                        ? theme.ui.buttonActiveBg
                        : isMemoryGlow
                        ? theme.ui.accentSoftBg
                        : theme.ui.buttonBg,
                      color: isActive
                        ? theme.ui.buttonActiveText
                        : isMemoryGlow
                        ? theme.ui.textPrimary
                        : theme.ui.buttonText,
                      border: `1.5px solid ${
                        isActive || isMemoryGlow
                          ? theme.ui.accentBorder
                          : theme.ui.panelBorder
                      }`,
                      boxShadow:
                        isActive || isMemoryGlow
                          ? `0 0 14px ${theme.ui.accentSoftBg}`
                          : undefined,
                      opacity: isCompleted && !isActive ? 0.38 : 1,
                    }}
                  >
                    {(isMemoryGlow || isFastLocked) && (
                      <span
                        className="absolute top-1 right-1.5 w-1.5 h-1.5 rounded-full"
                        style={{
                          backgroundColor: isActive
                            ? theme.ui.buttonActiveText
                            : theme.ui.accentBg,
                        }}
                        aria-hidden="true"
                      />
                    )}
                    <span className="text-base sm:text-lg font-extrabold leading-none tabular-nums">
                      {digit}
                    </span>
                    <span className="text-[10px] opacity-80 leading-none mt-0.5 tabular-nums">
                      {isCompleted ? '✓ Penuh' : `${remaining} sisa`}
                    </span>
                  </button>
                );
              })}

              {/* 10th Slot Fast Del Button on Mobile 5x2 Grid for Monolith 9x9 */}
              {mode === 'classic9' && (
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onPlaceDigit(0);
                  }}
                  aria-label="Quick Delete Digit"
                  className="sm:hidden min-h-[42px] rounded-xl font-mono text-xs font-bold flex flex-col items-center justify-center transition-transform active:scale-95 shadow-sm"
                  style={{
                    backgroundColor: theme.ui.dangerBg,
                    color: theme.ui.dangerText,
                    border: `1.5px solid ${theme.ui.dangerBorder}`,
                  }}
                >
                  <span>Del</span>
                  <span className="text-[10px] opacity-80 font-normal mt-0.5">
                    Hapus
                  </span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
