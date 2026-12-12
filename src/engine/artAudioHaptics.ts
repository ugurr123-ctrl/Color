import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { isCapacitorPluginAvailable, isNativeApp } from '../native/capacitorRuntime';
import { ArtPaintStyle, HapticStrength } from '../types';

/**
 * Synthesized, offline-safe ASMR coloring sound effects via Web Audio API
 * and adjustable feature-detected haptic feedback for mobile devices.
 */

let sharedCtx: AudioContext | null = null;
let sharedNoiseBuffer: AudioBuffer | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;

  if (!sharedCtx) {
    sharedCtx = new AudioCtx();
  }
  if (sharedCtx.state === 'suspended') {
    sharedCtx.resume().catch(() => {});
  }
  return sharedCtx;
}

function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (sharedNoiseBuffer && sharedNoiseBuffer.sampleRate === ctx.sampleRate) {
    return sharedNoiseBuffer;
  }
  const length = Math.floor(ctx.sampleRate * 0.5);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  // Pink-ish warm noise for gentle paper/brush timbre
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    b0 = 0.997 * b0 + white * 0.029;
    b1 = 0.985 * b1 + white * 0.032;
    b2 = 0.95 * b2 + white * 0.048;
    data[i] = (b0 + b1 + b2 + white * 0.12) * 0.7;
  }
  sharedNoiseBuffer = buffer;
  return buffer;
}

const PENTATONIC_FREQS = [392.0, 440.0, 493.88, 587.33, 659.25, 783.99];
let noteCursor = 0;

function nextCalmFreq(): number {
  const freq = PENTATONIC_FREQS[noteCursor % PENTATONIC_FREQS.length];
  noteCursor++;
  return freq;
}

function clampVolume(v: number): number {
  if (!Number.isFinite(v)) return 0.75;
  return Math.max(0, Math.min(1, v));
}

export function playPaintSound(
  style: ArtPaintStyle | 'classic' | 'pixel',
  masterVolume = 0.8
): void {
  const vol = clampVolume(masterVolume);
  if (vol <= 0.001) return;

  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    if (style === 'watercolor') {
      // Soft liquid droplet chime + airy brush wash
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const base = nextCalmFreq();
      osc.frequency.setValueAtTime(base * 0.92, now);
      osc.frequency.exponentialRampToValueAtTime(base * 1.06, now + 0.14);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.075 * vol, now + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.34);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.36);

      const noise = ctx.createBufferSource();
      noise.buffer = getNoiseBuffer(ctx);
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1100, now);
      filter.Q.setValueAtTime(1.1, now);
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.001, now);
      nGain.gain.linearRampToValueAtTime(0.052 * vol, now + 0.05);
      nGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.28);
      noise.connect(filter).connect(nGain).connect(ctx.destination);
      noise.start(now);
      noise.stop(now + 0.3);
      return;
    }

    if (style === 'pastel') {
      // Whisper-soft velvety chalk dust puff + warm breathy harmonic
      const noise = ctx.createBufferSource();
      noise.buffer = getNoiseBuffer(ctx);
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1850, now);
      filter.Q.setValueAtTime(0.8, now);
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.001, now);
      nGain.gain.linearRampToValueAtTime(0.068 * vol, now + 0.03);
      nGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.24);
      noise.connect(filter).connect(nGain).connect(ctx.destination);
      noise.start(now);
      noise.stop(now + 0.26);

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(nextCalmFreq() * 0.75, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.036 * vol, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.24);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.26);
      return;
    }

    if (style === 'pencil') {
      // Crisp papery double-hatch graphite rustle
      const playScratch = (offset: number, freq: number) => {
        const noise = ctx.createBufferSource();
        noise.buffer = getNoiseBuffer(ctx);
        const filter = ctx.createBiquadFilter();
        filter.type = 'highpass';
        filter.frequency.setValueAtTime(freq, now + offset);
        const nGain = ctx.createGain();
        nGain.gain.setValueAtTime(0.001, now + offset);
        nGain.gain.linearRampToValueAtTime(0.062 * vol, now + offset + 0.015);
        nGain.gain.exponentialRampToValueAtTime(0.0008, now + offset + 0.11);
        noise.connect(filter).connect(nGain).connect(ctx.destination);
        noise.start(now + offset);
        noise.stop(now + offset + 0.12);
      };
      playScratch(0, 2600);
      playScratch(0.085, 3100);
      return;
    }

    if (style === 'oil') {
      // Warm, creamy low-mid brushstroke swell + mellow wood resonance
      const noise = ctx.createBufferSource();
      noise.buffer = getNoiseBuffer(ctx);
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(680, now);
      filter.frequency.linearRampToValueAtTime(360, now + 0.28);
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.001, now);
      nGain.gain.linearRampToValueAtTime(0.09 * vol, now + 0.045);
      nGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.3);
      noise.connect(filter).connect(nGain).connect(ctx.destination);
      noise.start(now);
      noise.stop(now + 0.32);

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(nextCalmFreq() * 0.5, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.056 * vol, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.26);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.28);
      return;
    }

    if (style === 'pixel') {
      // Crisp, gentle ceramic tile tap (delicate ASMR marimba-like click)
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const base = nextCalmFreq() * 1.15;
      osc.frequency.setValueAtTime(base, now);
      osc.frequency.exponentialRampToValueAtTime(base * 0.88, now + 0.075);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.052 * vol, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.11);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.12);
      return;
    }

    // Classic gentle soft pop
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(nextCalmFreq(), now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.052 * vol, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.2);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.22);
  } catch {
    // Gracefully ignore audio restrictions
  }
}

export function playCompletionChime(masterVolume = 0.85): void {
  const vol = clampVolume(masterVolume);
  if (vol <= 0.001) return;

  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Warm F-major 9th arpeggiated harp/chime bloom
    const chord = [349.23, 440.0, 523.25, 659.25, 783.99, 1046.5];
    chord.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const start = now + i * 0.085;
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.062 * vol, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0008, start + 0.85);
      osc.connect(gain).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.9);
    });
  } catch {
    // Ignore audio errors
  }
}

function getHapticMultiplier(strength: HapticStrength): number {
  switch (strength) {
    case 'off':
      return 0;
    case 'gentle':
      return 1;
    case 'medium':
      return 1.75;
    case 'strong':
      return 2.6;
  }
}

function getNativeImpactStyle(
  style: ArtPaintStyle | 'classic' | 'pixel',
  strength: HapticStrength
): ImpactStyle {
  if (strength === 'strong') return ImpactStyle.Heavy;
  if (strength === 'medium') {
    return style === 'oil' ? ImpactStyle.Heavy : ImpactStyle.Medium;
  }
  // Gentle strength
  return style === 'oil' ? ImpactStyle.Medium : ImpactStyle.Light;
}

export function triggerPaintHaptic(
  style: ArtPaintStyle | 'classic' | 'pixel',
  strength: HapticStrength = 'gentle'
): void {
  const mult = getHapticMultiplier(strength);
  if (mult <= 0) return;

  // Prefer native iOS Taptic Engine / Android Vibrator via @capacitor/haptics
  if (isNativeApp() && isCapacitorPluginAvailable('Haptics')) {
    const impact = getNativeImpactStyle(style, strength);
    void Haptics.impact({ style: impact }).catch(() => {});
    return;
  }

  try {
    if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') {
      return;
    }
    const scale = (ms: number) => Math.max(4, Math.round(ms * mult));
    switch (style) {
      case 'watercolor':
        navigator.vibrate(scale(10));
        break;
      case 'pastel':
        navigator.vibrate(scale(8));
        break;
      case 'pencil':
        navigator.vibrate([scale(6), 20, scale(6)]);
        break;
      case 'oil':
        navigator.vibrate(scale(14));
        break;
      case 'pixel':
        navigator.vibrate(scale(6));
        break;
      default:
        navigator.vibrate(scale(8));
    }
  } catch {
    // Ignore unsupported vibration environments
  }
}

export function triggerCompletionHaptic(strength: HapticStrength = 'gentle'): void {
  const mult = getHapticMultiplier(strength);
  if (mult <= 0) return;

  if (isNativeApp() && isCapacitorPluginAvailable('Haptics')) {
    void Haptics.notification({ type: NotificationType.Success }).catch(() => {});
    return;
  }

  try {
    if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') {
      return;
    }
    const scale = (ms: number) => Math.max(6, Math.round(ms * mult));
    navigator.vibrate([scale(12), 45, scale(16), 45, scale(22)]);
  } catch {
    // Ignore unsupported vibration environments
  }
}

export function triggerHapticPreview(strength: HapticStrength): void {
  triggerPaintHaptic('classic', strength);
}
