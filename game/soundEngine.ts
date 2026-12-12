import { GameThemeId } from './types';

class ProceduralSoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private muted = false;
  private theme: GameThemeId = 'normal';

  constructor() {
    if (typeof window !== 'undefined') {
      const savedMute = window.localStorage.getItem('kubo_muted');
      if (savedMute === 'true') this.muted = true;
    }
  }

  public setTheme(theme: GameThemeId): void {
    this.theme = theme;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('kubo_muted', String(mute));
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    if (!this.muted) {
      this.playSelect();
    }
    return this.muted;
  }

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.setValueAtTime(-14, this.ctx.currentTime);
      this.compressor.knee.setValueAtTime(18, this.ctx.currentTime);
      this.compressor.ratio.setValueAtTime(6, this.ctx.currentTime);
      this.compressor.attack.setValueAtTime(0.002, this.ctx.currentTime);
      this.compressor.release.setValueAtTime(0.18, this.ctx.currentTime);

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(0.75, this.ctx.currentTime);
      this.masterGain.connect(this.compressor);
      this.compressor.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private createNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
    const sampleRate = ctx.sampleRate;
    const length = Math.max(1, Math.floor(sampleRate * durationSec));
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  /**
   * 1. SELECT CELL SOUND
   */
  public playSelect(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    if (this.theme === 'normal') {
      // Soft wooden/ceramic tap
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(380, now);
      osc.frequency.exponentialRampToValueAtTime(190, now + 0.055);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.065);
    } else if (this.theme === 'battle') {
      // Tactical radar target click
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1450, now);
      osc.frequency.exponentialRampToValueAtTime(520, now + 0.035);
      gain.gain.setValueAtTime(0.22, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.045);
    } else {
      // Cute rising bubble pop
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(420, now);
      osc.frequency.exponentialRampToValueAtTime(920, now + 0.075);
      gain.gain.setValueAtTime(0.2, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.085);
    }
  }

  /**
   * 2. PLACE DIGIT SOUND
   */
  public playPlace(digit = 1): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const scaleNotes = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99];
    const baseFreq = scaleNotes[(Math.max(1, digit) - 1) % scaleNotes.length];

    if (this.theme === 'normal') {
      // Warm acoustic marimba strike
      const osc = ctx.createOscillator();
      const overtone = ctx.createOscillator();
      const gain = ctx.createGain();
      const overGain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(baseFreq, now);
      overtone.type = 'triangle';
      overtone.frequency.setValueAtTime(baseFreq * 4, now);

      gain.gain.setValueAtTime(0.32, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

      overGain.gain.setValueAtTime(0.08, now);
      overGain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);

      osc.connect(gain);
      overtone.connect(overGain);
      gain.connect(this.masterGain);
      overGain.connect(this.masterGain);

      osc.start(now);
      overtone.start(now);
      osc.stop(now + 0.3);
      overtone.stop(now + 0.08);
    } else if (this.theme === 'battle') {
      // Gunshot crack + sub-bass punch + shell casing metallic ping
      this.triggerGunshot(ctx, now, 0.42);
    } else {
      // Cute music-box chime + high harmonic sparkle
      const osc = ctx.createOscillator();
      const sparkle = ctx.createOscillator();
      const gain = ctx.createGain();
      const spGain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(baseFreq * 2, now);
      sparkle.type = 'triangle';
      sparkle.frequency.setValueAtTime(baseFreq * 4, now + 0.025);

      gain.gain.setValueAtTime(0.26, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);

      spGain.gain.setValueAtTime(0.11, now + 0.025);
      spGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

      osc.connect(gain);
      sparkle.connect(spGain);
      gain.connect(this.masterGain);
      spGain.connect(this.masterGain);

      osc.start(now);
      sparkle.start(now + 0.025);
      osc.stop(now + 0.4);
      sparkle.stop(now + 0.24);
    }
  }

  private triggerGunshot(ctx: AudioContext, startTime: number, intensity = 0.4): void {
    if (!this.masterGain) return;
    // 1. White noise crack through bandpass
    const noise = ctx.createBufferSource();
    noise.buffer = this.createNoiseBuffer(ctx, 0.16);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1600, startTime);
    filter.frequency.exponentialRampToValueAtTime(380, startTime + 0.14);
    filter.Q.setValueAtTime(1.4, startTime);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(intensity, startTime);
    nGain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.15);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.masterGain);
    noise.start(startTime);
    noise.stop(startTime + 0.16);

    // 2. Sub-bass muzzle thump
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(165, startTime);
    sub.frequency.exponentialRampToValueAtTime(42, startTime + 0.11);
    subGain.gain.setValueAtTime(intensity * 1.1, startTime);
    subGain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.12);
    sub.connect(subGain);
    subGain.connect(this.masterGain);
    sub.start(startTime);
    sub.stop(startTime + 0.13);

    // 3. Brass shell casing ping
    const ping = ctx.createOscillator();
    const pingGain = ctx.createGain();
    ping.type = 'sine';
    ping.frequency.setValueAtTime(3400, startTime + 0.09);
    ping.frequency.exponentialRampToValueAtTime(2800, startTime + 0.17);
    pingGain.gain.setValueAtTime(0.07, startTime + 0.09);
    pingGain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.18);
    ping.connect(pingGain);
    pingGain.connect(this.masterGain);
    ping.start(startTime + 0.09);
    ping.stop(startTime + 0.19);
  }

  /**
   * 3. NOTE CANDIDATE SOUND
   */
  public playNote(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    if (this.theme === 'normal') {
      // Subtle graphite pencil scratch
      const noise = ctx.createBufferSource();
      noise.buffer = this.createNoiseBuffer(ctx, 0.045);
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(2400, now);
      filter.Q.setValueAtTime(3.0, now);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      noise.start(now);
      noise.stop(now + 0.05);
    } else if (this.theme === 'battle') {
      // Tactical laser switch click
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(2100, now);
      osc.frequency.exponentialRampToValueAtTime(980, now + 0.025);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.032);
    } else {
      // Cute kalimba / water droplet pluck
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(680, now);
      osc.frequency.exponentialRampToValueAtTime(1120, now + 0.05);
      gain.gain.setValueAtTime(0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.07);
    }
  }

  /**
   * 4. CLEAR / UNDO SOUND
   */
  public playClearOrUndo(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    if (this.theme === 'normal') {
      // Downward wooden brush
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(310, now);
      osc.frequency.exponentialRampToValueAtTime(140, now + 0.09);
      gain.gain.setValueAtTime(0.2, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.1);
    } else if (this.theme === 'battle') {
      // Metallic bolt slide / reload rack
      const noise = ctx.createBufferSource();
      noise.buffer = this.createNoiseBuffer(ctx, 0.11);
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1900, now);
      filter.frequency.linearRampToValueAtTime(850, now + 0.1);
      filter.Q.setValueAtTime(4.5, now);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.24, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      noise.start(now);
      noise.stop(now + 0.115);
    } else {
      // Gentle bubble downward swoosh
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(760, now);
      osc.frequency.exponentialRampToValueAtTime(320, now + 0.1);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.105);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.11);
    }
  }

  /**
   * 5. CONFLICT / RULE VIOLATION SOUND
   */
  public playConflict(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    if (this.theme === 'normal') {
      // Low wooden dissonance
      const freqs = [155, 166];
      freqs.forEach((f) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, now);
        osc.frequency.exponentialRampToValueAtTime(f * 0.78, now + 0.24);
        gain.gain.setValueAtTime(0.22, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
        osc.connect(gain);
        gain.connect(this.masterGain!);
        osc.start(now);
        osc.stop(now + 0.26);
      });
    } else if (this.theme === 'battle') {
      // Heavy bomb detonation with low-frequency rumble
      const noise = ctx.createBufferSource();
      noise.buffer = this.createNoiseBuffer(ctx, 0.48);
      const lowpass = ctx.createBiquadFilter();
      lowpass.type = 'lowpass';
      lowpass.frequency.setValueAtTime(420, now);
      lowpass.frequency.exponentialRampToValueAtTime(65, now + 0.45);

      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.55, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.46);

      noise.connect(lowpass);
      lowpass.connect(nGain);
      nGain.connect(this.masterGain);
      noise.start(now);
      noise.stop(now + 0.48);

      const sub = ctx.createOscillator();
      const sGain = ctx.createGain();
      sub.type = 'sawtooth';
      sub.frequency.setValueAtTime(110, now);
      sub.frequency.exponentialRampToValueAtTime(28, now + 0.42);
      sGain.gain.setValueAtTime(0.45, now);
      sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.44);
      sub.connect(sGain);
      sGain.connect(this.masterGain);
      sub.start(now);
      sub.stop(now + 0.45);
    } else {
      // Cute bouncy double-bloop "uh-oh"
      const notes = [
        { freq: 440, start: 0, dur: 0.09 },
        { freq: 330, start: 0.1, dur: 0.14 },
      ];
      notes.forEach((n) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(n.freq, now + n.start);
        osc.frequency.exponentialRampToValueAtTime(n.freq * 0.88, now + n.start + n.dur);
        gain.gain.setValueAtTime(0.24, now + n.start);
        gain.gain.exponentialRampToValueAtTime(0.001, now + n.start + n.dur);
        osc.connect(gain);
        gain.connect(this.masterGain!);
        osc.start(now + n.start);
        osc.stop(now + n.start + n.dur + 0.01);
      });
    }
  }

  /**
   * 6. SMART HINT SOUND
   */
  public playHint(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    if (this.theme === 'battle') {
      // Tactical lock-on double chirp + rifle shot
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1200, now);
      osc.frequency.setValueAtTime(1650, now + 0.06);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.14);
      this.triggerGunshot(ctx, now + 0.12, 0.34);
    } else {
      const notes =
        this.theme === 'cute' ? [587.33, 880, 1174.66] : [392.0, 493.88, 587.33];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        const t = now + idx * 0.055;
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.2, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
        osc.connect(gain);
        gain.connect(this.masterGain!);
        osc.start(t);
        osc.stop(t + 0.25);
      });
    }
  }

  private lastPlayedCue: string | null = null;

  public getLastPlayedCue(): string | null {
    return this.lastPlayedCue;
  }

  /**
   * 7. VICTORY FANFARE SOUND (Triumphant celebratory melody + chord swell)
   */
  public playVictory(): void {
    this.lastPlayedCue = 'victory';
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    if (this.theme === 'normal') {
      // Warm Grand Marimba & Chime Arpeggio + Lush C-Major-9 Triumph Chord
      const arp = [261.63, 329.63, 392.0, 493.88, 523.25, 659.25, 783.99];
      arp.forEach((freq, i) => {
        const t = now + i * 0.075;
        const osc = ctx.createOscillator();
        const over = ctx.createOscillator();
        const gain = ctx.createGain();
        const overGain = ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t);
        over.type = 'triangle';
        over.frequency.setValueAtTime(freq * 2, t);

        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.26, t + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.65);

        overGain.gain.setValueAtTime(0.07, t);
        overGain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);

        osc.connect(gain);
        over.connect(overGain);
        gain.connect(this.masterGain!);
        overGain.connect(this.masterGain!);

        osc.start(t);
        over.start(t);
        osc.stop(t + 0.68);
        over.stop(t + 0.3);
      });

      // Celebratory resonant chord swell on the finale
      const chordStart = now + 0.52;
      const chordFreqs = [130.81, 261.63, 329.63, 392.0, 523.25, 659.25, 1046.5];
      chordFreqs.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = idx === 0 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(freq, chordStart);
        const peak = idx === 0 ? 0.22 : idx === chordFreqs.length - 1 ? 0.1 : 0.14;
        gain.gain.setValueAtTime(0.001, chordStart);
        gain.gain.linearRampToValueAtTime(peak, chordStart + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.001, chordStart + 1.25);
        osc.connect(gain);
        gain.connect(this.masterGain!);
        osc.start(chordStart);
        osc.stop(chordStart + 1.3);
      });
    } else if (this.theme === 'battle') {
      // 3-shot Salvo + Heroic Military Brass Fanfare + Triumphant Chord
      this.triggerGunshot(ctx, now, 0.32);
      this.triggerGunshot(ctx, now + 0.13, 0.32);
      this.triggerGunshot(ctx, now + 0.26, 0.38);

      const fanfare = [
        { freq: 392.0, t: 0.34, dur: 0.14 },
        { freq: 392.0, t: 0.49, dur: 0.14 },
        { freq: 523.25, t: 0.64, dur: 0.22 },
        { freq: 659.25, t: 0.86, dur: 0.22 },
        { freq: 783.99, t: 1.08, dur: 0.72 },
      ];
      fanfare.forEach((note) => {
        const t = now + note.t;
        const osc1 = ctx.createOscillator();
        const osc2 = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();

        osc1.type = 'sawtooth';
        osc2.type = 'sawtooth';
        osc1.frequency.setValueAtTime(note.freq, t);
        osc2.frequency.setValueAtTime(note.freq * 1.004, t);

        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(2000, t);
        filter.frequency.exponentialRampToValueAtTime(1100, t + note.dur);

        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.16, t + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, t + note.dur);

        osc1.connect(filter);
        osc2.connect(filter);
        filter.connect(gain);
        gain.connect(this.masterGain!);

        osc1.start(t);
        osc2.start(t);
        osc1.stop(t + note.dur + 0.03);
        osc2.stop(t + note.dur + 0.03);
      });
    } else {
      // Joyful Fairy Sparkle Cascade & Bright Ta-Da Music-Box Finale
      const fairy = [
        { freq: 523.25, t: 0, dur: 0.35 },
        { freq: 659.25, t: 0.07, dur: 0.35 },
        { freq: 783.99, t: 0.14, dur: 0.35 },
        { freq: 1046.5, t: 0.21, dur: 0.45 },
        { freq: 880.0, t: 0.42, dur: 0.22 },
        { freq: 987.77, t: 0.56, dur: 0.22 },
        { freq: 1046.5, t: 0.7, dur: 0.9 },
        { freq: 1318.5, t: 0.72, dur: 0.9 },
        { freq: 1567.98, t: 0.74, dur: 0.95 },
      ];
      fairy.forEach((n) => {
        const t = now + n.t;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(n.freq, t);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.22, t + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, t + n.dur);
        osc.connect(gain);
        gain.connect(this.masterGain!);
        osc.start(t);
        osc.stop(t + n.dur + 0.03);
      });
    }
  }

  /**
   * 8. DEFEAT / GAME OVER SOUND ("Suara yang mengecewakan" - sad descending trombone / minor droop)
   */
  public playDefeat(): void {
    this.lastPlayedCue = 'defeat';
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    if (this.theme === 'normal') {
      // Classic disappointing "wah-wah-wah-waaaah" sad muted trombone cadence
      const notes = [
        { freq: 293.66, endFreq: 286.0, start: 0.0, dur: 0.32, vibrato: false }, // D4
        { freq: 277.18, endFreq: 270.0, start: 0.34, dur: 0.32, vibrato: false }, // C#4
        { freq: 261.63, endFreq: 254.0, start: 0.68, dur: 0.32, vibrato: false }, // C4
        { freq: 246.94, endFreq: 218.0, start: 1.02, dur: 0.95, vibrato: true }, // B3 drooping down
      ];

      notes.forEach((n) => {
        const t = now + n.start;
        const oscSaw = ctx.createOscillator();
        const oscTri = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();

        oscSaw.type = 'sawtooth';
        oscTri.type = 'triangle';
        oscSaw.frequency.setValueAtTime(n.freq, t);
        oscTri.frequency.setValueAtTime(n.freq * 0.5, t);

        if (n.vibrato) {
          oscSaw.frequency.setValueAtTime(n.freq, t + 0.15);
          oscSaw.frequency.exponentialRampToValueAtTime(n.endFreq, t + n.dur);
          oscTri.frequency.setValueAtTime(n.freq * 0.5, t + 0.15);
          oscTri.frequency.exponentialRampToValueAtTime(n.endFreq * 0.5, t + n.dur);

          // Sad slow vibrato LFO on the final drooping note
          const lfo = ctx.createOscillator();
          const lfoGain = ctx.createGain();
          lfo.type = 'sine';
          lfo.frequency.setValueAtTime(5.2, t);
          lfoGain.gain.setValueAtTime(5.5, t);
          lfo.connect(lfoGain);
          lfoGain.connect(oscSaw.frequency);
          lfo.start(t);
          lfo.stop(t + n.dur + 0.05);
        } else {
          oscSaw.frequency.exponentialRampToValueAtTime(n.endFreq, t + n.dur);
          oscTri.frequency.exponentialRampToValueAtTime(n.endFreq * 0.5, t + n.dur);
        }

        // Muted brass "wah" filter sweep
        filter.type = 'lowpass';
        filter.Q.setValueAtTime(3.2, t);
        filter.frequency.setValueAtTime(420, t);
        filter.frequency.linearRampToValueAtTime(1150, t + 0.08);
        filter.frequency.exponentialRampToValueAtTime(340, t + n.dur);

        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.24, t + 0.035);
        gain.gain.setValueAtTime(0.21, t + n.dur * 0.65);
        gain.gain.exponentialRampToValueAtTime(0.001, t + n.dur);

        oscSaw.connect(filter);
        oscTri.connect(filter);
        filter.connect(gain);
        gain.connect(this.masterGain!);

        oscSaw.start(t);
        oscTri.start(t);
        oscSaw.stop(t + n.dur + 0.04);
        oscTri.stop(t + n.dur + 0.04);
      });
    } else if (this.theme === 'battle') {
      // Mission-failed power-down sweep + somber descending low brass + radio static
      const noise = ctx.createBufferSource();
      noise.buffer = this.createNoiseBuffer(ctx, 0.7);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(900, now);
      bp.frequency.exponentialRampToValueAtTime(180, now + 0.65);
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.14, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.68);
      noise.connect(bp);
      bp.connect(nGain);
      nGain.connect(this.masterGain);
      noise.start(now);
      noise.stop(now + 0.7);

      const notes = [
        { freq: 196.0, endFreq: 190.0, start: 0.0, dur: 0.34, droop: false }, // G3
        { freq: 185.0, endFreq: 179.0, start: 0.36, dur: 0.34, droop: false }, // F#3
        { freq: 174.61, endFreq: 168.0, start: 0.72, dur: 0.34, droop: false }, // F3
        { freq: 164.81, endFreq: 138.0, start: 1.08, dur: 0.95, droop: true }, // E3 -> drooping
      ];
      notes.forEach((n) => {
        const t = now + n.start;
        const osc = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(n.freq, t);
        osc.frequency.exponentialRampToValueAtTime(n.endFreq, t + n.dur);

        if (n.droop) {
          const lfo = ctx.createOscillator();
          const lfoGain = ctx.createGain();
          lfo.frequency.setValueAtTime(4.5, t);
          lfoGain.gain.setValueAtTime(4.0, t);
          lfo.connect(lfoGain);
          lfoGain.connect(osc.frequency);
          lfo.start(t);
          lfo.stop(t + n.dur + 0.04);
        }

        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(750, t);
        filter.frequency.exponentialRampToValueAtTime(220, t + n.dur);

        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.28, t + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.001, t + n.dur);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.masterGain!);
        osc.start(t);
        osc.stop(t + n.dur + 0.04);
      });
    } else {
      // Cute disappointed cartoon "wah-wah-wah-waaaah" sad descending wobble
      const notes = [
        { freq: 392.0, endFreq: 378.0, start: 0.0, dur: 0.28, wobble: false }, // G4
        { freq: 369.99, endFreq: 356.0, start: 0.3, dur: 0.28, wobble: false }, // F#4
        { freq: 349.23, endFreq: 335.0, start: 0.6, dur: 0.28, wobble: false }, // F4
        { freq: 329.63, endFreq: 268.0, start: 0.9, dur: 0.88, wobble: true }, // E4 -> C4 droop
      ];
      notes.forEach((n) => {
        const t = now + n.start;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(n.freq, t);
        osc.frequency.exponentialRampToValueAtTime(n.endFreq, t + n.dur);

        if (n.wobble) {
          const lfo = ctx.createOscillator();
          const lfoGain = ctx.createGain();
          lfo.frequency.setValueAtTime(6.0, t);
          lfoGain.gain.setValueAtTime(7.5, t);
          lfo.connect(lfoGain);
          lfoGain.connect(osc.frequency);
          lfo.start(t);
          lfo.stop(t + n.dur + 0.04);
        }

        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.28, t + 0.025);
        gain.gain.setValueAtTime(0.22, t + n.dur * 0.6);
        gain.gain.exponentialRampToValueAtTime(0.001, t + n.dur);

        osc.connect(gain);
        gain.connect(this.masterGain!);
        osc.start(t);
        osc.stop(t + n.dur + 0.04);
      });
    }
  }
}

export const soundEngine = new ProceduralSoundEngine();
