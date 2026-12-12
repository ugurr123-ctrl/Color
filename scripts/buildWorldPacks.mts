import fs from 'node:fs';
import path from 'node:path';
import jpeg from 'jpeg-js';
import { PNG } from 'pngjs';
import {
  autoMergeTinyRegionsInTemplate,
  getVectorWorkingResolution,
  pruneUnusedPaletteColors,
  runVectorPipelineFromPixels,
} from '../src/factory/vectorPipeline';
import { recomputeRegionStatsFromTemplate, validateSvgTemplate } from '../src/factory/qualityValidator';
import { FactoryComplexity, VectorFactorySettings } from '../src/factory/types';
import { SvgCanvasTemplate, ArtworkDifficulty } from '../src/types';

interface WorldBuildSpec {
  worldId: string;
  sheetPath: string;
  /** 15 object IDs in exact 5-col x 3-row reading order */
  objectIds: string[];
}

const WORLD_SPECS: WorldBuildSpec[] = [
  {
    worldId: 'enchanted-forest',
    sheetPath: 'src/assets/images/enchanted_forest_objects_1796987162430.jpg',
    objectIds: [
      // Row 1
      'ef-mushroom-house',
      'ef-fairy-cottage',
      'ef-magical-tree',
      'ef-crystal-cave',
      'ef-wooden-bridge',
      // Row 2
      'ef-waterfall',
      'ef-glowing-mushrooms',
      'ef-fairy-lanterns',
      'ef-forest-rabbit',
      'ef-deer',
      // Row 3
      'ef-owl',
      'ef-magical-flowers',
      'ef-forest-pond',
      'ef-butterfly-garden',
      'ef-treasure-chest',
    ],
  },
  {
    worldId: 'dream-city',
    sheetPath: 'src/assets/images/dream_city_objects_1796987162770.jpg',
    objectIds: [
      // Row 1
      'dc-bakery',
      'dc-bookshop',
      'dc-coffee-shop',
      'dc-clock-tower',
      'dc-flower-shop',
      // Row 2
      'dc-miniature-tram',
      'dc-fountain-plaza',
      'dc-street-lamps',
      'dc-park-trees',
      'dc-cafe-tables',
      // Row 3
      'dc-art-gallery',
      'dc-bicycle',
      'dc-street-musician',
      'dc-bridge',
      'dc-rooftop-garden',
    ],
  },
  {
    worldId: 'ocean-paradise',
    sheetPath: 'src/assets/images/ocean_paradise_objects_1796987166283.jpg',
    objectIds: [
      // Row 1
      'op-coral-reef',
      'op-sea-turtle',
      'op-tropical-fish',
      'op-lighthouse',
      'op-seashell-house',
      // Row 2
      'op-submarine',
      'op-jellyfish',
      'op-treasure-chest',
      'op-kelp-forest',
      'op-pearl-oyster',
      // Row 3
      'op-starfish',
      'op-seahorse',
      'op-dolphin',
      'op-anchor',
      'op-glowing-corals',
    ],
  },
  {
    worldId: 'winter-wonderland',
    sheetPath: 'src/assets/images/winter_wonderland_objects_1796987169379.jpg',
    objectIds: [
      // Row 1
      'ww-wooden-cabin',
      'ww-pine-trees',
      'ww-frozen-pond',
      'ww-snowman',
      'ww-sleigh',
      // Row 2
      'ww-reindeer',
      'ww-lantern-posts',
      'ww-snow-bridge',
      'ww-cocoa-stand',
      'ww-campfire',
      // Row 3
      'ww-winter-fox',
      'ww-snow-owl',
      'ww-wooden-fence',
      'ww-firewood-stack',
      'ww-decorated-tree',
    ],
  },
  {
    worldId: 'zen-garden',
    sheetPath: 'src/assets/images/zen_garden_objects_1796987168143.jpg',
    objectIds: [
      // Row 1
      'zg-tea-house',
      'zg-koi-pond',
      'zg-stone-lantern',
      'zg-bamboo-grove',
      'zg-wooden-bridge',
      // Row 2
      'zg-bonsai-tree',
      'zg-sand-garden',
      'zg-waterfall',
      'zg-lotus-flowers',
      'zg-stepping-stones',
      // Row 3
      'zg-cherry-blossom',
      'zg-bamboo-fountain',
      'zg-wind-chimes',
      'zg-stone-gate',
      'zg-moss-garden',
    ],
  },
];

interface RgbaImage {
  width: number;
  height: number;
  data: Uint8Array;
}

const SENTINEL_R = 0;
const SENTINEL_G = 255;
const SENTINEL_B = 2;

function isNearWhite(r: number, g: number, b: number, thresh = 238, maxChroma = 18): boolean {
  const minC = Math.min(r, g, b);
  const maxC = Math.max(r, g, b);
  return minC >= thresh && maxC - minC <= maxChroma;
}

/**
 * Finds optimal white-gutter split coordinates for N equal-ish bands along an axis.
 */
function findGridSplits(
  img: RgbaImage,
  axis: 'x' | 'y',
  count: number
): number[] {
  const len = axis === 'x' ? img.width : img.height;
  const cross = axis === 'x' ? img.height : img.width;
  const density = new Float64Array(len);

  for (let i = 0; i < len; i++) {
    let nonWhite = 0;
    for (let j = 0; j < cross; j += 2) {
      const x = axis === 'x' ? i : j;
      const y = axis === 'x' ? j : i;
      const p = (y * img.width + x) * 4;
      if (!isNearWhite(img.data[p], img.data[p + 1], img.data[p + 2], 242, 14)) {
        nonWhite++;
      }
    }
    density[i] = nonWhite;
  }

  const splits: number[] = [0];
  for (let k = 1; k < count; k++) {
    const nominal = Math.round((k * len) / count);
    const searchRadius = Math.round(len * 0.045);
    const lo = Math.max(1, nominal - searchRadius);
    const hi = Math.min(len - 2, nominal + searchRadius);

    // Find the widest zero/minimum-density valley nearest nominal
    let bestPos = nominal;
    let bestScore = Infinity;
    for (let pos = lo; pos <= hi; pos++) {
      // Smooth local window density
      let windowSum = 0;
      for (let d = -2; d <= 2; d++) {
        windowSum += density[Math.max(0, Math.min(len - 1, pos + d))];
      }
      const distPenalty = Math.abs(pos - nominal) * 0.05;
      const score = windowSum + distPenalty;
      if (score < bestScore) {
        bestScore = score;
        bestPos = pos;
      }
    }
    splits.push(bestPos);
  }
  splits.push(len);
  return splits;
}

/**
 * Extracts a cell, removes pure-white exterior via edge-seeded BFS flood fill,
 * applies clean anti-aliased edge feathering, and trims to tight content bounds.
 */
function extractTransparentCell(
  sheet: RgbaImage,
  x0: number,
  y0: number,
  x1: number,
  y1: number
): RgbaImage {
  const cw = x1 - x0;
  const ch = y1 - y0;
  const rgba = new Uint8Array(cw * ch * 4);

  for (let y = 0; y < ch; y++) {
    for (let x = 0; x < cw; x++) {
      const sp = ((y0 + y) * sheet.width + (x0 + x)) * 4;
      const dp = (y * cw + x) * 4;
      rgba[dp] = sheet.data[sp];
      rgba[dp + 1] = sheet.data[sp + 1];
      rgba[dp + 2] = sheet.data[sp + 2];
      rgba[dp + 3] = 255;
    }
  }

  // Edge-seeded BFS flood fill for pure/near-white background
  const bg = new Uint8Array(cw * ch);
  const queue = new Int32Array(cw * ch);
  let head = 0;
  let tail = 0;

  const trySeed = (x: number, y: number) => {
    const idx = y * cw + x;
    if (bg[idx]) return;
    const p = idx * 4;
    if (isNearWhite(rgba[p], rgba[p + 1], rgba[p + 2], 232, 22)) {
      bg[idx] = 1;
      queue[tail++] = idx;
    }
  };

  for (let x = 0; x < cw; x++) {
    trySeed(x, 0);
    trySeed(x, ch - 1);
  }
  for (let y = 0; y < ch; y++) {
    trySeed(0, y);
    trySeed(cw - 1, y);
  }

  while (head < tail) {
    const idx = queue[head++];
    const x = idx % cw;
    const y = (idx - x) / cw;
    const neighbors = [
      x > 0 ? idx - 1 : -1,
      x < cw - 1 ? idx + 1 : -1,
      y > 0 ? idx - cw : -1,
      y < ch - 1 ? idx + cw : -1,
    ];
    for (const n of neighbors) {
      if (n < 0 || bg[n]) continue;
      const p = n * 4;
      if (isNearWhite(rgba[p], rgba[p + 1], rgba[p + 2], 235, 22)) {
        bg[n] = 1;
        queue[tail++] = n;
      }
    }
  }

  // Apply transparency to bg and soft defringe to 1-2px border halo pixels
  for (let i = 0; i < cw * ch; i++) {
    if (bg[i]) {
      rgba[i * 4 + 3] = 0;
    }
  }

  // Clean 1px white JPEG halo around silhouette edges
  for (let pass = 0; pass < 2; pass++) {
    const updates: Array<[number, number]> = [];
    for (let y = 1; y < ch - 1; y++) {
      for (let x = 1; x < cw - 1; x++) {
        const idx = y * cw + x;
        const p = idx * 4;
        if (rgba[p + 3] === 0) continue;
        const touchesBg =
          rgba[(idx - 1) * 4 + 3] < 40 ||
          rgba[(idx + 1) * 4 + 3] < 40 ||
          rgba[(idx - cw) * 4 + 3] < 40 ||
          rgba[(idx + cw) * 4 + 3] < 40;
        if (!touchesBg) continue;
        const r = rgba[p];
        const g = rgba[p + 1];
        const b = rgba[p + 2];
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        const chroma = Math.max(r, g, b) - Math.min(r, g, b);
        if (lum > 224 && chroma < 24) {
          const newAlpha = Math.max(0, Math.round(((242 - lum) / 22) * 255));
          updates.push([idx, Math.min(rgba[p + 3], newAlpha)]);
        }
      }
    }
    for (const [idx, a] of updates) {
      rgba[idx * 4 + 3] = a;
    }
  }

  // Compute tight bounding box of opaque content
  let minX = cw;
  let minY = ch;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < ch; y++) {
    for (let x = 0; x < cw; x++) {
      if (rgba[(y * cw + x) * 4 + 3] >= 36) {
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) {
    return { width: cw, height: ch, data: rgba };
  }

  const pad = 2;
  minX = Math.max(0, minX - pad);
  minY = Math.max(0, minY - pad);
  maxX = Math.min(cw - 1, maxX + pad);
  maxY = Math.min(ch - 1, maxY + pad);

  const tw = maxX - minX + 1;
  const th = maxY - minY + 1;
  const trimmed = new Uint8Array(tw * th * 4);
  for (let y = 0; y < th; y++) {
    for (let x = 0; x < tw; x++) {
      const sp = ((minY + y) * cw + (minX + x)) * 4;
      const dp = (y * tw + x) * 4;
      trimmed[dp] = rgba[sp];
      trimmed[dp + 1] = rgba[sp + 1];
      trimmed[dp + 2] = rgba[sp + 2];
      trimmed[dp + 3] = rgba[sp + 3];
    }
  }

  return { width: tw, height: th, data: trimmed };
}

/**
 * High-quality premultiplied-alpha bilinear resize into a destination canvas
 * with aspect-ratio-preserving containment and uniform padding.
 */
function fitContainRgba(
  src: RgbaImage,
  dstW: number,
  dstH: number,
  paddingRatio = 0.08
): RgbaImage {
  const out = new Uint8Array(dstW * dstH * 4);
  const availW = dstW * (1 - paddingRatio * 2);
  const availH = dstH * (1 - paddingRatio * 2);
  const scale = Math.min(availW / src.width, availH / src.height);
  const drawW = src.width * scale;
  const drawH = src.height * scale;
  const offX = (dstW - drawW) * 0.5;
  const offY = (dstH - drawH) * 0.5;

  const sample = (sx: number, sy: number): [number, number, number, number] => {
    const cx = Math.max(0, Math.min(src.width - 1, sx));
    const cy = Math.max(0, Math.min(src.height - 1, sy));
    const x0 = Math.floor(cx);
    const y0 = Math.floor(cy);
    const x1 = Math.min(src.width - 1, x0 + 1);
    const y1 = Math.min(src.height - 1, y0 + 1);
    const fx = cx - x0;
    const fy = cy - y0;

    const w00 = (1 - fx) * (1 - fy);
    const w10 = fx * (1 - fy);
    const w01 = (1 - fx) * fy;
    const w11 = fx * fy;

    const p00 = (y0 * src.width + x0) * 4;
    const p10 = (y0 * src.width + x1) * 4;
    const p01 = (y1 * src.width + x0) * 4;
    const p11 = (y1 * src.width + x1) * 4;

    const a00 = src.data[p00 + 3] / 255;
    const a10 = src.data[p10 + 3] / 255;
    const a01 = src.data[p01 + 3] / 255;
    const a11 = src.data[p11 + 3] / 255;

    const a = w00 * a00 + w10 * a10 + w01 * a01 + w11 * a11;
    if (a < 1e-4) return [0, 0, 0, 0];

    const r =
      (w00 * src.data[p00] * a00 +
        w10 * src.data[p10] * a10 +
        w01 * src.data[p01] * a01 +
        w11 * src.data[p11] * a11) /
      a;
    const g =
      (w00 * src.data[p00 + 1] * a00 +
        w10 * src.data[p10 + 1] * a10 +
        w01 * src.data[p01 + 1] * a01 +
        w11 * src.data[p11 + 1] * a11) /
      a;
    const b =
      (w00 * src.data[p00 + 2] * a00 +
        w10 * src.data[p10 + 2] * a10 +
        w01 * src.data[p01 + 2] * a01 +
        w11 * src.data[p11 + 2] * a11) /
      a;

    return [r, g, b, a * 255];
  };

  // Super-sampled box filter when downscaling > 1.5x for crisp line art
  const ss = scale < 0.65 ? 2 : 1;

  for (let y = 0; y < dstH; y++) {
    for (let x = 0; x < dstW; x++) {
      let rAcc = 0;
      let gAcc = 0;
      let bAcc = 0;
      let aAcc = 0;
      let count = 0;

      for (let syi = 0; syi < ss; syi++) {
        for (let sxi = 0; sxi < ss; sxi++) {
          const px = x + (sxi + 0.5) / ss;
          const py = y + (syi + 0.5) / ss;
          const sx = (px - offX) / scale - 0.5;
          const sy = (py - offY) / scale - 0.5;
          if (sx < -0.5 || sy < -0.5 || sx > src.width - 0.5 || sy > src.height - 0.5) {
            continue;
          }
          const [r, g, b, a] = sample(sx, sy);
          const af = a / 255;
          rAcc += r * af;
          gAcc += g * af;
          bAcc += b * af;
          aAcc += af;
          count++;
        }
      }

      const dp = (y * dstW + x) * 4;
      const denom = ss * ss;
      const finalA = aAcc / denom;
      if (count > 0 && finalA > 0.01) {
        out[dp] = Math.round(Math.min(255, rAcc / aAcc));
        out[dp + 1] = Math.round(Math.min(255, gAcc / aAcc));
        out[dp + 2] = Math.round(Math.min(255, bAcc / aAcc));
        out[dp + 3] = Math.round(Math.min(255, finalA * 255));
      }
    }
  }

  return { width: dstW, height: dstH, data: out };
}

/**
 * Gently smooths interior RGB pixels (ignoring transparent background) to reduce
 * JPEG/brush micro-noise before quantization while preserving crisp ink contours.
 */
function smoothInteriorRgb(img: RgbaImage, passes: number): RgbaImage {
  let curr = new Uint8Array(img.data);
  const { width, height } = img;

  for (let pass = 0; pass < passes; pass++) {
    const next = new Uint8Array(curr);
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        const idx = (y * width + x) * 4;
        if (curr[idx + 3] < 140) continue;
        const cr = curr[idx];
        const cg = curr[idx + 1];
        const cb = curr[idx + 2];

        let rSum = cr * 2;
        let gSum = cg * 2;
        let bSum = cb * 2;
        let wSum = 2;

        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            if (dx === 0 && dy === 0) continue;
            const nIdx = ((y + dy) * width + (x + dx)) * 4;
            if (curr[nIdx + 3] < 140) continue;
            const nr = curr[nIdx];
            const ng = curr[nIdx + 1];
            const nb = curr[nIdx + 2];
            const diff = Math.abs(nr - cr) + Math.abs(ng - cg) + Math.abs(nb - cb);
            // Bilateral edge-preserving weight: preserve ink outlines!
            if (diff < 72) {
              const w = 1 - diff / 96;
              rSum += nr * w;
              gSum += ng * w;
              bSum += nb * w;
              wSum += w;
            }
          }
        }

        next[idx] = Math.round(rSum / wSum);
        next[idx + 1] = Math.round(gSum / wSum);
        next[idx + 2] = Math.round(bSum / wSum);
      }
    }
    curr = next;
  }

  return { width, height, data: curr };
}

/**
 * Prepares the working pixel buffer for runVectorPipelineFromPixels, painting exterior
 * transparent pixels with sentinel chroma green so exterior never merges with interior snow/white.
 */
function buildVectorInputBuffer(
  src: RgbaImage,
  complexity: FactoryComplexity
): { data: Uint8ClampedArray; width: number; height: number } {
  const res = getVectorWorkingResolution(complexity);
  const fitted = fitContainRgba(src, res.w, res.h, 0.085);
  const smoothed = smoothInteriorRgb(fitted, complexity === 'detailed' ? 1 : 2);
  const out = new Uint8ClampedArray(res.w * res.h * 4);

  for (let i = 0; i < res.w * res.h; i++) {
    const p = i * 4;
    if (smoothed.data[p + 3] < 128) {
      out[p] = SENTINEL_R;
      out[p + 1] = SENTINEL_G;
      out[p + 2] = SENTINEL_B;
      out[p + 3] = 255;
    } else {
      out[p] = smoothed.data[p];
      out[p + 1] = smoothed.data[p + 1];
      out[p + 2] = smoothed.data[p + 2];
      out[p + 3] = 255;
    }
  }

  return { data: out, width: res.w, height: res.h };
}

function isSentinelHex(hex: string): boolean {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return g > 205 && r < 65 && b < 65;
}

const DIFFICULTY_CONFIGS: Record<ArtworkDifficulty, VectorFactorySettings> = {
  calm: {
    colorCount: 11,
    minRegionSize: 110,
    boundarySmoothing: 64,
    complexity: 'calm',
    labelSize: 8.5,
    outlineThickness: 0.72,
  },
  medium: {
    colorCount: 16,
    minRegionSize: 64,
    boundarySmoothing: 58,
    complexity: 'medium',
    labelSize: 7.5,
    outlineThickness: 0.72,
  },
  detailed: {
    colorCount: 23,
    minRegionSize: 38,
    boundarySmoothing: 52,
    complexity: 'detailed',
    labelSize: 6.5,
    outlineThickness: 0.72,
  },
};

function generateValidatedTemplate(
  croppedObj: RgbaImage,
  worldId: string,
  objectId: string,
  difficulty: ArtworkDifficulty
): { template: SvgCanvasTemplate; score: number } {
  const baseCfg = DIFFICULTY_CONFIGS[difficulty];
  const templateId = `world:${worldId}:${objectId}:${difficulty}`;
  const pixelBuf = buildVectorInputBuffer(croppedObj, baseCfg.complexity);

  // Add +1 color for sentinel exterior chroma green
  const result = runVectorPipelineFromPixels(
    pixelBuf,
    templateId,
    { ...baseCfg, colorCount: baseCfg.colorCount + 1 },
    croppedObj.width,
    croppedObj.height
  );

  // Strip exterior sentinel regions
  const sentinelColorNums = new Set(
    result.template.palette.filter((p) => isSentinelHex(p.hex)).map((p) => p.number)
  );

  let template: SvgCanvasTemplate = {
    ...result.template,
    regions: result.template.regions.filter((r) => !sentinelColorNums.has(r.colorNumber)),
  };
  template = pruneUnusedPaletteColors(template);

  // Re-index region IDs cleanly r1..rN
  template = {
    ...template,
    regions: template.regions.map((r, idx) => ({ ...r, id: `r${idx + 1}` })),
  };

  let stats = recomputeRegionStatsFromTemplate(template);
  let report = validateSvgTemplate(template, stats, 24);

  // Auto-merge any tiny or uncolorable regions if flagged
  if (report.tinyRegionIds.length > 0 || !report.valid) {
    const problemIds = Array.from(
      new Set([
        ...report.tinyRegionIds,
        ...report.issues
          .filter((i) => i.code === 'UNCOLORABLE_AREA' && i.regionId)
          .map((i) => i.regionId!),
      ])
    );
    if (problemIds.length > 0 && template.regions.length > problemIds.length + 5) {
      const merged = autoMergeTinyRegionsInTemplate(template, stats, problemIds);
      template = pruneUnusedPaletteColors(merged.template);
      template = {
        ...template,
        regions: template.regions.map((r, idx) => ({ ...r, id: `r${idx + 1}` })),
      };
      stats = recomputeRegionStatsFromTemplate(template);
      report = validateSvgTemplate(template, stats, 20);
    }
  }

  // Final check: drop any degenerate error region if still present (safety net)
  if (!report.valid) {
    const badIds = new Set(
      report.issues
        .filter((i) => i.severity === 'error' && i.regionId)
        .map((i) => i.regionId!)
    );
    if (badIds.size > 0 && template.regions.length > badIds.size + 4) {
      template = pruneUnusedPaletteColors({
        ...template,
        regions: template.regions
          .filter((r) => !badIds.has(r.id))
          .map((r, idx) => ({ ...r, id: `r${idx + 1}` })),
      });
      stats = recomputeRegionStatsFromTemplate(template);
      report = validateSvgTemplate(template, stats, 20);
    }
  }

  if (!report.valid) {
    throw new Error(
      `Validation failed for ${templateId}: ${report.issues
        .filter((i) => i.severity === 'error')
        .map((i) => i.message)
        .join('; ')}`
    );
  }

  return { template, score: report.score };
}

function estimateMinutes(regions: number, difficulty: ArtworkDifficulty): number {
  const rate = difficulty === 'calm' ? 18 : difficulty === 'medium' ? 23 : 28;
  return Math.max(2, Math.round(regions / rate));
}

function writePng(filePath: string, img: RgbaImage): void {
  const png = new PNG({ width: img.width, height: img.height });
  png.data = Buffer.from(img.data);
  const buffer = PNG.sync.write(png, { colorType: 6 });
  fs.writeFileSync(filePath, buffer);
}

async function main() {
  const root = process.cwd();
  let totalObjects = 0;
  let totalTemplates = 0;

  for (const spec of WORLD_SPECS) {
    const sheetAbs = path.join(root, spec.sheetPath);
    if (!fs.existsSync(sheetAbs)) {
      throw new Error(`Missing sprite sheet: ${sheetAbs}`);
    }

    const rawJpg = fs.readFileSync(sheetAbs);
    const decoded = jpeg.decode(rawJpg, { useTArray: true, formatAsRGBA: true });
    const sheet: RgbaImage = {
      width: decoded.width,
      height: decoded.height,
      data: decoded.data as Uint8Array,
    };

    const colSplits = findGridSplits(sheet, 'x', 5);
    const rowSplits = findGridSplits(sheet, 'y', 3);
    console.log(
      `\n[${spec.worldId}] ${sheet.width}x${sheet.height} | cols=${colSplits.join(',')} | rows=${rowSplits.join(',')}`
    );

    const outDir = path.join(root, 'public', 'world-packs', spec.worldId);
    const thumbsDir = path.join(outDir, 'thumbs');
    fs.mkdirSync(thumbsDir, { recursive: true });

    const manifest: Record<string, unknown> = {};

    for (let idx = 0; idx < 15; idx++) {
      const row = Math.floor(idx / 5);
      const col = idx % 5;
      const objectId = spec.objectIds[idx];

      const cropped = extractTransparentCell(
        sheet,
        colSplits[col],
        rowSplits[row],
        colSplits[col + 1],
        rowSplits[row + 1]
      );

      // Export crisp 320x320 transparent PNG thumbnail
      const thumbImg = fitContainRgba(cropped, 320, 320, 0.08);
      const thumbPath = path.join(thumbsDir, `${objectId}.png`);
      writePng(thumbPath, thumbImg);

      // Generate and validate calm, medium, detailed coloring templates
      const calm = generateValidatedTemplate(cropped, spec.worldId, objectId, 'calm');
      const medium = generateValidatedTemplate(cropped, spec.worldId, objectId, 'medium');
      const detailed = generateValidatedTemplate(cropped, spec.worldId, objectId, 'detailed');

      const pack = {
        version: 1 as const,
        worldId: spec.worldId,
        objectId,
        difficulties: {
          calm: calm.template,
          medium: medium.template,
          detailed: detailed.template,
        },
      };

      const packPath = path.join(outDir, `${objectId}.json`);
      fs.writeFileSync(packPath, JSON.stringify(pack));

      manifest[objectId] = {
        objectId,
        thumbUrl: `/world-packs/${spec.worldId}/thumbs/${objectId}.png`,
        difficulties: {
          calm: {
            regions: calm.template.regions.length,
            colors: calm.template.palette.length,
            estimatedMinutes: estimateMinutes(calm.template.regions.length, 'calm'),
            score: calm.score,
          },
          medium: {
            regions: medium.template.regions.length,
            colors: medium.template.palette.length,
            estimatedMinutes: estimateMinutes(medium.template.regions.length, 'medium'),
            score: medium.score,
          },
          detailed: {
            regions: detailed.template.regions.length,
            colors: detailed.template.palette.length,
            estimatedMinutes: estimateMinutes(detailed.template.regions.length, 'detailed'),
            score: detailed.score,
          },
        },
      };

      totalObjects++;
      totalTemplates += 3;
      console.log(
        `  ✓ ${objectId.padEnd(22)} crop=${cropped.width}x${cropped.height} | ` +
          `calm=${calm.template.regions.length}r/${calm.template.palette.length}c(${calm.score}) | ` +
          `med=${medium.template.regions.length}r/${medium.template.palette.length}c(${medium.score}) | ` +
          `det=${detailed.template.regions.length}r/${detailed.template.palette.length}c(${detailed.score})`
      );
    }

    fs.writeFileSync(path.join(outDir, 'manifest.json'), JSON.stringify(manifest, null, 2));
    console.log(`[${spec.worldId}] manifest.json written (15 objects, 45 templates).`);
  }

  console.log(`\nALL DONE: ${totalObjects} objects, ${totalTemplates} validated templates generated.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
