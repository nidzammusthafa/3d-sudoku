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

  /**
   * 7. VICTORY FANFARE SOUND
   */
  public playVictory(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    if (this.theme === 'normal') {
      // Warm Marimba & Room Chime Arpeggio
      const arp = [261.63, 329.63, 392.0, 523.25, 659.25, 783.99];
      arp.forEach((freq, i) => {
        const t = now + i * 0.085;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.25, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
        osc.connect(gain);
        gain.connect(this.masterGain!);
        osc.start(t);
        osc.stop(t + 0.56);
      });
    } else if (this.theme === 'battle') {
      // 3-shot Salvo + Military Brass Fanfare + Cannon Boom
      this.triggerGunshot(ctx, now, 0.35);
      this.triggerGunshot(ctx, now + 0.14, 0.35);
      this.triggerGunshot(ctx, now + 0.28, 0.42);

      const brass = [293.66, 392.0, 493.88, 587.33];
      brass.forEach((freq, i) => {
        const t = now + 0.36 + i * 0.1;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, t);
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(1600, t);
        gain.gain.setValueAtTime(0.2, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.48);
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.masterGain!);
        osc.start(t);
        osc.stop(t + 0.5);
      });
    } else {
      // Fairy Sparkle Cascade & Music-Box Chord
      const fairy = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98];
      fairy.forEach((freq, i) => {
        const t = now + i * 0.07;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.22, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
        osc.connect(gain);
        gain.connect(this.masterGain!);
        osc.start(t);
        osc.stop(t + 0.52);
      });
    }
  }
}

export const soundEngine = new ProceduralSoundEngine();
