import * as THREE from 'three';
import { ThemeConfig } from '../game/themes';

export interface TileFaceDescriptor {
  value: number;
  given: boolean;
  notes: number[];
  conflict: boolean;
  selected: boolean;
  maxDigit: number;
  theme: ThemeConfig;
}

const textureCache = new Map<string, THREE.CanvasTexture>();

function buildCacheKey(desc: TileFaceDescriptor): string {
  return [
    desc.theme.id,
    desc.maxDigit,
    desc.value,
    desc.given ? 'G' : 'U',
    desc.conflict ? 'C' : 'N',
    desc.selected ? 'S' : 'I',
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
 * Generates or retrieves a cached 256x256 high-contrast CanvasTexture for a 3D tile's top/front cap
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

  // Determine background and border colors (3-signal distinction: color + typography + corner ornament)
  let bg = desc.given ? world.faceGivenBg : world.faceUserBg;
  let border = desc.given ? world.faceGivenBorder : world.faceUserBorder;
  let textColor = desc.given ? world.faceGivenText : world.faceUserText;

  if (desc.value === 0 && !desc.given) {
    bg = desc.theme.id === 'cute' ? '#fff0f6' : '#131c2b';
    border = desc.theme.id === 'cute' ? '#f9a8d4' : '#334155';
  }

  if (desc.conflict) {
    bg = world.faceConflictBg;
    border = world.faceConflictBorder;
    textColor = world.faceConflictText;
  }

  // Outer plate fill
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  // Inner recessed plaque frame
  const pad = 16;
  const radius = world.ornamentStyle === 'sparkle' ? 34 : 18;
  drawRoundedRect(ctx, pad, pad, size - pad * 2, size - pad * 2, radius);
  ctx.strokeStyle = desc.selected ? world.faceSelectedRing : border;
  ctx.lineWidth = desc.selected ? 10 : desc.given ? 6 : 4;
  ctx.stroke();

  // Signal #3: Non-color Corner Ornaments on Given Clue tiles (WCAG AA multi-signal distinction)
  if (desc.given) {
    ctx.strokeStyle = world.faceGivenOrnament;
    ctx.fillStyle = world.faceGivenOrnament;
    ctx.lineWidth = 5;

    if (world.ornamentStyle === 'chamfer') {
      // Architectural corner chamfer brackets
      const m = 30;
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
      // Tactical crosshair reticle ticks at four corners + subtle hash ticks
      const m = 32;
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
      // Cute sparkle / pearl 4-point stars in corners
      const m = 36;
      const corners = [
        [m, m],
        [size - m, m],
        [m, size - m],
        [size - m, size - m],
      ];
      for (const [cx, cy] of corners) {
        ctx.beginPath();
        ctx.arc(cx, cy, 6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Conflict warning hazard triangle indicator in top-right corner
  if (desc.conflict) {
    ctx.fillStyle = world.faceConflictText;
    ctx.beginPath();
    ctx.moveTo(size - 38, 26);
    ctx.lineTo(size - 22, 54);
    ctx.lineTo(size - 54, 54);
    ctx.closePath();
    ctx.fill();
  }

  // Main Digit OR Pencil Candidate Notes
  if (desc.value > 0) {
    ctx.fillStyle = textColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const fontWeight = desc.given ? '700' : '600';
    ctx.font = `${fontWeight} 138px "JetBrains Mono", "Plus Jakarta Sans", sans-serif`;
    ctx.fillText(String(desc.value), size / 2, size / 2 + 6);

    // Subtle underline bar on Given tiles for unambiguous orientation & given recognition
    if (desc.given) {
      ctx.fillStyle = world.faceGivenOrnament;
      drawRoundedRect(ctx, size / 2 - 28, size - 48, 56, 6, 3);
      ctx.fill();
    }
  } else if (desc.notes.length > 0) {
    ctx.fillStyle = world.faceNoteText;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    if (desc.maxDigit === 4) {
      // 2x2 grid for Cube 4x4x4 notes
      ctx.font = '700 62px "JetBrains Mono", monospace';
      const positions: Record<number, [number, number]> = {
        1: [82, 84],
        2: [174, 84],
        3: [82, 174],
        4: [174, 174],
      };
      for (const n of desc.notes) {
        const pos = positions[n];
        if (pos) ctx.fillText(String(n), pos[0], pos[1]);
      }
    } else {
      // 3x3 grid for Monolith 9x9 notes
      ctx.font = '700 44px "JetBrains Mono", monospace';
      for (const n of desc.notes) {
        if (n < 1 || n > 9) continue;
        const col = (n - 1) % 3;
        const row = Math.floor((n - 1) / 3);
        const x = 66 + col * 62;
        const y = 68 + row * 62;
        ctx.fillText(String(n), x, y);
      }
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
