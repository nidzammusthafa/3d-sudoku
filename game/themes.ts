import { GameThemeId } from './types';

export interface ThemeConfig {
  id: GameThemeId;
  name: string;
  shortLabel: string;
  subtitle: string;
  audioProfileLabel: string;
  badgeText: string;
  // 3D World & PBR Material Tokens
  world: {
    bgHex: number;
    fogHex: number;
    floorPrimary: string;
    floorSecondary: string;
    floorGridLine: string;
    keyLightHex: number;
    keyLightIntensity: number;
    hemiSkyHex: number;
    hemiGroundHex: number;
    hemiIntensity: number;
    rimLightHex: number;
    rimLightIntensity: number;
    pillarHex: number;
    pillarMetalness: number;
    pillarRoughness: number;
    capHex: number;
    beamSelectedHex: number;
    beamPeerHex: number;
    beamConflictHex: number;
    // Tile 3D body & texture palette
    tileGivenBodyHex: number;
    tileUserBodyHex: number;
    tileEmptyBodyHex: number;
    tileSelectedBodyHex: number;
    tilePeerBodyHex: number;
    tileSameDigitBodyHex: number;
    tileConflictBodyHex: number;
    tileBevelHex: number;
    tileRoughnessGiven: number;
    tileRoughnessUser: number;
    tileMetalnessGiven: number;
    tileMetalnessUser: number;
    // 2D Face Texture canvas tokens
    faceGivenBg: string;
    faceGivenBorder: string;
    faceGivenText: string;
    faceGivenOrnament: string;
    faceUserBg: string;
    faceUserBorder: string;
    faceUserText: string;
    faceNoteText: string;
    faceConflictBg: string;
    faceConflictBorder: string;
    faceConflictText: string;
    faceSelectedRing: string;
    ornamentStyle: 'chamfer' | 'crosshair' | 'sparkle';
  };
  // UI / HUD Surface & Accent Tokens (Zero backdrop-filter over WebGL)
  ui: {
    shellBg: string;
    panelBg: string;
    panelBgSolid: string;
    panelBorder: string;
    textPrimary: string;
    textSecondary: string;
    textMuted: string;
    accentBg: string;
    accentHoverBg: string;
    accentText: string;
    accentSoftBg: string;
    accentBorder: string;
    buttonBg: string;
    buttonHoverBg: string;
    buttonText: string;
    buttonActiveBg: string;
    buttonActiveText: string;
    dangerBg: string;
    dangerText: string;
    dangerBorder: string;
    sliderTrack: string;
    sliderThumb: string;
  };
}

export const THEMES: Record<GameThemeId, ThemeConfig> = {
  normal: {
    id: 'normal',
    name: 'Normal (Studio)',
    shortLabel: 'Studio',
    subtitle: 'Architectural Night Studio · Acoustic Marimba',
    audioProfileLabel: 'Acoustic Marimba & Ceramic',
    badgeText: 'STUDIO · MARIMBA',
    world: {
      bgHex: 0x0d131f,
      fogHex: 0x0d131f,
      floorPrimary: '#111827',
      floorSecondary: '#0b101b',
      floorGridLine: 'rgba(212, 163, 89, 0.16)',
      keyLightHex: 0xfff3dc,
      keyLightIntensity: 2.3,
      hemiSkyHex: 0x93c5fd,
      hemiGroundHex: 0x1e293b,
      hemiIntensity: 0.85,
      rimLightHex: 0xf59e0b,
      rimLightIntensity: 1.25,
      pillarHex: 0xc89d54,
      pillarMetalness: 0.78,
      pillarRoughness: 0.24,
      capHex: 0xe5c17c,
      beamSelectedHex: 0xf59e0b,
      beamPeerHex: 0x38bdf8,
      beamConflictHex: 0xef4444,
      tileGivenBodyHex: 0x1e293b,
      tileUserBodyHex: 0xf8fafc,
      tileEmptyBodyHex: 0x172033,
      tileSelectedBodyHex: 0xd97706,
      tilePeerBodyHex: 0x26354d,
      tileSameDigitBodyHex: 0x0284c7,
      tileConflictBodyHex: 0xdc2626,
      tileBevelHex: 0xc89d54,
      tileRoughnessGiven: 0.48,
      tileRoughnessUser: 0.22,
      tileMetalnessGiven: 0.25,
      tileMetalnessUser: 0.08,
      faceGivenBg: '#162032',
      faceGivenBorder: '#c89d54',
      faceGivenText: '#f8fafc',
      faceGivenOrnament: '#d4a359',
      faceUserBg: '#f8fafc',
      faceUserBorder: '#94a3b8',
      faceUserText: '#0f172a',
      faceNoteText: '#f59e0b',
      faceConflictBg: '#7f1d1d',
      faceConflictBorder: '#f87171',
      faceConflictText: '#fecaca',
      faceSelectedRing: '#f59e0b',
      ornamentStyle: 'chamfer',
    },
    ui: {
      shellBg: '#0d131f',
      panelBg: 'rgba(15, 23, 42, 0.94)',
      panelBgSolid: '#0f172a',
      panelBorder: 'rgba(200, 157, 84, 0.28)',
      textPrimary: '#f8fafc',
      textSecondary: '#cbd5e1',
      textMuted: '#94a3b8',
      accentBg: '#d97706',
      accentHoverBg: '#b45309',
      accentText: '#ffffff',
      accentSoftBg: 'rgba(217, 119, 6, 0.16)',
      accentBorder: '#f59e0b',
      buttonBg: '#1e293b',
      buttonHoverBg: '#334155',
      buttonText: '#f1f5f9',
      buttonActiveBg: '#d97706',
      buttonActiveText: '#ffffff',
      dangerBg: 'rgba(127, 29, 29, 0.85)',
      dangerText: '#fecaca',
      dangerBorder: '#ef4444',
      sliderTrack: '#334155',
      sliderThumb: '#f59e0b',
    },
  },
  battle: {
    id: 'battle',
    name: 'Battle (Tactical)',
    shortLabel: 'Battle',
    subtitle: 'Tactical Command Bunker · Gunfire & Heavy Ordnance',
    audioProfileLabel: 'Gunshot Crack, Bolt Slide & Bomb Detonation',
    badgeText: 'TACTICAL · ORDNANCE',
    world: {
      bgHex: 0x0b0f0c,
      fogHex: 0x0b0f0c,
      floorPrimary: '#121814',
      floorSecondary: '#0a0e0b',
      floorGridLine: 'rgba(249, 115, 22, 0.20)',
      keyLightHex: 0xffedd5,
      keyLightIntensity: 2.5,
      hemiSkyHex: 0x86efac,
      hemiGroundHex: 0x141e18,
      hemiIntensity: 0.75,
      rimLightHex: 0xf97316,
      rimLightIntensity: 1.5,
      pillarHex: 0x4b5563,
      pillarMetalness: 0.88,
      pillarRoughness: 0.2,
      capHex: 0xf97316,
      beamSelectedHex: 0xf97316,
      beamPeerHex: 0x22c55e,
      beamConflictHex: 0xef4444,
      tileGivenBodyHex: 0x1c241e,
      tileUserBodyHex: 0xd1fae5,
      tileEmptyBodyHex: 0x141b16,
      tileSelectedBodyHex: 0xea580c,
      tilePeerBodyHex: 0x243028,
      tileSameDigitBodyHex: 0x16a34a,
      tileConflictBodyHex: 0xdc2626,
      tileBevelHex: 0x6b7280,
      tileRoughnessGiven: 0.55,
      tileRoughnessUser: 0.25,
      tileMetalnessGiven: 0.45,
      tileMetalnessUser: 0.15,
      faceGivenBg: '#161e18',
      faceGivenBorder: '#f97316',
      faceGivenText: '#f3f4f6',
      faceGivenOrnament: '#f97316',
      faceUserBg: '#e2e8f0',
      faceUserBorder: '#475569',
      faceUserText: '#090d0a',
      faceNoteText: '#fb923c',
      faceConflictBg: '#7f1d1d',
      faceConflictBorder: '#ef4444',
      faceConflictText: '#fee2e2',
      faceSelectedRing: '#f97316',
      ornamentStyle: 'crosshair',
    },
    ui: {
      shellBg: '#0b0f0c',
      panelBg: 'rgba(16, 22, 18, 0.95)',
      panelBgSolid: '#101612',
      panelBorder: 'rgba(249, 115, 22, 0.34)',
      textPrimary: '#f3f4f6',
      textSecondary: '#d1d5db',
      textMuted: '#9ca3af',
      accentBg: '#ea580c',
      accentHoverBg: '#c2410c',
      accentText: '#ffffff',
      accentSoftBg: 'rgba(234, 88, 12, 0.18)',
      accentBorder: '#f97316',
      buttonBg: '#1c251f',
      buttonHoverBg: '#2a372e',
      buttonText: '#e5e7eb',
      buttonActiveBg: '#ea580c',
      buttonActiveText: '#ffffff',
      dangerBg: 'rgba(127, 29, 29, 0.9)',
      dangerText: '#fecaca',
      dangerBorder: '#ef4444',
      sliderTrack: '#2a372e',
      sliderThumb: '#f97316',
    },
  },
  cute: {
    id: 'cute',
    name: 'Cute (Pastel)',
    shortLabel: 'Cute',
    subtitle: 'Soft Rose-Cream Pavilion · Bubble Pop & Music Box',
    audioProfileLabel: 'Bubble Pop, Kalimba & Fairy Chimes',
    badgeText: 'PASTEL · CHIME',
    world: {
      bgHex: 0xfdf2f8,
      fogHex: 0xfdf2f8,
      floorPrimary: '#fce7f3',
      floorSecondary: '#fbcfe8',
      floorGridLine: 'rgba(219, 39, 119, 0.14)',
      keyLightHex: 0xfff7ed,
      keyLightIntensity: 2.1,
      hemiSkyHex: 0xffffff,
      hemiGroundHex: 0xfbcfe8,
      hemiIntensity: 1.05,
      rimLightHex: 0xf472b6,
      rimLightIntensity: 1.1,
      pillarHex: 0xf472b6,
      pillarMetalness: 0.25,
      pillarRoughness: 0.3,
      capHex: 0xffffff,
      beamSelectedHex: 0xdb2777,
      beamPeerHex: 0x8b5cf6,
      beamConflictHex: 0xe11d48,
      tileGivenBodyHex: 0x9d174d,
      tileUserBodyHex: 0xffffff,
      tileEmptyBodyHex: 0xfce7f3,
      tileSelectedBodyHex: 0xdb2777,
      tilePeerBodyHex: 0xf9a8d4,
      tileSameDigitBodyHex: 0x7c3aed,
      tileConflictBodyHex: 0xe11d48,
      tileBevelHex: 0xf472b6,
      tileRoughnessGiven: 0.4,
      tileRoughnessUser: 0.18,
      tileMetalnessGiven: 0.1,
      tileMetalnessUser: 0.04,
      faceGivenBg: '#831843',
      faceGivenBorder: '#f472b6',
      faceGivenText: '#fff1f2',
      faceGivenOrnament: '#f9a8d4',
      faceUserBg: '#ffffff',
      faceUserBorder: '#f472b6',
      faceUserText: '#831843',
      faceNoteText: '#db2777',
      faceConflictBg: '#ffe4e6',
      faceConflictBorder: '#e11d48',
      faceConflictText: '#9f1239',
      faceSelectedRing: '#db2777',
      ornamentStyle: 'sparkle',
    },
    ui: {
      shellBg: '#fdf2f8',
      panelBg: 'rgba(255, 245, 250, 0.95)',
      panelBgSolid: '#fff5fa',
      panelBorder: 'rgba(219, 39, 119, 0.26)',
      textPrimary: '#500724',
      textSecondary: '#831843',
      textMuted: '#9d174d',
      accentBg: '#db2777',
      accentHoverBg: '#be185d',
      accentText: '#ffffff',
      accentSoftBg: 'rgba(219, 39, 119, 0.12)',
      accentBorder: '#ec4899',
      buttonBg: '#fce7f3',
      buttonHoverBg: '#fbcfe8',
      buttonText: '#831843',
      buttonActiveBg: '#db2777',
      buttonActiveText: '#ffffff',
      dangerBg: 'rgba(255, 228, 230, 0.95)',
      dangerText: '#9f1239',
      dangerBorder: '#e11d48',
      sliderTrack: '#fbcfe8',
      sliderThumb: '#db2777',
    },
  },
};

export const THEME_ORDER: GameThemeId[] = ['normal', 'battle', 'cute'];

export function triggerHaptic(pattern: number | number[] = 12): void {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(pattern);
    } catch {
      // Ignore on unsupported browsers
    }
  }
}
