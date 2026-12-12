import * as THREE from 'three';
import { PeerRelation } from '../game/sudokuEngine';
import { ThemeConfig } from '../game/themes';
import { FontScale } from '../game/types';

export interface TileFaceDescriptor {
  value: number;
  given: boolean;
  notes: number[];
  conflict: boolean;
  selected: boolean;
  sameDigit?: boolean;
  peerRelation?: PeerRelation;
  highlightedNote?: number;
  maxDigit: number;
  theme: ThemeConfig;
  fontScale?: FontScale;
}

const textureCache = new Map<string, THREE.CanvasTexture>();

function buildCacheKey(desc: TileFaceDescriptor): string {
  const effectiveHighlightNote =
    desc.notes.length > 0 && desc.value === 0 ? desc.highlightedNote || 0 : 0;
  return [
    desc.theme.id,
    desc.maxDigit,
    desc.value,
    desc.given ? 'G' : 'U',
    desc.conflict ? 'C' : 'N',
    desc.selected ? 'S' : 'I',
    desc.sameDigit ? 'M' : '0',
    desc.peerRelation || 'none',
    effectiveHighlightNote,
    desc.fontScale || 'normal',
    desc.notes.join(','),
  ].join('|');
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/**
 * Generates or retrieves a cached 256x256 high-contrast CanvasTexture for a 3D tile's top cap
 * with luminous Same-Digit Glow and Row / Column / Sub-Box Container illumination.
 */
export function getTileFaceTexture(
  desc: TileFaceDescriptor,
  maxAnisotropy = 4
): THREE.CanvasTexture {
  const key = buildCacheKey(desc);
  const existing = textureCache.get(key);
  if (existing) return existing;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const peerRel = desc.peerRelation || 'none';
  const isPeerLine = peerRel === 'line' || peerRel === 'box_line';
  const isPeerBox = peerRel === 'box' || peerRel === 'box_line';
  const isPeerPillar = peerRel === 'pillar';
  const isAnyPeer = isPeerLine || isPeerBox || isPeerPillar;
  const isSameDigit = Boolean(desc.sameDigit && desc.value > 0);

  // Unified, non-checkerboard theme palette (distinguishes given vs user cleanly by ink & weight)
  const palette =
    desc.theme.id === 'battle'
      ? {
          baseBg: '#131c16',
          hairline: 'rgba(134, 239, 172, 0.22)',
          givenText: '#f3f4f6',
          userText: '#4ade80',
          noteText: '#9ca3af',
          peerLineBg: '#1c2b21',
          peerBoxBg: '#19241c',
          sameBg: '#14532d',
          sameRing: '#4ade80',
          sameText: '#ffffff',
          selectedBg: '#7c2d12',
          selectedRing: '#fb923c',
          selectedText: '#ffffff',
          conflictBg: '#7f1d1d',
          conflictRing: '#ef4444',
          conflictText: '#fecaca',
          noteHighlightBg: '#22c55e',
          noteHighlightText: '#052e16',
        }
      : desc.theme.id === 'cute'
      ? {
          baseBg: '#fffafd',
          hairline: 'rgba(219, 39, 119, 0.22)',
          givenText: '#500724',
          userText: '#db2777',
          noteText: '#9d174d',
          peerLineBg: '#fce7f3',
          peerBoxBg: '#fdf2f8',
          sameBg: '#e9d5ff',
          sameRing: '#9333ea',
          sameText: '#4c1d95',
          selectedBg: '#fbcfe8',
          selectedRing: '#db2777',
          selectedText: '#500724',
          conflictBg: '#ffe4e6',
          conflictRing: '#e11d48',
          conflictText: '#be123c',
          noteHighlightBg: '#9333ea',
          noteHighlightText: '#ffffff',
        }
      : {
          // Normal (Studio) — Sleek unified midnight slate
          baseBg: '#141e30',
          hairline: 'rgba(148, 163, 184, 0.24)',
          givenText: '#f8fafc',
          userText: '#38bdf8',
          noteText: '#94a3b8',
          peerLineBg: '#1c2c47',
          peerBoxBg: '#19263e',
          sameBg: '#0c4a6e',
          sameRing: '#38bdf8',
          sameText: '#ffffff',
          selectedBg: '#78350f',
          selectedRing: '#f59e0b',
          selectedText: '#ffffff',
          conflictBg: '#7f1d1d',
          conflictRing: '#ef4444',
          conflictText: '#fecaca',
          noteHighlightBg: '#38bdf8',
          noteHighlightText: '#082f49',
        };

  let bg = palette.baseBg;
  let textColor = desc.given ? palette.givenText : palette.userText;
  let ringColor: string | null = null;

  if (desc.conflict) {
    bg = palette.conflictBg;
    textColor = palette.conflictText;
    ringColor = palette.conflictRing;
  } else if (desc.selected) {
    bg = palette.selectedBg;
    textColor = palette.selectedText;
    ringColor = palette.selectedRing;
  } else if (isSameDigit) {
    bg = palette.sameBg;
    textColor = palette.sameText;
    ringColor = palette.sameRing;
  } else if (isPeerLine) {
    bg = palette.peerLineBg;
  } else if (isPeerBox) {
    bg = palette.peerBoxBg;
  }

  // 1. Clean flat edge-to-edge fill
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  // Subtle radial luminescence for Same-Digit glow so matching numbers stand out gently
  if (isSameDigit && !desc.conflict) {
    const grad = ctx.createRadialGradient(
      size / 2,
      size / 2,
      10,
      size / 2,
      size / 2,
      size * 0.6
    );
    grad.addColorStop(0, `${palette.sameRing}38`);
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }

  // 2. Crisp 2px outer hairline so flush adjacent cells remain cleanly delineated
  ctx.strokeStyle = palette.hairline;
  ctx.lineWidth = 3;
  ctx.strokeRect(1.5, 1.5, size - 3, size - 3);

  // 3. Clean inner focus/glow border ONLY for Selected, Same-Digit, or Conflict cells
  if (ringColor) {
    ctx.strokeStyle = ringColor;
    ctx.lineWidth = desc.selected ? 11 : 8;
    ctx.strokeRect(6, 6, size - 12, size - 12);
  }

  // 4. Subtle conflict hazard indicator in top-right corner
  if (desc.conflict) {
    ctx.fillStyle = palette.conflictRing;
    ctx.beginPath();
    ctx.arc(size - 26, 26, 10, 0, Math.PI * 2);
    ctx.fill();
  }

  // 5. Oversized Crisp Digit OR Clean 3x3 Pencil Notes
  const isLargeFont = desc.fontScale === 'large';
  if (desc.value > 0) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const mainFontPx = isLargeFont ? 204 : 182;
    const fontWeight = desc.given ? 800 : 700;
    ctx.font = `${fontWeight} ${mainFontPx}px "JetBrains Mono", "Plus Jakarta Sans", system-ui, sans-serif`;

    if (isSameDigit || desc.selected) {
      ctx.shadowColor = isSameDigit ? palette.sameRing : palette.selectedRing;
      ctx.shadowBlur = 18;
    }

    ctx.fillStyle = textColor;
    ctx.fillText(String(desc.value), size / 2, size / 2 + 5);
    ctx.restore();
  } else if (desc.notes.length > 0) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `700 ${isLargeFont ? 62 : 54}px "JetBrains Mono", monospace`;
    for (const n of desc.notes) {
      if (n < 1 || n > 9) continue;
      const col = (n - 1) % 3;
      const row = Math.floor((n - 1) / 3);
      const x = 52 + col * 76;
      const y = 54 + row * 76;
      const isNoteMatch = desc.highlightedNote === n;
      if (isNoteMatch) {
        ctx.fillStyle = palette.noteHighlightBg;
        drawRoundedRect(ctx, x - 28, y - 28, 56, 56, 10);
        ctx.fill();
      }
      ctx.fillStyle = isNoteMatch ? palette.noteHighlightText : palette.noteText;
      ctx.fillText(String(n), x, y + 2);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;

  textureCache.set(key, texture);
  return texture;
}

/**
 * Creates a procedural tileable studio floor texture matched to the current theme
 */
export function createStudioFloorTexture(
  theme: ThemeConfig,
  maxAnisotropy = 4
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = theme.world.floorPrimary;
  ctx.fillRect(0, 0, size, size);

  // Sub-grid
  ctx.strokeStyle = theme.world.floorGridLine;
  ctx.lineWidth = 2;
  const step = 64;
  for (let i = 0; i <= size; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(size, i);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 16);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Creates a soft radial contact shadow texture for grounding the 3D Sudoku board
 */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.08,
    size / 2,
    size / 2,
    size * 0.48
  );
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.65)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.28)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Creates a subtle procedural grayscale bump map for tactile ceramic/metal micro-relief
 */
export function createMicroBumpTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 120 + Math.floor(Math.random() * 16);
    img.data[i] = v;
    img.data[i + 1] = v;
    img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function clearTileTextureCache(): void {
  textureCache.forEach((tex) => tex.dispose());
  textureCache.clear();
}
