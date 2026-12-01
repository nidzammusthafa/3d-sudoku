'use client';

import React from 'react';
import { THEMES, THEME_ORDER, ThemeConfig } from '../game/themes';
import { Difficulty, GameMode, GameThemeId } from '../game/types';

interface TitleScreenProps {
  mode: GameMode;
  difficulty: Difficulty;
  themeId: GameThemeId;
  theme: ThemeConfig;
  onSelectMode: (mode: GameMode) => void;
  onSelectDifficulty: (diff: Difficulty) => void;
  onSelectTheme: (themeId: GameThemeId) => void;
  onStartGame: () => void;
}

export default function TitleScreen({
  mode,
  difficulty,
  themeId,
  theme,
  onSelectMode,
  onSelectDifficulty,
  onSelectTheme,
  onStartGame,
}: TitleScreenProps) {
  return (
    <div
      className="fixed inset-0 z-30 flex flex-col justify-between p-4 sm:p-8 pointer-events-none"
      style={{
        paddingTop: 'max(1rem, env(safe-area-inset-top))',
        paddingBottom: 'max(1rem, env(safe-area-inset-bottom))',
      }}
    >
      {/* Top negative-space header / subtle acoustic profile indicator */}
      <div className="flex items-center justify-between w-full max-w-6xl mx-auto">
        <div
          className="text-xs font-mono tracking-wider uppercase px-3 py-1.5 rounded-lg"
          style={{
            backgroundColor: theme.ui.panelBg,
            color: theme.ui.textSecondary,
            border: `1px solid ${theme.ui.panelBorder}`,
          }}
        >
          {theme.badgeText}
        </div>
        <div
          className="hidden sm:block text-xs font-mono"
          style={{ color: theme.ui.textMuted }}
        >
          {theme.subtitle}
        </div>
      </div>

      {/* Mobile-First Thumb-Zone / Asymmetric Desktop Left Card over Negative Space */}
      <div className="w-full max-w-6xl mx-auto mt-auto lg:my-auto flex flex-col lg:flex-row items-center lg:items-end justify-between gap-4 sm:gap-6">
        <div
          className="w-full max-w-md rounded-2xl p-4 sm:p-7 shadow-2xl pointer-events-auto"
          style={{
            backgroundColor: theme.ui.panelBg,
            border: `1.5px solid ${theme.ui.panelBorder}`,
            color: theme.ui.textPrimary,
          }}
        >
          {/* Bespoke Inline SVG Architectural 3D Title Lockup */}
          <div className="flex items-center gap-3 mb-2.5 sm:mb-3">
            <svg
              viewBox="0 0 64 64"
              className="w-10 h-10 sm:w-12 sm:h-12 shrink-0"
              aria-hidden="true"
            >
              {/* Isometric 3D Cube Emblem */}
              <polygon
                points="32,6 56,19 32,32 8,19"
                fill={theme.ui.accentBg}
              />
              <polygon
                points="8,19 32,32 32,58 8,45"
                fill={theme.ui.buttonBg}
                stroke={theme.ui.accentBorder}
                strokeWidth="2"
              />
              <polygon
                points="56,19 32,32 32,58 56,45"
                fill={theme.ui.panelBgSolid}
                stroke={theme.ui.accentBorder}
                strokeWidth="2"
              />
              {/* Internal 2x2 Isometric Grid Lines */}
              <line
                x1="20"
                y1="12.5"
                x2="44"
                y2="25.5"
                stroke={theme.ui.textPrimary}
                strokeOpacity="0.45"
                strokeWidth="1.5"
              />
              <line
                x1="44"
                y1="12.5"
                x2="20"
                y2="25.5"
                stroke={theme.ui.textPrimary}
                strokeOpacity="0.45"
                strokeWidth="1.5"
              />
              <circle cx="32" cy="19" r="3" fill={theme.ui.textPrimary} />
            </svg>

            <div>
              <h1 className="text-2xl sm:text-4xl font-bold tracking-tight leading-none">
                KUBO
              </h1>
              <p
                className="text-xs sm:text-sm font-medium mt-0.5 sm:mt-1"
                style={{ color: theme.ui.textSecondary }}
              >
                Architectural 3D Spatial Sudoku
              </p>
            </div>
          </div>

          {/* 1. Theme & Sound Variant Selector */}
          <div className="mt-3 sm:mt-4">
            <div
              className="text-[11px] sm:text-xs font-semibold uppercase tracking-wider mb-1.5"
              style={{ color: theme.ui.textMuted }}
            >
              Atmosphere & Audio Synth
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
                    className="min-h-[44px] px-2 py-1.5 rounded-xl text-xs font-semibold transition-transform active:scale-95 flex flex-col items-center justify-center whitespace-nowrap"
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
                    <span className="text-[10px] opacity-80 font-normal">
                      {id === 'normal'
                        ? 'Marimba'
                        : id === 'battle'
                        ? 'Ordnance'
                        : 'Pastel'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Spatial Structure Mode Selector */}
          <div className="mt-3 sm:mt-4">
            <div
              className="text-[11px] sm:text-xs font-semibold uppercase tracking-wider mb-1.5"
              style={{ color: theme.ui.textMuted }}
            >
              Spatial Structure
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onSelectMode('cube4')}
                aria-pressed={mode === 'cube4'}
                className="min-h-[48px] px-3 py-1.5 rounded-xl text-left transition-transform active:scale-95 flex flex-col justify-center"
                style={{
                  backgroundColor:
                    mode === 'cube4'
                      ? theme.ui.buttonActiveBg
                      : theme.ui.buttonBg,
                  color:
                    mode === 'cube4'
                      ? theme.ui.buttonActiveText
                      : theme.ui.buttonText,
                  border: `1.5px solid ${
                    mode === 'cube4'
                      ? theme.ui.accentBorder
                      : theme.ui.panelBorder
                  }`,
                }}
              >
                <span className="text-xs sm:text-sm font-bold whitespace-nowrap">
                  Cube 4×4×4
                </span>
                <span className="text-[11px] opacity-85 whitespace-nowrap">
                  64 Cells · 3D Pillars
                </span>
              </button>

              <button
                type="button"
                onClick={() => onSelectMode('classic9')}
                aria-pressed={mode === 'classic9'}
                className="min-h-[48px] px-3 py-1.5 rounded-xl text-left transition-transform active:scale-95 flex flex-col justify-center"
                style={{
                  backgroundColor:
                    mode === 'classic9'
                      ? theme.ui.buttonActiveBg
                      : theme.ui.buttonBg,
                  color:
                    mode === 'classic9'
                      ? theme.ui.buttonActiveText
                      : theme.ui.buttonText,
                  border: `1.5px solid ${
                    mode === 'classic9'
                      ? theme.ui.accentBorder
                      : theme.ui.panelBorder
                  }`,
                }}
              >
                <span className="text-xs sm:text-sm font-bold whitespace-nowrap">
                  Monolith 9×9
                </span>
                <span className="text-[11px] opacity-85 whitespace-nowrap">
                  81 Cells · Classic 3D
                </span>
              </button>
            </div>
          </div>

          {/* 3. Difficulty Selector */}
          <div className="mt-3 sm:mt-4">
            <div
              className="text-[11px] sm:text-xs font-semibold uppercase tracking-wider mb-1.5"
              style={{ color: theme.ui.textMuted }}
            >
              Difficulty
            </div>
            <div className="grid grid-cols-3 gap-2">
              {(['calm', 'balanced', 'master'] as Difficulty[]).map((diff) => {
                const active = difficulty === diff;
                const label =
                  diff === 'calm'
                    ? 'Calm'
                    : diff === 'balanced'
                    ? 'Balanced'
                    : 'Master';
                return (
                  <button
                    key={diff}
                    type="button"
                    onClick={() => onSelectDifficulty(diff)}
                    aria-pressed={active}
                    className="min-h-[44px] px-3 py-1.5 rounded-xl text-xs font-semibold transition-transform active:scale-95 whitespace-nowrap"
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
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Primary Start CTA */}
          <button
            type="button"
            data-start="true"
            onClick={onStartGame}
            className="mt-4 sm:mt-5 w-full min-h-[48px] sm:min-h-[52px] rounded-xl font-bold text-sm sm:text-base tracking-wide shadow-lg transition-transform active:scale-98 flex items-center justify-center gap-2 cursor-pointer"
            style={{
              backgroundColor: theme.ui.accentBg,
              color: theme.ui.accentText,
              border: `1.5px solid ${theme.ui.accentBorder}`,
            }}
          >
            <span>Start Puzzle</span>
            <span aria-hidden="true">→</span>
          </button>
        </div>
      </div>

      {/* Single flat borderless control hint line in the bottom safe margin */}
      <div
        className="w-full text-center text-[11px] sm:text-xs font-mono tracking-tight truncate mt-2"
        style={{ color: theme.ui.textSecondary }}
      >
        Tap Select · Drag Orbit · + / - Zoom · F Fit View · 1–9 Place · N Notes ·
        Z Undo · H Hint · P Pause
      </div>
    </div>
  );
}
