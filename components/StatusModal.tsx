'use client';

import React, { useState } from 'react';
import { getArchitectRankTier } from '../game/careerEngine';
import { getDifficultySpec } from '../game/sudokuEngine';
import { THEMES, THEME_ORDER, ThemeConfig } from '../game/themes';
import {
  GameMode,
  GameState,
  GameThemeId,
  HubTab,
  RuleMode,
  RunSnapshot,
  UserProfileData,
} from '../game/types';
import { formatDuration } from './HudOverlay';

interface StatusModalProps {
  gameState: GameState;
  ruleMode: RuleMode;
  themeId: GameThemeId;
  theme: ThemeConfig;
  mode: GameMode;
  snapshot: RunSnapshot;
  profile: UserProfileData;
  isAuthenticated: boolean;
  onSelectTheme: (id: GameThemeId) => void;
  onResume: () => void;
  onRestart: () => void;
  onSwitchToZenAndRestart: () => void;
  onSwitchMode: (mode: GameMode) => void;
  onReturnToTitle: () => void;
  onOpenHub: (tab: HubTab) => void;
  onSubmitRating: (stars: number) => void;
}

export default function StatusModal({
  gameState,
  ruleMode,
  themeId,
  theme,
  mode,
  snapshot,
  profile,
  isAuthenticated,
  onSelectTheme,
  onResume,
  onRestart,
  onSwitchToZenAndRestart,
  onSwitchMode,
  onReturnToTitle,
  onOpenHub,
  onSubmitRating,
}: StatusModalProps) {
  const [submittedStars, setSubmittedStars] = useState<number | null>(null);

  if (
    gameState !== 'paused' &&
    gameState !== 'gameover' &&
    gameState !== 'failed'
  ) {
    return null;
  }

  const isVictory = gameState === 'gameover';
  const isFailed = gameState === 'failed';
  const rankInfo = getArchitectRankTier(profile.totalScore);
  const diffSpec = getDifficultySpec(snapshot.difficulty);
  const isPerfectClear =
    isVictory &&
    (snapshot.mistakesCount || 0) === 0 &&
    snapshot.hintsUsed === 0;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4 pointer-events-auto overflow-y-auto"
      style={{
        backgroundColor: 'rgba(6, 10, 18, 0.78)',
      }}
      role="dialog"
      aria-modal="true"
      aria-label={
        isVictory
          ? 'Puzzle Solved Victory Modal'
          : isFailed
          ? 'Game Over 3 Mistakes Reached Modal'
          : 'Game Paused Modal'
      }
    >
      <div
        className="w-full max-w-md rounded-2xl p-4 sm:p-6 shadow-2xl flex flex-col gap-3.5"
        style={{
          backgroundColor: theme.ui.panelBgSolid,
          border: `1.5px solid ${
            isFailed ? theme.ui.dangerBorder : theme.ui.panelBorder
          }`,
          color: theme.ui.textPrimary,
        }}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div
              className="text-xs font-mono uppercase tracking-wider flex items-center gap-1.5"
              style={{
                color: isFailed ? theme.ui.dangerText : theme.ui.textMuted,
              }}
            >
              <span>
                {isVictory
                  ? 'Architectural Mastery'
                  : isFailed
                  ? 'Batas Kesalahan Tercapai (3/3)'
                  : 'System Paused'}
              </span>
              {snapshot.isDailyChallenge && (
                <span
                  className="px-1.5 py-0.5 rounded text-[10px] font-bold"
                  style={{
                    backgroundColor: theme.ui.accentSoftBg,
                    color: theme.ui.accentBg,
                  }}
                >
                  DAILY
                </span>
              )}
            </div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight mt-0.5 whitespace-nowrap">
              {isVictory
                ? 'Structure Complete'
                : isFailed
                ? 'Game Over · 3/3 Kesalahan'
                : 'KUBO Paused'}
            </h2>
          </div>

          <div
            className="px-2.5 py-1 rounded-lg text-xs font-mono font-semibold whitespace-nowrap shrink-0"
            style={{
              backgroundColor: theme.ui.buttonBg,
              color: theme.ui.textSecondary,
              border: `1px solid ${theme.ui.panelBorder}`,
            }}
          >
            {snapshot.mode === 'cube4' ? '4×4×4' : '9×9'} · {diffSpec.label}
          </div>
        </div>

        {/* 3-Strike Failed Explanation Banner (No Ads, Direct New Game per user instruction) */}
        {isFailed && (
          <div
            data-testid="status-failed-banner"
            className="p-3 rounded-xl text-xs leading-relaxed"
            style={{
              backgroundColor: theme.ui.dangerBg,
              color: theme.ui.dangerText,
              border: `1.5px solid ${theme.ui.dangerBorder}`,
            }}
          >
            <div className="font-bold">
              Anda telah melakukan 3 kesalahan pada Mode Standar.
            </div>
            <div className="mt-1 opacity-90">
              Mulai permainan baru untuk mencoba lagi dengan papan segar, atau
              beralih ke Mode Zen (tanpa batas kesalahan).
            </div>
          </div>
        )}

        {/* Victory Earned Score, Perfect Clear Bonus & Architect Rank Banner */}
        {isVictory && (
          <div
            className="p-3.5 rounded-xl flex flex-col gap-2"
            style={{
              backgroundColor: theme.ui.accentSoftBg,
              border: `1.5px solid ${theme.ui.accentBorder}`,
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <div
                  className="text-[10px] font-mono uppercase tracking-wider font-bold"
                  style={{ color: theme.ui.textSecondary }}
                >
                  {rankInfo.shortCode} · {rankInfo.title}
                </div>
                <div className="text-xs sm:text-sm font-bold mt-0.5">
                  {isAuthenticated
                    ? 'Tersimpan ke Cloud & Ranking Global'
                    : 'Tersimpan Lokal · Login untuk Ranking Cloud'}
                </div>
              </div>
              <div className="text-right font-mono shrink-0">
                <div
                  className="text-lg font-extrabold tabular-nums"
                  style={{ color: theme.ui.accentBg }}
                >
                  +{(snapshot.score || 0).toLocaleString()} pts
                </div>
                <div
                  className="text-[10px] tabular-nums"
                  style={{ color: theme.ui.textSecondary }}
                >
                  Total: {profile.totalScore.toLocaleString()}
                </div>
              </div>
            </div>

            {/* GDD Section 2.6 Score Breakdown */}
            <div
              className="pt-2 border-t flex items-center justify-between text-[11px] font-mono"
              style={{
                borderColor: theme.ui.panelBorder,
                color: theme.ui.textSecondary,
              }}
            >
              <span>
                Multiplier {diffSpec.scoreMultiplier.toFixed(1)}x · Max Combo{' '}
                {snapshot.maxCombo || 1}x
              </span>
              {isPerfectClear && (
                <span
                  data-testid="victory-perfect-clear-badge"
                  className="px-1.5 py-0.5 rounded font-bold"
                  style={{
                    backgroundColor: theme.ui.buttonActiveBg,
                    color: theme.ui.buttonActiveText,
                  }}
                >
                  ★ Perfect Clear +20%
                </span>
              )}
            </div>
          </div>
        )}

        {/* 4 Mastery / Run Telemetry Tiles */}
        <div className="grid grid-cols-4 gap-1.5">
          <div
            className="rounded-xl p-2 flex flex-col"
            style={{
              backgroundColor: theme.ui.buttonBg,
              border: `1px solid ${theme.ui.panelBorder}`,
            }}
          >
            <span
              className="text-[10px] font-mono uppercase"
              style={{ color: theme.ui.textMuted }}
            >
              Waktu
            </span>
            <span className="text-sm sm:text-base font-bold font-mono tabular-nums mt-0.5">
              {formatDuration(snapshot.elapsedSeconds)}
            </span>
          </div>

          <div
            className="rounded-xl p-2 flex flex-col"
            style={{
              backgroundColor: theme.ui.buttonBg,
              border: `1px solid ${theme.ui.panelBorder}`,
            }}
          >
            <span
              className="text-[10px] font-mono uppercase"
              style={{ color: theme.ui.textMuted }}
            >
              Kesalahan
            </span>
            <span className="text-sm sm:text-base font-bold font-mono tabular-nums mt-0.5">
              {ruleMode === 'standard'
                ? `${snapshot.mistakesCount || 0}/3`
                : `${snapshot.mistakesCount || 0}`}
            </span>
          </div>

          <div
            className="rounded-xl p-2 flex flex-col"
            style={{
              backgroundColor: theme.ui.buttonBg,
              border: `1px solid ${theme.ui.panelBorder}`,
            }}
          >
            <span
              className="text-[10px] font-mono uppercase"
              style={{ color: theme.ui.textMuted }}
            >
              Langkah
            </span>
            <span className="text-sm sm:text-base font-bold font-mono tabular-nums mt-0.5">
              {snapshot.movesCount}
            </span>
          </div>

          <div
            className="rounded-xl p-2 flex flex-col"
            style={{
              backgroundColor: theme.ui.buttonBg,
              border: `1px solid ${theme.ui.panelBorder}`,
            }}
          >
            <span
              className="text-[10px] font-mono uppercase"
              style={{ color: theme.ui.textMuted }}
            >
              Hint
            </span>
            <span className="text-sm sm:text-base font-bold font-mono tabular-nums mt-0.5">
              {snapshot.hintsUsed}
            </span>
          </div>
        </div>

        {/* Contextual Post-Win Rating Prompt (GDD Section 4.1 Store Rating >= 4.7 / 5.0) */}
        {isVictory && (
          <div
            data-testid="victory-rating-prompt"
            className="p-2.5 rounded-xl flex items-center justify-between gap-2"
            style={{
              backgroundColor: theme.ui.buttonBg,
              border: `1px solid ${theme.ui.panelBorder}`,
            }}
          >
            <div className="text-xs">
              <div className="font-bold">Puas dengan puzzle ini?</div>
              <div
                className="text-[10px]"
                style={{ color: theme.ui.textSecondary }}
              >
                {submittedStars
                  ? `Terima kasih atas rating ${submittedStars}/5 ★!`
                  : 'Beri rating pengalaman bermain (Target KPI ≥ 4.7★)'}
              </div>
            </div>
            <div className="flex items-center gap-1">
              {[1, 2, 3, 4, 5].map((star) => {
                const active = (submittedStars || 0) >= star;
                return (
                  <button
                    key={star}
                    type="button"
                    data-testid={`victory-rate-star-${star}`}
                    onClick={() => {
                      setSubmittedStars(star);
                      onSubmitRating(star);
                    }}
                    aria-label={`Rate ${star} Stars`}
                    className="w-7 h-7 rounded-lg text-sm font-bold flex items-center justify-center transition-transform active:scale-90"
                    style={{
                      backgroundColor: active
                        ? theme.ui.buttonActiveBg
                        : theme.ui.panelBgSolid,
                      color: active
                        ? theme.ui.buttonActiveText
                        : theme.ui.textSecondary,
                      border: `1px solid ${
                        active ? theme.ui.accentBorder : theme.ui.panelBorder
                      }`,
                    }}
                  >
                    ★
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Real-Time Theme Switcher inside Modal */}
        <div>
          <div
            className="text-[11px] font-semibold uppercase tracking-wider mb-1"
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
                  className="min-h-[38px] px-2.5 py-1 rounded-xl text-xs font-semibold transition-transform active:scale-95 flex flex-col items-center justify-center whitespace-nowrap"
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
        <div className="flex flex-col gap-2">
          {gameState === 'paused' ? (
            <button
              type="button"
              onClick={onResume}
              className="w-full min-h-[44px] rounded-xl font-bold text-sm tracking-wide shadow-md transition-transform active:scale-98"
              style={{
                backgroundColor: theme.ui.accentBg,
                color: theme.ui.accentText,
                border: `1.5px solid ${theme.ui.accentBorder}`,
              }}
            >
              Lanjutkan Permainan
            </button>
          ) : (
            <button
              type="button"
              data-start="true"
              data-testid="status-new-game-btn"
              onClick={onRestart}
              className="w-full min-h-[44px] rounded-xl font-bold text-sm tracking-wide shadow-md transition-transform active:scale-98"
              style={{
                backgroundColor: theme.ui.accentBg,
                color: theme.ui.accentText,
                border: `1.5px solid ${theme.ui.accentBorder}`,
              }}
            >
              Mulai Game Baru ({diffSpec.label})
            </button>
          )}

          {isFailed && (
            <button
              type="button"
              onClick={onSwitchToZenAndRestart}
              className="w-full min-h-[40px] rounded-xl font-bold text-xs transition-transform active:scale-95"
              style={{
                backgroundColor: theme.ui.accentSoftBg,
                color: theme.ui.textPrimary,
                border: `1px solid ${theme.ui.accentBorder}`,
              }}
            >
              🧘 Mulai Game Baru dalam Mode Zen (Tanpa Batas Kesalahan)
            </button>
          )}

          {/* Quick Open Stats, Target KPI & Global Leaderboard */}
          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={() => onOpenHub('stats')}
              className="min-h-[38px] rounded-xl font-bold text-xs transition-transform active:scale-95"
              style={{
                backgroundColor: theme.ui.accentSoftBg,
                color: theme.ui.textPrimary,
                border: `1px solid ${theme.ui.accentBorder}`,
              }}
            >
              📊 Statistik
            </button>

            <button
              type="button"
              onClick={() => onOpenHub('kpi')}
              className="min-h-[38px] rounded-xl font-bold text-xs transition-transform active:scale-95"
              style={{
                backgroundColor: theme.ui.accentSoftBg,
                color: theme.ui.textPrimary,
                border: `1px solid ${theme.ui.accentBorder}`,
              }}
            >
              📈 Target KPI
            </button>

            <button
              type="button"
              onClick={() => onOpenHub('ranking')}
              className="min-h-[38px] rounded-xl font-bold text-xs transition-transform active:scale-95"
              style={{
                backgroundColor: theme.ui.accentSoftBg,
                color: theme.ui.textPrimary,
                border: `1px solid ${theme.ui.accentBorder}`,
              }}
            >
              🏆 Ranking
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onRestart}
              className="min-h-[38px] rounded-xl font-semibold text-xs transition-transform active:scale-95"
              style={{
                backgroundColor: theme.ui.buttonBg,
                color: theme.ui.buttonText,
                border: `1px solid ${theme.ui.panelBorder}`,
              }}
            >
              Puzzle {mode === 'cube4' ? '4×4×4' : '9×9'} Baru
            </button>

            <button
              type="button"
              onClick={() =>
                onSwitchMode(mode === 'cube4' ? 'classic9' : 'cube4')
              }
              className="min-h-[38px] rounded-xl font-semibold text-xs transition-transform active:scale-95"
              style={{
                backgroundColor: theme.ui.buttonBg,
                color: theme.ui.buttonText,
                border: `1px solid ${theme.ui.panelBorder}`,
              }}
            >
              Ganti ke {mode === 'cube4' ? 'Monolith 9×9' : 'Cube 4×4×4'}
            </button>
          </div>

          <button
            type="button"
            onClick={onReturnToTitle}
            className="w-full min-h-[38px] rounded-xl font-semibold text-xs transition-transform active:scale-95"
            style={{
              backgroundColor: 'transparent',
              color: theme.ui.textSecondary,
              border: `1px solid ${theme.ui.panelBorder}`,
            }}
          >
            Kembali ke Layar Utama
          </button>
        </div>
      </div>
    </div>
  );
}
