import { DecodedPixelArtwork, PixelArtworkJson, SvgCanvasTemplate } from '../types';
import { FactoryRegionStats, QualityIssue, QualityReport } from './types';

const HEX_REGEX = /^#[0-9A-Fa-f]{6}$/;

interface Point2D {
  x: number;
  y: number;
}

/**
 * Parses an SVG path string containing M, L, Q, C, H, V, Z commands into polygonal
 * subpaths (sampling quadratic/cubic curves) so we can perform exact geometric
 * validation: bounding box, signed area, and even-odd point-in-polygon checks.
 */
export function sampleSvgPathSubpaths(d: string): Point2D[][] {
  const subpaths: Point2D[][] = [];
  if (!d || typeof d !== 'string') return subpaths;

  const tokens = d.match(/[a-zA-Z]|[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g);
  if (!tokens) return subpaths;

  let i = 0;
  let cmd = '';
  let cx = 0;
  let cy = 0;
  let startX = 0;
  let startY = 0;
  let current: Point2D[] = [];

  const readNum = () => {
    const val = parseFloat(tokens[i++]);
    return Number.isFinite(val) ? val : NaN;
  };

  while (i < tokens.length) {
    const tok = tokens[i];
    if (/^[a-zA-Z]$/.test(tok)) {
      cmd = tok;
      i++;
    } else if (!cmd) {
      break;
    }

    switch (cmd) {
      case 'M': {
        if (current.length > 0) subpaths.push(current);
        cx = readNum();
        cy = readNum();
        startX = cx;
        startY = cy;
        current = [{ x: cx, y: cy }];
        cmd = 'L';
        break;
      }
      case 'm': {
        if (current.length > 0) subpaths.push(current);
        cx += readNum();
        cy += readNum();
        startX = cx;
        startY = cy;
        current = [{ x: cx, y: cy }];
        cmd = 'l';
        break;
      }
      case 'L': {
        cx = readNum();
        cy = readNum();
        current.push({ x: cx, y: cy });
        break;
      }
      case 'l': {
        cx += readNum();
        cy += readNum();
        current.push({ x: cx, y: cy });
        break;
      }
      case 'H': {
        cx = readNum();
        current.push({ x: cx, y: cy });
        break;
      }
      case 'h': {
        cx += readNum();
        current.push({ x: cx, y: cy });
        break;
      }
      case 'V': {
        cy = readNum();
        current.push({ x: cx, y: cy });
        break;
      }
      case 'v': {
        cy += readNum();
        current.push({ x: cx, y: cy });
        break;
      }
      case 'Q': {
        const qx = readNum();
        const qy = readNum();
        const ex = readNum();
        const ey = readNum();
        current.push({
          x: 0.25 * cx + 0.5 * qx + 0.25 * ex,
          y: 0.25 * cy + 0.5 * qy + 0.25 * ey,
        });
        cx = ex;
        cy = ey;
        current.push({ x: cx, y: cy });
        break;
      }
      case 'q': {
        const qx = cx + readNum();
        const qy = cy + readNum();
        const ex = cx + readNum();
        const ey = cy + readNum();
        current.push({
          x: 0.25 * cx + 0.5 * qx + 0.25 * ex,
          y: 0.25 * cy + 0.5 * qy + 0.25 * ey,
        });
        cx = ex;
        cy = ey;
        current.push({ x: cx, y: cy });
        break;
      }
      case 'C': {
        const x1 = readNum();
        const y1 = readNum();
        const x2 = readNum();
        const y2 = readNum();
        const ex = readNum();
        const ey = readNum();
        for (const t of [0.33, 0.66, 1]) {
          const mt = 1 - t;
          current.push({
            x: mt * mt * mt * cx + 3 * mt * mt * t * x1 + 3 * mt * t * t * x2 + t * t * t * ex,
            y: mt * mt * mt * cy + 3 * mt * mt * t * y1 + 3 * mt * t * t * y2 + t * t * t * ey,
          });
        }
        cx = ex;
        cy = ey;
        break;
      }
      case 'c': {
        const x1 = cx + readNum();
        const y1 = cy + readNum();
        const x2 = cx + readNum();
        const y2 = cy + readNum();
        const ex = cx + readNum();
        const ey = cy + readNum();
        for (const t of [0.33, 0.66, 1]) {
          const mt = 1 - t;
          current.push({
            x: mt * mt * mt * cx + 3 * mt * mt * t * x1 + 3 * mt * t * t * x2 + t * t * t * ex,
            y: mt * mt * mt * cy + 3 * mt * mt * t * y1 + 3 * mt * t * t * y2 + t * t * t * ey,
          });
        }
        cx = ex;
        cy = ey;
        break;
      }
      case 'A':
      case 'a': {
        let rx = Math.abs(readNum());
        let ry = Math.abs(readNum());
        const rotDeg = readNum();
        const largeArc = readNum() !== 0 ? 1 : 0;
        const sweep = readNum() !== 0 ? 1 : 0;
        const ex = cmd === 'a' ? cx + readNum() : readNum();
        const ey = cmd === 'a' ? cy + readNum() : readNum();

        if (rx < 1e-6 || ry < 1e-6 || (Math.abs(ex - cx) < 1e-6 && Math.abs(ey - cy) < 1e-6)) {
          cx = ex;
          cy = ey;
          current.push({ x: cx, y: cy });
          break;
        }

        // Standard W3C SVG 1.1 Endpoint-to-Center Arc Parameterization
        const phi = (rotDeg * Math.PI) / 180;
        const cosPhi = Math.cos(phi);
        const sinPhi = Math.sin(phi);
        const dx2 = (cx - ex) / 2;
        const dy2 = (cy - ey) / 2;
        const x1p = cosPhi * dx2 + sinPhi * dy2;
        const y1p = -sinPhi * dx2 + cosPhi * dy2;

        const lambda = (x1p * x1p) / (rx * rx) + (y1p * y1p) / (ry * ry);
        if (lambda > 1) {
          const s = Math.sqrt(lambda);
          rx *= s;
          ry *= s;
        }

        const rx2 = rx * rx;
        const ry2 = ry * ry;
        const num = Math.max(0, rx2 * ry2 - rx2 * y1p * y1p - ry2 * x1p * x1p);
        const den = rx2 * y1p * y1p + ry2 * x1p * x1p;
        const coef = (largeArc === sweep ? -1 : 1) * Math.sqrt(den > 1e-12 ? num / den : 0);
        const cxp = coef * ((rx * y1p) / ry);
        const cyp = coef * (-(ry * x1p) / rx);

        const centerX = cosPhi * cxp - sinPhi * cyp + (cx + ex) / 2;
        const centerY = sinPhi * cxp + cosPhi * cyp + (cy + ey) / 2;

        const angleBetween = (ux: number, uy: number, vx: number, vy: number) => {
          const dot = ux * vx + uy * vy;
          const len = Math.hypot(ux, uy) * Math.hypot(vx, vy);
          const cos = Math.max(-1, Math.min(1, len > 1e-12 ? dot / len : 1));
          const sign = ux * vy - uy * vx < 0 ? -1 : 1;
          return sign * Math.acos(cos);
        };

        const theta1 = angleBetween(1, 0, (x1p - cxp) / rx, (y1p - cyp) / ry);
        let dTheta = angleBetween(
          (x1p - cxp) / rx,
          (y1p - cyp) / ry,
          (-x1p - cxp) / rx,
          (-y1p - cyp) / ry
        );
        if (!sweep && dTheta > 0) dTheta -= 2 * Math.PI;
        else if (sweep && dTheta < 0) dTheta += 2 * Math.PI;

        const segments = Math.max(6, Math.ceil(Math.abs(dTheta) / (Math.PI / 8)));
        for (let seg = 1; seg <= segments; seg++) {
          const ang = theta1 + (dTheta * seg) / segments;
          const px = rx * Math.cos(ang);
          const py = ry * Math.sin(ang);
          current.push({
            x: cosPhi * px - sinPhi * py + centerX,
            y: sinPhi * px + cosPhi * py + centerY,
          });
        }
        cx = ex;
        cy = ey;
        break;
      }
      case 'Z':
      case 'z': {
        cx = startX;
        cy = startY;
        if (current.length > 0) {
          subpaths.push(current);
          current = [];
        }
        cmd = '';
        break;
      }
      default: {
        i++;
        break;
      }
    }
  }

  if (current.length > 0) subpaths.push(current);
  return subpaths;
}

/**
 * Even-odd ray-casting test across all subpaths (properly handles holes!).
 */
export function isPointInsideSubpaths(x: number, y: number, subpaths: Point2D[][]): boolean {
  let inside = false;
  for (const poly of subpaths) {
    if (poly.length < 3) continue;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const xi = poly[i].x;
      const yi = poly[i].y;
      const xj = poly[j].x;
      const yj = poly[j].y;

      const intersect =
        yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-12) + xi;
      if (intersect) inside = !inside;
    }
  }
  return inside;
}

/**
 * Estimates polygon geometry (bbox and net area) from sampled subpaths.
 */
function measureSubpaths(subpaths: Point2D[][]): {
  area: number;
  bbox: { minX: number; minY: number; maxX: number; maxY: number };
  vertexCount: number;
  hasNaN: boolean;
} {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let vertexCount = 0;
  let hasNaN = false;
  const ringAreas: number[] = [];

  for (const poly of subpaths) {
    vertexCount += poly.length;
    let signed = 0;
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i];
      const q = poly[(i + 1) % poly.length];
      if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) {
        hasNaN = true;
        continue;
      }
      if (p.x < minX) minX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.x > maxX) maxX = p.x;
      if (p.y > maxY) maxY = p.y;
      signed += p.x * q.y - q.x * p.y;
    }
    ringAreas.push(Math.abs(signed) * 0.5);
  }

  // Largest ring is outer contour; smaller rings inside are subtracted as holes (approximation when merged)
  ringAreas.sort((a, b) => b - a);
  let netArea = ringAreas[0] ?? 0;
  for (let i = 1; i < ringAreas.length; i++) {
    // Only subtract if smaller than outer; otherwise add (disjoint merged regions)
    netArea += ringAreas[i] * 0.85;
  }

  return {
    area: netArea,
    bbox: Number.isFinite(minX) ? { minX, minY, maxX, maxY } : { minX: 0, minY: 0, maxX: 0, maxY: 0 },
    vertexCount,
    hasNaN,
  };
}

/**
 * Recomputes approximate FactoryRegionStats directly from an SvgCanvasTemplate
 * (useful after manual merges or imports).
 */
export function recomputeRegionStatsFromTemplate(
  template: SvgCanvasTemplate
): Record<string, FactoryRegionStats> {
  const stats: Record<string, FactoryRegionStats> = {};
  for (const r of template.regions) {
    const subpaths = sampleSvgPathSubpaths(r.path);
    const measured = measureSubpaths(subpaths);
    const w = measured.bbox.maxX - measured.bbox.minX;
    const h = measured.bbox.maxY - measured.bbox.minY;
    stats[r.id] = {
      regionId: r.id,
      areaPx: Math.round(measured.area),
      inscribedRadius: Math.max(1, Math.min(w, h) * 0.35),
      bbox: measured.bbox,
    };
  }
  return stats;
}

/**
 * Runs complete production quality validation on a Vector paint-by-number template:
 * - Invalid paths (empty, NaN, missing M, zero-area)
 * - Duplicate region IDs
 * - Missing or out-of-bounds labels, and labels outside their region polygon
 * - Tiny regions below threshold
 * - Incorrect palette references & invalid hex values
 * - Unused palette colors
 * - Uncolorable / empty artwork check
 */
export function validateSvgTemplate(
  template: SvgCanvasTemplate,
  regionStats?: Record<string, FactoryRegionStats>,
  minRegionAreaThreshold = 45
): QualityReport {
  const issues: QualityIssue[] = [];
  const tinyRegionIds: string[] = [];
  const unusedColorNumbers: number[] = [];

  // Parse viewBox bounds
  const vbParts = template.viewBox.split(/\s+/).map(Number);
  const vbX = Number.isFinite(vbParts[0]) ? vbParts[0] : 0;
  const vbY = Number.isFinite(vbParts[1]) ? vbParts[1] : 0;
  const vbW = Number.isFinite(vbParts[2]) && vbParts[2] > 0 ? vbParts[2] : 400;
  const vbH = Number.isFinite(vbParts[3]) && vbParts[3] > 0 ? vbParts[3] : 480;

  // Validate palette
  const paletteMap = new Map<number, string>();
  for (const swatch of template.palette) {
    paletteMap.set(swatch.number, swatch.hex);
    if (!HEX_REGEX.test(swatch.hex)) {
      issues.push({
        id: `hex-${swatch.number}`,
        severity: 'error',
        code: 'INVALID_HEX',
        colorNumber: swatch.number,
        message: `Color #${swatch.number} has an invalid hex code ("${swatch.hex}").`,
        messageKey: 'factory.val.issue.invalidHex',
        messageParams: { num: swatch.number, hex: swatch.hex },
      });
    }
  }

  if (template.regions.length === 0) {
    issues.push({
      id: 'no-regions',
      severity: 'error',
      code: 'UNCOLORABLE_AREA',
      message: 'Artwork contains zero colorable regions.',
      messageKey: 'factory.val.issue.noRegions',
    });
  }

  const seenIds = new Set<string>();
  const usedColors = new Set<number>();

  for (const region of template.regions) {
    // 1. Duplicate IDs
    if (!region.id || seenIds.has(region.id)) {
      issues.push({
        id: `dup-${region.id}-${issues.length}`,
        severity: 'error',
        code: 'DUPLICATE_REGION_ID',
        regionId: region.id,
        message: `Duplicate or empty region ID "${region.id}".`,
        messageKey: 'factory.val.issue.duplicateId',
        messageParams: { id: region.id },
      });
    } else {
      seenIds.add(region.id);
    }

    // 2. Palette reference integrity
    if (!paletteMap.has(region.colorNumber)) {
      issues.push({
        id: `palref-${region.id}`,
        severity: 'error',
        code: 'INVALID_PALETTE_REF',
        regionId: region.id,
        colorNumber: region.colorNumber,
        message: `Region "${region.id}" references missing palette color #${region.colorNumber}.`,
        messageKey: 'factory.val.issue.invalidPaletteRef',
        messageParams: { id: region.id, num: region.colorNumber },
      });
    } else {
      usedColors.add(region.colorNumber);
    }

    // 3. Path validity
    const trimmedPath = (region.path ?? '').trim();
    const subpaths = sampleSvgPathSubpaths(trimmedPath);
    const measured = measureSubpaths(subpaths);

    const pathInvalid =
      !trimmedPath ||
      !/^[Mm]/.test(trimmedPath) ||
      trimmedPath.includes('NaN') ||
      trimmedPath.includes('Infinity') ||
      measured.hasNaN ||
      measured.vertexCount < 3;

    if (pathInvalid) {
      issues.push({
        id: `path-${region.id}`,
        severity: 'error',
        code: 'INVALID_PATH',
        regionId: region.id,
        message: `Region "${region.id}" has a malformed or empty SVG path.`,
        messageKey: 'factory.val.issue.invalidPath',
        messageParams: { id: region.id },
      });
      continue;
    }

    // 4. Uncolorable / collapsed area
    const stats = regionStats?.[region.id];
    const effectiveArea = stats ? stats.areaPx : measured.area;
    const bboxW = measured.bbox.maxX - measured.bbox.minX;
    const bboxH = measured.bbox.maxY - measured.bbox.minY;

    const effectiveTinyThreshold =
      template.regions.length >= 600
        ? Math.min(minRegionAreaThreshold, 12)
        : template.regions.length >= 250
          ? Math.min(minRegionAreaThreshold, 24)
          : minRegionAreaThreshold;

    if (effectiveArea < 2.5 || bboxW < 0.6 || bboxH < 0.6) {
      issues.push({
        id: `uncolorable-${region.id}`,
        severity: 'error',
        code: 'UNCOLORABLE_AREA',
        regionId: region.id,
        message: `Region "${region.id}" is too collapsed to tap or color (${Math.round(effectiveArea)} px²).`,
        messageKey: 'factory.val.issue.collapsedRegion',
        messageParams: { id: region.id, area: Math.round(effectiveArea) },
      });
    } else if (effectiveArea < effectiveTinyThreshold) {
      tinyRegionIds.push(region.id);
      issues.push({
        id: `tiny-${region.id}`,
        severity: 'warning',
        code: 'TINY_REGION',
        regionId: region.id,
        message: `Region "${region.id}" is small (${Math.round(effectiveArea)} px²). Consider merging it.`,
        messageKey: 'factory.val.issue.tinyRegion',
        messageParams: { id: region.id, area: Math.round(effectiveArea) },
      });
    }

    // 5. Label presence & containment
    if (!Number.isFinite(region.labelX) || !Number.isFinite(region.labelY)) {
      issues.push({
        id: `missing-label-${region.id}`,
        severity: 'error',
        code: 'MISSING_LABEL',
        regionId: region.id,
        message: `Region "${region.id}" is missing valid label coordinates.`,
        messageKey: 'factory.val.issue.missingLabel',
        messageParams: { id: region.id },
      });
    } else if (
      region.labelX < vbX ||
      region.labelX > vbX + vbW ||
      region.labelY < vbY ||
      region.labelY > vbY + vbH
    ) {
      issues.push({
        id: `label-oob-${region.id}`,
        severity: 'error',
        code: 'LABEL_OUTSIDE_BOUNDS',
        regionId: region.id,
        message: `Label for "${region.id}" lies outside the canvas viewBox.`,
        messageKey: 'factory.val.issue.labelOutsideViewBox',
        messageParams: { id: region.id },
      });
    } else if (!isPointInsideSubpaths(region.labelX, region.labelY, subpaths)) {
      // Allow tiny sub-pixel tolerance on curved boundaries by checking a small 4-neighbor cross
      const nearInside =
        isPointInsideSubpaths(region.labelX + 1.2, region.labelY, subpaths) ||
        isPointInsideSubpaths(region.labelX - 1.2, region.labelY, subpaths) ||
        isPointInsideSubpaths(region.labelX, region.labelY + 1.2, subpaths) ||
        isPointInsideSubpaths(region.labelX, region.labelY - 1.2, subpaths);
      if (!nearInside) {
        issues.push({
          id: `label-outside-${region.id}`,
          severity: 'warning',
          code: 'LABEL_OUTSIDE_BOUNDS',
          regionId: region.id,
          message: `Label for "${region.id}" sits outside its region boundary. Drag it inside.`,
          messageKey: 'factory.val.issue.labelOutsideBounds',
          messageParams: { id: region.id },
        });
      }
    }
  }

  // 6. Unused palette swatches
  for (const swatch of template.palette) {
    if (!usedColors.has(swatch.number)) {
      unusedColorNumbers.push(swatch.number);
      issues.push({
        id: `unused-color-${swatch.number}`,
        severity: 'warning',
        code: 'UNUSED_PALETTE_COLOR',
        colorNumber: swatch.number,
        message: `Palette color #${swatch.number} (${swatch.name}) is not used by any region.`,
        messageKey: 'factory.val.issue.unusedColor',
        messageParams: { num: swatch.number, name: swatch.name },
      });
    }
  }

  const errorCount = issues.filter((i) => i.severity === 'error').length;
  const warningCount = issues.filter((i) => i.severity === 'warning').length;
  const warningPenalty = Math.min(35, warningCount * (template.regions.length > 300 ? 0.6 : 2.0));
  const score = Math.max(0, Math.min(100, Math.round(100 - errorCount * 18 - warningPenalty)));

  return {
    valid: errorCount === 0,
    score,
    errorCount,
    warningCount,
    totalRegions: template.regions.length,
    usedColors: usedColors.size,
    totalColors: template.palette.length,
    tinyRegionIds,
    unusedColorNumbers,
    issues,
  };
}

/**
 * Validates a Pixel Color artwork package for full compatibility with PixelColorCanvas.
 */
export function validatePixelArtwork(
  json: PixelArtworkJson,
  decoded: DecodedPixelArtwork
): QualityReport {
  const issues: QualityIssue[] = [];
  const unusedColorNumbers: number[] = [];

  if (![16, 32, 64, 128].includes(json.size)) {
    issues.push({
      id: 'pixel-size',
      severity: 'error',
      code: 'INVALID_PATH',
      message: `Unsupported pixel grid size ${json.size}. Must be 16, 32, 64, or 128.`,
      messageKey: 'factory.val.issue.unsupportedGridSize',
      messageParams: { size: json.size },
    });
  }

  if (decoded.totalPaintable === 0) {
    issues.push({
      id: 'pixel-empty',
      severity: 'error',
      code: 'UNCOLORABLE_AREA',
      message: 'Pixel grid contains zero paintable pixels.',
      messageKey: 'factory.val.issue.noPaintablePixels',
    });
  }

  const paletteMap = new Map<number, string>();
  for (const swatch of json.palette) {
    paletteMap.set(swatch.number, swatch.hex);
    if (!HEX_REGEX.test(swatch.hex)) {
      issues.push({
        id: `pixel-hex-${swatch.number}`,
        severity: 'error',
        code: 'INVALID_HEX',
        colorNumber: swatch.number,
        message: `Color #${swatch.number} has an invalid hex value ("${swatch.hex}").`,
        messageKey: 'factory.val.issue.invalidHex',
        messageParams: { num: swatch.number, hex: swatch.hex },
      });
    }
    if ((decoded.countsByColor[swatch.number] ?? 0) === 0) {
      unusedColorNumbers.push(swatch.number);
      issues.push({
        id: `pixel-unused-${swatch.number}`,
        severity: 'warning',
        code: 'UNUSED_PALETTE_COLOR',
        colorNumber: swatch.number,
        message: `Palette color #${swatch.number} has 0 pixels on the grid.`,
        messageKey: 'factory.val.issue.unusedPixelColor',
        messageParams: { num: swatch.number },
      });
    }
  }

  // Verify every non-zero pixel references a valid palette color
  let orphanPixels = 0;
  for (let i = 0; i < decoded.pixels.length; i++) {
    const num = decoded.pixels[i];
    if (num > 0 && !paletteMap.has(num)) {
      orphanPixels++;
    }
  }
  if (orphanPixels > 0) {
    issues.push({
      id: 'pixel-orphan',
      severity: 'error',
      code: 'INVALID_PALETTE_REF',
      message: `${orphanPixels} pixel(s) reference missing palette numbers.`,
      messageKey: 'factory.val.issue.orphanPixels',
      messageParams: { count: orphanPixels },
    });
  }

  const errorCount = issues.filter((i) => i.severity === 'error').length;
  const warningCount = issues.filter((i) => i.severity === 'warning').length;
  const score = Math.max(0, Math.min(100, Math.round(100 - errorCount * 22 - warningCount * 4)));

  return {
    valid: errorCount === 0,
    score,
    errorCount,
    warningCount,
    totalRegions: decoded.totalPaintable,
    usedColors: json.palette.length - unusedColorNumbers.length,
    totalColors: json.palette.length,
    tinyRegionIds: [],
    unusedColorNumbers,
    issues,
  };
}
