import fs from 'fs';
import path from 'path';
import { PNG } from 'pngjs';

type RGBA = [number, number, number, number];

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp(t, 0, 1);
}

function lerpColor(c1: RGBA, c2: RGBA, t: number): RGBA {
  const k = clamp(t, 0, 1);
  return [
    lerp(c1[0], c2[0], k),
    lerp(c1[1], c2[1], k),
    lerp(c1[2], c2[2], k),
    lerp(c1[3], c2[3], k),
  ];
}

function blendOver(dst: RGBA, src: RGBA, alphaMul = 1): RGBA {
  const sa = clamp((src[3] / 255) * alphaMul, 0, 1);
  const da = dst[3] / 255;
  const outA = sa + da * (1 - sa);
  if (outA <= 0.0001) return [0, 0, 0, 0];
  return [
    (src[0] * sa + dst[0] * da * (1 - sa)) / outA,
    (src[1] * sa + dst[1] * da * (1 - sa)) / outA,
    (src[2] * sa + dst[2] * da * (1 - sa)) / outA,
    outA * 255,
  ];
}

function distSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const vx = bx - ax;
  const vy = by - ay;
  const wx = px - ax;
  const wy = py - ay;
  const lenSq = vx * vx + vy * vy;
  const t = lenSq > 0 ? clamp((wx * vx + wy * vy) / lenSq, 0, 1) : 0;
  const cx = ax + t * vx;
  const cy = ay + t * vy;
  return Math.hypot(px - cx, py - cy);
}

function smoothCoverage(signedDist: number, aa: number): number {
  return clamp(0.5 - signedDist / aa, 0, 1);
}

/**
 * Signed distance to the Colorlune crescent moon in normalized 48x48 logo coordinates.
 * Outer circle centered at (28.5, 25.5) r=17.6, carved by inner circle at (35.4, 21.8) r=14.0.
 */
function sdfCrescent(x: number, y: number): number {
  const outer = Math.hypot(x - 27.6, y - 25.5) - 17.5;
  const inner = Math.hypot(x - 34.8, y - 21.6) - 13.8;
  return Math.max(outer, -inner);
}

/**
 * Teardrop brush tip around (21.5, 37.8) pointing down-left to (18.4, 40.6).
 */
function sdfBrushTip(x: number, y: number): number {
  // Rotated ellipse + tapered point
  const dx = x - 21.3;
  const dy = y - 37.9;
  const cos = Math.SQRT1_2;
  const sin = Math.SQRT1_2;
  // Local axes along the brush shaft (u: towards handle, v: perpendicular)
  const u = dx * cos - dy * sin;
  const v = dx * sin + dy * cos;
  const rx = 3.0;
  const ry = u < 0 ? Math.max(0.45, 1.85 * (1 + u / 3.4)) : 1.85;
  return Math.hypot(u / rx, v / ry) - 1.0;
}

function sampleLogoColor(ux: number, uy: number, isMaskable: boolean, pxScale: number): RGBA {
  // ux, uy in [0, 1]
  // Background warm cream radial glow (#FFFDF8 -> #FAF6EF -> #EFE7F4)
  const distBg = Math.hypot(ux - 0.5, uy - 0.44) / 0.62;
  const bg =
    distBg < 0.6
      ? lerpColor([255, 253, 248, 255], [250, 246, 239, 255], distBg / 0.6)
      : lerpColor([250, 246, 239, 255], [239, 231, 244, 255], (distBg - 0.6) / 0.4);

  let col: RGBA = bg;

  // Soft ivory halo medallion behind the emblem (more compact for maskable safe zone)
  const haloRadius = isMaskable ? 0.34 : 0.40;
  const haloSd = Math.hypot(ux - 0.5, uy - 0.5) - haloRadius;
  const haloCov = smoothCoverage(haloSd, 1.5 / pxScale);
  if (haloCov > 0) {
    col = blendOver(col, [255, 255, 255, 165], haloCov);
  }

  // Subtle lavender rim shadow inside medallion
  const rimSd = Math.abs(Math.hypot(ux - 0.5, uy - 0.5) - haloRadius) - 0.005;
  const rimCov = smoothCoverage(rimSd, 1.4 / pxScale);
  if (rimCov > 0) {
    col = blendOver(col, [199, 188, 217, 110], rimCov);
  }

  // Map normalized coordinates to 48x48 BrandLogo space
  // Maskable keeps emblem inside safe 64% center (18% inset on each side)
  const inset = isMaskable ? 0.17 : 0.095;
  const span = 1 - inset * 2;
  const lx = ((ux - inset) / span) * 48;
  const ly = ((uy - inset) / span) * 48;
  const aa = (48 / (span * pxScale)) * 1.1;

  // Soft drop shadow behind crescent
  const shadowSd = sdfCrescent(lx - 0.6, ly - 1.2);
  if (shadowSd < 3.0) {
    const shadowAlpha = clamp(1 - (shadowSd + 1.5) / 4.5, 0, 1) * 0.20;
    col = blendOver(col, [140, 101, 181, 255], shadowAlpha);
  }

  // 1. Crescent moon fill + stroke (#4F3D66)
  const moonSd = sdfCrescent(lx, ly);
  const moonFillCov = smoothCoverage(moonSd, aa);
  if (moonFillCov > 0) {
    const gt = clamp(((lx - 10) * 0.65 + (ly - 8) * 0.95) / 42, 0, 1);
    const moonCol =
      gt < 0.48
        ? lerpColor([247, 213, 126, 255], [242, 193, 175, 255], gt / 0.48)
        : lerpColor([242, 193, 175, 255], [140, 101, 181, 255], (gt - 0.48) / 0.52);
    col = blendOver(col, moonCol, moonFillCov);
  }
  const moonStrokeSd = Math.abs(moonSd) - 1.05;
  const moonStrokeCov = smoothCoverage(moonStrokeSd, aa);
  if (moonStrokeCov > 0) {
    col = blendOver(col, [79, 61, 102, 255], moonStrokeCov);
  }

  // 2. Paintbrush handle (from 23.5, 34.5 to 36.8, 21.2)
  const handleDist = distSegment(lx, ly, 23.5, 34.5, 36.8, 21.2);
  const handleCov = smoothCoverage(handleDist - 1.55, aa);
  if (handleCov > 0) {
    col = blendOver(col, [79, 61, 102, 255], handleCov);
  }
  // Inner pastel highlight on handle
  const handleInnerCov = smoothCoverage(handleDist - 0.6, aa);
  if (handleInnerCov > 0) {
    const ht = clamp((lx - 23.5) / 13.3, 0, 1);
    const hCol = lerpColor([199, 188, 217, 255], [242, 193, 175, 255], ht);
    col = blendOver(col, hCol, handleInnerCov * 0.72);
  }

  // 3. Paintbrush teardrop bristle tip
  const tipSd = sdfBrushTip(lx, ly);
  const tipFillCov = smoothCoverage(tipSd, aa * 0.45);
  if (tipFillCov > 0) {
    const bt = clamp((lx - 18.5) / 6.0, 0, 1);
    const brushCol =
      bt < 0.55
        ? lerpColor([181, 201, 178, 255], [199, 188, 217, 255], bt / 0.55)
        : lerpColor([199, 188, 217, 255], [140, 101, 181, 255], (bt - 0.55) / 0.45);
    col = blendOver(col, brushCol, tipFillCov);
  }
  const tipStrokeCov = smoothCoverage(Math.abs(tipSd) - 0.28, aa * 0.45);
  if (tipStrokeCov > 0) {
    col = blendOver(col, [79, 61, 102, 255], tipStrokeCov);
  }

  // 4. Twinkling golden & lavender stars
  const star1Sd = Math.hypot(lx - 34.5, ly - 13.5) - 2.35;
  const star1Cov = smoothCoverage(star1Sd, aa);
  if (star1Cov > 0) {
    col = blendOver(col, [247, 213, 126, 255], star1Cov);
  }
  const star2Sd = Math.hypot(lx - 39.5, ly - 19.8) - 1.55;
  const star2Cov = smoothCoverage(star2Sd, aa);
  if (star2Cov > 0) {
    col = blendOver(col, [199, 188, 217, 255], star2Cov);
  }
  const star3Sd = Math.hypot(lx - 31.2, ly - 17.6) - 0.95;
  const star3Cov = smoothCoverage(star3Sd, aa);
  if (star3Cov > 0) {
    col = blendOver(col, [242, 193, 175, 255], star3Cov);
  }

  return col;
}

function renderIconPng(size: number, isMaskable: boolean, outPath: string): void {
  const png = new PNG({ width: size, height: size });
  const ss = 2; // 2x2 supersampling for silky edges

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      for (let sy = 0; sy < ss; sy++) {
        for (let sx = 0; sx < ss; sx++) {
          const ux = (x + (sx + 0.5) / ss) / size;
          const uy = (y + (sy + 0.5) / ss) / size;
          const c = sampleLogoColor(ux, uy, isMaskable, size);
          r += c[0];
          g += c[1];
          b += c[2];
          a += c[3];
        }
      }
      const n = ss * ss;
      const idx = (y * size + x) * 4;
      png.data[idx] = Math.round(clamp(r / n, 0, 255));
      png.data[idx + 1] = Math.round(clamp(g / n, 0, 255));
      png.data[idx + 2] = Math.round(clamp(b / n, 0, 255));
      png.data[idx + 3] = Math.round(clamp(a / n, 0, 255));
    }
  }

  const buf = PNG.sync.write(png);
  fs.writeFileSync(outPath, buf);
  console.log(`Generated ${path.basename(outPath)} (${size}x${size}, ${buf.length} bytes, maskable=${isMaskable})`);
}

const publicDir = path.resolve(process.cwd(), 'public');
renderIconPng(192, false, path.join(publicDir, 'pwa-192x192.png'));
renderIconPng(512, false, path.join(publicDir, 'pwa-512x512.png'));
renderIconPng(512, true, path.join(publicDir, 'pwa-maskable-512x512.png'));
renderIconPng(180, false, path.join(publicDir, 'apple-touch-icon.png'));
