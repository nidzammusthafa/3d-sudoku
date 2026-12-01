'use client';

import React from 'react';
import { THEMES, THEME_ORDER, ThemeConfig } from '../game/themes';
import {
  GameMode,
  GameState,
  GameThemeId,
  RunSnapshot,
} from '../game/types';
import { formatDuration } from './HudOverlay';

interface StatusModalProps {
  gameState: GameState;
  themeId: GameThemeId;
  theme: ThemeConfig;
  mode: GameMode;
  snapshot: RunSnapshot;
  onSelectTheme: (id: GameThemeId) => void;
  onResume: () => void;
  onRestart: () => void;
  onSwitchMode: (mode: GameMode) => void;
  onReturnToTitle: () => void;
}

export default function StatusModal({
  gameState,
  themeId,
  theme,
  mode,
  snapshot,
  onSelectTheme,
  onResume,
  onRestart,
  onSwitchMode,
  onReturnToTitle,
}: StatusModalProps) {
  if (gameState !== 'paused' && gameState !== 'gameover') return null;

  const isVictory = gameState === 'gameover';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-auto"
      style={{
        backgroundColor: 'rgba(6, 10, 18, 0.72)',
      }}
      role="dialog"
      aria-modal="true"
      aria-label={isVictory ? 'Puzzle Solved Victory Modal' : 'Game Paused Modal'}
    >
      <div
        className="w-full max-w-md rounded-2xl p-6 shadow-2xl flex flex-col gap-5"
        style={{
          backgroundColor: theme.ui.panelBgSolid,
          border: `1.5px solid ${theme.ui.panelBorder}`,
          color: theme.ui.textPrimary,
        }}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div
              className="text-xs font-mono uppercase tracking-wider"
              style={{ color: theme.ui.textMuted }}
            >
              {isVictory ? 'Architectural Mastery' : 'System Paused'}
            </div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight mt-0.5 whitespace-nowrap">
              {isVictory ? 'Structure Complete' : 'KUBO Paused'}
            </h2>
          </div>

          <div
            className="px-2.5 py-1 rounded-lg text-xs font-mono font-semibold capitalize whitespace-nowrap shrink-0"
            style={{
              backgroundColor: theme.ui.buttonBg,
              color: theme.ui.textSecondary,
              border: `1px solid ${theme.ui.panelBorder}`,
            }}
          >
            {snapshot.mode === 'cube4' ? '4×4×4' : '9×9'} ·{' '}
            {snapshot.difficulty}
          </div>
        </div>

        {/* 3 Mastery / Run Telemetry Tiles (tabular-nums) */}
        <div className="grid grid-cols-3 gap-2.5">
          <div
            className="rounded-xl p-3 flex flex-col"
            style={{
              backgroundColor: theme.ui.buttonBg,
              border: `1px solid ${theme.ui.panelBorder}`,
            }}
          >
            <span
              className="text-[11px] font-mono uppercase"
              style={{ color: theme.ui.textMuted }}
            >
              Clear Time
            </span>
            <span className="text-xl font-bold font-mono tabular-nums mt-1">
              {formatDuration(snapshot.elapsedSeconds)}
            </span>
          </div>

          <div
            className="rounded-xl p-3 flex flex-col"
            style={{
              backgroundColor: theme.ui.buttonBg,
              border: `1px solid ${theme.ui.panelBorder}`,
            }}
          >
            <span
              className="text-[11px] font-mono uppercase"
              style={{ color: theme.ui.textMuted }}
            >
              Total Moves
            </span>
            <span className="text-xl font-bold font-mono tabular-nums mt-1">
              {snapshot.movesCount}
            </span>
          </div>

          <div
            className="rounded-xl p-3 flex flex-col"
            style={{
              backgroundColor: theme.ui.buttonBg,
              border: `1px solid ${theme.ui.panelBorder}`,
            }}
          >
            <span
              className="text-[11px] font-mono uppercase"
              style={{ color: theme.ui.textMuted }}
            >
              Hints Used
            </span>
            <span className="text-xl font-bold font-mono tabular-nums mt-1">
              {snapshot.hintsUsed}
            </span>
          </div>
        </div>

        {/* Real-Time Theme Switcher inside Modal */}
        <div>
          <div
            className="text-xs font-semibold uppercase tracking-wider mb-2"
            style={{ color: theme.ui.textMuted }}
          >
            Theme & Sound Profile
          </div>
          <div className="grid grid-cols-3 gap-2">
            {THEME_ORDER.map((id) => {
              const t = THEMES[id];
              const active = themeId === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onSelectTheme(id)}
                  aria-pressed={active}
                  className="min-h-[44px] px-2.5 py-2 rounded-xl text-xs font-semibold transition-transform active:scale-95 flex flex-col items-center justify-center whitespace-nowrap"
                  style={{
                    backgroundColor: active
                      ? theme.ui.buttonActiveBg
                      : theme.ui.buttonBg,
                    color: active
                      ? theme.ui.buttonActiveText
                      : theme.ui.buttonText,
                    border: `1.5px solid ${
                      active ? theme.ui.accentBorder : theme.ui.panelBorder
                    }`,
                  }}
                >
                  <span>{t.shortLabel}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col gap-2.5">
          {!isVictory ? (
            <button
              type="button"
              onClick={onResume}
              className="w-full min-h-[48px] rounded-xl font-bold text-sm tracking-wide shadow-md transition-transform active:scale-98"
              style={{
                backgroundColor: theme.ui.accentBg,
                color: theme.ui.accentText,
                border: `1.5px solid ${theme.ui.accentBorder}`,
              }}
            >
              Resume Game
            </button>
          ) : (
            <button
              type="button"
              data-start="true"
              onClick={onRestart}
              className="w-full min-h-[48px] rounded-xl font-bold text-sm tracking-wide shadow-md transition-transform active:scale-98"
              style={{
                backgroundColor: theme.ui.accentBg,
                color: theme.ui.accentText,
                border: `1.5px solid ${theme.ui.accentBorder}`,
              }}
            >
              Play New Puzzle
            </button>
          )}

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onRestart}
              className="min-h-[44px] rounded-xl font-semibold text-xs transition-transform active:scale-95"
              style={{
                backgroundColor: theme.ui.buttonBg,
                color: theme.ui.buttonText,
                border: `1px solid ${theme.ui.panelBorder}`,
              }}
            >
              New {mode === 'cube4' ? '4×4×4' : '9×9'} Puzzle
            </button>

            <button
              type="button"
              onClick={() =>
                onSwitchMode(mode === 'cube4' ? 'classic9' : 'cube4')
              }
              className="min-h-[44px] rounded-xl font-semibold text-xs transition-transform active:scale-95"
              style={{
                backgroundColor: theme.ui.buttonBg,
                color: theme.ui.buttonText,
                border: `1px solid ${theme.ui.panelBorder}`,
              }}
            >
              Switch to {mode === 'cube4' ? 'Monolith 9×9' : 'Cube 4×4×4'}
            </button>
          </div>

          <button
            type="button"
            onClick={onReturnToTitle}
            className="w-full min-h-[44px] rounded-xl font-semibold text-xs transition-transform active:scale-95"
            style={{
              backgroundColor: 'transparent',
              color: theme.ui.textSecondary,
              border: `1px solid ${theme.ui.panelBorder}`,
            }}
          >
            Return to Title Screen
          </button>
        </div>
      </div>
    </div>
  );
}
