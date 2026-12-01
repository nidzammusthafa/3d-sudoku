'use client';

import React from 'react';
import { ThemeConfig } from '../game/themes';
import {
  CameraPreset,
  CellData,
  Difficulty,
  GameMode,
  HubTab,
} from '../game/types';

interface HudOverlayProps {
  mode: GameMode;
  difficulty: Difficulty;
  theme: ThemeConfig;
  cells: CellData[];
  selectedCell: CellData | null;
  elapsedSeconds: number;
  notesMode: boolean;
  canUndo: boolean;
  muted: boolean;
  cameraPreset: CameraPreset;
  zoomPercent: number;
  activeLayer: number | null;
  layerSpread: number;
  dockCollapsed: boolean;
  remainingCounts: Record<number, number>;
  isDailyChallenge?: boolean;
  isAuthenticated?: boolean;
  onPlaceDigit: (digit: number) => void;
  onToggleNotesMode: () => void;
  onUndo: () => void;
  onSmartHint: () => void;
  onOpenWheelFromDock: () => void;
  onCycleTheme: () => void;
  onCycleCamera: () => void;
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

export default function HudOverlay({
  mode,
  difficulty,
  theme,
  cells,
  selectedCell,
  elapsedSeconds,
  notesMode,
  canUndo,
  muted,
  cameraPreset,
  zoomPercent,
  activeLayer,
  layerSpread,
  dockCollapsed,
  remainingCounts,
  isDailyChallenge = false,
  isAuthenticated = false,
  onPlaceDigit,
  onToggleNotesMode,
  onUndo,
  onSmartHint,
  onOpenWheelFromDock,
  onCycleTheme,
  onCycleCamera,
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

  return (
    <div
      className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between"
      style={{
        paddingTop: 'max(0.5rem, env(safe-area-inset-top))',
        paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom))',
        paddingLeft: 'max(0.5rem, env(safe-area-inset-left))',
        paddingRight: 'max(0.5rem, env(safe-area-inset-right))',
      }}
    >
      {/* TOP PERIMETER BAR: Telemetry Cluster (Left) + Utility Cluster (Right) */}
      <div className="w-full max-w-5xl mx-auto flex items-center justify-between gap-1.5 sm:gap-2 px-1">
        {/* Left Telemetry Cluster */}
        <div
          className="pointer-events-auto flex items-center gap-2 sm:gap-3.5 px-2.5 sm:px-3 py-1.5 rounded-xl shadow-lg min-h-[46px]"
          style={{
            backgroundColor: theme.ui.panelBg,
            border: `1.5px solid ${theme.ui.panelBorder}`,
            color: theme.ui.textPrimary,
          }}
        >
          <div className="flex items-center gap-1.5">
            <svg
              viewBox="0 0 24 24"
              className="w-5 h-5 shrink-0"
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
            <span className="font-bold text-sm tracking-tight hidden sm:inline">
              KUBO
            </span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 text-xs font-mono tabular-nums whitespace-nowrap">
            <span
              className="font-semibold"
              data-testid="hud-progress"
              aria-label="Solved Cells Progress"
            >
              {filledCells}/{totalCells}
            </span>
            <span aria-hidden="true" style={{ color: theme.ui.textMuted }}>
              ·
            </span>
            <span
              className="font-semibold"
              data-testid="hud-timer"
              aria-label="Elapsed Time"
            >
              {formatDuration(elapsedSeconds)}
            </span>
            <span
              aria-hidden="true"
              className="hidden md:inline"
              style={{ color: theme.ui.textMuted }}
            >
              ·
            </span>
            <span
              className="hidden md:inline capitalize"
              style={{ color: theme.ui.textSecondary }}
            >
              {mode === 'cube4' ? '4×4×4' : '9×9'} {difficulty}
            </span>
            {isDailyChallenge && (
              <span
                className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold"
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
              className="px-2 py-0.5 rounded-md text-[11px] font-bold font-mono tabular-nums whitespace-nowrap"
              style={{
                backgroundColor: theme.ui.dangerBg,
                color: theme.ui.dangerText,
                border: `1px solid ${theme.ui.dangerBorder}`,
              }}
              role="status"
            >
              {conflictCount} Conflict{conflictCount > 1 ? 's' : ''}
            </div>
          )}
        </div>

        {/* Right Quick Utility Controls (Zoom, Theme, Camera, Mute, Pause) */}
        <div
          className="pointer-events-auto flex items-center gap-1 p-1 rounded-xl shadow-lg"
          style={{
            backgroundColor: theme.ui.panelBg,
            border: `1.5px solid ${theme.ui.panelBorder}`,
          }}
        >
          {/* Desktop Quick Board Zoom Controls (- / 100% Fit / +) with Keyboard Shortcut Tooltips */}
          <div
            className="hidden sm:flex items-center gap-0.5 pr-1 mr-0.5 border-r"
            style={{ borderColor: theme.ui.panelBorder }}
            role="group"
            aria-label="Board Zoom Controls"
          >
            <button
              type="button"
              tabIndex={-1}
              title="Zoom Out (Shortcut: -)"
              onClick={(e) => {
                e.currentTarget.blur();
                onZoomOut();
              }}
              aria-label="Zoom Out Board"
              className="min-h-[40px] min-w-[36px] px-2 rounded-lg text-sm font-mono font-bold flex items-center justify-center transition-transform active:scale-95"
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
              title="Reset Zoom to Fit (Shortcut: F)"
              onClick={(e) => {
                e.currentTarget.blur();
                onResetZoom();
              }}
              aria-label="Reset Board Zoom"
              data-testid="hud-zoom-percent"
              className="min-h-[40px] min-w-[52px] px-2 rounded-lg text-xs font-mono font-semibold tabular-nums flex items-center justify-center transition-transform active:scale-95 whitespace-nowrap"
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
              title="Zoom In (Shortcut: +)"
              onClick={(e) => {
                e.currentTarget.blur();
                onZoomIn();
              }}
              aria-label="Zoom In Board"
              className="min-h-[40px] min-w-[36px] px-2 rounded-lg text-sm font-mono font-bold flex items-center justify-center transition-transform active:scale-95"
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
              onCycleTheme();
            }}
            aria-label={`Switch Theme (Current: ${theme.shortLabel})`}
            className="min-h-[44px] min-w-[44px] px-2.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-transform active:scale-95 whitespace-nowrap"
            style={{
              backgroundColor: theme.ui.buttonBg,
              color: theme.ui.buttonText,
            }}
          >
            <svg
              viewBox="0 0 24 24"
              className="w-4 h-4 shrink-0"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <circle cx="12" cy="12" r="9" />
              <path d="M12 3a9 9 0 0 1 0 18Z" fill="currentColor" />
            </svg>
            <span className="hidden md:inline">{theme.shortLabel}</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onCycleCamera();
            }}
            aria-label={`Switch Camera View (Current: ${cameraPreset.toUpperCase()})`}
            className="min-h-[44px] min-w-[44px] px-2.5 rounded-lg text-xs font-mono font-semibold flex items-center justify-center gap-1 transition-transform active:scale-95 whitespace-nowrap"
            style={{
              backgroundColor: theme.ui.buttonBg,
              color: theme.ui.buttonText,
            }}
          >
            <svg
              viewBox="0 0 24 24"
              className="w-4 h-4 shrink-0"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path d="M12 3L4 7.5v9L12 21l8-4.5v-9L12 3z" />
              <path d="M12 12l8-4.5M12 12v9M12 12L4 7.5" />
            </svg>
            <span className="uppercase">{cameraPreset}</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            aria-label={muted ? 'Unmute Audio' : 'Mute Audio'}
            aria-pressed={muted}
            className="min-h-[44px] min-w-[44px] rounded-lg flex items-center justify-center transition-transform active:scale-95"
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
                className="w-4 h-4"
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
                className="w-4 h-4"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path d="M11 5L6 9H2v6h4l5 4V5z" />
                <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
              </svg>
            )}
          </button>

          <button
            type="button"
            tabIndex={-1}
            title="Login, Statistik & Papan Ranking (Shortcut: L)"
            data-testid="hud-open-hub"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenHub('ranking');
            }}
            aria-label="Open Ranking and Statistics Hub"
            className="min-h-[44px] min-w-[44px] px-2.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-transform active:scale-95 whitespace-nowrap"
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
              className="w-4 h-4 shrink-0"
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
            <span className="hidden lg:inline">Rank</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onPause();
            }}
            aria-label="Pause Game"
            className="min-h-[44px] min-w-[44px] rounded-lg flex items-center justify-center transition-transform active:scale-95"
            style={{
              backgroundColor: theme.ui.buttonBg,
              color: theme.ui.buttonText,
            }}
          >
            <svg
              viewBox="0 0 24 24"
              className="w-4 h-4"
              fill="currentColor"
              aria-hidden="true"
            >
              <rect x="6" y="4" width="4" height="16" rx="1" />
              <rect x="14" y="4" width="4" height="16" rx="1" />
            </svg>
          </button>
        </div>
      </div>

      {/* BOTTOM COLLAPSIBLE TOUCH DOCK (Zero Viewport Occlusion) */}
      <div className="w-full max-w-2xl mx-auto flex flex-col items-center px-1">
        {/* Collapse / Expand Drawer Handle + Mobile Thumb Zoom Bar */}
        <div className="pointer-events-auto flex items-center justify-center flex-wrap gap-1.5 mb-1">
          {selectedCell && (
            <div
              className="min-h-[36px] px-2.5 py-1 rounded-lg text-[11px] font-mono tabular-nums shadow flex items-center whitespace-nowrap"
              style={{
                backgroundColor: theme.ui.panelBg,
                color: theme.ui.textSecondary,
                border: `1px solid ${theme.ui.panelBorder}`,
              }}
            >
              {mode === 'cube4'
                ? `L${selectedCell.y + 1} · R${selectedCell.z + 1} · C${
                    selectedCell.x + 1
                  }`
                : `R${selectedCell.z + 1} · C${selectedCell.x + 1}`}
              {selectedCell.given ? ' · Fixed' : ''}
            </div>
          )}

          {/* Mobile Thumb-Friendly Zoom Controls (visible on < 640px) */}
          <div
            className="sm:hidden flex items-center gap-0.5 p-0.5 rounded-lg shadow"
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
              className="min-h-[34px] min-w-[34px] rounded-md text-xs font-mono font-bold flex items-center justify-center active:scale-95"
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
              className="min-h-[34px] px-2 rounded-md text-[11px] font-mono font-semibold tabular-nums flex items-center justify-center active:scale-95"
              style={{
                backgroundColor:
                  zoomPercent !== 100
                    ? theme.ui.accentSoftBg
                    : 'transparent',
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
              className="min-h-[34px] min-w-[34px] rounded-md text-xs font-mono font-bold flex items-center justify-center active:scale-95"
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
            className="min-h-[36px] px-3 py-1 rounded-lg text-xs font-semibold shadow flex items-center gap-1.5 transition-transform active:scale-95 whitespace-nowrap"
            style={{
              backgroundColor: theme.ui.panelBg,
              color: theme.ui.textSecondary,
              border: `1px solid ${theme.ui.panelBorder}`,
            }}
          >
            <span>{dockCollapsed ? '▴ Show Controls' : '▾ Hide Controls'}</span>
          </button>
        </div>

        {/* Main Touch Dock Container */}
        {!dockCollapsed && (
          <div
            className="pointer-events-auto w-full rounded-2xl p-2.5 sm:p-3 shadow-2xl flex flex-col gap-2"
            style={{
              backgroundColor: theme.ui.panelBg,
              border: `1.5px solid ${theme.ui.panelBorder}`,
              color: theme.ui.textPrimary,
            }}
          >
            {/* Row 1 (Cube 4x4x4 Only): Layer Focus & Vertical Layer Spread Slider */}
            {mode === 'cube4' && (
              <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 pb-1.5 border-b border-current/10">
                {/* Layer Focus Pills (Functional Buttons) */}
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
                    className="min-h-[38px] px-2.5 rounded-lg text-xs font-mono font-semibold transition-colors whitespace-nowrap"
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
                      className="min-h-[38px] min-w-[38px] px-2 rounded-lg text-xs font-mono font-semibold transition-colors whitespace-nowrap"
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

                {/* Vertical Layer Spread Slider */}
                <label className="flex items-center gap-2 flex-1 min-w-[140px] max-w-[240px] text-xs font-mono">
                  <span
                    className="whitespace-nowrap"
                    style={{ color: theme.ui.textSecondary }}
                  >
                    Spread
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
                    className="w-8 text-right tabular-nums"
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
                className="min-h-[46px] px-1.5 py-1 rounded-xl text-[11px] sm:text-xs font-semibold flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 transition-transform active:scale-95 overflow-hidden whitespace-nowrap"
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
                  className="w-4 h-4 shrink-0"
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
                className="min-h-[46px] px-1.5 py-1 rounded-xl text-[11px] sm:text-xs font-semibold flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 transition-transform active:scale-95 disabled:opacity-40 overflow-hidden whitespace-nowrap"
                style={{
                  backgroundColor: theme.ui.buttonBg,
                  color: theme.ui.buttonText,
                  border: `1px solid ${theme.ui.panelBorder}`,
                }}
              >
                <svg
                  viewBox="0 0 24 24"
                  className="w-4 h-4 shrink-0"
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
                className="min-h-[46px] px-1.5 py-1 rounded-xl text-[11px] sm:text-xs font-semibold flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 transition-transform active:scale-95 overflow-hidden whitespace-nowrap"
                style={{
                  backgroundColor: theme.ui.buttonBg,
                  color: theme.ui.buttonText,
                  border: `1px solid ${theme.ui.panelBorder}`,
                }}
              >
                <svg
                  viewBox="0 0 24 24"
                  className="w-4 h-4 shrink-0"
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
                className="min-h-[46px] px-1.5 py-1 rounded-xl text-[11px] sm:text-xs font-semibold flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 transition-transform active:scale-95 overflow-hidden whitespace-nowrap"
                style={{
                  backgroundColor: theme.ui.buttonBg,
                  color: theme.ui.buttonText,
                  border: `1px solid ${theme.ui.panelBorder}`,
                }}
              >
                <svg
                  viewBox="0 0 24 24"
                  className="w-4 h-4 shrink-0"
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
                onClick={(e) => {
                  e.currentTarget.blur();
                  onSmartHint();
                }}
                aria-label="Use Smart Hint"
                className="min-h-[46px] px-1.5 py-1 rounded-xl text-[11px] sm:text-xs font-semibold flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 transition-transform active:scale-95 overflow-hidden whitespace-nowrap"
                style={{
                  backgroundColor: theme.ui.accentSoftBg,
                  color: theme.ui.textPrimary,
                  border: `1.5px solid ${theme.ui.accentBorder}`,
                }}
              >
                <svg
                  viewBox="0 0 24 24"
                  className="w-4 h-4 shrink-0"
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

            {/* Row 3: Ergonomic Digit Keypad (FR-06: 4-col for Cube 4x4x4; 5x2 on Mobile & 9x1 on Desktop for Monolith 9x9) */}
            <div
              className={
                mode === 'cube4'
                  ? 'grid grid-cols-4 gap-2'
                  : 'grid grid-cols-5 sm:grid-cols-9 gap-1.5'
              }
              role="group"
              aria-label="Number Input Keypad"
            >
              {digits.map((digit) => {
                const remaining = remainingCounts[digit] ?? 0;
                const isSelectedVal =
                  selectedCell &&
                  !notesMode &&
                  selectedCell.value === digit;
                const isNoteVal =
                  selectedCell &&
                  notesMode &&
                  selectedCell.notes.includes(digit);
                const isActive = Boolean(isSelectedVal || isNoteVal);

                return (
                  <button
                    key={digit}
                    type="button"
                    tabIndex={-1}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onPlaceDigit(digit);
                    }}
                    aria-label={`Place Digit ${digit} (${remaining} remaining)`}
                    className="min-h-[48px] sm:min-h-[52px] rounded-xl font-mono flex flex-col items-center justify-center transition-transform active:scale-95 shadow-sm"
                    style={{
                      backgroundColor: isActive
                        ? theme.ui.buttonActiveBg
                        : theme.ui.buttonBg,
                      color: isActive
                        ? theme.ui.buttonActiveText
                        : theme.ui.buttonText,
                      border: `1.5px solid ${
                        isActive ? theme.ui.accentBorder : theme.ui.panelBorder
                      }`,
                      opacity: remaining === 0 && !isActive ? 0.55 : 1,
                    }}
                  >
                    <span className="text-base sm:text-lg font-bold leading-none tabular-nums">
                      {digit}
                    </span>
                    <span className="text-[10px] opacity-75 leading-none mt-1 tabular-nums">
                      {remaining} left
                    </span>
                  </button>
                );
              })}

              {/* 10th Slot Fast Del Button on Mobile 5x2 Grid for Monolith 9x9 (FR-06) */}
              {mode === 'classic9' && (
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onPlaceDigit(0);
                  }}
                  aria-label="Quick Delete Digit"
                  className="sm:hidden min-h-[48px] rounded-xl font-mono text-xs font-bold flex flex-col items-center justify-center transition-transform active:scale-95 shadow-sm"
                  style={{
                    backgroundColor: theme.ui.dangerBg,
                    color: theme.ui.dangerText,
                    border: `1.5px solid ${theme.ui.dangerBorder}`,
                  }}
                >
                  <span>Del</span>
                  <span className="text-[10px] opacity-80 font-normal mt-0.5">
                    Clear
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
