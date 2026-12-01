'use client';

import React, { useState } from 'react';
import {
   evaluateAchievements,
  getArchitectRankTier,
  getDailyChallengeInfo,
  mergeLeaderboardEntries,
  sanitizeDisplayName,
} from '../game/careerEngine';
import { ThemeConfig } from '../game/themes';
import {
  Difficulty,
  GameMode,
  HubTab,
  LeaderboardEntryData,
  MatchRecordData,
  UserProfileData,
} from '../game/types';

interface CommandHubModalProps {
  open: boolean;
  activeTab: HubTab;
  theme: ThemeConfig;
  isAuthenticated: boolean;
  userEmail: string | null;
  authBusy: boolean;
  authError: string | null;
  profile: UserProfileData;
  matches: MatchRecordData[];
  cloudLeaderboard: LeaderboardEntryData[];
  localLeaderboard: LeaderboardEntryData[];
  onClose: () => void;
  onChangeTab: (tab: HubTab) => void;
  onSignInGoogle: () => void;
  onSignOut: () => void;
  onUpdateDisplayName: (newName: string) => Promise<void> | void;
  onResetStatistics?: () => Promise<void> | void;
  onStartDailyChallenge: (mode: GameMode, difficulty: Difficulty, seed: number, dateKey: string) => void;
}

function formatDuration(seconds: number): string {
  if (!seconds || seconds <= 0) return '—';
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function formatTotalPlayTime(seconds: number): string {
  if (!seconds || seconds <= 0) return '0m';
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  if (hrs > 0) return `${hrs}j ${mins}m`;
  if (mins > 0) return `${mins}m ${secs}d`;
  return `${secs}d`;
}

export default function CommandHubModal({
  open,
  activeTab,
  theme,
  isAuthenticated,
  userEmail,
  authBusy,
  authError,
  profile,
  matches,
  cloudLeaderboard,
  localLeaderboard,
  onClose,
  onChangeTab,
  onSignInGoogle,
  onSignOut,
  onUpdateDisplayName,
  onResetStatistics,
  onStartDailyChallenge,
}: CommandHubModalProps) {
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(profile.displayName);
  const [savingName, setSavingName] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [resetBusy, setResetBusy] = useState(false);
  const [lbModeFilter, setLbModeFilter] = useState<GameMode | 'all'>('all');
  const [lbDiffFilter, setLbDiffFilter] = useState<Difficulty | 'all'>('all');

  if (!open) return null;

  const rankInfo = getArchitectRankTier(profile.totalScore);
  const achievements = evaluateAchievements(profile, matches);
  const unlockedCount = achievements.filter((a) => a.unlocked).length;
  const dailyInfo = getDailyChallengeInfo();
  const completedDailyToday = matches.some(
    (m) => m.isDailyChallenge && m.dailyDateKey === dailyInfo.dateKey
  );

  const rankedEntries = mergeLeaderboardEntries(
    cloudLeaderboard,
    localLeaderboard,
    lbModeFilter,
    lbDiffFilter
  );

  const flawlessRate =
    profile.totalGamesWon > 0
      ? Math.round((profile.flawlessWins / profile.totalGamesWon) * 100)
      : 0;

  const avgScore =
    profile.totalGamesWon > 0
      ? Math.round(profile.totalScore / profile.totalGamesWon)
      : 0;

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = sanitizeDisplayName(nameDraft, profile.displayName);
    setSavingName(true);
    try {
      await onUpdateDisplayName(cleaned);
      setEditingName(false);
    } finally {
      setSavingName(false);
    }
  };

  const userRankIdx = rankedEntries.findIndex((r) => r.uid === profile.uid);
  const rankingBadge =
    userRankIdx >= 0 ? `#${userRankIdx + 1}` : String(rankedEntries.length);

  const handleConfirmResetStats = async () => {
    if (!onResetStatistics) return;
    setResetBusy(true);
    try {
      await onResetStatistics();
      setConfirmReset(false);
    } finally {
      setResetBusy(false);
    }
  };

  const tabs: Array<{ id: HubTab; label: string; badge?: string }> = [
    { id: 'profile', label: 'Profil & Daily' },
    { id: 'stats', label: 'Statistik', badge: String(profile.totalGamesWon) },
    { id: 'ranking', label: 'Ranking', badge: rankingBadge },
    { id: 'achievements', label: 'Medali', badge: `${unlockedCount}/10` },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 select-none"
      style={{ backgroundColor: 'rgba(4, 7, 15, 0.84)' }}
      role="dialog"
      aria-modal="true"
      aria-label="KUBO Architect Hub — Login, Statistik, dan Ranking"
      data-testid="command-hub-modal"
    >
      <div
        className="w-full sm:max-w-2xl max-h-[90dvh] sm:max-h-[86dvh] rounded-t-2xl sm:rounded-2xl flex flex-col shadow-2xl overflow-hidden"
        style={{
          backgroundColor: theme.ui.panelBg,
          border: `1.5px solid ${theme.ui.panelBorder}`,
          color: theme.ui.textPrimary,
        }}
      >
        {/* Top Modal Header */}
        <div
          className="px-4 py-3.5 flex items-center justify-between gap-2 shrink-0"
          style={{ borderBottom: `1px solid ${theme.ui.panelBorder}` }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center font-mono font-bold text-sm shrink-0"
              style={{
                backgroundColor: theme.ui.accentSoftBg,
                color: theme.ui.accentBg,
                border: `1px solid ${theme.ui.accentBorder}`,
              }}
            >
              {profile.displayName.slice(0, 2).toUpperCase()}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-base font-extrabold tracking-tight truncate">
                  {profile.displayName}
                </h2>
                <span
                  className="px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase tracking-wider shrink-0"
                  style={{
                    backgroundColor: isAuthenticated
                      ? 'rgba(16, 185, 129, 0.18)'
                      : theme.ui.buttonBg,
                    color: isAuthenticated ? '#34D399' : theme.ui.textSecondary,
                    border: `1px solid ${
                      isAuthenticated
                        ? 'rgba(16, 185, 129, 0.4)'
                        : theme.ui.panelBorder
                    }`,
                  }}
                >
                  {isAuthenticated ? 'Cloud Sync' : 'Local Guest'}
                </span>
              </div>
              <p
                className="text-xs font-mono truncate"
                style={{ color: theme.ui.textSecondary }}
              >
                {rankInfo.shortCode} · {rankInfo.title} ·{' '}
                {profile.totalScore.toLocaleString()} pts
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Hub Modal"
            data-testid="hub-close-button"
            className="min-h-[42px] min-w-[42px] rounded-xl flex items-center justify-center font-mono text-sm font-bold transition-transform active:scale-95 shrink-0"
            style={{
              backgroundColor: theme.ui.buttonBg,
              color: theme.ui.buttonText,
              border: `1px solid ${theme.ui.panelBorder}`,
            }}
          >
            ✕
          </button>
        </div>

        {/* Navigation Tabs (Mobile-First Touch Targets) */}
        <div
          className="grid grid-cols-4 gap-1 p-2 shrink-0"
          style={{
            backgroundColor: theme.ui.buttonBg,
            borderBottom: `1px solid ${theme.ui.panelBorder}`,
          }}
          role="tablist"
        >
          {tabs.map((t) => {
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`hub-tab-${t.id}`}
                onClick={() => onChangeTab(t.id)}
                className="min-h-[42px] px-1.5 py-1.5 rounded-xl text-xs font-bold flex flex-col sm:flex-row items-center justify-center gap-1 transition-transform active:scale-95 whitespace-nowrap"
                style={{
                  backgroundColor: active ? theme.ui.accentBg : 'transparent',
                  color: active ? theme.ui.accentText : theme.ui.textSecondary,
                  border: active
                    ? `1px solid ${theme.ui.accentBorder}`
                    : '1px solid transparent',
                }}
              >
                <span className="truncate">{t.label}</span>
                {t.badge && (
                  <span
                    className="px-1.5 py-0.2 rounded text-[10px] font-mono tabular-nums"
                    style={{
                      backgroundColor: active
                        ? 'rgba(0,0,0,0.22)'
                        : theme.ui.panelBg,
                      color: active
                        ? theme.ui.accentText
                        : theme.ui.textSecondary,
                    }}
                  >
                    {t.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Scrollable Tab Body */}
        <div className="p-4 overflow-y-auto flex-1 space-y-4">
          {/* =============================================================== */}
          {/* TAB 1: PROFILE, LOGIN & DAILY 3D CHALLENGE                      */}
          {/* =============================================================== */}
          {activeTab === 'profile' && (
            <div className="space-y-4">
              {/* Cloud Login & Identity Card */}
              <div
                className="p-4 rounded-xl space-y-3"
                style={{
                  backgroundColor: theme.ui.buttonBg,
                  border: `1px solid ${theme.ui.panelBorder}`,
                }}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div
                      className="text-[11px] font-mono uppercase tracking-wider font-semibold"
                      style={{ color: theme.ui.textSecondary }}
                    >
                      Status Akun & Sinkronisasi Cloud
                    </div>
                    <div className="text-sm font-bold mt-0.5">
                      {isAuthenticated
                        ? `Terhubung dengan Google (${userEmail || 'Verified Account'})`
                        : 'Mode Tamu Lokal — Login untuk Simpan ke Cloud & Ranking Global'}
                    </div>
                  </div>

                  {isAuthenticated ? (
                    <button
                      type="button"
                      onClick={onSignOut}
                      disabled={authBusy}
                      data-testid="hub-signout-btn"
                      className="min-h-[44px] px-4 rounded-xl text-xs font-bold transition-transform active:scale-95 shrink-0"
                      style={{
                        backgroundColor: theme.ui.panelBg,
                        color: theme.ui.dangerText,
                        border: `1px solid ${theme.ui.dangerBg}`,
                      }}
                    >
                      Keluar (Logout)
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={onSignInGoogle}
                      disabled={authBusy}
                      data-testid="hub-google-login-btn"
                      className="min-h-[44px] px-4 rounded-xl text-xs font-bold flex items-center justify-center gap-2 shadow-md transition-transform active:scale-95 shrink-0"
                      style={{
                        backgroundColor: theme.ui.accentBg,
                        color: theme.ui.accentText,
                        border: `1.5px solid ${theme.ui.accentBorder}`,
                      }}
                    >
                      <svg
                        viewBox="0 0 24 24"
                        className="w-4 h-4 shrink-0"
                        fill="currentColor"
                      >
                        <path d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 15.65 5 12c0-3.65 3.36-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81Z" />
                      </svg>
                      <span>
                        {authBusy ? 'Menghubungkan...' : 'Login dengan Google'}
                      </span>
                    </button>
                  )}
                </div>

                {authError && (
                  <div
                    className="p-2.5 rounded-lg text-xs font-medium"
                    style={{
                      backgroundColor: 'rgba(239, 68, 68, 0.16)',
                      color: theme.ui.dangerText,
                      border: `1px solid ${theme.ui.dangerBg}`,
                    }}
                  >
                    {authError}
                  </div>
                )}

                {/* Editable Callsign / Display Name */}
                <div
                  className="pt-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  style={{ borderTop: `1px solid ${theme.ui.panelBorder}` }}
                >
                  <div className="text-xs" style={{ color: theme.ui.textSecondary }}>
                    Nama Panggilan Arsitek (Ditampilkan di Papan Ranking):
                  </div>

                  {!editingName ? (
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono font-bold">
                        {profile.displayName}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setNameDraft(profile.displayName);
                          setEditingName(true);
                        }}
                        data-testid="hub-edit-name-btn"
                        className="min-h-[34px] px-2.5 rounded-lg text-xs font-semibold transition-transform active:scale-95"
                        style={{
                          backgroundColor: theme.ui.panelBg,
                          color: theme.ui.textPrimary,
                          border: `1px solid ${theme.ui.panelBorder}`,
                        }}
                      >
                        Ubah Nama
                      </button>
                    </div>
                  ) : (
                    <form
                      onSubmit={handleSaveName}
                      className="flex items-center gap-1.5"
                    >
                      <input
                        type="text"
                        value={nameDraft}
                        maxLength={60}
                        onChange={(e) => setNameDraft(e.target.value)}
                        aria-label="Nama Panggilan Arsitek"
                        data-testid="hub-name-input"
                        className="min-h-[36px] px-2.5 rounded-lg text-xs font-mono outline-none"
                        style={{
                          backgroundColor: theme.ui.panelBg,
                          color: theme.ui.textPrimary,
                          border: `1px solid ${theme.ui.accentBorder}`,
                        }}
                      />
                      <button
                        type="submit"
                        disabled={savingName}
                        data-testid="hub-save-name-btn"
                        className="min-h-[36px] px-3 rounded-lg text-xs font-bold"
                        style={{
                          backgroundColor: theme.ui.accentBg,
                          color: theme.ui.accentText,
                        }}
                      >
                        {savingName ? '...' : 'Simpan'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingName(false)}
                        className="min-h-[36px] px-2.5 rounded-lg text-xs"
                        style={{
                          backgroundColor: theme.ui.panelBg,
                          color: theme.ui.textSecondary,
                        }}
                      >
                        Batal
                      </button>
                    </form>
                  )}
                </div>
              </div>

              {/* Architectural Rank Tier Progress Card */}
              <div
                className="p-4 rounded-xl space-y-2.5"
                style={{
                  backgroundColor: theme.ui.buttonBg,
                  border: `1px solid ${theme.ui.panelBorder}`,
                }}
              >
                <div className="flex items-center justify-between">
                  <div>
                    <span
                      className="text-[11px] font-mono uppercase tracking-wider font-semibold"
                      style={{ color: theme.ui.textSecondary }}
                    >
                      Pangkat Arsitektur ({rankInfo.shortCode})
                    </span>
                    <div className="text-lg font-extrabold tracking-tight">
                      {rankInfo.title}
                    </div>
                  </div>
                  <div className="text-right font-mono">
                    <div className="text-base font-extrabold tabular-nums">
                      {profile.totalScore.toLocaleString()} pts
                    </div>
                    <div
                      className="text-[11px]"
                      style={{ color: theme.ui.textSecondary }}
                    >
                      {rankInfo.nextTierScore
                        ? `Target Berikutnya: ${rankInfo.nextTierScore.toLocaleString()} pts`
                        : 'Pangkat Tertinggi Tercapai'}
                    </div>
                  </div>
                </div>

                <div
                  className="w-full h-2.5 rounded-full overflow-hidden"
                  style={{ backgroundColor: theme.ui.panelBg }}
                >
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${rankInfo.progressPercent}%`,
                      backgroundColor: theme.ui.accentBg,
                    }}
                  />
                </div>
              </div>

              {/* Daily 3D Challenge Card */}
              <div
                className="p-4 rounded-xl space-y-3"
                style={{
                  backgroundColor: theme.ui.accentSoftBg,
                  border: `1.5px solid ${theme.ui.accentBorder}`,
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono uppercase tracking-wider font-bold">
                        Tantangan Harian 3D · {dailyInfo.dateKey}
                      </span>
                      <span
                        className="px-2 py-0.5 rounded text-[10px] font-mono font-bold"
                        style={{
                          backgroundColor: completedDailyToday
                            ? 'rgba(16, 185, 129, 0.22)'
                            : theme.ui.accentBg,
                          color: completedDailyToday
                            ? '#34D399'
                            : theme.ui.accentText,
                        }}
                      >
                        {completedDailyToday ? '✓ Selesai Hari Ini' : '+250 Bonus Pts'}
                      </span>
                    </div>
                    <p
                      className="text-xs mt-1"
                      style={{ color: theme.ui.textSecondary }}
                    >
                      Teka-teki harian dengan seed deterministik yang sama untuk seluruh pemain di dunia.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    data-testid="hub-start-daily-cube4"
                    onClick={() =>
                      onStartDailyChallenge(
                        'cube4',
                        'balanced',
                        dailyInfo.seedCube4,
                        dailyInfo.dateKey
                      )
                    }
                    className="min-h-[46px] px-3.5 py-2 rounded-xl font-bold text-xs flex items-center justify-between transition-transform active:scale-95"
                    style={{
                      backgroundColor: theme.ui.accentBg,
                      color: theme.ui.accentText,
                    }}
                  >
                    <span>Main Daily Cube 4×4×4</span>
                    <span className="font-mono text-[11px] opacity-90">
                      Seed #{dailyInfo.seedCube4.toString(16).slice(0, 6).toUpperCase()} →
                    </span>
                  </button>

                  <button
                    type="button"
                    data-testid="hub-start-daily-classic9"
                    onClick={() =>
                      onStartDailyChallenge(
                        'classic9',
                        'balanced',
                        dailyInfo.seedClassic9,
                        dailyInfo.dateKey
                      )
                    }
                    className="min-h-[46px] px-3.5 py-2 rounded-xl font-bold text-xs flex items-center justify-between transition-transform active:scale-95"
                    style={{
                      backgroundColor: theme.ui.panelBg,
                      color: theme.ui.textPrimary,
                      border: `1px solid ${theme.ui.accentBorder}`,
                    }}
                  >
                    <span>Main Daily Monolith 9×9</span>
                    <span className="font-mono text-[11px] opacity-80">
                      Seed #{dailyInfo.seedClassic9.toString(16).slice(0, 6).toUpperCase()} →
                    </span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* =============================================================== */}
          {/* TAB 2: CAREER STATISTICS & MATCH HISTORY                        */}
          {/* =============================================================== */}
          {activeTab === 'stats' && (
            <div className="space-y-4">
              {/* 8 KPI Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {[
                  {
                    label: 'Total Menang',
                    value: String(profile.totalGamesWon),
                    sub: `${profile.cube4Wins} Cube · ${profile.classic9Wins} Mono`,
                  },
                  {
                    label: 'Total Skor',
                    value: profile.totalScore.toLocaleString(),
                    sub: `Rata-rata ${avgScore.toLocaleString()} pts`,
                  },
                  {
                    label: 'Waktu Terbaik 4×4×4',
                    value: formatDuration(profile.bestTimeCube4),
                    sub: `${profile.cube4Wins} selesai`,
                  },
                  {
                    label: 'Waktu Terbaik 9×9',
                    value: formatDuration(profile.bestTimeClassic9),
                    sub: `${profile.classic9Wins} selesai`,
                  },
                  {
                    label: 'Flawless (0 Salah)',
                    value: String(profile.flawlessWins),
                    sub: `Akurasi bersih ${flawlessRate}%`,
                  },
                  {
                    label: 'Win Streak',
                    value: `${profile.currentStreak} 🔥`,
                    sub: `Rekor Terbaik: ${profile.bestStreak}`,
                  },
                  {
                    label: 'Total Waktu Main',
                    value: formatTotalPlayTime(profile.totalPlaySeconds),
                    sub: 'Jam terbang aktif',
                  },
                  {
                    label: 'Medali Terbuka',
                    value: `${unlockedCount} / 10`,
                    sub: rankInfo.title,
                  },
                ].map((kpi) => (
                  <div
                    key={kpi.label}
                    className="p-3 rounded-xl flex flex-col justify-between"
                    style={{
                      backgroundColor: theme.ui.buttonBg,
                      border: `1px solid ${theme.ui.panelBorder}`,
                    }}
                  >
                    <span
                      className="text-[11px] font-semibold"
                      style={{ color: theme.ui.textSecondary }}
                    >
                      {kpi.label}
                    </span>
                    <span className="text-lg font-mono font-extrabold tabular-nums my-1">
                      {kpi.value}
                    </span>
                    <span
                      className="text-[10px] font-mono truncate"
                      style={{ color: theme.ui.textMuted }}
                    >
                      {kpi.sub}
                    </span>
                  </div>
                ))}
              </div>

              {/* Recent Match History List */}
              <div
                className="rounded-xl overflow-hidden"
                style={{
                  backgroundColor: theme.ui.buttonBg,
                  border: `1px solid ${theme.ui.panelBorder}`,
                }}
              >
                <div
                  className="px-3.5 py-2.5 flex items-center justify-between gap-2 flex-wrap"
                  style={{ borderBottom: `1px solid ${theme.ui.panelBorder}` }}
                >
                  <span className="text-xs font-bold uppercase tracking-wider font-mono">
                    Riwayat Penyelesaian ({matches.length})
                  </span>

                  {onResetStatistics &&
                    (profile.totalGamesWon > 0 || matches.length > 0) &&
                    (!confirmReset ? (
                      <button
                        type="button"
                        onClick={() => setConfirmReset(true)}
                        data-testid="hub-reset-stats-btn"
                        className="min-h-[30px] px-2.5 py-1 rounded-lg text-[11px] font-bold transition-transform active:scale-95"
                        style={{
                          backgroundColor: theme.ui.panelBg,
                          color: theme.ui.dangerText,
                          border: `1px solid ${theme.ui.dangerBg}`,
                        }}
                      >
                        Bersihkan Statistik
                      </button>
                    ) : (
                      <div className="flex items-center gap-1.5">
                        <span
                          className="text-[11px] font-semibold"
                          style={{ color: theme.ui.dangerText }}
                        >
                          Hapus semua statistik?
                        </span>
                        <button
                          type="button"
                          disabled={resetBusy}
                          onClick={handleConfirmResetStats}
                          data-testid="hub-confirm-reset-stats-btn"
                          className="min-h-[30px] px-2.5 py-1 rounded-lg text-[11px] font-bold"
                          style={{
                            backgroundColor: theme.ui.dangerBg,
                            color: '#FFFFFF',
                          }}
                        >
                          {resetBusy ? '...' : 'Ya, Bersihkan'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmReset(false)}
                          className="min-h-[30px] px-2 py-1 rounded-lg text-[11px]"
                          style={{
                            backgroundColor: theme.ui.panelBg,
                            color: theme.ui.textSecondary,
                          }}
                        >
                          Batal
                        </button>
                      </div>
                    ))}
                </div>

                {matches.length === 0 ? (
                  <div
                    className="p-6 text-center text-xs"
                    style={{ color: theme.ui.textSecondary }}
                  >
                    {isAuthenticated
                      ? 'Statistik bersih (0 pertandingan). Selesaikan papan Cube 4×4×4 atau Monolith 9×9 untuk mencatat rekor akun Anda!'
                      : 'Hanya akun yang login yang dicatat statistiknya. Login dengan Google lalu selesaikan permainan untuk menyimpan statistik Anda.'}
                  </div>
                ) : (
                  <div className="divide-y max-h-60 overflow-y-auto" style={{ borderColor: theme.ui.panelBorder }}>
                    {matches.slice(0, 20).map((m) => {
                      const flawless = m.hintsUsed === 0 && m.conflictsCount === 0;
                      return (
                        <div
                          key={m.matchId}
                          className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-bold">
                                {m.mode === 'cube4' ? 'Cube 4×4×4' : 'Monolith 9×9'}
                              </span>
                              <span
                                className="px-1.5 py-0.5 rounded text-[10px] font-mono uppercase"
                                style={{
                                  backgroundColor: theme.ui.panelBg,
                                  color: theme.ui.textSecondary,
                                }}
                              >
                                {m.difficulty}
                              </span>
                              {m.isDailyChallenge && (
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
                              {flawless && (
                                <span
                                  className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold"
                                  style={{
                                    backgroundColor: 'rgba(16, 185, 129, 0.18)',
                                    color: '#34D399',
                                  }}
                                >
                                  ★ FLAWLESS
                                </span>
                              )}
                            </div>
                            <div
                              className="text-[11px] font-mono mt-0.5"
                              style={{ color: theme.ui.textMuted }}
                            >
                              Waktu {formatDuration(m.elapsedSeconds)} · Hint {m.hintsUsed} · Konflik {m.conflictsCount}
                            </div>
                          </div>

                          <div className="text-right font-mono shrink-0">
                            <div
                              className="text-sm font-extrabold tabular-nums"
                              style={{ color: theme.ui.accentBg }}
                            >
                              +{m.score.toLocaleString()} pts
                            </div>
                            <div
                              className="text-[10px]"
                              style={{ color: theme.ui.textMuted }}
                            >
                              {new Date(m.createdAtMs).toLocaleDateString('id-ID', {
                                day: '2-digit',
                                month: 'short',
                              })}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* =============================================================== */}
          {/* TAB 3: GLOBAL RANKING / LEADERBOARD                             */}
          {/* =============================================================== */}
          {activeTab === 'ranking' && (
            <div className="space-y-3">
              {/* Filter Controls */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2">
                {/* Mode Filter */}
                <div
                  className="grid grid-cols-3 gap-1 p-1 rounded-xl"
                  style={{
                    backgroundColor: theme.ui.buttonBg,
                    border: `1px solid ${theme.ui.panelBorder}`,
                  }}
                >
                  {(
                    [
                      { id: 'all', label: 'Semua Mode' },
                      { id: 'cube4', label: 'Cube 4×4×4' },
                      { id: 'classic9', label: 'Monolith 9×9' },
                    ] as const
                  ).map((f) => {
                    const active = lbModeFilter === f.id;
                    return (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setLbModeFilter(f.id)}
                        className="min-h-[36px] px-2.5 rounded-lg text-xs font-bold transition-transform active:scale-95 whitespace-nowrap"
                        style={{
                          backgroundColor: active
                            ? theme.ui.accentBg
                            : 'transparent',
                          color: active
                            ? theme.ui.accentText
                            : theme.ui.textSecondary,
                        }}
                      >
                        {f.label}
                      </button>
                    );
                  })}
                </div>

                {/* Difficulty Filter */}
                <div
                  className="grid grid-cols-4 gap-1 p-1 rounded-xl"
                  style={{
                    backgroundColor: theme.ui.buttonBg,
                    border: `1px solid ${theme.ui.panelBorder}`,
                  }}
                >
                  {(
                    [
                      { id: 'all', label: 'Semua' },
                      { id: 'calm', label: 'Calm' },
                      { id: 'balanced', label: 'Balanced' },
                      { id: 'master', label: 'Master' },
                    ] as const
                  ).map((d) => {
                    const active = lbDiffFilter === d.id;
                    return (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => setLbDiffFilter(d.id)}
                        className="min-h-[36px] px-2 rounded-lg text-xs font-semibold transition-transform active:scale-95"
                        style={{
                          backgroundColor: active
                            ? theme.ui.accentSoftBg
                            : 'transparent',
                          color: active
                            ? theme.ui.textPrimary
                            : theme.ui.textSecondary,
                          border: active
                            ? `1px solid ${theme.ui.accentBorder}`
                            : '1px solid transparent',
                        }}
                      >
                        {d.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {!isAuthenticated && (
                <div
                  className="px-3.5 py-2.5 rounded-xl flex items-center justify-between gap-2 text-xs"
                  style={{
                    backgroundColor: theme.ui.accentSoftBg,
                    border: `1px solid ${theme.ui.accentBorder}`,
                  }}
                >
                  <span>
                    Login dengan Google agar rekor terbaikmu dipublikasikan secara real-time di Papan Ranking Cloud Global.
                  </span>
                  <button
                    type="button"
                    onClick={onSignInGoogle}
                    className="min-h-[34px] px-3 rounded-lg font-bold shrink-0"
                    style={{
                      backgroundColor: theme.ui.accentBg,
                      color: theme.ui.accentText,
                    }}
                  >
                    Login
                  </button>
                </div>
              )}

              {/* Ranking List (Only Logged-In Accounts) */}
              <div
                className="rounded-xl overflow-hidden divide-y"
                style={{
                  backgroundColor: theme.ui.buttonBg,
                  border: `1px solid ${theme.ui.panelBorder}`,
                }}
              >
                {rankedEntries.length === 0 ? (
                  <div
                    data-testid="leaderboard-empty-state"
                    className="p-6 text-center text-xs space-y-1.5"
                    style={{ color: theme.ui.textSecondary }}
                  >
                    <div
                      className="font-bold text-sm"
                      style={{ color: theme.ui.textPrimary }}
                    >
                      Belum Ada Data Ranking
                    </div>
                    <p>
                      Data statistik dummy telah dibersihkan. Hanya akun yang login dengan Google dan menyelesaikan permainan yang tercatat di Papan Ranking Global.
                    </p>
                  </div>
                ) : (
                  rankedEntries.map((entry, idx) => {
                  const rank = idx + 1;
                  const isCurrentUser = entry.uid === profile.uid;
                  const medalColor =
                    rank === 1
                      ? '#F59E0B'
                      : rank === 2
                      ? '#94A3B8'
                      : rank === 3
                      ? '#D97706'
                      : theme.ui.textSecondary;

                  return (
                    <div
                      key={entry.entryId}
                      data-testid={`leaderboard-row-${rank}`}
                      className="px-3.5 py-3 flex items-center justify-between gap-2.5 text-xs"
                      style={{
                        backgroundColor: isCurrentUser
                          ? theme.ui.accentSoftBg
                          : 'transparent',
                      }}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className="w-7 h-7 rounded-lg font-mono font-extrabold text-xs flex items-center justify-center shrink-0"
                          style={{
                            backgroundColor:
                              rank <= 3
                                ? 'rgba(245, 158, 11, 0.16)'
                                : theme.ui.panelBg,
                            color: medalColor,
                            border: `1px solid ${
                              rank <= 3 ? medalColor : theme.ui.panelBorder
                            }`,
                          }}
                        >
                          #{rank}
                        </div>

                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-bold truncate">
                              {entry.displayName}
                            </span>
                            {isCurrentUser && (
                              <span
                                className="px-1.5 py-0.2 rounded text-[10px] font-mono font-bold"
                                style={{
                                  backgroundColor: theme.ui.accentBg,
                                  color: theme.ui.accentText,
                                }}
                              >
                                YOU
                              </span>
                            )}
                            {entry.source === 'cloud' && (
                              <span
                                className="px-1.5 py-0.2 rounded text-[10px] font-mono"
                                style={{
                                  backgroundColor: 'rgba(16, 185, 129, 0.16)',
                                  color: '#34D399',
                                }}
                              >
                                CLOUD
                              </span>
                            )}
                          </div>
                          <div
                            className="text-[11px] font-mono flex items-center gap-1.5 mt-0.5 flex-wrap"
                            style={{ color: theme.ui.textSecondary }}
                          >
                            <span>{entry.rankTier}</span>
                            <span>·</span>
                            <span>
                              {entry.mode === 'cube4' ? '4×4×4' : '9×9'}{' '}
                              {entry.difficulty}
                            </span>
                            {entry.flawless && (
                              <span style={{ color: '#34D399' }}>· ★ Flawless</span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="text-right font-mono shrink-0">
                        <div className="text-sm font-extrabold tabular-nums">
                          {entry.score.toLocaleString()} pts
                        </div>
                        <div
                          className="text-[11px] tabular-nums"
                          style={{ color: theme.ui.textSecondary }}
                        >
                          ⏱ {formatDuration(entry.bestTimeSeconds)}
                        </div>
                      </div>
                    </div>
                  );
                  })
                )}
              </div>
            </div>
          )}

          {/* =============================================================== */}
          {/* TAB 4: ARCHITECTURAL ACHIEVEMENTS / MEDALS                      */}
          {/* =============================================================== */}
          {activeTab === 'achievements' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {achievements.map((ach) => (
                <div
                  key={ach.id}
                  className="p-3.5 rounded-xl flex items-start justify-between gap-3"
                  style={{
                    backgroundColor: ach.unlocked
                      ? theme.ui.accentSoftBg
                      : theme.ui.buttonBg,
                    border: `1.5px solid ${
                      ach.unlocked ? theme.ui.accentBorder : theme.ui.panelBorder
                    }`,
                    opacity: ach.unlocked ? 1 : 0.78,
                  }}
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-extrabold truncate">
                        {ach.unlocked ? '★ ' : '○ '}
                        {ach.title}
                      </span>
                    </div>
                    <p
                      className="text-xs leading-snug"
                      style={{ color: theme.ui.textSecondary }}
                    >
                      {ach.description}
                    </p>
                  </div>

                  <span
                    className="px-2 py-1 rounded-lg text-[10px] font-mono font-bold shrink-0 whitespace-nowrap"
                    style={{
                      backgroundColor: ach.unlocked
                        ? theme.ui.accentBg
                        : theme.ui.panelBg,
                      color: ach.unlocked
                        ? theme.ui.accentText
                        : theme.ui.textSecondary,
                    }}
                  >
                    {ach.unlocked ? 'TERBUKA' : ach.progressLabel}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
