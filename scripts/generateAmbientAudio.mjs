import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const SAMPLE_RATE = 44100;
const DURATION_SEC = 16;
const NUM_SAMPLES = SAMPLE_RATE * DURATION_SEC;
const OUT_DIR = path.resolve(process.cwd(), 'public/audio/ambient');

fs.mkdirSync(OUT_DIR, { recursive: true });

// Deterministic PRNG so generated audio masters are reproducible & clean
function createRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function createStereoBuffers() {
  return {
    left: new Float32Array(NUM_SAMPLES),
    right: new Float32Array(NUM_SAMPLES),
  };
}

/**
 * Generates a seamlessly looped pink noise channel by running a warm filter
 * across 1.5x length and circularly crossfading the tail into the start.
 */
function generateSeamlessPinkNoise(rng) {
  const warmup = SAMPLE_RATE * 2;
  const total = NUM_SAMPLES + warmup;
  const raw = new Float32Array(total);
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0;
  for (let i = 0; i < total; i++) {
    const white = rng() * 2 - 1;
    b0 = 0.99886 * b0 + white * 0.0555179;
    b1 = 0.99332 * b1 + white * 0.0750759;
    b2 = 0.96900 * b2 + white * 0.1538520;
    b3 = 0.86650 * b3 + white * 0.3104856;
    b4 = 0.55000 * b4 + white * 0.5329522;
    b5 = -0.7616 * b5 - white * 0.0168980;
    raw[i] = (b0 + b1 + b2 + b3 + b4 + b5 + white * 0.115926) * 0.14;
  }

  // Equal-power circular crossfade over 1.2s so loop boundary is 100% seamless
  const out = new Float32Array(NUM_SAMPLES);
  const fadeLen = Math.floor(SAMPLE_RATE * 1.2);
  for (let i = 0; i < NUM_SAMPLES; i++) {
    out[i] = raw[warmup + i];
  }
  for (let i = 0; i < fadeLen; i++) {
    const t = i / fadeLen;
    const gainA = Math.sin(t * Math.PI * 0.5);
    const gainB = Math.cos(t * Math.PI * 0.5);
    out[i] = out[i] * gainA + raw[warmup - fadeLen + i] * gainB;
  }
  return out;
}

/**
 * Simple 2-pole state-variable filter with optional per-sample cutoff modulation.
 * Runs 2 seconds of pre-roll from the end of the circular buffer so state wraps cleanly.
 */
function applySeamlessFilter(input, mode, cutoffFn, q = 0.8) {
  const out = new Float32Array(NUM_SAMPLES);
  const preroll = SAMPLE_RATE * 2;
  let low = 0;
  let band = 0;
  const damp = 1 / Math.max(0.35, q);

  for (let n = -preroll; n < NUM_SAMPLES; n++) {
    const idx = ((n % NUM_SAMPLES) + NUM_SAMPLES) % NUM_SAMPLES;
    const fc = Math.max(40, Math.min(SAMPLE_RATE * 0.38, cutoffFn(idx / NUM_SAMPLES)));
    const f = 2 * Math.sin((Math.PI * fc) / SAMPLE_RATE);
    const x = input[idx];
    low += f * band;
    const high = x - low - damp * band;
    band += f * high;

    if (n >= 0) {
      out[n] = mode === 'lowpass' ? low : mode === 'highpass' ? high : band;
    }
  }
  return out;
}

function addWrapped(buf, startSample, value) {
  const idx = ((startSample % NUM_SAMPLES) + NUM_SAMPLES) % NUM_SAMPLES;
  buf[idx] += value;
}

/**
 * Gentle multi-tap circular stereo reverb so tails wrap seamlessly around the 16s loop.
 */
function applyCircularReverb(bufs, wet = 0.28) {
  const tapsL = [
    [0.037, 0.42],
    [0.083, 0.32],
    [0.149, 0.24],
    [0.233, 0.17],
    [0.347, 0.11],
    [0.481, 0.07],
  ];
  const tapsR = [
    [0.043, 0.40],
    [0.097, 0.30],
    [0.167, 0.22],
    [0.261, 0.16],
    [0.379, 0.10],
    [0.521, 0.06],
  ];
  const wetL = new Float32Array(NUM_SAMPLES);
  const wetR = new Float32Array(NUM_SAMPLES);

  for (const [delaySec, gain] of tapsL) {
    const d = Math.floor(delaySec * SAMPLE_RATE);
    for (let i = 0; i < NUM_SAMPLES; i++) {
      const src = (i - d + NUM_SAMPLES) % NUM_SAMPLES;
      wetL[i] += bufs.left[src] * gain + bufs.right[src] * gain * 0.35;
    }
  }
  for (const [delaySec, gain] of tapsR) {
    const d = Math.floor(delaySec * SAMPLE_RATE);
    for (let i = 0; i < NUM_SAMPLES; i++) {
      const src = (i - d + NUM_SAMPLES) % NUM_SAMPLES;
      wetR[i] += bufs.right[src] * gain + bufs.left[src] * gain * 0.35;
    }
  }

  // Smooth high frequencies of reverb tail
  const smoothL = applySeamlessFilter(wetL, 'lowpass', () => 2800, 0.7);
  const smoothR = applySeamlessFilter(wetR, 'lowpass', () => 2800, 0.7);

  for (let i = 0; i < NUM_SAMPLES; i++) {
    bufs.left[i] = bufs.left[i] * (1 - wet * 0.45) + smoothL[i] * wet;
    bufs.right[i] = bufs.right[i] * (1 - wet * 0.45) + smoothR[i] * wet;
  }
}

function normalizeAndSoftLimit(bufs, targetPeak = 0.78) {
  let peak = 0;
  for (let i = 0; i < NUM_SAMPLES; i++) {
    const a = Math.abs(bufs.left[i]);
    const b = Math.abs(bufs.right[i]);
    if (a > peak) peak = a;
    if (b > peak) peak = b;
  }
  const scale = peak > 0.0001 ? targetPeak / peak : 1;
  for (let i = 0; i < NUM_SAMPLES; i++) {
    bufs.left[i] = Math.tanh(bufs.left[i] * scale * 1.15) * 0.88;
    bufs.right[i] = Math.tanh(bufs.right[i] * scale * 1.15) * 0.88;
  }
}

function writeWavFile(filePath, bufs) {
  const numChannels = 2;
  const bitsPerSample = 16;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const byteRate = SAMPLE_RATE * blockAlign;
  const dataSize = NUM_SAMPLES * blockAlign;
  const buffer = Buffer.alloc(44 + dataSize);

  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20); // PCM
  buffer.writeUInt16LE(numChannels, 22);
  buffer.writeUInt32LE(SAMPLE_RATE, 24);
  buffer.writeUInt32LE(byteRate, 28);
  buffer.writeUInt16LE(blockAlign, 32);
  buffer.writeUInt16LE(bitsPerSample, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataSize, 40);

  let offset = 44;
  for (let i = 0; i < NUM_SAMPLES; i++) {
    const l = Math.max(-1, Math.min(1, bufs.left[i]));
    const r = Math.max(-1, Math.min(1, bufs.right[i]));
    buffer.writeInt16LE(Math.round(l * 32767), offset);
    buffer.writeInt16LE(Math.round(r * 32767), offset + 2);
    offset += 4;
  }
  fs.writeFileSync(filePath, buffer);
}

// 1. GENTLE RAIN
function synthesizeGentleRain() {
  const rng = createRng(101);
  const bufs = createStereoBuffers();
  const pinkL = generateSeamlessPinkNoise(rng);
  const pinkR = generateSeamlessPinkNoise(rng);

  // Mid-high rain patter
  const patterL = applySeamlessFilter(pinkL, 'bandpass', (p) => 1550 + 260 * Math.sin(p * Math.PI * 2), 0.55);
  const patterR = applySeamlessFilter(pinkR, 'bandpass', (p) => 1620 + 240 * Math.cos(p * Math.PI * 2), 0.55);
  // Warm windowpane/roof low body
  const warmL = applySeamlessFilter(pinkL, 'lowpass', () => 310, 0.7);
  const warmR = applySeamlessFilter(pinkR, 'lowpass', () => 320, 0.7);
  // Silky air drizzle
  const mistL = applySeamlessFilter(pinkL, 'bandpass', () => 4200, 0.65);
  const mistR = applySeamlessFilter(pinkR, 'bandpass', () => 4350, 0.65);

  for (let i = 0; i < NUM_SAMPLES; i++) {
    const swell = 0.92 + 0.08 * Math.sin((i / NUM_SAMPLES) * Math.PI * 2);
    bufs.left[i] = (patterL[i] * 0.75 + warmL[i] * 0.55 + mistL[i] * 0.24) * swell;
    bufs.right[i] = (patterR[i] * 0.75 + warmR[i] * 0.55 + mistR[i] * 0.24) * swell;
  }

  // Soft individual raindrops hitting leaves & windowsill
  for (let d = 0; d < 210; d++) {
    const start = Math.floor(rng() * NUM_SAMPLES);
    const pan = rng();
    const freq = 950 + rng() * 1950;
    const amp = 0.025 + rng() * 0.045;
    const len = Math.floor(SAMPLE_RATE * (0.028 + rng() * 0.045));
    for (let k = 0; k < len; k++) {
      const t = k / SAMPLE_RATE;
      const env = Math.exp(-t * (48 + rng() * 8)) * Math.min(1, k / 20);
      const pitch = freq * (1 - 0.18 * (k / len));
      const s = Math.sin(2 * Math.PI * pitch * t) * env * amp;
      addWrapped(bufs.left, start + k, s * (1 - pan * 0.6));
      addWrapped(bufs.right, start + k, s * (0.4 + pan * 0.6));
    }
  }

  normalizeAndSoftLimit(bufs, 0.74);
  return bufs;
}

// 2. FIREPLACE
function synthesizeFireplace() {
  const rng = createRng(202);
  const bufs = createStereoBuffers();
  const pinkL = generateSeamlessPinkNoise(rng);
  const pinkR = generateSeamlessPinkNoise(rng);

  // Deep cozy hearth rumble
  const rumbleL = applySeamlessFilter(pinkL, 'lowpass', (p) => 165 + 45 * Math.sin(p * Math.PI * 6), 0.85);
  const rumbleR = applySeamlessFilter(pinkR, 'lowpass', (p) => 170 + 45 * Math.cos(p * Math.PI * 6), 0.85);
  // Warm flickering flame body
  const flameL = applySeamlessFilter(pinkL, 'bandpass', (p) => 380 + 130 * Math.sin(p * Math.PI * 10), 0.9);
  const flameR = applySeamlessFilter(pinkR, 'bandpass', (p) => 410 + 120 * Math.sin(p * Math.PI * 8 + 1), 0.9);

  for (let i = 0; i < NUM_SAMPLES; i++) {
    const p = i / NUM_SAMPLES;
    const flutter = 0.86 + 0.14 * Math.sin(p * Math.PI * 14) * Math.cos(p * Math.PI * 6);
    bufs.left[i] = rumbleL[i] * 1.15 + flameL[i] * 0.45 * flutter;
    bufs.right[i] = rumbleR[i] * 1.15 + flameR[i] * 0.45 * flutter;
  }

  // Organic wood crackles & warm ember pops
  for (let c = 0; c < 150; c++) {
    const start = Math.floor(rng() * NUM_SAMPLES);
    const pan = 0.15 + rng() * 0.7;
    const isPop = rng() > 0.55;
    const amp = isPop ? 0.12 + rng() * 0.14 : 0.05 + rng() * 0.08;
    const len = Math.floor(SAMPLE_RATE * (isPop ? 0.016 : 0.008 + rng() * 0.012));
    const f1 = isPop ? 1800 + rng() * 2400 : 2800 + rng() * 3200;
    const f2 = 340 + rng() * 380;
    for (let k = 0; k < len; k++) {
      const t = k / SAMPLE_RATE;
      const env = Math.exp(-t * (isPop ? 240 : 380));
      const snap = ((rng() * 2 - 1) * 0.55 + Math.sin(2 * Math.PI * f1 * t) * 0.35 + Math.sin(2 * Math.PI * f2 * t) * 0.35) * env * amp;
      addWrapped(bufs.left, start + k, snap * (1 - pan));
      addWrapped(bufs.right, start + k, snap * pan);
    }
  }

  applyCircularReverb(bufs, 0.14);
  normalizeAndSoftLimit(bufs, 0.76);
  return bufs;
}

// 3. FOREST AMBIENCE
function synthesizeForestAmbience() {
  const rng = createRng(303);
  const bufs = createStereoBuffers();
  const pinkL = generateSeamlessPinkNoise(rng);
  const pinkR = generateSeamlessPinkNoise(rng);

  // Rustling woodland leaves canopy
  const leavesL = applySeamlessFilter(pinkL, 'bandpass', (p) => 820 + 340 * Math.sin(p * Math.PI * 2), 0.72);
  const leavesR = applySeamlessFilter(pinkR, 'bandpass', (p) => 860 + 320 * Math.sin(p * Math.PI * 2 + 1.3), 0.72);
  // Warm woodland air floor
  const floorL = applySeamlessFilter(pinkL, 'lowpass', () => 290, 0.65);
  const floorR = applySeamlessFilter(pinkR, 'lowpass', () => 290, 0.65);
  // High foliage shimmer
  const shimmerL = applySeamlessFilter(pinkL, 'bandpass', (p) => 2600 + 500 * Math.cos(p * Math.PI * 4), 1.1);
  const shimmerR = applySeamlessFilter(pinkR, 'bandpass', (p) => 2750 + 500 * Math.sin(p * Math.PI * 4), 1.1);

  for (let i = 0; i < NUM_SAMPLES; i++) {
    const p = i / NUM_SAMPLES;
    const breeze = 0.72 + 0.28 * Math.sin(p * Math.PI * 2) * Math.sin(p * Math.PI * 2);
    bufs.left[i] = leavesL[i] * 0.62 * breeze + floorL[i] * 0.45 + shimmerL[i] * 0.22 * breeze;
    bufs.right[i] = leavesR[i] * 0.62 * breeze + floorR[i] * 0.45 + shimmerR[i] * 0.22 * breeze;
  }

  // Subtle distant forest bird calls & gentle evening crickets
  for (let b = 0; b < 7; b++) {
    const start = Math.floor(((b + 0.35 + rng() * 0.4) / 7) * NUM_SAMPLES);
    const pan = 0.1 + rng() * 0.8;
    const baseFreq = 2100 + rng() * 1100;
    const notes = 2 + Math.floor(rng() * 2);
    for (let n = 0; n < notes; n++) {
      const noteStart = start + Math.floor(n * SAMPLE_RATE * 0.19);
      const len = Math.floor(SAMPLE_RATE * 0.13);
      for (let k = 0; k < len; k++) {
        const u = k / len;
        const t = k / SAMPLE_RATE;
        const env = Math.sin(u * Math.PI) ** 1.6;
        const f = baseFreq * (1 + 0.14 * Math.sin(u * Math.PI * 1.3) + n * 0.06);
        const s = (Math.sin(2 * Math.PI * f * t) + 0.18 * Math.sin(4 * Math.PI * f * t)) * env * 0.038;
        addWrapped(bufs.left, noteStart + k, s * (1 - pan));
        addWrapped(bufs.right, noteStart + k, s * pan);
      }
    }
  }

  applyCircularReverb(bufs, 0.28);
  normalizeAndSoftLimit(bufs, 0.74);
  return bufs;
}

// 4. OCEAN WAVES
function synthesizeOceanWaves() {
  const rng = createRng(404);
  const bufs = createStereoBuffers();
  const pinkL = generateSeamlessPinkNoise(rng);
  const pinkR = generateSeamlessPinkNoise(rng);

  // Two gentle 8-second wave swells per 16-second loop
  const surfL = applySeamlessFilter(
    pinkL,
    'lowpass',
    (p) => {
      const w = 0.5 - 0.5 * Math.cos(p * Math.PI * 4); // 2 complete wave crests
      return 220 + 1350 * (w ** 1.6);
    },
    0.72
  );
  const surfR = applySeamlessFilter(
    pinkR,
    'lowpass',
    (p) => {
      const w = 0.5 - 0.5 * Math.cos((p + 0.03) * Math.PI * 4);
      return 230 + 1320 * (w ** 1.6);
    },
    0.72
  );

  // Shoreline foam hiss trailing right behind each wave crest
  const foamL = applySeamlessFilter(pinkL, 'bandpass', () => 2200, 0.6);
  const foamR = applySeamlessFilter(pinkR, 'bandpass', () => 2350, 0.6);
  // Deep coastal horizon bed
  const deepL = applySeamlessFilter(pinkL, 'lowpass', () => 140, 0.7);
  const deepR = applySeamlessFilter(pinkR, 'lowpass', () => 140, 0.7);

  for (let i = 0; i < NUM_SAMPLES; i++) {
    const p = i / NUM_SAMPLES;
    const waveL = 0.34 + 0.66 * (0.5 - 0.5 * Math.cos(p * Math.PI * 4)) ** 1.3;
    const waveR = 0.34 + 0.66 * (0.5 - 0.5 * Math.cos((p + 0.03) * Math.PI * 4)) ** 1.3;
    const foamEnv = (0.5 - 0.5 * Math.cos((p - 0.06) * Math.PI * 4)) ** 2.4;

    bufs.left[i] = surfL[i] * 0.92 * waveL + foamL[i] * 0.32 * foamEnv + deepL[i] * 0.55;
    bufs.right[i] = surfR[i] * 0.92 * waveR + foamR[i] * 0.32 * foamEnv + deepR[i] * 0.55;
  }

  normalizeAndSoftLimit(bufs, 0.76);
  return bufs;
}

// 5. BIRDS
function synthesizeBirds() {
  const rng = createRng(505);
  const bufs = createStereoBuffers();
  const pinkL = generateSeamlessPinkNoise(rng);
  const pinkR = generateSeamlessPinkNoise(rng);

  // Whisper-quiet sunny morning meadow air
  const airL = applySeamlessFilter(pinkL, 'bandpass', () => 620, 0.65);
  const airR = applySeamlessFilter(pinkR, 'bandpass', () => 640, 0.65);
  for (let i = 0; i < NUM_SAMPLES; i++) {
    bufs.left[i] = airL[i] * 0.14;
    bufs.right[i] = airR[i] * 0.14;
  }

  // Diverse musical birdsong phrases (chirps, warbles, robin melodies)
  const speciesCount = 26;
  for (let i = 0; i < speciesCount; i++) {
    const start = Math.floor(((i + 0.15 + rng() * 0.7) / speciesCount) * NUM_SAMPLES);
    const pan = 0.08 + rng() * 0.84;
    const style = i % 3;
    const amp = 0.075 + rng() * 0.065;

    if (style === 0) {
      // Clear melodic double-chirp
      const base = 2400 + rng() * 1400;
      for (let n = 0; n < 2; n++) {
        const s0 = start + Math.floor(n * SAMPLE_RATE * 0.16);
        const len = Math.floor(SAMPLE_RATE * (0.09 + rng() * 0.05));
        let phase = 0;
        for (let k = 0; k < len; k++) {
          const u = k / len;
          const env = Math.sin(u * Math.PI) ** 1.5;
          const f = base * (1 + (n === 0 ? 0.28 : -0.18) * u + 0.06 * Math.sin(u * Math.PI * 5));
          phase += (2 * Math.PI * f) / SAMPLE_RATE;
          const val = (Math.sin(phase) + 0.16 * Math.sin(phase * 2)) * env * amp;
          addWrapped(bufs.left, s0 + k, val * (1 - pan));
          addWrapped(bufs.right, s0 + k, val * pan);
        }
      }
    } else if (style === 1) {
      // Gentle singing warble (3–4 syllables)
      const base = 1950 + rng() * 900;
      const syllables = 3 + Math.floor(rng() * 2);
      for (let n = 0; n < syllables; n++) {
        const s0 = start + Math.floor(n * SAMPLE_RATE * 0.115);
        const len = Math.floor(SAMPLE_RATE * 0.085);
        let phase = 0;
        const stepRatio = [1, 1.18, 0.94, 1.25][n % 4];
        for (let k = 0; k < len; k++) {
          const u = k / len;
          const env = Math.sin(u * Math.PI) ** 1.35;
          const f = base * stepRatio * (1 + 0.1 * Math.sin(u * Math.PI * 3));
          phase += (2 * Math.PI * f) / SAMPLE_RATE;
          const val = Math.sin(phase) * env * amp * 0.9;
          addWrapped(bufs.left, s0 + k, val * (1 - pan));
          addWrapped(bufs.right, s0 + k, val * pan);
        }
      }
    } else {
      // Soft woodland trill
      const base = 2900 + rng() * 1100;
      const len = Math.floor(SAMPLE_RATE * 0.24);
      let phase = 0;
      for (let k = 0; k < len; k++) {
        const u = k / len;
        const env = Math.sin(u * Math.PI) ** 1.4 * (0.65 + 0.35 * Math.sin(u * Math.PI * 18));
        const f = base * (1 + 0.09 * Math.sin(u * Math.PI * 18) - 0.12 * u);
        phase += (2 * Math.PI * f) / SAMPLE_RATE;
        const val = Math.sin(phase) * env * amp * 0.72;
        addWrapped(bufs.left, start + k, val * (1 - pan));
        addWrapped(bufs.right, start + k, val * pan);
      }
    }
  }

  applyCircularReverb(bufs, 0.3);
  normalizeAndSoftLimit(bufs, 0.72);
  return bufs;
}

// 6. GENTLE WIND
function synthesizeGentleWind() {
  const rng = createRng(606);
  const bufs = createStereoBuffers();
  const pinkL = generateSeamlessPinkNoise(rng);
  const pinkR = generateSeamlessPinkNoise(rng);

  // Three layered silky harmonic wind currents on exact integer cycle LFOs
  const lowL = applySeamlessFilter(pinkL, 'bandpass', (p) => 270 + 95 * Math.sin(p * Math.PI * 2), 1.4);
  const lowR = applySeamlessFilter(pinkR, 'bandpass', (p) => 285 + 90 * Math.cos(p * Math.PI * 2), 1.4);

  const midL = applySeamlessFilter(pinkL, 'bandpass', (p) => 540 + 210 * Math.sin(p * Math.PI * 4 + 0.5), 1.75);
  const midR = applySeamlessFilter(pinkR, 'bandpass', (p) => 560 + 200 * Math.sin(p * Math.PI * 4 + 1.8), 1.75);

  const airL = applySeamlessFilter(pinkL, 'bandpass', (p) => 1120 + 280 * Math.cos(p * Math.PI * 2), 1.2);
  const airR = applySeamlessFilter(pinkR, 'bandpass', (p) => 1180 + 260 * Math.sin(p * Math.PI * 2), 1.2);

  for (let i = 0; i < NUM_SAMPLES; i++) {
    const p = i / NUM_SAMPLES;
    const gustL = 0.58 + 0.42 * (0.5 + 0.5 * Math.sin(p * Math.PI * 2));
    const gustR = 0.58 + 0.42 * (0.5 + 0.5 * Math.sin(p * Math.PI * 2 + 0.8));
    bufs.left[i] = lowL[i] * 0.78 + midL[i] * 0.62 * gustL + airL[i] * 0.25 * gustL;
    bufs.right[i] = lowR[i] * 0.78 + midR[i] * 0.62 * gustR + airR[i] * 0.25 * gustR;
  }

  normalizeAndSoftLimit(bufs, 0.74);
  return bufs;
}

// 7. QUIET CAFE AMBIENCE
function synthesizeQuietCafe() {
  const rng = createRng(707);
  const bufs = createStereoBuffers();
  const pinkL = generateSeamlessPinkNoise(rng);
  const pinkR = generateSeamlessPinkNoise(rng);

  // Cozy warm room acoustic bed + soft distant conversation formant murmur
  const roomL = applySeamlessFilter(pinkL, 'lowpass', () => 250, 0.65);
  const roomR = applySeamlessFilter(pinkR, 'lowpass', () => 250, 0.65);

  const murmur1L = applySeamlessFilter(pinkL, 'bandpass', (p) => 420 + 90 * Math.sin(p * Math.PI * 6), 1.6);
  const murmur1R = applySeamlessFilter(pinkR, 'bandpass', (p) => 450 + 85 * Math.cos(p * Math.PI * 8), 1.6);

  const murmur2L = applySeamlessFilter(pinkL, 'bandpass', (p) => 980 + 180 * Math.sin(p * Math.PI * 10 + 1), 1.9);
  const murmur2R = applySeamlessFilter(pinkR, 'bandpass', (p) => 1040 + 170 * Math.cos(p * Math.PI * 12), 1.9);

  for (let i = 0; i < NUM_SAMPLES; i++) {
    const p = i / NUM_SAMPLES;
    const ebbL = 0.65 + 0.35 * Math.sin(p * Math.PI * 6) * Math.sin(p * Math.PI * 4);
    const ebbR = 0.65 + 0.35 * Math.cos(p * Math.PI * 8) * Math.cos(p * Math.PI * 2);
    bufs.left[i] = roomL[i] * 0.72 + murmur1L[i] * 0.54 * ebbL + murmur2L[i] * 0.28 * ebbL;
    bufs.right[i] = roomR[i] * 0.72 + murmur1R[i] * 0.54 * ebbR + murmur2R[i] * 0.28 * ebbR;
  }

  // Delicate ceramic cup clinks & quiet spoon taps
  for (let c = 0; c < 9; c++) {
    const start = Math.floor(((c + 0.25 + rng() * 0.5) / 9) * NUM_SAMPLES);
    const pan = 0.15 + rng() * 0.7;
    const fBase = 2150 + rng() * 680;
    const len = Math.floor(SAMPLE_RATE * 0.24);
    const amp = 0.032 + rng() * 0.024;
    for (let k = 0; k < len; k++) {
      const t = k / SAMPLE_RATE;
      const env = Math.exp(-t * 24) * Math.min(1, k / 18);
      const val = (
        Math.sin(2 * Math.PI * fBase * t) * 0.6 +
        Math.sin(2 * Math.PI * fBase * 1.54 * t) * 0.3 +
        Math.sin(2 * Math.PI * fBase * 2.38 * t) * 0.15
      ) * env * amp;
      addWrapped(bufs.left, start + k, val * (1 - pan));
      addWrapped(bufs.right, start + k, val * pan);
    }
  }

  // Gentle muffled espresso milk-steaming whisper once per loop
  const steamStart = Math.floor(SAMPLE_RATE * 9.5);
  const steamLen = Math.floor(SAMPLE_RATE * 2.2);
  const steamRaw = applySeamlessFilter(pinkR, 'bandpass', () => 2400, 1.0);
  for (let k = 0; k < steamLen; k++) {
    const u = k / steamLen;
    const env = Math.sin(u * Math.PI) ** 1.8 * 0.16;
    const s = steamRaw[(steamStart + k) % NUM_SAMPLES] * env;
    addWrapped(bufs.left, steamStart + k, s * 0.35);
    addWrapped(bufs.right, steamStart + k, s * 0.65);
  }

  applyCircularReverb(bufs, 0.24);
  normalizeAndSoftLimit(bufs, 0.72);
  return bufs;
}

// 8. SOFT PIANO (Original warm felt-piano chord progression)
function synthesizeSoftPiano() {
  const rng = createRng(808);
  const bufs = createStereoBuffers();

  // Warm felt-piano note voice with damped harmonics & subtle stereo string unison
  function addFeltNote(startSec, freq, velocity, durationSec, pan) {
    const start = Math.floor(startSec * SAMPLE_RATE);
    const len = Math.floor(durationSec * SAMPLE_RATE);
    const harmonics = [
      [1.0, 1.0, 0.85],
      [2.001, 0.34, 1.45],
      [3.003, 0.11, 2.3],
      [4.006, 0.035, 3.6],
    ];
    for (let k = 0; k < len; k++) {
      const t = k / SAMPLE_RATE;
      const attack = Math.min(1, t / 0.022);
      const release = k > len - SAMPLE_RATE * 0.35
        ? Math.max(0, (len - k) / (SAMPLE_RATE * 0.35))
        : 1;
      let sampleL = 0;
      let sampleR = 0;
      for (const [mult, hAmp, decay] of harmonics) {
        const env = attack * release * Math.exp(-t * decay);
        const fL = freq * mult;
        const fR = freq * mult * 1.0007; // Warm piano string chorusing
        sampleL += Math.sin(2 * Math.PI * fL * t) * hAmp * env;
        sampleR += Math.sin(2 * Math.PI * fR * t) * hAmp * env;
      }
      // Subtle soft felt hammer thump
      if (k < 450) {
        const thump = (rng() * 2 - 1) * Math.exp(-t * 140) * 0.035;
        sampleL += thump;
        sampleR += thump;
      }
      addWrapped(bufs.left, start + k, sampleL * velocity * (0.75 - pan * 0.35));
      addWrapped(bufs.right, start + k, sampleR * velocity * (0.4 + pan * 0.35));
    }
  }

  // 4-bar serene progression in F Major 9 -> D Minor 9 -> Bb Major 7 -> C9sus4 (16.0s exact loop)
  const notes = [
    // Bar 1: Fmaj9 (0s - 4s)
    [0.05, 174.61, 0.18, 4.4, 0.3], // F3
    [0.14, 261.63, 0.13, 4.2, 0.42], // C4
    [0.24, 329.63, 0.14, 4.1, 0.56], // E4
    [0.36, 392.00, 0.12, 3.8, 0.66], // G4
    [1.60, 440.00, 0.11, 2.8, 0.62], // A4
    [2.75, 523.25, 0.09, 2.6, 0.72], // C5

    // Bar 2: Dm9 (4s - 8s)
    [4.05, 146.83, 0.18, 4.4, 0.28], // D3
    [4.15, 220.00, 0.13, 4.2, 0.4],  // A3
    [4.26, 329.63, 0.13, 4.0, 0.58], // E4
    [4.38, 349.23, 0.12, 3.8, 0.64], // F4
    [5.85, 440.00, 0.10, 2.8, 0.68], // A4
    [6.90, 392.00, 0.09, 2.4, 0.60], // G4

    // Bar 3: Bbmaj7 (8s - 12s)
    [8.05, 116.54, 0.18, 4.4, 0.25], // Bb2
    [8.14, 233.08, 0.13, 4.2, 0.38], // Bb3
    [8.25, 293.66, 0.13, 4.0, 0.5],  // D4
    [8.36, 349.23, 0.13, 3.9, 0.58], // F4
    [8.48, 440.00, 0.12, 3.6, 0.68], // A4
    [10.20, 523.25, 0.10, 2.8, 0.74], // C5
    [11.15, 440.00, 0.08, 2.4, 0.65], // A4

    // Bar 4: C9sus4 -> C7 gentle resolution back to F (12s - 16s)
    [12.05, 130.81, 0.18, 4.3, 0.3], // C3
    [12.15, 261.63, 0.13, 4.1, 0.44], // C4
    [12.26, 293.66, 0.12, 3.9, 0.52], // D4
    [12.38, 349.23, 0.12, 3.6, 0.6],  // F4
    [13.75, 329.63, 0.11, 2.9, 0.62], // E4
    [14.85, 392.00, 0.09, 2.5, 0.68], // G4
  ];

  for (const [startSec, freq, vel, dur, pan] of notes) {
    addFeltNote(startSec, freq, vel, dur, pan);
  }

  // Soft intimate room tone
  const roomL = applySeamlessFilter(generateSeamlessPinkNoise(rng), 'lowpass', () => 340, 0.7);
  const roomR = applySeamlessFilter(generateSeamlessPinkNoise(rng), 'lowpass', () => 340, 0.7);
  for (let i = 0; i < NUM_SAMPLES; i++) {
    bufs.left[i] += roomL[i] * 0.022;
    bufs.right[i] += roomR[i] * 0.022;
  }

  applyCircularReverb(bufs, 0.42);
  normalizeAndSoftLimit(bufs, 0.74);
  return bufs;
}

const TRACKS = [
  { id: 'rain', filename: 'gentle-rain', fn: synthesizeGentleRain },
  { id: 'fireplace', filename: 'fireplace', fn: synthesizeFireplace },
  { id: 'forest', filename: 'forest-ambience', fn: synthesizeForestAmbience },
  { id: 'ocean', filename: 'ocean-waves', fn: synthesizeOceanWaves },
  { id: 'birds', filename: 'birds', fn: synthesizeBirds },
  { id: 'wind', filename: 'gentle-wind', fn: synthesizeGentleWind },
  { id: 'cafe', filename: 'quiet-cafe', fn: synthesizeQuietCafe },
  { id: 'piano', filename: 'soft-piano', fn: synthesizeSoftPiano },
];

for (const track of TRACKS) {
  const wavPath = path.join(OUT_DIR, `${track.filename}.wav`);
  const mp3Path = path.join(OUT_DIR, `${track.filename}.mp3`);
  console.log(`Synthesizing original ambient master: ${track.filename}...`);
  const bufs = track.fn();
  writeWavFile(wavPath, bufs);
  execFileSync('ffmpeg', [
    '-y',
    '-loglevel', 'error',
    '-i', wavPath,
    '-codec:a', 'libmp3lame',
    '-b:a', '128k',
    '-ar', '44100',
    mp3Path,
  ]);
  fs.unlinkSync(wavPath);
  const stats = fs.statSync(mp3Path);
  console.log(`  -> ${track.filename}.mp3 (${(stats.size / 1024).toFixed(1)} KB)`);
}

console.log('All 8 ambient audio masters generated cleanly.');
