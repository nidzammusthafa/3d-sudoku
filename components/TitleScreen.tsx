'use client';

import React from 'react';
import {
  getArchitectRankTier,
  getDailyChallengeInfo,
  getScheduledDailyDifficulty,
} from '../game/careerEngine';
import { GDD_DIFFICULTIES, getDifficultySpec } from '../game/sudokuEngine';
import { THEMES, THEME_ORDER, ThemeConfig } from '../game/themes';
import {
  Difficulty,
  GameThemeId,
  HubTab,
  RuleMode,
  SavedGameState,
  UserProfileData,
  ViewMode,
} from '../game/types';
import { formatDuration } from './HudOverlay';

interface TitleScreenProps {
  viewMode: ViewMode;
  difficulty: Difficulty;
  ruleMode: RuleMode;
  themeId: GameThemeId;
  theme: ThemeConfig;
  isAuthenticated: boolean;
  profile: UserProfileData;
  savedGame: SavedGameState | null;
  onSelectViewMode: (vm: ViewMode) => void;
  onSelectDifficulty: (diff: Difficulty) => void;
  onToggleRuleMode: () => void;
  onSelectTheme: (themeId: GameThemeId) => void;
  onStartGame: () => void;
  onResumeSavedGame: () => void;
  onOpenTutorial: () => void;
  onStartDailyChallenge: (
    difficulty: Difficulty,
    seed: number,
    dateKey: string
  ) => void;
  onOpenHub: (tab: HubTab) => void;
}

export default function TitleScreen({
  viewMode,
  difficulty,
  ruleMode,
  themeId,
  theme,
  isAuthenticated,
  profile,
  savedGame,
  onSelectViewMode,
  onSelectDifficulty,
  onToggleRuleMode,
  onSelectTheme,
  onStartGame,
  onResumeSavedGame,
  onOpenTutorial,
  onStartDailyChallenge,
  onOpenHub,
}: TitleScreenProps) {
  const rankInfo = getArchitectRankTier(profile.totalScore);
  const dailyInfo = getDailyChallengeInfo();
  const scheduledDailyDiff = getScheduledDailyDifficulty();
  const scheduledDailySpec = getDifficultySpec(scheduledDailyDiff);
  const activeDiffSpec = getDifficultySpec(difficulty);

  const validSavedGame =
    savedGame && savedGame.mode === 'classic9' && savedGame.cells.length === 81
      ? savedGame
      : null;

  const savedFilledCount = validSavedGame
    ? validSavedGame.cells.filter((c) => c.value > 0 && !c.conflict).length
    : 0;

  return (
    <div
      className="fixed inset-0 z-30 flex flex-col justify-between p-2.5 sm:p-6 pointer-events-none overflow-y-auto"
      style={{
        paddingTop: 'max(0.6rem, env(safe-area-inset-top))',
        paddingBottom: 'max(0.6rem, env(safe-area-inset-bottom))',
      }}
    >
      {/* Top Header: Theme Acoustic Badge + Quick Profile / Tutorial / Stats / Ranking Bar */}
      <div className="flex items-center justify-between gap-2 w-full max-w-6xl mx-auto">
        <div
          className="hidden md:flex items-center gap-2 text-xs font-mono tracking-wider uppercase px-3 py-2 rounded-xl"
          style={{
            backgroundColor: theme.ui.panelBg,
            color: theme.ui.textSecondary,
            border: `1px solid ${theme.ui.panelBorder}`,
          }}
        >
          <span>{theme.badgeText}</span>
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5 ml-auto w-full md:w-auto justify-between md:justify-end flex-wrap">
          <button
            type="button"
            data-testid="title-open-profile"
            onClick={() => onOpenHub('profile')}
            className="min-h-[38px] sm:min-h-[40px] px-2.5 py-1 rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-lg transition-transform active:scale-95"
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
            <span className="truncate max-w-[105px] sm:max-w-[140px]">
              {isAuthenticated ? profile.displayName : 'Login / Profil'}
            </span>
          </button>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              data-testid="title-open-tutorial"
              onClick={onOpenTutorial}
              className="min-h-[38px] sm:min-h-[40px] px-2.5 py-1 rounded-xl text-xs font-bold flex items-center gap-1 shadow-lg transition-transform active:scale-95 whitespace-nowrap"
              style={{
                backgroundColor: theme.ui.panelBg,
                color: theme.ui.textPrimary,
                border: `1.5px solid ${theme.ui.panelBorder}`,
              }}
            >
              <span>🎓 Tutorial</span>
            </button>

            <button
              type="button"
              data-testid="title-open-stats"
              onClick={() => onOpenHub('stats')}
              className="min-h-[38px] sm:min-h-[40px] px-2.5 py-1 rounded-xl text-xs font-bold flex items-center gap-1 shadow-lg transition-transform active:scale-95 whitespace-nowrap"
              style={{
                backgroundColor: theme.ui.panelBg,
                color: theme.ui.textPrimary,
                border: `1.5px solid ${theme.ui.panelBorder}`,
              }}
            >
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
              className="min-h-[38px] sm:min-h-[40px] px-2.5 py-1 rounded-xl text-xs font-bold flex items-center gap-1 shadow-lg transition-transform active:scale-95 whitespace-nowrap"
              style={{
                backgroundColor: theme.ui.accentSoftBg,
                color: theme.ui.textPrimary,
                border: `1.5px solid ${theme.ui.accentBorder}`,
              }}
            >
              <span>🏆 Ranking</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Control Card */}
      <div className="w-full max-w-6xl mx-auto mt-auto lg:my-auto flex flex-col lg:flex-row items-center lg:items-end justify-between gap-3 sm:gap-5">
        <div
          className="w-full max-w-md rounded-2xl p-3.5 sm:p-5 shadow-2xl pointer-events-auto"
          style={{
            backgroundColor: theme.ui.panelBg,
            border: `1.5px solid ${theme.ui.panelBorder}`,
            color: theme.ui.textPrimary,
          }}
        >
          {/* Title Lockup */}
          <div className="flex items-center justify-between gap-3 mb-2">
            <div className="flex items-center gap-2.5">
              <svg
                viewBox="0 0 64 64"
                className="w-9 h-9 sm:w-11 sm:h-11 shrink-0"
                aria-hidden="true"
              >
                <rect
                  x="6"
                  y="6"
                  width="52"
                  height="52"
                  rx="12"
                  fill={theme.ui.buttonBg}
                  stroke={theme.ui.accentBorder}
                  strokeWidth="2.5"
                />
                <line
                  x1="24"
                  y1="10"
                  x2="24"
                  y2="54"
                  stroke={theme.ui.accentBg}
                  strokeWidth="2"
                />
                <line
                  x1="40"
                  y1="10"
                  x2="40"
                  y2="54"
                  stroke={theme.ui.accentBg}
                  strokeWidth="2"
                />
                <line
                  x1="10"
                  y1="24"
                  x2="54"
                  y2="24"
                  stroke={theme.ui.accentBg}
                  strokeWidth="2"
                />
                <line
                  x1="10"
                  y1="40"
                  x2="54"
                  y2="40"
                  stroke={theme.ui.accentBg}
                  strokeWidth="2"
                />
                <rect
                  x="25"
                  y="25"
                  width="14"
                  height="14"
                  rx="2"
                  fill={theme.ui.accentBg}
                />
              </svg>

              <div>
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight leading-none">
                  KUBO
                </h1>
                <p
                  className="text-[11px] font-medium mt-0.5"
                  style={{ color: theme.ui.textSecondary }}
                >
                  Sudoku 9×9 · Ringan, Luas & Elegan
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onOpenHub('achievements')}
              className="px-2.5 py-1 rounded-xl text-right font-mono transition-transform active:scale-95"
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

          {/* 1. View Mode Selector (Default: Mode Ringan 2D Datar + Sound, Optional 3D) */}
          <div className="mt-2">
            <div className="flex items-center justify-between mb-1">
              <span
                className="text-[10px] font-semibold uppercase tracking-wider"
                style={{ color: theme.ui.textMuted }}
              >
                Mode Tampilan & Aturan
              </span>
              <button
                type="button"
                data-testid="title-rule-mode-toggle"
                onClick={onToggleRuleMode}
                className="px-2 py-0.5 rounded-lg text-[10px] font-mono font-bold transition-transform active:scale-95"
                style={{
                  backgroundColor:
                    ruleMode === 'standard'
                      ? theme.ui.accentSoftBg
                      : theme.ui.buttonBg,
                  color: theme.ui.textPrimary,
                  border: `1px solid ${theme.ui.accentBorder}`,
                }}
              >
                {ruleMode === 'standard'
                  ? '⚡ Standar (3 Kesalahan)'
                  : '🧘 Mode Zen (Tanpa Batas)'}
              </button>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                data-testid="title-view-light2d"
                onClick={() => onSelectViewMode('light2d')}
                aria-pressed={viewMode === 'light2d'}
                className="min-h-[42px] px-2.5 py-1 rounded-xl text-left transition-transform active:scale-95 flex flex-col justify-center"
                style={{
                  backgroundColor:
                    viewMode === 'light2d'
                      ? theme.ui.buttonActiveBg
                      : theme.ui.buttonBg,
                  color:
                    viewMode === 'light2d'
                      ? theme.ui.buttonActiveText
                      : theme.ui.buttonText,
                  border: `1.5px solid ${
                    viewMode === 'light2d'
                      ? theme.ui.accentBorder
                      : theme.ui.panelBorder
                  }`,
                }}
              >
                <span className="text-xs font-bold whitespace-nowrap">
                  ⚡ Mode Ringan (2D)
                </span>
                <span className="text-[10px] opacity-85 whitespace-nowrap">
                  Sudoku Datar + Sound
                </span>
              </button>

              <button
                type="button"
                data-testid="title-view-3d"
                onClick={() => onSelectViewMode('3d')}
                aria-pressed={viewMode === '3d'}
                className="min-h-[42px] px-2.5 py-1 rounded-xl text-left transition-transform active:scale-95 flex flex-col justify-center"
                style={{
                  backgroundColor:
                    viewMode === '3d'
                      ? theme.ui.buttonActiveBg
                      : theme.ui.buttonBg,
                  color:
                    viewMode === '3d'
                      ? theme.ui.buttonActiveText
                      : theme.ui.buttonText,
                  border: `1.5px solid ${
                    viewMode === '3d'
                      ? theme.ui.accentBorder
                      : theme.ui.panelBorder
                  }`,
                }}
              >
                <span className="text-xs font-bold whitespace-nowrap">
                  🎲 Mode 3D
                </span>
                <span className="text-[10px] opacity-85 whitespace-nowrap">
                  Papan 3D Interaktif
                </span>
              </button>
            </div>
          </div>

          {/* 2. 6 Difficulty Levels Selector */}
          <div className="mt-2.5">
            <div className="flex items-center justify-between mb-1">
              <span
                className="text-[10px] font-semibold uppercase tracking-wider"
                style={{ color: theme.ui.textMuted }}
              >
                Tingkat Kesulitan Sudoku 9×9
              </span>
              <span
                className="text-[10px] font-mono font-bold"
                style={{ color: theme.ui.accentBg }}
              >
                {activeDiffSpec.scoreMultiplier.toFixed(1)}x Skor ·{' '}
                {activeDiffSpec.targetDurationLabel}
              </span>
            </div>
            <div
              className="grid grid-cols-3 gap-1.5"
              role="group"
              aria-label="Tingkat Kesulitan Sudoku"
            >
              {GDD_DIFFICULTIES.map((diffId) => {
                const spec = getDifficultySpec(diffId);
                const active = activeDiffSpec.id === diffId;
                return (
                  <button
                    key={diffId}
                    type="button"
                    data-testid={`title-diff-${diffId}`}
                    onClick={() => onSelectDifficulty(diffId)}
                    aria-pressed={active}
                    className="min-h-[38px] px-2 py-1 rounded-xl text-xs font-semibold transition-transform active:scale-95 flex flex-col items-center justify-center whitespace-nowrap"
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
                    <span className="font-bold leading-tight">{spec.label}</span>
                    <span className="text-[9px] font-mono opacity-80 leading-tight">
                      {spec.minClues9x9}–{spec.maxClues9x9} clue ·{' '}
                      {spec.scoreMultiplier.toFixed(1)}x
                    </span>
                  </button>
                );
              })}
            </div>
            <div
              className="mt-1 px-2.5 py-1 rounded-lg text-[10px] font-mono flex items-center justify-between gap-2"
              style={{
                backgroundColor: theme.ui.buttonBg,
                color: theme.ui.textSecondary,
              }}
            >
              <span className="truncate">
                Teknik: {activeDiffSpec.mainTechnique}
              </span>
              <span className="shrink-0">9×9 Klasik</span>
            </div>
          </div>

          {/* 3. Theme & Sound Variant Selector */}
          <div className="mt-2.5">
            <div
              className="text-[10px] font-semibold uppercase tracking-wider mb-1"
              style={{ color: theme.ui.textMuted }}
            >
              Tema & Efek Suara
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {THEME_ORDER.map((id) => {
                const t = THEMES[id];
                const active = themeId === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onSelectTheme(id)}
                    aria-pressed={active}
                    className="min-h-[36px] px-2 py-1 rounded-xl text-xs font-semibold transition-transform active:scale-95 flex items-center justify-center gap-1 whitespace-nowrap"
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

          {/* Auto-Save Resume Button */}
          {validSavedGame && (
            <button
              type="button"
              data-testid="title-resume-saved"
              onClick={onResumeSavedGame}
              className="mt-2.5 w-full min-h-[42px] px-3 py-1.5 rounded-xl font-bold text-xs sm:text-sm tracking-wide shadow-md transition-transform active:scale-98 flex items-center justify-between cursor-pointer"
              style={{
                backgroundColor: theme.ui.accentSoftBg,
                color: theme.ui.textPrimary,
                border: `1.5px solid ${theme.ui.accentBorder}`,
              }}
            >
              <span>▶ Lanjutkan Permainan Tersimpan</span>
              <span className="font-mono text-[11px] tabular-nums">
                {savedFilledCount}/81 ·{' '}
                {formatDuration(validSavedGame.elapsedSeconds)}
              </span>
            </button>
          )}

          {/* Primary Start CTA */}
          <button
            type="button"
            data-start="true"
            onClick={onStartGame}
            className="mt-2.5 w-full min-h-[44px] sm:min-h-[46px] rounded-xl font-bold text-sm sm:text-base tracking-wide shadow-lg transition-transform active:scale-98 flex items-center justify-center gap-2 cursor-pointer"
            style={{
              backgroundColor: theme.ui.accentBg,
              color: theme.ui.accentText,
              border: `1.5px solid ${theme.ui.accentBorder}`,
            }}
          >
            <span>
              Mulai Puzzle ({activeDiffSpec.label} ·{' '}
              {viewMode === 'light2d' ? '2D Ringan' : '3D'})
            </span>
            <span aria-hidden="true">→</span>
          </button>

          {/* Secondary Quick Row: Daily Challenge & Ranking */}
          <div className="mt-2 grid grid-cols-2 gap-1.5">
            <button
              type="button"
              data-testid="title-start-daily"
              onClick={() =>
                onStartDailyChallenge(
                  scheduledDailyDiff,
                  dailyInfo.seedClassic9,
                  dailyInfo.dateKey
                )
              }
              className="min-h-[38px] px-2 py-1 rounded-xl text-xs font-bold flex items-center justify-center gap-1 transition-transform active:scale-95 whitespace-nowrap"
              style={{
                backgroundColor: theme.ui.accentSoftBg,
                color: theme.ui.textPrimary,
                border: `1px solid ${theme.ui.accentBorder}`,
              }}
            >
              <span>★ Daily ({scheduledDailySpec.label})</span>
            </button>

            <button
              type="button"
              data-testid="title-open-hub"
              onClick={() => onOpenHub('ranking')}
              className="min-h-[38px] px-2 py-1 rounded-xl text-xs font-bold flex items-center justify-center gap-1 transition-transform active:scale-95 whitespace-nowrap"
              style={{
                backgroundColor: theme.ui.buttonBg,
                color: theme.ui.buttonText,
                border: `1px solid ${theme.ui.panelBorder}`,
              }}
            >
              <span>🏆 Ranking</span>
            </button>
          </div>
        </div>
      </div>

      {/* Single flat borderless control hint line in the bottom safe margin (desktop/tablet) */}
      <div
        className="hidden sm:block w-full text-center text-[11px] font-mono tracking-tight truncate mt-1"
        style={{ color: theme.ui.textSecondary }}
      >
        Tap Select · ⚡ Fast Input · + / - Zoom · 1–9 Isi · N Notes · Z Undo · H
        Hint · L Ranking
      </div>
    </div>
  );
}
