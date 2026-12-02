'use client';

import React, { useState } from 'react';
import { ThemeConfig } from '../game/themes';

interface FtueTutorialModalProps {
  open: boolean;
  theme: ThemeConfig;
  onStepComplete: (stepNumber: number) => void;
  onComplete: () => void;
  onSkip: () => void;
}

export default function FtueTutorialModal({
  open,
  theme,
  onStepComplete,
  onComplete,
  onSkip,
}: FtueTutorialModalProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [step1Solved, setStep1Solved] = useState(false);
  const [step2Solved, setStep2Solved] = useState(false);
  const [step3Solved, setStep3Solved] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  if (!open) return null;

  const handleStep1Pick = (digit: number) => {
    if (digit === 7) {
      setStep1Solved(true);
      setFeedback(
        'Tepat! Teknik Full House: angka 7 adalah satu-satunya angka yang belum ada di baris ini.'
      );
      onStepComplete(1);
    } else {
      setFeedback(
        `Angka ${digit} sudah ada di baris ini. Cari satu-satunya angka yang hilang (7)!`
      );
    }
  };

  const handleStep2Action = () => {
    setStep2Solved(true);
    setFeedback(
      'Bagus! Dengan ⚡ Fast Input & Sorotan Angka Sama, semua angka kembar menyala sekaligus untuk mempercepat pengisian.'
    );
    onStepComplete(2);
  };

  const handleStep3Hint = () => {
    setStep3Solved(true);
    setFeedback(
      '💡 Smart Hint — Hidden Single (Kotak 3×3): Di kotak ini, angka 9 hanya mungkin ditempatkan di sel R2·C3 karena baris dan kolom lain sudah terblokir.'
    );
    onStepComplete(3);
  };

  const handleNextOrFinish = () => {
    setFeedback(null);
    if (step === 1) {
      setStep(2);
    } else if (step === 2) {
      setStep(3);
    } else {
      onComplete();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-auto"
      style={{ backgroundColor: 'rgba(6, 10, 18, 0.82)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Tutorial Interaktif FTUE Sudoku"
      data-testid="ftue-tutorial-modal"
    >
      <div
        className="w-full max-w-md rounded-2xl p-5 shadow-2xl flex flex-col gap-4"
        style={{
          backgroundColor: theme.ui.panelBgSolid,
          border: `1.5px solid ${theme.ui.accentBorder}`,
          color: theme.ui.textPrimary,
        }}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2">
          <div>
            <div
              className="text-[11px] font-mono uppercase tracking-wider font-bold"
              style={{ color: theme.ui.accentBg }}
            >
              Tutorial Interaktif FTUE · Langkah {step}/3 (&lt; 90 Detik)
            </div>
            <h2 className="text-lg sm:text-xl font-bold tracking-tight mt-0.5">
              {step === 1
                ? '1. Aturan Dasar & Full House'
                : step === 2
                ? '2. Sorotan Angka & Fast Input'
                : '3. Notes & Smart Hint Deduksi'}
            </h2>
          </div>

          <button
            type="button"
            data-testid="ftue-skip-btn"
            onClick={onSkip}
            className="px-2.5 py-1 rounded-lg text-xs font-mono font-semibold"
            style={{
              backgroundColor: theme.ui.buttonBg,
              color: theme.ui.textSecondary,
              border: `1px solid ${theme.ui.panelBorder}`,
            }}
          >
            Lewati
          </button>
        </div>

        {/* Step 1 Interactive Mini-Row */}
        {step === 1 && (
          <div className="space-y-3">
            <p className="text-xs leading-relaxed" style={{ color: theme.ui.textSecondary }}>
              Setiap Baris, Kolom, dan Kotak 3×3 wajib berisi angka <strong>1 sampai 9</strong> tanpa duplikasi. Ketuk angka yang tepat untuk mengisi sel kosong yang menyala di bawah:
            </p>

            <div className="grid grid-cols-9 gap-1 p-2 rounded-xl" style={{ backgroundColor: theme.ui.buttonBg }}>
              {[1, 2, 3, 4, 5, 6, step1Solved ? 7 : 0, 8, 9].map((val, idx) => {
                const isTarget = idx === 6;
                return (
                  <div
                    key={idx}
                    className="aspect-square rounded-lg font-mono font-extrabold text-sm flex items-center justify-center"
                    style={{
                      backgroundColor: isTarget
                        ? theme.ui.buttonActiveBg
                        : theme.ui.panelBgSolid,
                      color: isTarget
                        ? theme.ui.buttonActiveText
                        : theme.ui.textPrimary,
                      border: `1.5px solid ${
                        isTarget ? theme.ui.accentBorder : theme.ui.panelBorder
                      }`,
                    }}
                  >
                    {val > 0 ? val : '?'}
                  </div>
                );
              })}
            </div>

            <div className="grid grid-cols-3 gap-2">
              {[5, 7, 9].map((d) => (
                <button
                  key={d}
                  type="button"
                  data-testid={`ftue-pick-${d}`}
                  onClick={() => handleStep1Pick(d)}
                  className="min-h-[40px] rounded-xl font-mono font-bold text-sm transition-transform active:scale-95"
                  style={{
                    backgroundColor:
                      d === 7 && step1Solved
                        ? theme.ui.buttonActiveBg
                        : theme.ui.buttonBg,
                    color:
                      d === 7 && step1Solved
                        ? theme.ui.buttonActiveText
                        : theme.ui.textPrimary,
                    border: `1.5px solid ${theme.ui.accentBorder}`,
                  }}
                >
                  Isi Angka {d}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Step 2 Interactive Highlight & Fast Input Demo */}
        {step === 2 && (
          <div className="space-y-3">
            <p className="text-xs leading-relaxed" style={{ color: theme.ui.textSecondary }}>
              Saat Anda memilih sebuah angka, seluruh <strong>angka yang sama</strong>, garis <strong>vertikal/horizontal</strong>, serta <strong>kotak 3×3 sewadah</strong> akan menyala otomatis. Aktifkan <strong>⚡ Fast Input</strong> untuk mengunci angka dan mengisi beberapa sel beruntun:
            </p>

            <button
              type="button"
              data-testid="ftue-step2-action"
              onClick={handleStep2Action}
              className="w-full min-h-[44px] rounded-xl font-mono font-bold text-xs sm:text-sm transition-transform active:scale-95"
              style={{
                backgroundColor: step2Solved
                  ? theme.ui.buttonActiveBg
                  : theme.ui.accentSoftBg,
                color: step2Solved
                  ? theme.ui.buttonActiveText
                  : theme.ui.textPrimary,
                border: `1.5px solid ${theme.ui.accentBorder}`,
              }}
            >
              {step2Solved
                ? '✓ Sorotan Angka & Fast Input Aktif!'
                : '⚡ Uji Kunci Angka & Sorotan Otomatis'}
            </button>
          </div>
        )}

        {/* Step 3 Interactive Smart Hint Deduction Demo */}
        {step === 3 && (
          <div className="space-y-3">
            <p className="text-xs leading-relaxed" style={{ color: theme.ui.textSecondary }}>
              Gunakan <strong>Notes</strong> untuk mencatat kandidat angka kecil, atau tekan <strong>💡 Smart Hint</strong> yang tidak sekadar mengisi jawaban, melainkan menjelaskan <strong>teknik deduksi logika</strong> langkah tersebut:
            </p>

            <button
              type="button"
              data-testid="ftue-step3-action"
              onClick={handleStep3Hint}
              className="w-full min-h-[44px] rounded-xl font-mono font-bold text-xs sm:text-sm transition-transform active:scale-95"
              style={{
                backgroundColor: step3Solved
                  ? theme.ui.buttonActiveBg
                  : theme.ui.accentSoftBg,
                color: step3Solved
                  ? theme.ui.buttonActiveText
                  : theme.ui.textPrimary,
                border: `1.5px solid ${theme.ui.accentBorder}`,
              }}
            >
              {step3Solved
                ? '✓ Teknik Deduksi Smart Hint Dipahami!'
                : '💡 Uji Smart Hint dengan Penjelasan Logika'}
            </button>
          </div>
        )}

        {/* Feedback Box */}
        {feedback && (
          <div
            className="p-3 rounded-xl text-xs leading-relaxed"
            style={{
              backgroundColor: theme.ui.accentSoftBg,
              color: theme.ui.textPrimary,
              border: `1px solid ${theme.ui.accentBorder}`,
            }}
          >
            {feedback}
          </div>
        )}

        {/* Footer Progress & Next Button */}
        <div className="flex items-center justify-between gap-2 pt-1">
          <div className="flex items-center gap-1.5">
            {[1, 2, 3].map((idx) => (
              <span
                key={idx}
                className="h-2 rounded-full transition-all"
                style={{
                  width: step === idx ? '24px' : '8px',
                  backgroundColor:
                    step >= idx ? theme.ui.accentBg : theme.ui.buttonBg,
                }}
              />
            ))}
          </div>

          <button
            type="button"
            data-testid="ftue-next-btn"
            disabled={
              (step === 1 && !step1Solved) ||
              (step === 2 && !step2Solved) ||
              (step === 3 && !step3Solved)
            }
            onClick={handleNextOrFinish}
            className="min-h-[42px] px-5 rounded-xl font-bold text-xs sm:text-sm transition-transform active:scale-95 disabled:opacity-40"
            style={{
              backgroundColor: theme.ui.accentBg,
              color: theme.ui.accentText,
              border: `1.5px solid ${theme.ui.accentBorder}`,
            }}
          >
            {step < 3 ? 'Langkah Berikutnya →' : 'Selesai & Mulai Bermain ✓'}
          </button>
        </div>
      </div>
    </div>
  );
}
