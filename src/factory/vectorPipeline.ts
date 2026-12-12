import { PaletteColor, SvgCanvasTemplate, SvgRegion } from '../types';
import {
  despeckleColorMap,
  hexToRgb,
  labDistSq,
  quantizeImageColors,
  smoothColorMapMajority,
} from './colorQuantizer';
import { normalizeImageToPixels } from './imageLoader';
import { isPointInsideSubpaths, sampleSvgPathSubpaths } from './qualityValidator';
import {
  FactoryComplexity,
  FactoryRegionStats,
  VectorFactoryResult,
  VectorFactorySettings,
} from './types';

const CANONICAL_W = 400;
const CANONICAL_H = 480;

const COMPLEXITY_RESOLUTION: Record<
  FactoryComplexity,
  {
    w: number;
    h: number;
    preSmooth: number;
    maxRegionsCap: number;
    despecklePasses: number;
    majorityPasses: number;
    majorityRadius: 1 | 2;
    minTapRadius: number;
    similarLabMerge: number;
  }
> = {
  calm: {
    w: 240,
    h: 288,
    preSmooth: 3,
    maxRegionsCap: 132,
    despecklePasses: 2,
    majorityPasses: 1,
    majorityRadius: 1,
    minTapRadius: 2.8,
    similarLabMerge: 9,
  },
  medium: {
    w: 280,
    h: 336,
    preSmooth: 3,
    maxRegionsCap: 240,
    despecklePasses: 2,
    majorityPasses: 1,
    majorityRadius: 1,
    minTapRadius: 2.5,
    similarLabMerge: 7.5,
  },
  detailed: {
    w: 360,
    h: 432,
    preSmooth: 2,
    maxRegionsCap: 390,
    despecklePasses: 1,
    majorityPasses: 1,
    majorityRadius: 1,
    minTapRadius: 2.4,
    similarLabMerge: 6.5,
  },
};

interface Point {
  x: number;
  y: number;
}

interface InternalRegion {
  id: number;
  colorNumber: number;
  pixels: number[];
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  alive: boolean;
}

interface CanonicalArc {
  id: number;
  closed: boolean;
  stepCount: number;
  startVert: number;
  endVert: number;
  startPt: Point;
  endPt: Point;
  forwardCmds: string;
  reverseCmds: string;
  closedForward: string;
  closedReverse: string;
}

interface SharedTopologyGraph {
  stride: number;
  arcs: CanonicalArc[];
  edgeArcId: Int32Array;
  edgeDirFromMin: Int8Array;
  isJunction: Uint8Array;
}

/**
 * Step 4: 4-connected component labeling using flat Int32Array + BFS queue.
 */
function detectConnectedRegions(
  colorMap: Uint8Array,
  width: number,
  height: number
): { regionMap: Int32Array; regions: InternalRegion[] } {
  const total = width * height;
  const regionMap = new Int32Array(total);
  regionMap.fill(-1);
  const queue = new Int32Array(total);
  const regions: InternalRegion[] = [];

  for (let start = 0; start < total; start++) {
    if (regionMap[start] !== -1) continue;
    const colorNumber = colorMap[start];
    const regId = regions.length;
    regionMap[start] = regId;

    let head = 0;
    let tail = 0;
    queue[tail++] = start;

    const pixels: number[] = [];
    let minX = width;
    let minY = height;
    let maxX = 0;
    let maxY = 0;

    while (head < tail) {
      const idx = queue[head++];
      pixels.push(idx);
      const x = idx % width;
      const y = (idx - x) / width;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;

      if (x > 0) {
        const n = idx - 1;
        if (regionMap[n] === -1 && colorMap[n] === colorNumber) {
          regionMap[n] = regId;
          queue[tail++] = n;
        }
      }
      if (x + 1 < width) {
        const n = idx + 1;
        if (regionMap[n] === -1 && colorMap[n] === colorNumber) {
          regionMap[n] = regId;
          queue[tail++] = n;
        }
      }
      if (y > 0) {
        const n = idx - width;
        if (regionMap[n] === -1 && colorMap[n] === colorNumber) {
          regionMap[n] = regId;
          queue[tail++] = n;
        }
      }
      if (y + 1 < height) {
        const n = idx + width;
        if (regionMap[n] === -1 && colorMap[n] === colorNumber) {
          regionMap[n] = regId;
          queue[tail++] = n;
        }
      }
    }

    regions.push({
      id: regId,
      colorNumber,
      pixels,
      minX,
      minY,
      maxX,
      maxY,
      alive: true,
    });
  }

  return { regionMap, regions };
}

/**
 * Step 5: Perceptual CIELAB-guided region merging.
 * Merges regions below `minWorkPixels` into their best neighboring region (favoring closest
 * CIELAB color match and longest shared border). Also protects high-contrast focal details
 * during cap reduction so eyes, flames, and flower centers survive cleanly.
 */
/**
 * Fast 2-pass Chamfer inscribed-radius estimate in working-grid pixels.
 * Used during merging to detect skinny, untappable slivers (e.g. 1-2px wide ribbons)
 * that may have moderate pixel area yet feel frustrating on a mobile touchscreen.
 */
function estimateRegionInscribedRadiusWorkPx(
  reg: InternalRegion,
  regionMap: Int32Array,
  width: number
): number {
  const bw = reg.maxX - reg.minX + 1;
  const bh = reg.maxY - reg.minY + 1;
  if (bw <= 2 || bh <= 2) return 0.7;

  const dist = new Float32Array(bw * bh);
  for (let i = 0; i < reg.pixels.length; i++) {
    const idx = reg.pixels[i];
    const gx = idx % width;
    const gy = (idx - gx) / width;
    dist[(gy - reg.minY) * bw + (gx - reg.minX)] = 1e6;
  }

  for (let ly = 0; ly < bh; ly++) {
    const row = ly * bw;
    for (let lx = 0; lx < bw; lx++) {
      const k = row + lx;
      if (dist[k] === 0) continue;
      if (lx === 0 || ly === 0 || lx === bw - 1 || ly === bh - 1) {
        dist[k] = 1;
      } else {
        let m = Math.min(dist[k - 1] + 1, dist[k - bw] + 1);
        m = Math.min(m, dist[k - bw - 1] + 1.414, dist[k - bw + 1] + 1.414);
        dist[k] = m;
      }
    }
  }

  let best = 0;
  for (let ly = bh - 1; ly >= 0; ly--) {
    const row = ly * bw;
    for (let lx = bw - 1; lx >= 0; lx--) {
      const k = row + lx;
      let v = dist[k];
      if (v === 0) continue;
      if (lx < bw - 1 && ly < bh - 1) {
        const right = dist[k + 1] + 1;
        const down = dist[k + bw] + 1;
        const dr = dist[k + bw + 1] + 1.414;
        if (right < v) v = right;
        if (down < v) v = down;
        if (dr < v) v = dr;
        if (lx > 0) {
          const dl = dist[k + bw - 1] + 1.414;
          if (dl < v) v = dl;
        }
        dist[k] = v;
      }
      if (v > best) best = v;
    }
  }

  // Verify interior border touches (handles holes cleanly)
  if (best > 1 && reg.pixels.length < bw * bh) {
    // Already zeroed outside reg.pixels, so holes are naturally 0 in `dist`!
    void regionMap;
  }
  return best;
}

/**
 * Step 5: Mobile-first perceptual CIELAB-guided region merging.
 * - Eliminates tiny fragments below `minWorkPixels`
 * - Eliminates skinny untappable slivers whose inscribed radius < `minTapRadiusWorkPx`
 * - Consolidates low-contrast redundant texture sub-regions into cleaner painterly shapes
 * - Protects vivid, high-contrast focal features (flames, roses, crescent moon, cat face,
 *   window panes) while guiding final region count into a calm, enjoyable range.
 */
function mergeTinyRegions(
  regionMap: Int32Array,
  regions: InternalRegion[],
  paletteLab: [number, number, number][],
  width: number,
  height: number,
  minWorkPixels: number,
  maxAllowedRegions: number,
  minTapRadiusWorkPx: number,
  similarLabMerge: number
): number {
  let mergedCount = 0;

  const findBestNeighbor = (
    reg: InternalRegion
  ): { targetId: number; minColorDist: number; sharedRatio: number } => {
    const borderCounts = new Map<number, number>();
    let totalBorder = 0;
    for (let i = 0; i < reg.pixels.length; i++) {
      const idx = reg.pixels[i];
      const x = idx % width;
      const y = (idx - x) / width;

      const check = (nIdx: number) => {
        const nReg = regionMap[nIdx];
        if (nReg !== reg.id && regions[nReg]?.alive) {
          borderCounts.set(nReg, (borderCounts.get(nReg) ?? 0) + 1);
          totalBorder++;
        }
      };

      if (x > 0) check(idx - 1);
      if (x + 1 < width) check(idx + 1);
      if (y > 0) check(idx - width);
      if (y + 1 < height) check(idx + width);
    }

    const srcLab = paletteLab[reg.colorNumber - 1] ?? [70, 0, 0];
    let bestTarget = -1;
    let bestScore = -Infinity;
    let bestColorDist = Infinity;
    let bestShared = 0;

    borderCounts.forEach((sharedEdges, candidateId) => {
      const cand = regions[candidateId];
      const candLab = paletteLab[cand.colorNumber - 1] ?? [70, 0, 0];
      const colorDist = Math.sqrt(
        labDistSq(srcLab[0], srcLab[1], srcLab[2], candLab[0], candLab[1], candLab[2])
      );
      const sameColorBonus = cand.colorNumber === reg.colorNumber ? 800 : 0;
      const borderFraction = sharedEdges / Math.max(1, totalBorder);
      // Strongly prefer perceptually similar neighbors with long shared borders
      const score =
        sameColorBonus +
        borderFraction * 65 +
        sharedEdges * 1.4 -
        colorDist * 3.8 +
        (cand.pixels.length >= minWorkPixels ? 12 : 0);
      if (score > bestScore) {
        bestScore = score;
        bestTarget = candidateId;
        bestColorDist = colorDist;
        bestShared = sharedEdges;
      }
    });

    return {
      targetId: bestTarget,
      minColorDist: bestColorDist,
      sharedRatio: bestShared / Math.max(1, totalBorder),
    };
  };

  const mergeInto = (source: InternalRegion, target: InternalRegion) => {
    for (let i = 0; i < source.pixels.length; i++) {
      const p = source.pixels[i];
      regionMap[p] = target.id;
      target.pixels.push(p);
    }
    if (source.minX < target.minX) target.minX = source.minX;
    if (source.minY < target.minY) target.minY = source.minY;
    if (source.maxX > target.maxX) target.maxX = source.maxX;
    if (source.maxY > target.maxY) target.maxY = source.maxY;
    source.pixels = [];
    source.alive = false;
    mergedCount++;
  };

  const mergeSameColorAdjacent = () => {
    for (let i = 0; i < regions.length; i++) {
      const reg = regions[i];
      if (!reg.alive || reg.pixels.length === 0) continue;
      const sameColorNeighbors = new Set<number>();
      for (let p = 0; p < reg.pixels.length; p++) {
        const idx = reg.pixels[p];
        const x = idx % width;
        const y = (idx - x) / width;
        const checkSame = (nIdx: number) => {
          const nRegId = regionMap[nIdx];
          if (
            nRegId !== reg.id &&
            regions[nRegId]?.alive &&
            regions[nRegId].colorNumber === reg.colorNumber
          ) {
            sameColorNeighbors.add(nRegId);
          }
        };
        if (x > 0) checkSame(idx - 1);
        if (x + 1 < width) checkSame(idx + 1);
        if (y > 0) checkSame(idx - width);
        if (y + 1 < height) checkSame(idx + width);
      }
      sameColorNeighbors.forEach((nId) => {
        const other = regions[nId];
        if (other.alive && reg.alive) {
          if (other.pixels.length <= reg.pixels.length) {
            mergeInto(other, reg);
          } else {
            mergeInto(reg, other);
          }
        }
      });
    }
  };

  // Pass 1: Merge all tiny regions strictly below minWorkPixels (smallest first)
  for (let pass = 0; pass < 4; pass++) {
    const smallRegs = regions
      .filter((r) => r.alive && r.pixels.length < minWorkPixels)
      .sort((a, b) => a.pixels.length - b.pixels.length);

    if (smallRegs.length === 0) break;
    let didMerge = false;

    for (const reg of smallRegs) {
      if (!reg.alive || reg.pixels.length >= minWorkPixels) continue;
      const { targetId } = findBestNeighbor(reg);
      if (targetId !== -1) {
        mergeInto(reg, regions[targetId]);
        didMerge = true;
      }
    }
    if (!didMerge) break;
  }
  mergeSameColorAdjacent();

  // Pass 2: Mobile tap-comfort sliver elimination (merge narrow ribbons with inscribedRadius < minTapRadiusWorkPx)
  if (minTapRadiusWorkPx > 0.8) {
    for (let pass = 0; pass < 2; pass++) {
      const candidates = regions
        .filter((r) => r.alive && r.pixels.length < minWorkPixels * 6)
        .sort((a, b) => a.pixels.length - b.pixels.length);
      let mergedSliver = false;

      for (const reg of candidates) {
        if (!reg.alive) continue;
        const rad = estimateRegionInscribedRadiusWorkPx(reg, regionMap, width);
        if (rad < minTapRadiusWorkPx) {
          const { targetId, minColorDist } = findBestNeighbor(reg);
          // Protect ultra-vivid high-contrast iconic features (e.g. crescent moon / flame tip) only if reasonably sized
          const isIconicAccent = minColorDist > 36 && rad >= minTapRadiusWorkPx * 0.72 && reg.pixels.length >= minWorkPixels * 1.1;
          if (targetId !== -1 && !isIconicAccent) {
            mergeInto(reg, regions[targetId]);
            mergedSliver = true;
          }
        }
      }
      if (!mergedSliver) break;
      mergeSameColorAdjacent();
    }
  }

  // Pass 3: Consolidate redundant low-contrast texture regions (prevents bricks/wood/rug from fracturing)
  if (similarLabMerge > 0) {
    const textureCandidates = regions
      .filter((r) => r.alive && r.pixels.length < minWorkPixels * 2.6)
      .sort((a, b) => a.pixels.length - b.pixels.length);

    for (const reg of textureCandidates) {
      if (!reg.alive) continue;
      const { targetId, minColorDist } = findBestNeighbor(reg);
      if (targetId !== -1 && minColorDist <= similarLabMerge) {
        mergeInto(reg, regions[targetId]);
      }
    }
    mergeSameColorAdjacent();
  }

  // Pass 4: If alive region count still exceeds maxAllowedRegions, merge least-salient regions first
  // (iterative re-evaluation keeps the strongest focal objects crisp & recognizable)
  let aliveCount = regions.reduce((acc, r) => acc + (r.alive ? 1 : 0), 0);
  if (aliveCount > maxAllowedRegions) {
    const scored = regions
      .filter((r) => r.alive)
      .map((reg) => {
        const { minColorDist } = findBestNeighbor(reg);
        const rad = estimateRegionInscribedRadiusWorkPx(reg, regionMap, width);
        const contrastWeight = 0.55 + Math.min(3.2, minColorDist / 14);
        const tapWeight = Math.min(2.2, Math.max(0.45, rad / Math.max(1.5, minTapRadiusWorkPx)));
        const salience = reg.pixels.length * contrastWeight * tapWeight;
        return { reg, salience };
      });
    scored.sort((a, b) => a.salience - b.salience);

    for (const item of scored) {
      if (aliveCount <= maxAllowedRegions) break;
      if (!item.reg.alive) continue;
      const { targetId } = findBestNeighbor(item.reg);
      if (targetId !== -1) {
        mergeInto(item.reg, regions[targetId]);
        aliveCount--;
      }
    }
    mergeSameColorAdjacent();
  }

  return mergedCount;
}

// --- Geometry & Symmetric Curve Helpers ---

function pointLineDist(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(p.x - a.x, p.y - a.y);
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

function removeCollinearOpen(pts: Point[]): Point[] {
  if (pts.length <= 2) return pts;
  const out: Point[] = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const prev = out[out.length - 1];
    const curr = pts[i];
    const next = pts[i + 1];
    const cross = (curr.x - prev.x) * (next.y - curr.y) - (curr.y - prev.y) * (next.x - curr.x);
    if (Math.abs(cross) > 1e-4) {
      out.push(curr);
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

function removeCollinearClosed(pts: Point[]): Point[] {
  if (pts.length < 4) return pts;
  const out: Point[] = [];
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const prev = pts[(i - 1 + n) % n];
    const curr = pts[i];
    const next = pts[(i + 1) % n];
    const cross = (curr.x - prev.x) * (next.y - curr.y) - (curr.y - prev.y) * (next.x - curr.x);
    if (Math.abs(cross) > 1e-4) {
      out.push(curr);
    }
  }
  return out.length >= 3 ? out : pts;
}

function rdpOpen(pts: Point[], epsilon: number): Point[] {
  if (pts.length <= 2 || epsilon <= 0.04) return pts;
  let maxDist = 0;
  let index = 0;
  const end = pts.length - 1;
  for (let i = 1; i < end; i++) {
    const d = pointLineDist(pts[i], pts[0], pts[end]);
    if (d > maxDist) {
      maxDist = d;
      index = i;
    }
  }
  if (maxDist > epsilon) {
    const left = rdpOpen(pts.slice(0, index + 1), epsilon);
    const right = rdpOpen(pts.slice(index), epsilon);
    return left.slice(0, -1).concat(right);
  }
  return [pts[0], pts[end]];
}

function simplifyClosedLoop(pts: Point[], epsilon: number): Point[] {
  if (pts.length <= 4 || epsilon <= 0.04) return pts;
  const half = Math.floor(pts.length / 2);
  const partA = rdpOpen(pts.slice(0, half + 1), epsilon);
  const partB = rdpOpen(pts.slice(half).concat(pts[0]), epsilon);
  const merged = partA.slice(0, -1).concat(partB.slice(0, -1));
  return merged.length >= 3 ? merged : pts;
}

/**
 * Symmetric endpoint-pinned Chaikin smoothing for open shared arcs.
 * Guaranteed exact mirror symmetry when traversed forward or backward, keeping
 * both junction endpoints strictly pinned so adjacent regions never crack or overlap.
 */
function chaikinSmoothOpenPinned(pts: Point[], iterations: number): Point[] {
  let curr = pts;
  for (let it = 0; it < iterations; it++) {
    if (curr.length < 3) break;
    const next: Point[] = [curr[0]];
    for (let i = 0; i < curr.length - 1; i++) {
      const p0 = curr[i];
      const p1 = curr[i + 1];
      next.push({ x: p0.x * 0.75 + p1.x * 0.25, y: p0.y * 0.75 + p1.y * 0.25 });
      next.push({ x: p0.x * 0.25 + p1.x * 0.75, y: p0.y * 0.25 + p1.y * 0.75 });
    }
    next.push(curr[curr.length - 1]);
    curr = next;
  }
  return curr;
}

function chaikinSmoothClosed(pts: Point[], iterations: number): Point[] {
  let curr = pts;
  for (let it = 0; it < iterations; it++) {
    if (curr.length < 3) break;
    const next: Point[] = [];
    const n = curr.length;
    for (let i = 0; i < n; i++) {
      const p0 = curr[i];
      const p1 = curr[(i + 1) % n];
      next.push({ x: p0.x * 0.75 + p1.x * 0.25, y: p0.y * 0.75 + p1.y * 0.25 });
      next.push({ x: p0.x * 0.25 + p1.x * 0.75, y: p0.y * 0.25 + p1.y * 0.75 });
    }
    curr = next;
  }
  return curr;
}

function isArcOnSingleCanvasBorder(pts: Point[]): boolean {
  const eps = 0.05;
  const allLeft = pts.every((p) => p.x <= eps);
  if (allLeft) return true;
  const allRight = pts.every((p) => p.x >= CANONICAL_W - eps);
  if (allRight) return true;
  const allTop = pts.every((p) => p.y <= eps);
  if (allTop) return true;
  const allBottom = pts.every((p) => p.y >= CANONICAL_H - eps);
  return allBottom;
}

function fmt(n: number): string {
  const rounded = Math.round(n * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

/**
 * Emits symmetric, compact SVG path commands (without leading M) for an open smoothed polyline.
 * Forward (pts[0] -> pts[last]) and reverse (pts[last] -> pts[0]) produce the EXACT
 * SAME mathematical quadratic Bezier curve with zero floating-point divergence.
 */
function buildOpenArcCommands(pts: Point[], useQuadratic: boolean): string {
  const m = pts.length - 1;
  if (m <= 0) return '';
  if (!useQuadratic || m === 1) {
    let out = `L${fmt(pts[1].x)} ${fmt(pts[1].y)}`;
    for (let i = 2; i <= m; i++) {
      out += ` ${fmt(pts[i].x)} ${fmt(pts[i].y)}`;
    }
    return out;
  }

  let out = `L${fmt((pts[0].x + pts[1].x) * 0.5)} ${fmt((pts[0].y + pts[1].y) * 0.5)}`;
  if (m >= 2) {
    out += 'Q';
    for (let i = 1; i < m; i++) {
      const mx = (pts[i].x + pts[i + 1].x) * 0.5;
      const my = (pts[i].y + pts[i + 1].y) * 0.5;
      out += `${i > 1 ? ' ' : ''}${fmt(pts[i].x)} ${fmt(pts[i].y)} ${fmt(mx)} ${fmt(my)}`;
    }
  }
  out += `L${fmt(pts[m].x)} ${fmt(pts[m].y)}`;
  return out;
}

/**
 * Emits a compact, complete closed subpath string (`M...Z`) for a closed island ring.
 */
function buildClosedRingSubpath(pts: Point[], useQuadratic: boolean): string {
  const n = pts.length;
  if (n < 3) return '';
  if (!useQuadratic || n < 4) {
    let d = `M${fmt(pts[0].x)} ${fmt(pts[0].y)}L`;
    for (let i = 1; i < n; i++) {
      d += `${i > 1 ? ' ' : ''}${fmt(pts[i].x)} ${fmt(pts[i].y)}`;
    }
    return d + 'Z';
  }

  const startX = (pts[n - 1].x + pts[0].x) * 0.5;
  const startY = (pts[n - 1].y + pts[0].y) * 0.5;
  let d = `M${fmt(startX)} ${fmt(startY)}Q`;
  for (let i = 0; i < n; i++) {
    const p = pts[i];
    const next = pts[(i + 1) % n];
    const mx = (p.x + next.x) * 0.5;
    const my = (p.y + next.y) * 0.5;
    d += `${i > 0 ? ' ' : ''}${fmt(p.x)} ${fmt(p.y)} ${fmt(mx)} ${fmt(my)}`;
  }
  return d + 'Z';
}

/**
 * Step 6: Builds the exact topological Shared-Edge Arc Graph across ALL regions simultaneously.
 * Every shared boundary curve between any two regions (and every island/hole seam) is traced,
 * simplified, and smoothed ONCE so neighboring regions fit together with ZERO overlaps and ZERO cracks.
 */
function buildSharedTopologyGraph(
  regionMap: Int32Array,
  width: number,
  height: number,
  scaleX: number,
  scaleY: number,
  smoothingPercent: number
): SharedTopologyGraph {
  const stride = width + 1;
  const numVerts = stride * (height + 1);
  const numEdges = numVerts * 2;

  // Flat adjacency list (max degree on a 2D pixel grid is 4!)
  const deg = new Uint8Array(numVerts);
  const adj = new Int32Array(numVerts * 4);
  const edgeExists = new Uint8Array(numEdges);

  const addUndirectedEdge = (u: number, v: number, edgeId: number) => {
    edgeExists[edgeId] = 1;
    adj[u * 4 + deg[u]++] = v;
    adj[v * 4 + deg[v]++] = u;
  };

  // Horizontal grid edges: (x, y) -- (x+1, y)
  for (let y = 0; y <= height; y++) {
    for (let x = 0; x < width; x++) {
      const top = y > 0 ? regionMap[(y - 1) * width + x] : -1;
      const bot = y < height ? regionMap[y * width + x] : -1;
      if (top !== bot) {
        const u = y * stride + x;
        const v = u + 1;
        addUndirectedEdge(u, v, u * 2);
      }
    }
  }

  // Vertical grid edges: (x, y) -- (x, y+1)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x <= width; x++) {
      const left = x > 0 ? regionMap[y * width + (x - 1)] : -1;
      const right = x < width ? regionMap[y * width + x] : -1;
      if (left !== right) {
        const u = y * stride + x;
        const v = u + stride;
        addUndirectedEdge(u, v, u * 2 + 1);
      }
    }
  }

  const getEdgeId = (u: number, v: number): number => {
    const lo = u < v ? u : v;
    const hi = u < v ? v : u;
    return hi - lo === 1 ? lo * 2 : lo * 2 + 1;
  };

  // Mark junction vertices: degree != 2, OR one of the 4 outer canvas corners
  const isJunction = new Uint8Array(numVerts);
  for (let v = 0; v < numVerts; v++) {
    if (deg[v] > 0 && deg[v] !== 2) {
      isJunction[v] = 1;
    }
  }
  isJunction[0] = 1;
  isJunction[width] = 1;
  isJunction[height * stride] = 1;
  isJunction[height * stride + width] = 1;

  const edgeVisited = new Uint8Array(numEdges);
  const edgeArcId = new Int32Array(numEdges);
  edgeArcId.fill(-1);
  const edgeDirFromMin = new Int8Array(numEdges);

  const epsilon = 0.32 + (smoothingPercent / 100) * 1.15;
  const chaikinPasses = smoothingPercent >= 78 ? 2 : smoothingPercent >= 30 ? 1 : 0;
  const useQuadratic = smoothingPercent >= 20;

  const vertToPoint = (v: number): Point => {
    const x = v % stride;
    const y = (v - x) / stride;
    return {
      x: x === 0 ? 0 : x === width ? CANONICAL_W : x * scaleX,
      y: y === 0 ? 0 : y === height ? CANONICAL_H : y * scaleY,
    };
  };

  const arcs: CanonicalArc[] = [];

  const registerArc = (verts: number[], closed: boolean) => {
    const arcId = arcs.length;
    const stepCount = closed ? verts.length : verts.length - 1;

    for (let i = 0; i < stepCount; i++) {
      const u = verts[i];
      const v = verts[(i + 1) % verts.length];
      const eId = getEdgeId(u, v);
      edgeArcId[eId] = arcId;
      edgeDirFromMin[eId] = u < v ? 1 : -1;
    }

    const rawPts = verts.map(vertToPoint);

    if (!closed) {
      let pts = removeCollinearOpen(rawPts);
      const onBorder = isArcOnSingleCanvasBorder(pts);
      if (onBorder) {
        pts = [pts[0], pts[pts.length - 1]];
      } else {
        pts = rdpOpen(pts, epsilon);
        if (chaikinPasses > 0 && pts.length >= 3 && pts.length <= 260) {
          pts = chaikinSmoothOpenPinned(pts, chaikinPasses);
        }
      }

      const forwardCmds = buildOpenArcCommands(pts, !onBorder && useQuadratic);
      const reversedPts = pts.slice().reverse();
      const reverseCmds = buildOpenArcCommands(reversedPts, !onBorder && useQuadratic);

      arcs.push({
        id: arcId,
        closed: false,
        stepCount,
        startVert: verts[0],
        endVert: verts[verts.length - 1],
        startPt: pts[0],
        endPt: pts[pts.length - 1],
        forwardCmds,
        reverseCmds,
        closedForward: '',
        closedReverse: '',
      });
    } else {
      let pts = removeCollinearClosed(rawPts);
      pts = simplifyClosedLoop(pts, epsilon);
      if (chaikinPasses > 0 && pts.length >= 3 && pts.length <= 260) {
        pts = chaikinSmoothClosed(pts, chaikinPasses);
      }

      const closedForward = buildClosedRingSubpath(pts, useQuadratic);
      const closedReverse = buildClosedRingSubpath(pts.slice().reverse(), useQuadratic);

      arcs.push({
        id: arcId,
        closed: true,
        stepCount,
        startVert: verts[0],
        endVert: verts[0],
        startPt: pts[0],
        endPt: pts[0],
        forwardCmds: '',
        reverseCmds: '',
        closedForward,
        closedReverse,
      });
    }
  };

  // Pass 1: Trace all open arcs starting & ending at junction vertices
  for (let v = 0; v < numVerts; v++) {
    if (!isJunction[v] || deg[v] === 0) continue;
    const d = deg[v];
    for (let k = 0; k < d; k++) {
      const next = adj[v * 4 + k];
      const firstEdge = getEdgeId(v, next);
      if (edgeVisited[firstEdge]) continue;

      edgeVisited[firstEdge] = 1;
      const verts: number[] = [v, next];
      let prev = v;
      let curr = next;

      while (!isJunction[curr]) {
        const n0 = adj[curr * 4];
        const n1 = adj[curr * 4 + 1];
        const nxt = n0 === prev ? n1 : n0;
        const eId = getEdgeId(curr, nxt);
        if (edgeVisited[eId]) break;
        edgeVisited[eId] = 1;
        verts.push(nxt);
        prev = curr;
        curr = nxt;
      }

      registerArc(verts, false);
    }
  }

  // Pass 2: Trace any remaining pure closed island rings (all vertices have degree 2)
  for (let v = 0; v < numVerts; v++) {
    if (deg[v] !== 2) continue;
    const next = adj[v * 4];
    const firstEdge = getEdgeId(v, next);
    if (!edgeExists[firstEdge] || edgeVisited[firstEdge]) continue;

    edgeVisited[firstEdge] = 1;
    const verts: number[] = [v];
    let prev = v;
    let curr = next;

    while (curr !== v) {
      verts.push(curr);
      const n0 = adj[curr * 4];
      const n1 = adj[curr * 4 + 1];
      const nxt = n0 === prev ? n1 : n0;
      const eId = getEdgeId(curr, nxt);
      if (edgeVisited[eId]) break;
      edgeVisited[eId] = 1;
      prev = curr;
      curr = nxt;
    }

    if (verts.length >= 4) {
      registerArc(verts, true);
    }
  }

  return {
    stride,
    arcs,
    edgeArcId,
    edgeDirFromMin,
    isJunction,
  };
}

/**
 * Step 7: Extracts a region's exact clockwise grid-corner loops and stitches pre-smoothed
 * canonical arcs from the SharedTopologyGraph into a clean, watertight SVG path string.
 */
function buildRegionSvgPathFromTopology(
  reg: InternalRegion,
  regionMap: Int32Array,
  width: number,
  height: number,
  scaleX: number,
  scaleY: number,
  topo: SharedTopologyGraph
): string {
  const { stride, arcs, edgeArcId, edgeDirFromMin, isJunction } = topo;
  const outgoing = new Map<number, number[]>();

  const addDirectedEdge = (x0: number, y0: number, x1: number, y1: number) => {
    const fromKey = y0 * stride + x0;
    const toKey = y1 * stride + x1;
    const list = outgoing.get(fromKey);
    if (list) list.push(toKey);
    else outgoing.set(fromKey, [toKey]);
  };

  for (let i = 0; i < reg.pixels.length; i++) {
    const idx = reg.pixels[i];
    const x = idx % width;
    const y = (idx - x) / width;

    if (y === 0 || regionMap[idx - width] !== reg.id) {
      addDirectedEdge(x, y, x + 1, y);
    }
    if (x + 1 === width || regionMap[idx + 1] !== reg.id) {
      addDirectedEdge(x + 1, y, x + 1, y + 1);
    }
    if (y + 1 === height || regionMap[idx + width] !== reg.id) {
      addDirectedEdge(x + 1, y + 1, x, y + 1);
    }
    if (x === 0 || regionMap[idx - 1] !== reg.id) {
      addDirectedEdge(x, y + 1, x, y);
    }
  }

  const getEdgeId = (u: number, v: number): number => {
    const lo = u < v ? u : v;
    const hi = u < v ? v : u;
    return hi - lo === 1 ? lo * 2 : lo * 2 + 1;
  };

  const subpaths: string[] = [];

  for (const [startKey] of outgoing) {
    while ((outgoing.get(startKey)?.length ?? 0) > 0) {
      const loopVerts: number[] = [];
      let curr = startKey;
      let prevDx = 1;
      let prevDy = 0;
      let safety = 0;

      while (safety++ < 60000) {
        loopVerts.push(curr);
        const candidates = outgoing.get(curr);
        if (!candidates || candidates.length === 0) break;

        const cx = curr % stride;
        const cy = (curr - cx) / stride;
        let chosenIdx = 0;
        if (candidates.length > 1) {
          let bestTurn = -Infinity;
          for (let j = 0; j < candidates.length; j++) {
            const nk = candidates[j];
            const nx = nk % stride;
            const ny = (nk - nx) / stride;
            const dx = nx - cx;
            const dy = ny - cy;
            const cross = prevDx * dy - prevDy * dx;
            const dot = prevDx * dx + prevDy * dy;
            // Right-most turn keeps loops simple at degree-4 saddle corners
            const turnScore = cross > 0 ? 3 : dot > 0 ? 2 : 1;
            if (turnScore > bestTurn) {
              bestTurn = turnScore;
              chosenIdx = j;
            }
          }
        }

        const nextKey = candidates.splice(chosenIdx, 1)[0];
        const nx = nextKey % stride;
        const ny = (nextKey - nx) / stride;
        prevDx = nx - cx;
        prevDy = ny - cy;
        curr = nextKey;

        if (curr === startKey) break;
      }

      const k = loopVerts.length;
      if (k < 3) continue;

      const e0 = getEdgeId(loopVerts[0], loopVerts[1]);
      const a0Id = edgeArcId[e0];
      const a0 = a0Id >= 0 ? arcs[a0Id] : undefined;

      // Case A: Pure closed island/hole ring (no junctions)
      if (a0 && a0.closed) {
        const forward =
          loopVerts[0] < loopVerts[1] ? edgeDirFromMin[e0] === 1 : edgeDirFromMin[e0] === -1;
        subpaths.push(forward ? a0.closedForward : a0.closedReverse);
        continue;
      }

      // Case B: Loop composed of 1 or more open arcs meeting at junction vertices
      let jStart = -1;
      for (let i = 0; i < k; i++) {
        if (isJunction[loopVerts[i]]) {
          jStart = i;
          break;
        }
      }

      if (jStart === -1) {
        // Defensive fallback: direct polyline
        const x0 = (loopVerts[0] % stride) * scaleX;
        const y0 = Math.floor(loopVerts[0] / stride) * scaleY;
        let d = `M ${fmt(x0)} ${fmt(y0)}`;
        for (let i = 1; i < k; i++) {
          const xi = (loopVerts[i] % stride) * scaleX;
          const yi = Math.floor(loopVerts[i] / stride) * scaleY;
          d += ` L ${fmt(xi)} ${fmt(yi)}`;
        }
        subpaths.push(d + ' Z');
        continue;
      }

      const firstVert = loopVerts[jStart];
      const firstX =
        firstVert % stride === 0
          ? 0
          : firstVert % stride === width
            ? CANONICAL_W
            : (firstVert % stride) * scaleX;
      const firstY =
        Math.floor(firstVert / stride) === 0
          ? 0
          : Math.floor(firstVert / stride) === height
            ? CANONICAL_H
            : Math.floor(firstVert / stride) * scaleY;

      let d = `M${fmt(firstX)} ${fmt(firstY)}`;
      let consumed = 0;

      while (consumed < k) {
        const u = loopVerts[(jStart + consumed) % k];
        const v = loopVerts[(jStart + consumed + 1) % k];
        const eId = getEdgeId(u, v);
        const arcId = edgeArcId[eId];
        const arc = arcId >= 0 ? arcs[arcId] : undefined;

        if (arc && !arc.closed && consumed + arc.stepCount <= k) {
          const forward = u < v ? edgeDirFromMin[eId] === 1 : edgeDirFromMin[eId] === -1;
          const expectedEnd = forward ? arc.endVert : arc.startVert;
          const actualEnd = loopVerts[(jStart + consumed + arc.stepCount) % k];
          if (actualEnd === expectedEnd) {
            d += forward ? arc.forwardCmds : arc.reverseCmds;
            consumed += arc.stepCount;
            continue;
          }
        }

        // Single-step defensive fallback
        const vx = (v % stride) * scaleX;
        const vy = Math.floor(v / stride) * scaleY;
        d += `L${fmt(vx)} ${fmt(vy)}`;
        consumed++;
      }

      d += 'Z';
      subpaths.push(d);
    }
  }

  return subpaths.join(' ');
}

/**
 * Step 10: Exact 2-pass Chamfer Distance Transform + post-smoothing polygon containment verification
 * so every single number label sits strictly inside its final smoothed SVG region — even inside
 * narrow crescent petals, fire tongues, cat ears, or ringed shapes.
 */
function findVerifiedInteriorLabel(
  reg: InternalRegion,
  regionMap: Int32Array,
  width: number,
  scaleX: number,
  scaleY: number,
  svgPath: string
): { labelX: number; labelY: number; inscribedRadius: number } {
  const bw = reg.maxX - reg.minX + 1;
  const bh = reg.maxY - reg.minY + 1;
  const dist = new Float32Array(bw * bh);
  const INF = 1e6;

  for (let ly = 0; ly < bh; ly++) {
    const gy = reg.minY + ly;
    const rowOff = gy * width;
    const lOff = ly * bw;
    for (let lx = 0; lx < bw; lx++) {
      const gx = reg.minX + lx;
      if (regionMap[rowOff + gx] === reg.id) {
        if (lx === 0 || ly === 0 || lx === bw - 1 || ly === bh - 1) {
          dist[lOff + lx] = 1;
        } else {
          dist[lOff + lx] = INF;
        }
      } else {
        dist[lOff + lx] = 0;
      }
    }
  }

  for (let ly = 0; ly < bh; ly++) {
    for (let lx = 0; lx < bw; lx++) {
      const i = ly * bw + lx;
      let v = dist[i];
      if (v === 0) continue;
      if (lx > 0) v = Math.min(v, dist[i - 1] + 1);
      if (ly > 0) v = Math.min(v, dist[i - bw] + 1);
      if (lx > 0 && ly > 0) v = Math.min(v, dist[i - bw - 1] + 1.414);
      if (lx + 1 < bw && ly > 0) v = Math.min(v, dist[i - bw + 1] + 1.414);
      dist[i] = v;
    }
  }

  let bestVal = -1;
  let bestLx = Math.floor(bw / 2);
  let bestLy = Math.floor(bh / 2);

  for (let ly = bh - 1; ly >= 0; ly--) {
    for (let lx = bw - 1; lx >= 0; lx--) {
      const i = ly * bw + lx;
      let v = dist[i];
      if (v === 0) continue;
      if (lx + 1 < bw) v = Math.min(v, dist[i + 1] + 1);
      if (ly + 1 < bh) v = Math.min(v, dist[i + bw] + 1);
      if (lx + 1 < bw && ly + 1 < bh) v = Math.min(v, dist[i + bw + 1] + 1.414);
      if (lx > 0 && ly + 1 < bh) v = Math.min(v, dist[i + bw - 1] + 1.414);
      dist[i] = v;

      if (v > bestVal) {
        bestVal = v;
        bestLx = lx;
        bestLy = ly;
      }
    }
  }

  let labelX = +((reg.minX + bestLx + 0.5) * scaleX).toFixed(1);
  let labelY = +((reg.minY + bestLy + 0.5) * scaleY).toFixed(1);
  const inscribedRadius = Math.max(0.8, bestVal) * Math.min(scaleX, scaleY);

  // Verify against the actual smoothed SVG subpaths so smoothing never leaves a label outside
  const subpaths = sampleSvgPathSubpaths(svgPath);
  if (subpaths.length > 0 && !isPointInsideSubpaths(labelX, labelY, subpaths)) {
    // Search top-scoring interior pixels sorted by distance transform depth
    const candidates: { lx: number; ly: number; d: number }[] = [];
    const strideStep = reg.pixels.length > 400 ? 2 : 1;
    for (let i = 0; i < reg.pixels.length; i += strideStep) {
      const idx = reg.pixels[i];
      const gx = idx % width;
      const gy = (idx - gx) / width;
      const lx = gx - reg.minX;
      const ly = gy - reg.minY;
      const d = dist[ly * bw + lx];
      if (d > 0) candidates.push({ lx, ly, d });
    }
    candidates.sort((a, b) => b.d - a.d);
    const limit = Math.min(candidates.length, 60);
    for (let c = 0; c < limit; c++) {
      const cx = +((reg.minX + candidates[c].lx + 0.5) * scaleX).toFixed(1);
      const cy = +((reg.minY + candidates[c].ly + 0.5) * scaleY).toFixed(1);
      if (isPointInsideSubpaths(cx, cy, subpaths)) {
        labelX = cx;
        labelY = cy;
        break;
      }
    }
  }

  return { labelX, labelY, inscribedRadius };
}

/**
 * Generates a crisp quantized preview PNG data URL from the post-merge region map.
 */
function renderQuantizedPreviewDataUrl(
  regionMap: Int32Array,
  regions: InternalRegion[],
  paletteHexByNumber: Record<number, string>,
  width: number,
  height: number
): string {
  if (typeof document === 'undefined') return '';
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  const imgData = ctx.createImageData(width, height);
  const rgbCache: Record<number, [number, number, number]> = {};

  for (const [numStr, hex] of Object.entries(paletteHexByNumber)) {
    rgbCache[Number(numStr)] = hexToRgb(hex);
  }

  for (let i = 0; i < width * height; i++) {
    const reg = regions[regionMap[i]];
    const rgb = reg ? rgbCache[reg.colorNumber] ?? [240, 236, 228] : [240, 236, 228];
    const p = i * 4;
    imgData.data[p] = rgb[0];
    imgData.data[p + 1] = rgb[1];
    imgData.data[p + 2] = rgb[2];
    imgData.data[p + 3] = 255;
  }

  ctx.putImageData(imgData, 0, 0);
  return canvas.toDataURL('image/png');
}

export function getVectorWorkingResolution(complexity: FactoryComplexity): {
  w: number;
  h: number;
  preSmooth: number;
  maxRegionsCap: number;
  despecklePasses: number;
  majorityPasses: number;
  majorityRadius: 1 | 2;
  minTapRadius: number;
  similarLabMerge: number;
} {
  return COMPLEXITY_RESOLUTION[complexity] ?? COMPLEXITY_RESOLUTION.medium;
}

/**
 * Pure-pixel core of the upgraded 13-step Vector Paint-by-Number pipeline.
 * Runs identically in the browser (via runVectorArtworkPipeline) and in Node/CLI batch tooling.
 * Prioritizes comfortable, painterly, non-overlapping regions with clean mobile tap sizing.
 */
export function runVectorPipelineFromPixels(
  normalizedData: { data: Uint8ClampedArray; width: number; height: number },
  templateId: string,
  settings: VectorFactorySettings,
  sourceWidth = CANONICAL_W,
  sourceHeight = CANONICAL_H
): VectorFactoryResult {
  const t0 = performance.now();
  const workW = normalizedData.width;
  const workH = normalizedData.height;
  const scaleX = CANONICAL_W / workW;
  const scaleY = CANONICAL_H / workH;
  const resPreset = getVectorWorkingResolution(settings.complexity);

  // Step 3: Perceptual CIELAB K-Means++ Color Quantization (8-64 colors)
  const { palette: rawPalette, colorMap: rawColorMap, centroidsLab } = quantizeImageColors(
    normalizedData,
    settings.colorCount
  );

  // Clean texture speckles & anti-aliased fringe ribbons into calm painterly shapes
  const isUltraDenseOverride = settings.complexity === 'detailed' && settings.minRegionSize <= 24;
  let colorMap =
    resPreset.despecklePasses > 0
      ? despeckleColorMap(rawColorMap, workW, workH, resPreset.despecklePasses)
      : rawColorMap;
  if (!isUltraDenseOverride && resPreset.majorityPasses > 0) {
    colorMap = smoothColorMapMajority(
      colorMap,
      workW,
      workH,
      resPreset.majorityPasses,
      resPreset.majorityRadius
    );
  }

  // Step 4: Detect 4-connected color regions
  const { regionMap, regions } = detectConnectedRegions(colorMap, workW, workH);

  // Step 5: Mobile-first CIELAB-guided region & sliver merging
  const pixelAreaFactor = scaleX * scaleY;
  const minWorkPixels = Math.max(3, Math.round(settings.minRegionSize / pixelAreaFactor));
  const maxRegionsCap = isUltraDenseOverride ? 1650 : resPreset.maxRegionsCap;
  const minTapRadiusWorkPx = isUltraDenseOverride
    ? 0
    : resPreset.minTapRadius / Math.min(scaleX, scaleY);
  const similarLabMerge = isUltraDenseOverride ? 0 : resPreset.similarLabMerge;

  const mergedTinyCount = mergeTinyRegions(
    regionMap,
    regions,
    centroidsLab,
    workW,
    workH,
    minWorkPixels,
    maxRegionsCap,
    minTapRadiusWorkPx,
    similarLabMerge
  );

  // Filter surviving regions & compact palette to only used colors (renumbering 1..M)
  const surviving = regions.filter((r) => r.alive && r.pixels.length > 0);
  const usedOldColors = Array.from(new Set(surviving.map((r) => r.colorNumber))).sort(
    (a, b) => a - b
  );

  const oldToNewColor = new Map<number, number>();
  const finalPalette: PaletteColor[] = [];
  usedOldColors.forEach((oldNum, i) => {
    const newNum = i + 1;
    oldToNewColor.set(oldNum, newNum);
    const orig = rawPalette.find((p) => p.number === oldNum);
    if (orig) {
      finalPalette.push({
        number: newNum,
        hex: orig.hex,
        name: orig.name,
      });
    }
  });

  // Sort regions largest-first for clean paint stacking
  surviving.sort((a, b) => b.pixels.length - a.pixels.length);

  // Step 6: Build exact topological shared-edge arc graph (ZERO overlapping boundaries, ZERO gaps)
  const topology = buildSharedTopologyGraph(
    regionMap,
    workW,
    workH,
    scaleX,
    scaleY,
    settings.boundarySmoothing
  );

  // Steps 7-10: Assemble watertight SVG paths, assign IDs, palette numbers & verified interior labels
  const svgRegions: SvgRegion[] = [];
  const regionStats: Record<string, FactoryRegionStats> = {};

  for (let i = 0; i < surviving.length; i++) {
    const reg = surviving[i];
    const path = buildRegionSvgPathFromTopology(
      reg,
      regionMap,
      workW,
      workH,
      scaleX,
      scaleY,
      topology
    );
    if (!path) continue;

    const { labelX, labelY, inscribedRadius } = findVerifiedInteriorLabel(
      reg,
      regionMap,
      workW,
      scaleX,
      scaleY,
      path
    );

    const regId = `r${i + 1}`;
    const mappedColorNum = oldToNewColor.get(reg.colorNumber) ?? 1;
    const digitFactor = mappedColorNum >= 10 ? 0.78 : 0.98;
    const adaptedLabelSize = +Math.max(
      3.8,
      Math.min(settings.labelSize, inscribedRadius * digitFactor)
    ).toFixed(1);

    svgRegions.push({
      id: regId,
      colorNumber: mappedColorNum,
      path,
      labelX,
      labelY,
      labelSize: adaptedLabelSize,
    });

    regionStats[regId] = {
      regionId: regId,
      areaPx: Math.round(reg.pixels.length * pixelAreaFactor),
      inscribedRadius: +inscribedRadius.toFixed(1),
      bbox: {
        minX: +(reg.minX * scaleX).toFixed(1),
        minY: +(reg.minY * scaleY).toFixed(1),
        maxX: +((reg.maxX + 1) * scaleX).toFixed(1),
        maxY: +((reg.maxY + 1) * scaleY).toFixed(1),
      },
    };
  }

  const rawHexMap: Record<number, string> = {};
  rawPalette.forEach((p) => {
    rawHexMap[p.number] = p.hex;
  });

  const quantizedDataUrl = renderQuantizedPreviewDataUrl(
    regionMap,
    regions,
    rawHexMap,
    workW,
    workH
  );

  const template: SvgCanvasTemplate = {
    id: templateId,
    viewBox: `0 0 ${CANONICAL_W} ${CANONICAL_H}`,
    backgroundFill: '#FFFDF9',
    outlineWidth: settings.outlineThickness,
    palette: finalPalette,
    regions: svgRegions,
  };

  return {
    template,
    regionStats,
    sourceWidth,
    sourceHeight,
    workingWidth: workW,
    workingHeight: workH,
    quantizedDataUrl,
    processingMs: Math.round(performance.now() - t0),
    mergedTinyCount,
  };
}

/**
 * Full 13-step real Vector Paint-by-Number image processing pipeline.
 */
export function runVectorArtworkPipeline(
  sourceImage: HTMLImageElement,
  templateId: string,
  settings: VectorFactorySettings
): VectorFactoryResult {
  const res = getVectorWorkingResolution(settings.complexity);
  const normalizedData = normalizeImageToPixels(
    sourceImage,
    res.w,
    res.h,
    'cover',
    res.preSmooth
  );
  return runVectorPipelineFromPixels(
    normalizedData,
    templateId,
    settings,
    sourceImage.naturalWidth || sourceImage.width || CANONICAL_W,
    sourceImage.naturalHeight || sourceImage.height || CANONICAL_H
  );
}

/**
 * Interactive editor helper: merges sourceRegionId into targetRegionId, combining
 * SVG subpaths cleanly and keeping the larger region's valid interior label.
 */
export function mergeSvgTemplateRegions(
  template: SvgCanvasTemplate,
  regionStats: Record<string, FactoryRegionStats>,
  sourceRegionId: string,
  targetRegionId: string
): { template: SvgCanvasTemplate; regionStats: Record<string, FactoryRegionStats> } {
  if (sourceRegionId === targetRegionId) {
    return { template, regionStats };
  }
  const source = template.regions.find((r) => r.id === sourceRegionId);
  const target = template.regions.find((r) => r.id === targetRegionId);
  if (!source || !target) {
    return { template, regionStats };
  }

  const srcStat = regionStats[sourceRegionId];
  const tgtStat = regionStats[targetRegionId];
  const useSourceLabel = (srcStat?.inscribedRadius ?? 0) > (tgtStat?.inscribedRadius ?? 0);

  const mergedRegion: SvgRegion = {
    ...target,
    path: `${target.path} ${source.path}`,
    labelX: useSourceLabel ? source.labelX : target.labelX,
    labelY: useSourceLabel ? source.labelY : target.labelY,
    labelSize: Math.max(target.labelSize ?? 8, source.labelSize ?? 8),
  };

  const nextRegions = template.regions
    .filter((r) => r.id !== sourceRegionId)
    .map((r) => (r.id === targetRegionId ? mergedRegion : r));

  const nextStats = { ...regionStats };
  delete nextStats[sourceRegionId];
  if (srcStat && tgtStat) {
    nextStats[targetRegionId] = {
      regionId: targetRegionId,
      areaPx: srcStat.areaPx + tgtStat.areaPx,
      inscribedRadius: Math.max(srcStat.inscribedRadius, tgtStat.inscribedRadius),
      bbox: {
        minX: Math.min(srcStat.bbox.minX, tgtStat.bbox.minX),
        minY: Math.min(srcStat.bbox.minY, tgtStat.bbox.minY),
        maxX: Math.max(srcStat.bbox.maxX, tgtStat.bbox.maxX),
        maxY: Math.max(srcStat.bbox.maxY, tgtStat.bbox.maxY),
      },
    };
  }

  return {
    template: {
      ...template,
      regions: nextRegions,
    },
    regionStats: nextStats,
  };
}

/**
 * Auto-fix helper: merges all tiny regions flagged by the validator into their nearest
 * overlapping/adjacent region by bounding box distance + same/similar color.
 */
export function autoMergeTinyRegionsInTemplate(
  template: SvgCanvasTemplate,
  regionStats: Record<string, FactoryRegionStats>,
  tinyRegionIds: string[]
): { template: SvgCanvasTemplate; regionStats: Record<string, FactoryRegionStats>; merged: number } {
  let currTemplate = template;
  let currStats = { ...regionStats };
  let merged = 0;

  for (const tinyId of tinyRegionIds) {
    const tiny = currTemplate.regions.find((r) => r.id === tinyId);
    if (!tiny || currTemplate.regions.length <= 1) continue;

    let bestTargetId = '';
    let bestScore = Infinity;
    for (const cand of currTemplate.regions) {
      if (cand.id === tinyId) continue;
      const dist = Math.hypot(cand.labelX - tiny.labelX, cand.labelY - tiny.labelY);
      const colorPenalty = cand.colorNumber === tiny.colorNumber ? 0 : 14;
      const score = dist + colorPenalty;
      if (score < bestScore) {
        bestScore = score;
        bestTargetId = cand.id;
      }
    }

    if (bestTargetId) {
      const res = mergeSvgTemplateRegions(currTemplate, currStats, tinyId, bestTargetId);
      currTemplate = res.template;
      currStats = res.regionStats;
      merged++;
    }
  }

  return { template: currTemplate, regionStats: currStats, merged };
}

/**
 * Prunes any unused palette entries and cleanly renumbers palette + region colorNumbers 1..N.
 */
export function pruneUnusedPaletteColors(template: SvgCanvasTemplate): SvgCanvasTemplate {
  const used = new Set(template.regions.map((r) => r.colorNumber));
  const kept = template.palette.filter((p) => used.has(p.number));
  if (kept.length === template.palette.length && kept.every((p, idx) => p.number === idx + 1)) {
    return template;
  }

  const remap = new Map<number, number>();
  const nextPalette: PaletteColor[] = kept.map((p, idx) => {
    remap.set(p.number, idx + 1);
    return { ...p, number: idx + 1 };
  });

  const nextRegions = template.regions.map((r) => ({
    ...r,
    colorNumber: remap.get(r.colorNumber) ?? 1,
  }));

  return {
    ...template,
    palette: nextPalette,
    regions: nextRegions,
  };
}

/**
 * Step 11 & 13: Builds a clean standalone numbered paint-by-number SVG document
 * compatible with external editors, printing, and Colorlune's SVG format.
 */
export function buildStandaloneNumberedSvg(
  template: SvgCanvasTemplate,
  filledPreview: boolean = false
): string {
  const outlineW = template.outlineWidth ?? 0.65;
  const hexByNum = new Map(template.palette.map((p) => [p.number, p.hex]));

  const regionPaths = template.regions
    .map((r) => {
      const fill = filledPreview ? hexByNum.get(r.colorNumber) ?? '#FFFDF9' : '#FFFDF9';
      const strokeAttr = filledPreview
        ? `stroke="${fill}" stroke-width="0.35"`
        : `stroke="#46413C" stroke-width="${outlineW}"`;
      return `    <path id="${r.id}" data-color-number="${r.colorNumber}" d="${r.path}" fill="${fill}" fill-rule="evenodd" ${strokeAttr} stroke-linejoin="round" />`;
    })
    .join('\n');

  const labelNodes = filledPreview
    ? ''
    : template.regions
        .map(
          (r) =>
            `    <text x="${r.labelX}" y="${r.labelY}" font-family="Plus Jakarta Sans, sans-serif" font-size="${r.labelSize ?? 6}" font-weight="600" fill="#5D6460" text-anchor="middle" dominant-baseline="central">${r.colorNumber}</text>`
        )
        .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="${template.viewBox}" width="400" height="480">
  <rect width="400" height="480" fill="${template.backgroundFill}" />
  <g id="regions">
${regionPaths}
  </g>
${
  filledPreview
    ? ''
    : `  <g id="labels">
${labelNodes}
  </g>
`
}</svg>`;
}
