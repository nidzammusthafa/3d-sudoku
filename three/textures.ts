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

  const { world } = desc.theme;
  const peerRel = desc.peerRelation || 'none';
  const isPeerLine = peerRel === 'line' || peerRel === 'box_line';
  const isPeerBox = peerRel === 'box' || peerRel === 'box_line';
  const isPeerPillar = peerRel === 'pillar';
  const isAnyPeer = isPeerLine || isPeerBox || isPeerPillar;
  const isSameDigit = Boolean(desc.sameDigit && desc.value > 0);

  // Theme-specific luminous palette for Same-Digit Glow & Row/Col/Box highlights
  const glowPalette =
    desc.theme.id === 'battle'
      ? {
          sameCenter: '#064e3b',
          sameEdge: '#022c22',
          sameRing: '#34d399',
          sameInnerRing: '#a7f3d0',
          sameAura: '#10b981',
          sameText: '#ffffff',
          sameStroke: '#022c22',
          peerBoxBgGiven: '#1a281e',
          peerBoxBgEmpty: '#1c2b21',
          peerBoxBgUser: '#ecfdf5',
          peerBoxBorder: '#fb923c',
          peerLineBgGiven: '#132218',
          peerLineBgEmpty: '#15251b',
          peerLineBgUser: '#f0fdf4',
          peerLineBorder: '#4ade80',
        }
      : desc.theme.id === 'cute'
      ? {
          sameCenter: '#581c87',
          sameEdge: '#3b0764',
          sameRing: '#c084fc',
          sameInnerRing: '#f3e8ff',
          sameAura: '#a855f7',
          sameText: '#ffffff',
          sameStroke: '#2e1065',
          peerBoxBgGiven: '#701a45',
          peerBoxBgEmpty: '#fce7f3',
          peerBoxBgUser: '#fff1f2',
          peerBoxBorder: '#ec4899',
          peerLineBgGiven: '#641740',
          peerLineBgEmpty: '#f5d0fe',
          peerLineBgUser: '#faf5ff',
          peerLineBorder: '#a855f7',
        }
      : {
          // Normal (Studio)
          sameCenter: '#0c4a6e',
          sameEdge: '#082f49',
          sameRing: '#38bdf8',
          sameInnerRing: '#bae6fd',
          sameAura: '#0ea5e9',
          sameText: '#ffffff',
          sameStroke: '#082f49',
          peerBoxBgGiven: '#1e2638',
          peerBoxBgEmpty: '#1e293b',
          peerBoxBgUser: '#fef3c7',
          peerBoxBorder: '#f59e0b',
          peerLineBgGiven: '#16243a',
          peerLineBgEmpty: '#17253b',
          peerLineBgUser: '#e0f2fe',
          peerLineBorder: '#38bdf8',
        };

  // Determine base background, border, and text colors
  let bg = desc.given ? world.faceGivenBg : world.faceUserBg;
  let border = desc.given ? world.faceGivenBorder : world.faceUserBorder;
  let textColor = desc.given ? world.faceGivenText : world.faceUserText;
  let textStrokeColor = desc.given ? '#000000' : '#ffffff';

  if (desc.value === 0 && !desc.given) {
    bg =
      desc.theme.id === 'cute'
        ? '#fdf2f8'
        : desc.theme.id === 'battle'
        ? '#0f1712'
        : '#111927';
    border =
      desc.theme.id === 'cute'
        ? '#f472b6'
        : desc.theme.id === 'battle'
        ? '#334438'
        : '#334155';
  }

  // Apply Row / Column / Sub-Box peer surface illumination
  if (!desc.selected && !isSameDigit && !desc.conflict && isAnyPeer) {
    if (isPeerBox) {
      bg = desc.given
        ? glowPalette.peerBoxBgGiven
        : desc.value > 0
        ? glowPalette.peerBoxBgUser
        : glowPalette.peerBoxBgEmpty;
      border = isPeerLine
        ? glowPalette.peerLineBorder
        : glowPalette.peerBoxBorder;
    } else {
      bg = desc.given
        ? glowPalette.peerLineBgGiven
        : desc.value > 0
        ? glowPalette.peerLineBgUser
        : glowPalette.peerLineBgEmpty;
      border = glowPalette.peerLineBorder;
    }
  }

  if (desc.conflict) {
    bg = world.faceConflictBg;
    border = world.faceConflictBorder;
    textColor = world.faceConflictText;
    textStrokeColor = '#450a0a';
  }

  // 1. Outer plate fill (Radial Luminous Gradient for Same-Digit or Selected Tiles)
  if (isSameDigit && !desc.conflict) {
    const grad = ctx.createRadialGradient(
      size / 2,
      size / 2,
      14,
      size / 2,
      size / 2,
      size * 0.65
    );
    grad.addColorStop(0, glowPalette.sameCenter);
    grad.addColorStop(1, glowPalette.sameEdge);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    border = glowPalette.sameRing;
    textColor = glowPalette.sameText;
    textStrokeColor = glowPalette.sameStroke;
  } else if (desc.selected && !desc.conflict) {
    // Selected tile gets a rich luminous radial core so even empty selected tiles glow unmistakably
    const selCenter =
      desc.theme.id === 'cute'
        ? '#fce7f3'
        : desc.theme.id === 'battle'
        ? '#431407'
        : '#451a03';
    const selEdge =
      desc.theme.id === 'cute'
        ? '#fbcfe8'
        : desc.theme.id === 'battle'
        ? '#1c1917'
        : '#1e1b18';
    if (desc.value === 0 || desc.given) {
      const grad = ctx.createRadialGradient(
        size / 2,
        size / 2,
        12,
        size / 2,
        size / 2,
        size * 0.65
      );
      grad.addColorStop(0, selCenter);
      grad.addColorStop(1, selEdge);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);
    } else {
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, size, size);
    }
  } else {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, size, size);
  }

  // 2. Subtle axis guide stripes on Row/Col/Box peer tiles for visual elegance
  if (!desc.selected && !isSameDigit && !desc.conflict && isAnyPeer) {
    ctx.save();
    ctx.fillStyle = isPeerLine
      ? glowPalette.peerLineBorder
      : glowPalette.peerBoxBorder;
    ctx.globalAlpha = desc.theme.id === 'cute' ? 0.16 : 0.18;
    drawRoundedRect(ctx, 20, 20, size - 40, size - 40, 14);
    ctx.fill();
    ctx.restore();
  }

  // 3. Inner recessed plaque frame
  const pad = 12;
  const radius = world.ornamentStyle === 'sparkle' ? 30 : 16;
  drawRoundedRect(ctx, pad, pad, size - pad * 2, size - pad * 2, radius);
  ctx.strokeStyle = desc.selected
    ? world.faceSelectedRing
    : isSameDigit
    ? glowPalette.sameRing
    : border;
  ctx.lineWidth =
    desc.selected || isSameDigit ? 14 : isAnyPeer ? 8.5 : desc.given ? 8 : 6;
  ctx.stroke();

  // 4. Double Luminous Halo Ring for Selected OR Same-Digit tiles
  if (desc.selected || isSameDigit) {
    ctx.save();
    drawRoundedRect(
      ctx,
      pad + 8,
      pad + 8,
      size - (pad + 8) * 2,
      size - (pad + 8) * 2,
      Math.max(8, radius - 4)
    );
    ctx.strokeStyle = desc.selected ? '#ffffff' : glowPalette.sameInnerRing;
    ctx.lineWidth = 4;
    ctx.stroke();

    // Four glowing corner beacon dots on Same-Digit tiles
    if (isSameDigit) {
      ctx.fillStyle = glowPalette.sameInnerRing;
      const cm = 30;
      const beaconCorners = [
        [cm, cm],
        [size - cm, cm],
        [cm, size - cm],
        [size - cm, size - cm],
      ];
      for (const [bx, by] of beaconCorners) {
        ctx.beginPath();
        ctx.arc(bx, by, 5.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // 5. Signal #3: Non-color Corner Ornaments on Given Clue tiles
  if (desc.given && !isSameDigit) {
    ctx.strokeStyle = world.faceGivenOrnament;
    ctx.fillStyle = world.faceGivenOrnament;
    ctx.lineWidth = 6;

    if (world.ornamentStyle === 'chamfer') {
      const m = 26;
      const len = 22;
      const corners = [
        [m, m, 1, 1],
        [size - m, m, -1, 1],
        [m, size - m, 1, -1],
        [size - m, size - m, -1, -1],
      ];
      for (const [cx, cy, dx, dy] of corners) {
        ctx.beginPath();
        ctx.moveTo(cx + dx * len, cy);
        ctx.lineTo(cx, cy);
        ctx.lineTo(cx, cy + dy * len);
        ctx.stroke();
      }
    } else if (world.ornamentStyle === 'crosshair') {
      const m = 28;
      const len = 18;
      const corners = [
        [m, m],
        [size - m, m],
        [m, size - m],
        [size - m, size - m],
      ];
      for (const [cx, cy] of corners) {
        ctx.beginPath();
        ctx.moveTo(cx - len / 2, cy);
        ctx.lineTo(cx + len / 2, cy);
        ctx.moveTo(cx, cy - len / 2);
        ctx.lineTo(cx, cy + len / 2);
        ctx.stroke();
      }
    } else {
      const m = 32;
      const corners = [
        [m, m],
        [size - m, m],
        [m, size - m],
        [size - m, size - m],
      ];
      for (const [cx, cy] of corners) {
        ctx.beginPath();
        ctx.arc(cx, cy, 6.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // 6. Conflict warning hazard triangle indicator in top-right corner
  if (desc.conflict) {
    ctx.fillStyle = world.faceConflictText;
    ctx.beginPath();
    ctx.moveTo(size - 38, 24);
    ctx.lineTo(size - 20, 54);
    ctx.lineTo(size - 56, 54);
    ctx.closePath();
    ctx.fill();
  }

  // 7. Main Digit OR Pencil Candidate Notes OR Empty Center Reticle
  const isLargeFont = desc.fontScale === 'large';
  if (desc.value > 0) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const mainFontPx = isLargeFont ? 184 : 160;
    ctx.font = `800 ${mainFontPx}px "JetBrains Mono", "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.lineJoin = 'round';
    ctx.miterLimit = 2;

    // Luminous aura shadow for Same-Digit or Selected tile numbers
    if (isSameDigit || desc.selected) {
      ctx.shadowColor = isSameDigit
        ? glowPalette.sameRing
        : world.faceSelectedRing;
      ctx.shadowBlur = 24;
    }

    // Contrasting outline stroke so digit stays 100% legible at any zoom or angle
    ctx.strokeStyle = textStrokeColor;
    ctx.lineWidth = isLargeFont ? 12 : 10;
    ctx.strokeText(String(desc.value), size / 2, size / 2 + 4);

    ctx.fillStyle = textColor;
    ctx.fillText(String(desc.value), size / 2, size / 2 + 4);
    ctx.restore();

    // Unambiguous orientation & given/glow underline bar at the bottom of the digit
    ctx.fillStyle = isSameDigit
      ? glowPalette.sameInnerRing
      : desc.given
      ? world.faceGivenOrnament
      : border;
    drawRoundedRect(ctx, size / 2 - 36, size - 40, 72, 9, 4.5);
    ctx.fill();
  } else if (desc.notes.length > 0) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';

    if (desc.maxDigit === 4) {
      // 2x2 grid for Cube 4x4x4 notes
      ctx.font = `800 ${isLargeFont ? 76 : 68}px "JetBrains Mono", monospace`;
      const positions: Record<number, [number, number]> = {
        1: [80, 82],
        2: [176, 82],
        3: [80, 174],
        4: [176, 174],
      };
      for (const n of desc.notes) {
        const pos = positions[n];
        if (pos) {
          const isNoteMatch = desc.highlightedNote === n;
          if (isNoteMatch) {
            ctx.fillStyle = glowPalette.sameRing;
            drawRoundedRect(ctx, pos[0] - 32, pos[1] - 34, 64, 64, 14);
            ctx.fill();
          }
          ctx.strokeStyle = isNoteMatch
            ? glowPalette.sameStroke
            : desc.theme.id === 'cute'
            ? '#ffffff'
            : '#000000';
          ctx.lineWidth = 6;
          ctx.strokeText(String(n), pos[0], pos[1]);
          ctx.fillStyle = isNoteMatch ? '#ffffff' : world.faceNoteText;
          ctx.fillText(String(n), pos[0], pos[1]);
        }
      }
    } else {
      // 3x3 grid for Monolith 9x9 notes
      ctx.font = `800 ${isLargeFont ? 56 : 50}px "JetBrains Mono", monospace`;
      for (const n of desc.notes) {
        if (n < 1 || n > 9) continue;
        const col = (n - 1) % 3;
        const row = Math.floor((n - 1) / 3);
        const x = 64 + col * 64;
        const y = 66 + row * 64;
        const isNoteMatch = desc.highlightedNote === n;
        if (isNoteMatch) {
          ctx.fillStyle = glowPalette.sameRing;
          drawRoundedRect(ctx, x - 26, y - 27, 52, 52, 12);
          ctx.fill();
        }
        ctx.strokeStyle = isNoteMatch
          ? glowPalette.sameStroke
          : desc.theme.id === 'cute'
          ? '#ffffff'
          : '#000000';
        ctx.lineWidth = 5;
        ctx.strokeText(String(n), x, y);
        ctx.fillStyle = isNoteMatch ? '#ffffff' : world.faceNoteText;
        ctx.fillText(String(n), x, y);
      }
    }
  } else {
    // Center marker for empty tiles (brighter reticle on selected or peer lines/box)
    ctx.fillStyle = desc.selected
      ? world.faceSelectedRing
      : isPeerLine
      ? glowPalette.peerLineBorder
      : isPeerBox
      ? glowPalette.peerBoxBorder
      : border;
    ctx.globalAlpha = desc.selected ? 0.95 : isAnyPeer ? 0.65 : 0.32;
    ctx.beginPath();
    ctx.arc(
      size / 2,
      size / 2,
      desc.selected ? 12 : isAnyPeer ? 7.5 : 5.5,
      0,
      Math.PI * 2
    );
    ctx.fill();
    ctx.globalAlpha = 1;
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
