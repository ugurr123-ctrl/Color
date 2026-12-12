import { WorldAmbientSoundTheme } from '../types';

/**
 * Offline-safe, zero-dependency Web Audio API procedural ambient soundscape engine
 * tailored to each of Colorlune's 6 miniature worlds.
 *
 * Design rules:
 * - NEVER autoplays: starts strictly on explicit user interaction.
 * - Smooth fade-in and fade-out ramps prevent audio clicks.
 * - Automatically suspends when the tab/app goes into the background (visibilitychange).
 * - Cleans up all timers and audio nodes reliably on stop/teardown.
 */

class WorldAmbientAudioController {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private activeNodes: AudioNode[] = [];
  private activeSources: AudioScheduledSourceNode[] = [];
  private timers: number[] = [];
  private running = false;
  private currentTheme: WorldAmbientSoundTheme = 'cozy-village';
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

  private createPinkNoiseBuffer(ctx: AudioContext, seconds = 4): AudioBuffer {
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
        // Ignore already stopped source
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

  private buildThemeGraph(ctx: AudioContext, theme: WorldAmbientSoundTheme): void {
    const now = ctx.currentTime;
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, now);
    master.gain.linearRampToValueAtTime(Math.max(0.0001, this.volume * 0.24), now + 0.85);
    master.connect(ctx.destination);
    this.masterGain = master;
    this.activeNodes.push(master);

    // Base continuous organic noise layer (breeze / water / cafe hush)
    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = this.createPinkNoiseBuffer(ctx, 5);
    noiseSrc.loop = true;

    const filter = ctx.createBiquadFilter();
    const bedGain = ctx.createGain();

    // Slow LFO modulating filter frequency for natural breathing movement
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.type = 'sine';

    switch (theme) {
      case 'cozy-village':
        // Warm countryside breeze
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(520, now);
        filter.Q.setValueAtTime(0.7, now);
        bedGain.gain.setValueAtTime(0.45, now);
        lfo.frequency.setValueAtTime(0.11, now);
        lfoGain.gain.setValueAtTime(160, now);
        break;
      case 'enchanted-forest':
        // Soft woodland breeze + babbling brook shimmer
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(780, now);
        filter.Q.setValueAtTime(0.9, now);
        bedGain.gain.setValueAtTime(0.48, now);
        lfo.frequency.setValueAtTime(0.15, now);
        lfoGain.gain.setValueAtTime(220, now);
        break;
      case 'dream-city':
        // Soft warm evening cafe & twilight air hush
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(420, now);
        filter.Q.setValueAtTime(0.6, now);
        bedGain.gain.setValueAtTime(0.55, now);
        lfo.frequency.setValueAtTime(0.08, now);
        lfoGain.gain.setValueAtTime(95, now);
        break;
      case 'ocean-paradise':
        // Slow rhythmic underwater wave wash
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(360, now);
        filter.Q.setValueAtTime(1.1, now);
        bedGain.gain.setValueAtTime(0.65, now);
        lfo.frequency.setValueAtTime(0.14, now);
        lfoGain.gain.setValueAtTime(190, now);
        break;
      case 'winter-wonderland':
        // Soft frosty wind hush
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(620, now);
        filter.Q.setValueAtTime(1.2, now);
        bedGain.gain.setValueAtTime(0.44, now);
        lfo.frequency.setValueAtTime(0.1, now);
        lfoGain.gain.setValueAtTime(180, now);
        break;
      case 'zen-garden':
        // Flowing bamboo fountain stream
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(980, now);
        filter.Q.setValueAtTime(0.65, now);
        bedGain.gain.setValueAtTime(0.42, now);
        lfo.frequency.setValueAtTime(0.18, now);
        lfoGain.gain.setValueAtTime(140, now);
        break;
    }

    lfo.connect(lfoGain).connect(filter.frequency);
    noiseSrc.connect(filter).connect(bedGain).connect(master);
    noiseSrc.start(now);
    lfo.start(now);

    this.activeSources.push(noiseSrc, lfo);
    this.activeNodes.push(filter, bedGain, lfoGain);

    // Subtle periodic organic accents (birds, wind chimes, water droplets, cozy crackle)
    const accentIntervalMs =
      theme === 'cozy-village'
        ? 3600
        : theme === 'zen-garden'
          ? 4400
          : theme === 'winter-wonderland'
            ? 2400
            : 4000;

    const timerId = window.setInterval(() => {
      if (!this.running || !this.ctx || !this.masterGain || document.hidden) return;
      this.playOrganicAccent(this.ctx, this.masterGain, theme);
    }, accentIntervalMs);
    this.timers.push(timerId);
  }

  private playOrganicAccent(
    ctx: AudioContext,
    dest: GainNode,
    theme: WorldAmbientSoundTheme
  ): void {
    try {
      const now = ctx.currentTime;
      if (theme === 'cozy-village') {
        // Soft distant morning bird chirp (two gentle sine notes)
        const base = 1580 + Math.random() * 480;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(base, now);
        osc.frequency.exponentialRampToValueAtTime(base * 1.24, now + 0.08);
        osc.frequency.exponentialRampToValueAtTime(base * 0.96, now + 0.19);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.11, now + 0.03);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
        osc.connect(g).connect(dest);
        osc.start(now);
        osc.stop(now + 0.24);
      } else if (theme === 'zen-garden' || theme === 'enchanted-forest') {
        // Delicate pentatonic wind chime note
        const notes = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
        const freq = notes[Math.floor(Math.random() * notes.length)];
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.09, now + 0.04);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 1.4);
        osc.connect(g).connect(dest);
        osc.start(now);
        osc.stop(now + 1.45);
      } else if (theme === 'ocean-paradise') {
        // Gentle underwater bubble rise
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        const f = 320 + Math.random() * 220;
        osc.frequency.setValueAtTime(f, now);
        osc.frequency.exponentialRampToValueAtTime(f * 1.65, now + 0.14);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.08, now + 0.03);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
        osc.connect(g).connect(dest);
        osc.start(now);
        osc.stop(now + 0.18);
      } else if (theme === 'winter-wonderland') {
        // Tiny warm hearth ember pop
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(220 + Math.random() * 140, now);
        osc.frequency.exponentialRampToValueAtTime(85, now + 0.05);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.09, now + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);
        osc.connect(g).connect(dest);
        osc.start(now);
        osc.stop(now + 0.07);
      } else {
        // Dream City: warm distant mellow chord shimmer
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(329.63 + (Math.random() > 0.5 ? 62.37 : 0), now);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.05, now + 0.25);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 1.2);
        osc.connect(g).connect(dest);
        osc.start(now);
        osc.stop(now + 1.25);
      }
    } catch {
      // Ignore audio errors
    }
  }

  public start(theme: WorldAmbientSoundTheme, volume: number): void {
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
      this.masterGain.gain.setTargetAtTime(Math.max(0.0001, this.volume * 0.24), now, 0.08);
    }
  }

  public stop(): void {
    this.running = false;
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      try {
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setTargetAtTime(0.0001, now, 0.08);
      } catch {
        // Ignore
      }
    }
    this.clearActiveGraph();
  }
}

export const worldAmbientAudio = new WorldAmbientAudioController();
