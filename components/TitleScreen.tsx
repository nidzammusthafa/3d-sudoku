'use client';

import React from 'react';
import { getArchitectRankTier, getDailyChallengeInfo } from '../game/careerEngine';
import { THEMES, THEME_ORDER, ThemeConfig } from '../game/themes';
import {
  Difficulty,
  GameMode,
  GameThemeId,
  HubTab,
  UserProfileData,
} from '../game/types';

interface TitleScreenProps {
  mode: GameMode;
  difficulty: Difficulty;
  themeId: GameThemeId;
  theme: ThemeConfig;
  isAuthenticated: boolean;
  profile: UserProfileData;
  onSelectMode: (mode: GameMode) => void;
  onSelectDifficulty: (diff: Difficulty) => void;
  onSelectTheme: (themeId: GameThemeId) => void;
  onStartGame: () => void;
  onStartDailyChallenge: (
    mode: GameMode,
    difficulty: Difficulty,
    seed: number,
    dateKey: string
  ) => void;
  onOpenHub: (tab: HubTab) => void;
}

export default function TitleScreen({
  mode,
  difficulty,
  themeId,
  theme,
  isAuthenticated,
  profile,
  onSelectMode,
  onSelectDifficulty,
  onSelectTheme,
  onStartGame,
  onStartDailyChallenge,
  onOpenHub,
}: TitleScreenProps) {
  const rankInfo = getArchitectRankTier(profile.totalScore);
  const dailyInfo = getDailyChallengeInfo();

  return (
    <div
      className="fixed inset-0 z-30 flex flex-col justify-between p-3 sm:p-7 pointer-events-none"
      style={{
        paddingTop: 'max(0.75rem, env(safe-area-inset-top))',
        paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))',
      }}
    >
      {/* Top Header: Theme Acoustic Badge + Quick Profile / Stats / Ranking Bar */}
      <div className="flex items-center justify-between gap-2 w-full max-w-6xl mx-auto">
        <div
          className="hidden sm:flex items-center gap-2 text-xs font-mono tracking-wider uppercase px-3 py-2 rounded-xl"
          style={{
            backgroundColor: theme.ui.panelBg,
            color: theme.ui.textSecondary,
            border: `1px solid ${theme.ui.panelBorder}`,
          }}
        >
          <span>{theme.badgeText}</span>
        </div>

        {/* Interactive Player Profile, Stats & Global Ranking Quick Bar */}
        <div className="pointer-events-auto flex items-center gap-1.5 ml-auto w-full sm:w-auto justify-between sm:justify-end">
          <button
            type="button"
            data-testid="title-open-profile"
            onClick={() => onOpenHub('profile')}
            className="min-h-[42px] px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-2 shadow-lg transition-transform active:scale-95"
            style={{
              backgroundColor: theme.ui.panelBg,
              color: theme.ui.textPrimary,
              border: `1.5px solid ${
                isAuthenticated ? theme.ui.accentBorder : theme.ui.panelBorder
              }`,
            }}
          >
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{
                backgroundColor: isAuthenticated ? '#34D399' : theme.ui.accentBg,
              }}
            />
            <span className="truncate max-w-[115px] sm:max-w-[160px]">
              {isAuthenticated ? profile.displayName : 'Login / Profil'}
            </span>
            <span
              className="hidden md:inline px-1.5 py-0.5 rounded text-[10px] font-mono"
              style={{
                backgroundColor: theme.ui.buttonBg,
                color: theme.ui.textSecondary,
              }}
            >
              {rankInfo.shortCode}
            </span>
          </button>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              data-testid="title-open-stats"
              onClick={() => onOpenHub('stats')}
              className="min-h-[42px] px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-lg transition-transform active:scale-95 whitespace-nowrap"
              style={{
                backgroundColor: theme.ui.panelBg,
                color: theme.ui.textPrimary,
                border: `1.5px solid ${theme.ui.panelBorder}`,
              }}
            >
              <svg
                viewBox="0 0 24 24"
                className="w-4 h-4 shrink-0"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path d="M18 20V10M12 20V4M6 20v-6" />
              </svg>
              <span>Statistik</span>
              <span
                className="px-1.5 py-0.2 rounded text-[10px] font-mono tabular-nums"
                style={{
                  backgroundColor: theme.ui.buttonBg,
                  color: theme.ui.textSecondary,
                }}
              >
                {profile.totalGamesWon}
              </span>
            </button>

            <button
              type="button"
              data-testid="title-open-ranking"
              onClick={() => onOpenHub('ranking')}
              className="min-h-[42px] px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-lg transition-transform active:scale-95 whitespace-nowrap"
              style={{
                backgroundColor: theme.ui.panelBg,
                color: theme.ui.textPrimary,
                border: `1.5px solid ${theme.ui.panelBorder}`,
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
              <span>Ranking</span>
            </button>
          </div>
        </div>
      </div>

      {/* Mobile-First Thumb-Zone / Asymmetric Desktop Left Card over Negative Space */}
      <div className="w-full max-w-6xl mx-auto mt-auto lg:my-auto flex flex-col lg:flex-row items-center lg:items-end justify-between gap-4 sm:gap-6">
        <div
          className="w-full max-w-md rounded-2xl p-4 sm:p-6 shadow-2xl pointer-events-auto"
          style={{
            backgroundColor: theme.ui.panelBg,
            border: `1.5px solid ${theme.ui.panelBorder}`,
            color: theme.ui.textPrimary,
          }}
        >
          {/* Bespoke Inline SVG Architectural 3D Title Lockup */}
          <div className="flex items-center justify-between gap-3 mb-2 sm:mb-3">
            <div className="flex items-center gap-3">
              <svg
                viewBox="0 0 64 64"
                className="w-10 h-10 sm:w-12 sm:h-12 shrink-0"
                aria-hidden="true"
              >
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
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight leading-none">
                  KUBO
                </h1>
                <p
                  className="text-xs font-medium mt-0.5"
                  style={{ color: theme.ui.textSecondary }}
                >
                  Architectural 3D Spatial Sudoku
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onOpenHub('achievements')}
              className="px-2.5 py-1.5 rounded-xl text-right font-mono transition-transform active:scale-95"
              style={{
                backgroundColor: theme.ui.buttonBg,
                border: `1px solid ${theme.ui.panelBorder}`,
              }}
            >
              <div
                className="text-[10px] uppercase tracking-wider font-bold"
                style={{ color: theme.ui.accentBg }}
              >
                {rankInfo.title}
              </div>
              <div
                className="text-xs font-extrabold tabular-nums"
                style={{ color: theme.ui.textPrimary }}
              >
                {profile.totalScore.toLocaleString()} pts
              </div>
            </button>
          </div>

          {/* 1. Theme & Sound Variant Selector */}
          <div className="mt-2.5 sm:mt-3.5">
            <div
              className="text-[11px] font-semibold uppercase tracking-wider mb-1.5"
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
                    className="min-h-[42px] px-2 py-1 rounded-xl text-xs font-semibold transition-transform active:scale-95 flex flex-col items-center justify-center whitespace-nowrap"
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
          <div className="mt-2.5 sm:mt-3.5">
            <div
              className="text-[11px] font-semibold uppercase tracking-wider mb-1.5"
              style={{ color: theme.ui.textMuted }}
            >
              Spatial Structure
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onSelectMode('cube4')}
                aria-pressed={mode === 'cube4'}
                className="min-h-[46px] px-3 py-1 rounded-xl text-left transition-transform active:scale-95 flex flex-col justify-center"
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
                className="min-h-[46px] px-3 py-1 rounded-xl text-left transition-transform active:scale-95 flex flex-col justify-center"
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
          <div className="mt-2.5 sm:mt-3.5">
            <div
              className="text-[11px] font-semibold uppercase tracking-wider mb-1.5"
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
                    className="min-h-[42px] px-3 py-1 rounded-xl text-xs font-semibold transition-transform active:scale-95 whitespace-nowrap"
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
            className="mt-3.5 sm:mt-4 w-full min-h-[48px] rounded-xl font-bold text-sm sm:text-base tracking-wide shadow-lg transition-transform active:scale-98 flex items-center justify-center gap-2 cursor-pointer"
            style={{
              backgroundColor: theme.ui.accentBg,
              color: theme.ui.accentText,
              border: `1.5px solid ${theme.ui.accentBorder}`,
            }}
          >
            <span>Start Puzzle</span>
            <span aria-hidden="true">→</span>
          </button>

          {/* Secondary Quick Row: Daily 3D Challenge & Hub */}
          <div className="mt-2 grid grid-cols-2 gap-2">
            <button
              type="button"
              data-testid="title-start-daily"
              onClick={() =>
                onStartDailyChallenge(
                  mode,
                  'balanced',
                  mode === 'cube4'
                    ? dailyInfo.seedCube4
                    : dailyInfo.seedClassic9,
                  dailyInfo.dateKey
                )
              }
              className="min-h-[40px] px-2.5 py-1.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-transform active:scale-95 whitespace-nowrap"
              style={{
                backgroundColor: theme.ui.accentSoftBg,
                color: theme.ui.textPrimary,
                border: `1px solid ${theme.ui.accentBorder}`,
              }}
            >
              <span>★ Daily Challenge</span>
            </button>

            <button
              type="button"
              data-testid="title-open-hub"
              onClick={() => onOpenHub('ranking')}
              className="min-h-[40px] px-2.5 py-1.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-transform active:scale-95 whitespace-nowrap"
              style={{
                backgroundColor: theme.ui.buttonBg,
                color: theme.ui.buttonText,
                border: `1px solid ${theme.ui.panelBorder}`,
              }}
            >
              <span>🏆 Ranking & Stats</span>
            </button>
          </div>
        </div>
      </div>

      {/* Single flat borderless control hint line in the bottom safe margin */}
      <div
        className="w-full text-center text-[11px] sm:text-xs font-mono tracking-tight truncate mt-1.5"
        style={{ color: theme.ui.textSecondary }}
      >
        Tap Select · Drag Orbit · + / - Zoom · F Fit View · 1–9 Place · N Notes ·
        Z Undo · H Hint · L Ranking · P Pause
      </div>
    </div>
  );
}
