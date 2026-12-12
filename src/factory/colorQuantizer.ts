import { PaletteColor } from '../types';

// Precomputed sRGB -> linear LUT (0..255) for blazingly fast CIELAB conversion
const SRGB_TO_LINEAR = new Float64Array(256);
for (let i = 0; i < 256; i++) {
  const c = i / 255;
  SRGB_TO_LINEAR[i] = c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function labF(t: number): number {
  return t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116;
}

/**
 * Converts sRGB (0..255) into perceptual CIELAB (L* in 0..100, a*, b* ~ -128..128) using D65 illuminant.
 */
export function rgbToLab(r: number, g: number, b: number): [number, number, number] {
  const rl = SRGB_TO_LINEAR[Math.max(0, Math.min(255, Math.round(r)))];
  const gl = SRGB_TO_LINEAR[Math.max(0, Math.min(255, Math.round(g)))];
  const bl = SRGB_TO_LINEAR[Math.max(0, Math.min(255, Math.round(b)))];

  // sRGB -> XYZ (D65)
  const x = (rl * 0.4124564 + gl * 0.3575761 + bl * 0.1804375) / 0.95047;
  const y = (rl * 0.2126729 + gl * 0.7151522 + bl * 0.0721750) / 1.0;
  const z = (rl * 0.0193339 + gl * 0.1191920 + bl * 0.9503041) / 1.08883;

  const fx = labF(x);
  const fy = labF(y);
  const fz = labF(z);

  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

/**
 * Squared perceptual Delta-E distance in CIELAB space.
 */
export function labDistSq(
  l1: number,
  a1: number,
  b1: number,
  l2: number,
  a2: number,
  b2: number
): number {
  const dl = l1 - l2;
  const da = a1 - a2;
  const db = b1 - b2;
  return dl * dl + da * da + db * db;
}

/**
 * Perceptual redmean-weighted squared RGB distance (fast approximation of CIELAB).
 */
export function perceptualDistSq(
  r1: number,
  g1: number,
  b1: number,
  r2: number,
  g2: number,
  b2: number
): number {
  const rMean = (r1 + r2) * 0.5;
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return (2 + rMean / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rMean) / 256) * db * db;
}

export function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((c) => c.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

export function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return [200, 190, 210];
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

/**
 * Generates an intuitive human-readable color name from RGB via HSL hue/saturation/lightness.
 */
export function nameFromRgb(r: number, g: number, b: number): string {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) * 0.5;
  const d = max - min;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));

  if (s < 0.11) {
    if (l > 0.9) return 'Warm Cream';
    if (l > 0.72) return 'Soft Stone';
    if (l > 0.45) return 'Misty Slate';
    if (l > 0.22) return 'Deep Charcoal';
    return 'Ink Night';
  }

  let h = 0;
  if (d > 0) {
    if (max === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) * 60;
    else if (max === gn) h = ((bn - rn) / d + 2) * 60;
    else h = ((rn - gn) / d + 4) * 60;
  }

  const tone = l > 0.76 ? 'Soft ' : l < 0.34 ? 'Deep ' : s < 0.35 ? 'Muted ' : 'Warm ';
  let hueName = 'Rose';
  if (h < 16 || h >= 345) hueName = 'Coral';
  else if (h < 36) hueName = 'Peach';
  else if (h < 56) hueName = 'Honey';
  else if (h < 78) hueName = 'Butter';
  else if (h < 152) hueName = 'Sage';
  else if (h < 192) hueName = 'Teal';
  else if (h < 232) hueName = 'Sky';
  else if (h < 268) hueName = 'Periwinkle';
  else if (h < 302) hueName = 'Lavender';
  else hueName = 'Blossom';

  return `${tone}${hueName}`;
}

export interface QuantizationResult {
  palette: PaletteColor[];
  /** Flat array of length width * height storing 1-indexed color numbers */
  colorMap: Uint8Array;
  centroidsRgb: [number, number, number][];
  centroidsLab: [number, number, number][];
}

export interface PixelBuffer {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

/**
 * Deterministic perceptual CIELAB K-Means++ color quantization.
 * Preserves both broad atmospheric tones and vivid focal accents (flames, blossoms, eyes, moonlight)
 * across 8 to 64 palette colors.
 */
export function quantizeImageColors(
  imageData: PixelBuffer,
  requestedK: number,
  maxIterations: number = 18
): QuantizationResult {
  const { data, width, height } = imageData;
  const pixelCount = width * height;
  const K = Math.max(2, Math.min(64, Math.round(requestedK)));

  // Pre-convert all pixels into flat Lab arrays for fast full-resolution mapping
  const pixL = new Float32Array(pixelCount);
  const pixA = new Float32Array(pixelCount);
  const pixB = new Float32Array(pixelCount);

  for (let i = 0; i < pixelCount; i++) {
    const p = i * 4;
    const [L, a, b] = rgbToLab(data[p], data[p + 1], data[p + 2]);
    pixL[i] = L;
    pixA[i] = a;
    pixB[i] = b;
  }

  // Deterministic stride sampling (up to 24,000 pixels for rich detail preservation)
  const stride = Math.max(1, Math.floor(pixelCount / 24000));
  const sampleIndices: number[] = [];
  for (let i = 0; i < pixelCount; i += stride) {
    if (data[i * 4 + 3] >= 32) {
      sampleIndices.push(i);
    }
  }
  if (sampleIndices.length === 0) {
    for (let i = 0; i < pixelCount; i += stride) sampleIndices.push(i);
  }

  const sampleCount = sampleIndices.length;
  const sampleL = new Float32Array(sampleCount);
  const sampleA = new Float32Array(sampleCount);
  const sampleB = new Float32Array(sampleCount);
  const sampleChromaBoost = new Float32Array(sampleCount);

  for (let s = 0; s < sampleCount; s++) {
    const idx = sampleIndices[s];
    const L = pixL[idx];
    const a = pixA[idx];
    const b = pixB[idx];
    sampleL[s] = L;
    sampleA[s] = a;
    sampleB[s] = b;
    // Slight chroma weight during seeding so vivid focal accents (roses, fire, sky) get dedicated swatches
    const chroma = Math.hypot(a, b);
    sampleChromaBoost[s] = 1 + Math.min(0.65, chroma / 90);
  }

  // Deterministic Lab K-Means++ centroid seeding: start with mean Lab color's nearest sample
  let meanL = 0;
  let meanA = 0;
  let meanB = 0;
  for (let s = 0; s < sampleCount; s++) {
    meanL += sampleL[s];
    meanA += sampleA[s];
    meanB += sampleB[s];
  }
  meanL /= sampleCount;
  meanA /= sampleCount;
  meanB /= sampleCount;

  let seed0 = 0;
  let seed0Dist = Infinity;
  for (let s = 0; s < sampleCount; s++) {
    const d = labDistSq(sampleL[s], sampleA[s], sampleB[s], meanL, meanA, meanB);
    if (d < seed0Dist) {
      seed0Dist = d;
      seed0 = s;
    }
  }

  const centroidsLab: [number, number, number][] = [
    [sampleL[seed0], sampleA[seed0], sampleB[seed0]],
  ];

  const minDists = new Float64Array(sampleCount);
  minDists.fill(Infinity);

  for (let c = 1; c < K; c++) {
    const prev = centroidsLab[c - 1];
    let bestSamplePos = 0;
    let bestScore = -1;

    for (let s = 0; s < sampleCount; s++) {
      const d = labDistSq(sampleL[s], sampleA[s], sampleB[s], prev[0], prev[1], prev[2]);
      if (d < minDists[s]) {
        minDists[s] = d;
      }
      const score = minDists[s] * sampleChromaBoost[s];
      if (score > bestScore) {
        bestScore = score;
        bestSamplePos = s;
      }
    }

    if (minDists[bestSamplePos] <= 1.2) break;
    centroidsLab.push([sampleL[bestSamplePos], sampleA[bestSamplePos], sampleB[bestSamplePos]]);
  }

  const actualK = centroidsLab.length;
  const sampleAssign = new Uint8Array(sampleCount);
  const sumL = new Float64Array(actualK);
  const sumA = new Float64Array(actualK);
  const sumB = new Float64Array(actualK);
  const counts = new Int32Array(actualK);

  // Lloyd's K-Means iterations in perceptual CIELAB space
  for (let iter = 0; iter < maxIterations; iter++) {
    sumL.fill(0);
    sumA.fill(0);
    sumB.fill(0);
    counts.fill(0);

    let changed = 0;
    for (let s = 0; s < sampleCount; s++) {
      const L = sampleL[s];
      const a = sampleA[s];
      const b = sampleB[s];

      let bestC = 0;
      let bestD = Infinity;
      for (let c = 0; c < actualK; c++) {
        const cen = centroidsLab[c];
        const d = labDistSq(L, a, b, cen[0], cen[1], cen[2]);
        if (d < bestD) {
          bestD = d;
          bestC = c;
        }
      }

      if (sampleAssign[s] !== bestC) {
        sampleAssign[s] = bestC;
        changed++;
      }
      sumL[bestC] += L;
      sumA[bestC] += a;
      sumB[bestC] += b;
      counts[bestC]++;
    }

    for (let c = 0; c < actualK; c++) {
      if (counts[c] > 0) {
        centroidsLab[c] = [sumL[c] / counts[c], sumA[c] / counts[c], sumB[c] / counts[c]];
      }
    }

    if (changed <= Math.max(1, Math.floor(sampleCount * 0.0005))) break;
  }

  // Assign every pixel to its closest Lab centroid & compute true mean sRGB per cluster
  const rawAssign = new Uint8Array(pixelCount);
  const fullSumR = new Float64Array(actualK);
  const fullSumG = new Float64Array(actualK);
  const fullSumB = new Float64Array(actualK);
  const fullCounts = new Int32Array(actualK);

  for (let i = 0; i < pixelCount; i++) {
    const L = pixL[i];
    const a = pixA[i];
    const b = pixB[i];

    let bestC = 0;
    let bestD = Infinity;
    for (let c = 0; c < actualK; c++) {
      const cen = centroidsLab[c];
      const d = labDistSq(L, a, b, cen[0], cen[1], cen[2]);
      if (d < bestD) {
        bestD = d;
        bestC = c;
      }
    }
    rawAssign[i] = bestC;
    const p = i * 4;
    fullSumR[bestC] += data[p];
    fullSumG[bestC] += data[p + 1];
    fullSumB[bestC] += data[p + 2];
    fullCounts[bestC]++;
  }

  // Sort clusters by perceptual lightness descending (lightest highlights -> richest darks)
  const clusterEntries: {
    origIdx: number;
    rgb: [number, number, number];
    lab: [number, number, number];
  }[] = [];

  for (let c = 0; c < actualK; c++) {
    if (fullCounts[c] === 0) continue;
    const r = Math.round(fullSumR[c] / fullCounts[c]);
    const g = Math.round(fullSumG[c] / fullCounts[c]);
    const b = Math.round(fullSumB[c] / fullCounts[c]);
    clusterEntries.push({
      origIdx: c,
      rgb: [r, g, b],
      lab: rgbToLab(r, g, b),
    });
  }

  clusterEntries.sort((a, b) => b.lab[0] - a.lab[0]);

  const origToSorted = new Uint8Array(actualK);
  clusterEntries.forEach((entry, sortedIdx) => {
    origToSorted[entry.origIdx] = sortedIdx + 1;
  });

  const colorMap = new Uint8Array(pixelCount);
  for (let i = 0; i < pixelCount; i++) {
    colorMap[i] = origToSorted[rawAssign[i]];
  }

  const sortedCentroidsRgb = clusterEntries.map((e) => e.rgb);
  const sortedCentroidsLab = clusterEntries.map((e) => e.lab);
  const palette: PaletteColor[] = sortedCentroidsRgb.map((rgb, idx) => ({
    number: idx + 1,
    hex: rgbToHex(rgb[0], rgb[1], rgb[2]),
    name: nameFromRgb(rgb[0], rgb[1], rgb[2]),
  }));

  return {
    palette,
    colorMap,
    centroidsRgb: sortedCentroidsRgb,
    centroidsLab: sortedCentroidsLab,
  };
}

/**
 * Fast 3x3 edge-preserving majority mode filter on a quantized colorMap.
 * Eliminates isolated 1px speckles and jagged stair-steps without blurring crisp illustration edges.
 */
export function despeckleColorMap(
  colorMap: Uint8Array,
  width: number,
  height: number,
  passes: number = 1
): Uint8Array {
  let curr = colorMap;
  const counts = new Uint8Array(66);

  for (let pass = 0; pass < passes; pass++) {
    const next = new Uint8Array(curr);
    for (let y = 1; y < height - 1; y++) {
      const row = y * width;
      for (let x = 1; x < width - 1; x++) {
        const idx = row + x;
        const center = curr[idx];

        // Quick 4-neighbor check: if at least 2 orthogonal neighbors match center, preserve crisp line/detail!
        let orthoMatch = 0;
        if (curr[idx - 1] === center) orthoMatch++;
        if (curr[idx + 1] === center) orthoMatch++;
        if (curr[idx - width] === center) orthoMatch++;
        if (curr[idx + width] === center) orthoMatch++;
        if (orthoMatch >= 2) continue;

        // Otherwise inspect 8-neighborhood for a strong majority (>= 5 of 8 neighbors)
        const n0 = curr[idx - width - 1];
        const n1 = curr[idx - width];
        const n2 = curr[idx - width + 1];
        const n3 = curr[idx - 1];
        const n4 = curr[idx + 1];
        const n5 = curr[idx + width - 1];
        const n6 = curr[idx + width];
        const n7 = curr[idx + width + 1];

        counts[n0]++;
        counts[n1]++;
        counts[n2]++;
        counts[n3]++;
        counts[n4]++;
        counts[n5]++;
        counts[n6]++;
        counts[n7]++;

        let bestColor = center;
        let bestCount = 0;
        const neighbors = [n0, n1, n2, n3, n4, n5, n6, n7];
        for (let k = 0; k < 8; k++) {
          const c = neighbors[k];
          if (counts[c] > bestCount) {
            bestCount = counts[c];
            bestColor = c;
          }
        }

        // Clear scratch histogram
        counts[n0] = 0;
        counts[n1] = 0;
        counts[n2] = 0;
        counts[n3] = 0;
        counts[n4] = 0;
        counts[n5] = 0;
        counts[n6] = 0;
        counts[n7] = 0;

        if (bestCount >= 5) {
          next[idx] = bestColor;
        }
      }
    }
    curr = next;
  }

  return curr;
}

/**
 * Painterly morphological mode filter (3x3 or 5x5) on the quantized colorMap.
 * Eliminates anti-aliased fringe ribbons and repetitive texture speckles so regions form
 * smooth, intentional, comfortably tappable shapes while preserving clean object edges.
 */
export function smoothColorMapMajority(
  colorMap: Uint8Array,
  width: number,
  height: number,
  passes: number = 1,
  radius: 1 | 2 = 1
): Uint8Array {
  let curr = colorMap;
  const counts = new Uint8Array(66);
  const windowArea = (radius * 2 + 1) * (radius * 2 + 1);
  // Require a clear local majority so clean thin strokes aren't blindly erased
  const threshold = radius === 2 ? Math.ceil(windowArea * 0.44) : 5;

  for (let pass = 0; pass < passes; pass++) {
    const next = new Uint8Array(curr);
    for (let y = radius; y < height - radius; y++) {
      for (let x = radius; x < width - radius; x++) {
        const idx = y * width + x;
        const center = curr[idx];
        let bestColor = center;
        let bestCount = 0;

        for (let dy = -radius; dy <= radius; dy++) {
          const row = (y + dy) * width;
          for (let dx = -radius; dx <= radius; dx++) {
            const c = curr[row + x + dx];
            const nc = counts[c] + 1;
            counts[c] = nc;
            if (nc > bestCount) {
              bestCount = nc;
              bestColor = c;
            }
          }
        }

        const centerCount = counts[center];

        // Clear histogram cells touched in this window
        for (let dy = -radius; dy <= radius; dy++) {
          const row = (y + dy) * width;
          for (let dx = -radius; dx <= radius; dx++) {
            counts[curr[row + x + dx]] = 0;
          }
        }

        if (bestColor !== center && bestCount >= threshold && bestCount >= centerCount + 2) {
          next[idx] = bestColor;
        }
      }
    }
    curr = next;
  }

  return curr;
}
