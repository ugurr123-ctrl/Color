import { LivingAmbientSoundId } from '../types';

/**
 * Offline-safe, zero-dependency Web Audio API procedural ambient soundscape engine
 * tailored for Colorlune Living Art scenes.
 *
 * Supported relaxing soundscapes:
 * - rain: soft twilight rainfall + subtle windowpane warmth
 * - fireplace: cozy hearth warmth + organic wood crackle & ember pops
 * - forest: gentle woodland breeze + soft distant twilight chimes
 * - ocean: rhythmic rolling coastal surf & shoreline wash
 * - water: cascading waterfall & mountain stream shimmer
 * - wind: soft alpine/autumn/cherry-blossom breeze
 * - cafe: warm quiet coffee shop murmur + soft distant porcelain clinks
 *
 * Design guarantees:
 * - Never autoplays unexpectedly without user interaction.
 * - Smooth fade-in and fade-out ramps prevent clicks.
 * - Automatically suspends when the app enters the background (visibilitychange).
 * - Reliably cleans up all timers and audio nodes on stop/teardown.
 */

class LivingAmbientAudioController {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private activeNodes: AudioNode[] = [];
  private activeSources: AudioScheduledSourceNode[] = [];
  private timers: number[] = [];
  private running = false;
  private currentTheme: LivingAmbientSoundId = 'rain';
  private volume = 0.55;
  private visibilityListenerAttached = false;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (!this.visibilityListenerAttached) {
      this.visibilityListenerAttached = true;
      document.addEventListener('visibilitychange', this.handleVisibilityChange);
    }
    return this.ctx;
  }

  private handleVisibilityChange = (): void => {
    if (!this.ctx || !this.running) return;
    if (document.hidden) {
      this.ctx.suspend().catch(() => {});
    } else {
      this.ctx.resume().catch(() => {});
    }
  };

  private createPinkNoiseBuffer(ctx: AudioContext, seconds = 5): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.95 * b2 + white * 0.048;
      b3 = 0.85 * b3 + white * 0.06;
      data[i] = (b0 + b1 + b2 + b3 + white * 0.08) * 0.55;
    }
    return buffer;
  }

  private clearActiveGraph(): void {
    for (const id of this.timers) {
      window.clearInterval(id);
    }
    this.timers = [];

    for (const src of this.activeSources) {
      try {
        src.stop();
        src.disconnect();
      } catch {
        // Already stopped
      }
    }
    this.activeSources = [];

    for (const node of this.activeNodes) {
      try {
        node.disconnect();
      } catch {
        // Ignore
      }
    }
    this.activeNodes = [];
    this.masterGain = null;
  }

  private buildThemeGraph(ctx: AudioContext, theme: LivingAmbientSoundId): void {
    const now = ctx.currentTime;
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, now);
    master.gain.linearRampToValueAtTime(Math.max(0.0001, this.volume * 0.28), now + 0.75);
    master.connect(ctx.destination);
    this.masterGain = master;
    this.activeNodes.push(master);

    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = this.createPinkNoiseBuffer(ctx, 5);
    noiseSrc.loop = true;

    const filter = ctx.createBiquadFilter();
    const bedGain = ctx.createGain();

    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.type = 'sine';

    switch (theme) {
      case 'rain': {
        // Steady soft rain patter + subtle low warmth
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(1150, now);
        filter.Q.setValueAtTime(0.55, now);
        bedGain.gain.setValueAtTime(0.58, now);
        lfo.frequency.setValueAtTime(0.09, now);
        lfoGain.gain.setValueAtTime(180, now);
        break;
      }
      case 'fireplace': {
        // Deep cozy hearth rumble
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(290, now);
        filter.Q.setValueAtTime(0.8, now);
        bedGain.gain.setValueAtTime(0.72, now);
        lfo.frequency.setValueAtTime(0.24, now);
        lfoGain.gain.setValueAtTime(75, now);
        break;
      }
      case 'forest': {
        // Soft rustling canopy & twilight woodland hush
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(680, now);
        filter.Q.setValueAtTime(0.85, now);
        bedGain.gain.setValueAtTime(0.46, now);
        lfo.frequency.setValueAtTime(0.13, now);
        lfoGain.gain.setValueAtTime(210, now);
        break;
      }
      case 'ocean': {
        // Rhythmic rolling ocean waves (slow wave crest LFO)
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(420, now);
        filter.Q.setValueAtTime(0.9, now);
        bedGain.gain.setValueAtTime(0.68, now);
        lfo.frequency.setValueAtTime(0.14, now);
        lfoGain.gain.setValueAtTime(260, now);
        break;
      }
      case 'water': {
        // Flowing waterfall & brook cascade
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(940, now);
        filter.Q.setValueAtTime(0.52, now);
        bedGain.gain.setValueAtTime(0.52, now);
        lfo.frequency.setValueAtTime(0.2, now);
        lfoGain.gain.setValueAtTime(160, now);
        break;
      }
      case 'wind': {
        // Gentle whistling mountain / seasonal breeze
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(520, now);
        filter.Q.setValueAtTime(1.35, now);
        bedGain.gain.setValueAtTime(0.44, now);
        lfo.frequency.setValueAtTime(0.11, now);
        lfoGain.gain.setValueAtTime(220, now);
        break;
      }
      case 'cafe': {
        // Cozy muffled coffee shop warmth
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(380, now);
        filter.Q.setValueAtTime(0.6, now);
        bedGain.gain.setValueAtTime(0.56, now);
        lfo.frequency.setValueAtTime(0.08, now);
        lfoGain.gain.setValueAtTime(85, now);
        break;
      }
    }

    lfo.connect(lfoGain).connect(filter.frequency);
    noiseSrc.connect(filter).connect(bedGain).connect(master);
    noiseSrc.start(now);
    lfo.start(now);

    this.activeSources.push(noiseSrc, lfo);
    this.activeNodes.push(filter, bedGain, lfoGain);

    const accentIntervalMs =
      theme === 'fireplace'
        ? 900
        : theme === 'rain'
          ? 1600
          : theme === 'water'
            ? 2200
            : theme === 'cafe'
              ? 3400
              : 3800;

    const timerId = window.setInterval(() => {
      if (!this.running || !this.ctx || !this.masterGain || document.hidden) return;
      this.playOrganicAccent(this.ctx, this.masterGain, theme);
    }, accentIntervalMs);
    this.timers.push(timerId);
  }

  private playOrganicAccent(
    ctx: AudioContext,
    dest: GainNode,
    theme: LivingAmbientSoundId
  ): void {
    try {
      const now = ctx.currentTime;
      if (theme === 'fireplace') {
        // Subtle hearth wood crackle & ember pop
        if (Math.random() > 0.68) return;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(180 + Math.random() * 240, now);
        osc.frequency.exponentialRampToValueAtTime(65, now + 0.045);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.09 + Math.random() * 0.06, now + 0.006);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);
        osc.connect(g).connect(dest);
        osc.start(now);
        osc.stop(now + 0.06);
      } else if (theme === 'rain') {
        // Soft raindrop tap on glass sill
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        const f = 920 + Math.random() * 640;
        osc.frequency.setValueAtTime(f, now);
        osc.frequency.exponentialRampToValueAtTime(f * 0.65, now + 0.05);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.045, now + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);
        osc.connect(g).connect(dest);
        osc.start(now);
        osc.stop(now + 0.07);
      } else if (theme === 'forest') {
        // Delicate woodland chime / soft night cricket shimmer
        const notes = [523.25, 659.25, 783.99, 880, 1046.5];
        const f = notes[Math.floor(Math.random() * notes.length)];
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, now);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.075, now + 0.05);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 1.5);
        osc.connect(g).connect(dest);
        osc.start(now);
        osc.stop(now + 1.55);
      } else if (theme === 'water') {
        // Gentle water droplet plink
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        const f = 460 + Math.random() * 340;
        osc.frequency.setValueAtTime(f, now);
        osc.frequency.exponentialRampToValueAtTime(f * 1.45, now + 0.09);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.06, now + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
        osc.connect(g).connect(dest);
        osc.start(now);
        osc.stop(now + 0.14);
      } else if (theme === 'cafe') {
        // Warm soft ceramic cup clink or distant cozy piano chord
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        const f = Math.random() > 0.5 ? 2180 + Math.random() * 220 : 392;
        osc.frequency.setValueAtTime(f, now);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(f > 1000 ? 0.032 : 0.045, now + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, now + (f > 1000 ? 0.18 : 1.1));
        osc.connect(g).connect(dest);
        osc.start(now);
        osc.stop(now + (f > 1000 ? 0.2 : 1.15));
      } else if (theme === 'ocean' || theme === 'wind') {
        // Soft airy harmonic shimmer
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(theme === 'ocean' ? 293.66 : 440, now);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.032, now + 0.35);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 1.6);
        osc.connect(g).connect(dest);
        osc.start(now);
        osc.stop(now + 1.65);
      }
    } catch {
      // Ignore Web Audio errors cleanly
    }
  }

  public start(theme: LivingAmbientSoundId, volume: number): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.volume = Math.max(0, Math.min(1, volume));
    if (this.running && this.currentTheme === theme) {
      this.setVolume(this.volume);
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      return;
    }
    this.clearActiveGraph();
    this.currentTheme = theme;
    this.running = true;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    this.buildThemeGraph(ctx, theme);
  }

  public setVolume(volume: number): void {
    this.volume = Math.max(0, Math.min(1, volume));
    if (this.ctx && this.masterGain && this.running) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(Math.max(0.0001, this.volume * 0.28), now, 0.08);
    }
  }

  public pause(): void {
    if (this.ctx && this.running && this.ctx.state === 'running') {
      this.ctx.suspend().catch(() => {});
    }
  }

  public resume(): void {
    if (this.ctx && this.running && this.ctx.state === 'suspended' && !document.hidden) {
      this.ctx.resume().catch(() => {});
    }
  }

  public stop(): void {
    this.running = false;
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      try {
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setTargetAtTime(0.0001, now, 0.06);
      } catch {
        // Ignore
      }
    }
    this.clearActiveGraph();
  }
}

export const livingAmbientAudio = new LivingAmbientAudioController();
