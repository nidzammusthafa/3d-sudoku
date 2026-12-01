'use client';

import React from 'react';
import { ThemeConfig } from '../game/themes';

interface RadialWheelProps {
  open: boolean;
  screenX: number;
  screenY: number;
  maxDigit: number;
  currentValue: number;
  currentNotes: number[];
  notesMode: boolean;
  theme: ThemeConfig;
  onSelectDigit: (digit: number) => void;
  onToggleNotesMode: () => void;
  onClose: () => void;
}

export default function RadialWheel({
  open,
  screenX,
  screenY,
  maxDigit,
  currentValue,
  currentNotes,
  notesMode,
  theme,
  onSelectDigit,
  onToggleNotesMode,
  onClose,
}: RadialWheelProps) {
  if (!open) return null;

  // Clamp wheel position inside safe screen boundaries
  const radius = maxDigit === 4 ? 76 : 96;
  const wheelSize = (radius + 36) * 2;
  const vw = typeof window !== 'undefined' ? window.innerWidth : 390;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 844;
  const clampedX = Math.max(
    wheelSize / 2 + 12,
    Math.min(vw - wheelSize / 2 - 12, screenX)
  );
  const clampedY = Math.max(
    wheelSize / 2 + 64,
    Math.min(vh - wheelSize / 2 - 120, screenY)
  );

  const digits = Array.from({ length: maxDigit }, (_, i) => i + 1);

  return (
    <div
      className="fixed inset-0 z-40 pointer-events-auto"
      onClick={onClose}
      role="dialog"
      aria-label="Radial Number Input Wheel"
    >
      <div
        className="absolute"
        style={{
          left: `${clampedX}px`,
          top: `${clampedY}px`,
          width: `${wheelSize}px`,
          height: `${wheelSize}px`,
          transform: 'translate(-50%, -50%)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Subtle Circular Ring Backing */}
        <div
          className="absolute inset-3 rounded-full shadow-2xl transition-transform duration-150"
          style={{
            backgroundColor: theme.ui.panelBg,
            border: `2px solid ${theme.ui.accentBorder}`,
          }}
        />

        {/* Center Clear / Mode Hub Button */}
        <button
          type="button"
          onClick={() => {
            if (currentValue !== 0 || currentNotes.length > 0) {
              onSelectDigit(0);
              onClose();
            } else {
              onToggleNotesMode();
            }
          }}
          aria-label={
            currentValue !== 0 || currentNotes.length > 0
              ? 'Clear Cell Value'
              : 'Toggle Notes Mode'
          }
          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-14 h-14 rounded-full font-semibold text-xs flex flex-col items-center justify-center shadow-md transition-transform active:scale-95"
          style={{
            backgroundColor:
              currentValue !== 0 || currentNotes.length > 0
                ? theme.ui.dangerBg
                : notesMode
                ? theme.ui.accentBg
                : theme.ui.buttonBg,
            color:
              currentValue !== 0 || currentNotes.length > 0
                ? theme.ui.dangerText
                : notesMode
                ? theme.ui.accentText
                : theme.ui.textPrimary,
            border: `1.5px solid ${theme.ui.panelBorder}`,
          }}
        >
          <span>
            {currentValue !== 0 || currentNotes.length > 0
              ? 'Clear'
              : notesMode
              ? 'Notes'
              : 'Value'}
          </span>
        </button>

        {/* Radial Digit Buttons */}
        {digits.map((digit, index) => {
          const angle = (index / maxDigit) * Math.PI * 2 - Math.PI / 2;
          const bx = Math.cos(angle) * radius;
          const by = Math.sin(angle) * radius;
          const isActive = notesMode
            ? currentNotes.includes(digit)
            : currentValue === digit;

          return (
            <button
              key={digit}
              type="button"
              onClick={() => {
                onSelectDigit(digit);
                if (!notesMode) onClose();
              }}
              aria-label={`Radial Digit ${digit}`}
              className="absolute w-12 h-12 rounded-full font-mono font-bold text-lg tabular-nums flex items-center justify-center shadow-lg transition-transform duration-150 hover:scale-105 active:scale-95"
              style={{
                left: `calc(50% + ${bx}px)`,
                top: `calc(50% + ${by}px)`,
                transform: 'translate(-50%, -50%)',
                backgroundColor: isActive
                  ? theme.ui.buttonActiveBg
                  : theme.ui.buttonBg,
                color: isActive
                  ? theme.ui.buttonActiveText
                  : theme.ui.buttonText,
                border: `1.5px solid ${
                  isActive ? theme.ui.accentBorder : theme.ui.panelBorder
                }`,
              }}
            >
              {digit}
            </button>
          );
        })}
      </div>
    </div>
  );
}
