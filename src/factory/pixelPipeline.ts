import { decodePixelArtworkJson } from '../engine/pixelArtworkLoader';
import { DecodedPixelArtwork, PaletteColor, PixelArtworkJson } from '../types';
import { perceptualDistSq, quantizeImageColors } from './colorQuantizer';
import { LoadedSourceImage, normalizeImageToPixels } from './imageLoader';
import { PixelFactoryResult, PixelFactorySettings } from './types';

/**
 * Encodes a flat color-number grid (length size * size) into Colorlune's compact
 * run-length encoded row strings (e.g. "0:4,2:8,0:4"), 100% compatible with PixelArtworkJson.
 */
export function encodeGridToRleRows(grid: Uint8Array, size: number): string[] {
  const rows: string[] = [];
  for (let y = 0; y < size; y++) {
    const rowStart = y * size;
    const parts: string[] = [];
    let current = grid[rowStart];
    let count = 1;
    for (let x = 1; x < size; x++) {
      const val = grid[rowStart + x];
      if (val === current) {
        count++;
      } else {
        parts.push(`${current}:${count}`);
        current = val;
        count = 1;
      }
    }
    parts.push(`${current}:${count}`);
    rows.push(parts.join(','));
  }
  return rows;
}

/**
 * Detects border-connected background pixels matching the dominant corner color
 * so optional transparent-background pixel art works cleanly.
 */
function markBorderBackground(
  rgba: Uint8ClampedArray,
  colorMap: Uint8Array,
  size: number,
  skipBackground: boolean
): Uint8Array {
  const total = size * size;
  const output = new Uint8Array(total);

  // Copy quantized 1-based palette indices, respecting source alpha < 36 as empty (0)
  for (let i = 0; i < total; i++) {
    const alpha = rgba[i * 4 + 3];
    output[i] = alpha < 36 ? 0 : colorMap[i];
  }

  if (!skipBackground) return output;

  // Sample the 4 corners to see if there is a uniform outer backdrop
  const cornerIdx = [0, size - 1, (size - 1) * size, total - 1];
  const counts = new Map<number, number>();
  for (const idx of cornerIdx) {
    const c = output[idx];
    if (c > 0) counts.set(c, (counts.get(c) ?? 0) + 1);
  }
  let bgLabel = 0;
  let bestCount = 0;
  for (const [label, cnt] of counts.entries()) {
    if (cnt > bestCount) {
      bestCount = cnt;
      bgLabel = label;
    }
  }
  // Only strip background if at least 3 corners share the same color and it's close to border pixels
  if (bgLabel === 0 || bestCount < 3) return output;

  // Compute reference RGB from first matching corner
  let refR = 255;
  let refG = 255;
  let refB = 255;
  for (const idx of cornerIdx) {
    if (output[idx] === bgLabel) {
      refR = rgba[idx * 4];
      refG = rgba[idx * 4 + 1];
      refB = rgba[idx * 4 + 2];
      break;
    }
  }

  // BFS flood fill from image borders for matching background pixels
  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const tryPush = (idx: number) => {
    if (visited[idx] || output[idx] === 0) return;
    const sameLabel = output[idx] === bgLabel;
    const dist = perceptualDistSq(
      rgba[idx * 4],
      rgba[idx * 4 + 1],
      rgba[idx * 4 + 2],
      refR,
      refG,
      refB
    );
    if (sameLabel || dist < 1400) {
      visited[idx] = 1;
      queue[tail++] = idx;
    }
  };

  for (let x = 0; x < size; x++) {
    tryPush(x);
    tryPush((size - 1) * size + x);
  }
  for (let y = 1; y < size - 1; y++) {
    tryPush(y * size);
    tryPush(y * size + (size - 1));
  }

  while (head < tail) {
    const cur = queue[head++];
    const cx = cur % size;
    const cy = (cur - cx) / size;
    if (cx > 0) tryPush(cur - 1);
    if (cx + 1 < size) tryPush(cur + 1);
    if (cy > 0) tryPush(cur - size);
    if (cy + 1 < size) tryPush(cur + size);
  }

  // Guard: never erase more than 75% of the canvas
  if (tail > total * 0.75) return output;

  for (let i = 0; i < tail; i++) {
    output[queue[i]] = 0;
  }

  return output;
}

/**
 * Re-indexes palette colors so only actively used colors remain, numbered 1..N sequentially.
 */
export function compactPixelPalette(
  grid: Uint8Array,
  palette: PaletteColor[]
): { grid: Uint8Array; palette: PaletteColor[] } {
  const used = new Set<number>();
  for (let i = 0; i < grid.length; i++) {
    if (grid[i] > 0) used.add(grid[i]);
  }

  const remap = new Map<number, number>();
  const newPalette: PaletteColor[] = [];
  let nextNum = 1;
  for (const color of palette) {
    if (used.has(color.number)) {
      remap.set(color.number, nextNum);
      newPalette.push({
        number: nextNum,
        hex: color.hex,
        name: color.name,
      });
      nextNum++;
    }
  }

  const newGrid = new Uint8Array(grid.length);
  for (let i = 0; i < grid.length; i++) {
    const oldVal = grid[i];
    newGrid[i] = oldVal === 0 ? 0 : remap.get(oldVal) ?? 0;
  }

  return { grid: newGrid, palette: newPalette };
}

/**
 * Full real Pixel Color generator pipeline:
 * 1. Normalizes source image into a crisp square size x size raster (16, 32, 64, or 128).
 * 2. Quantizes colors via K-Means++ perceptual clustering (8-64 colors).
 * 3. Optionally clears border-connected background pixels.
 * 4. Compacts palette & encodes RLE rows into a Colorlune PixelArtworkJson package.
 * 5. Decodes through Colorlune's real decodePixelArtworkJson for engine parity.
 */
export function runPixelPipelineFromPixels(
  normalized: { data: Uint8ClampedArray; width: number; height: number },
  templateId: string,
  settings: PixelFactorySettings
): PixelFactoryResult {
  const t0 = performance.now();
  const size = settings.gridSize;
  const targetColors = Math.max(4, Math.min(64, Math.round(settings.colorCount)));

  const quantized = quantizeImageColors(normalized, targetColors, 16);

  const rawGrid = markBorderBackground(
    normalized.data,
    quantized.colorMap,
    size,
    settings.skipBackground
  );

  const compacted = compactPixelPalette(rawGrid, quantized.palette);
  const rleRows = encodeGridToRleRows(compacted.grid, size);

  const json: PixelArtworkJson = {
    id: templateId,
    size,
    palette: compacted.palette,
    rleRows,
  };

  const decoded = decodePixelArtworkJson(json);

  return {
    json,
    decoded,
    processingMs: Math.round(performance.now() - t0),
  };
}

export function runPixelArtworkPipeline(
  source: LoadedSourceImage,
  templateId: string,
  settings: PixelFactorySettings
): PixelFactoryResult {
  const size = settings.gridSize;
  const normalized = normalizeImageToPixels(source.image, size, size, 'cover', 0);
  return runPixelPipelineFromPixels(normalized, templateId, settings);
}

/**
 * Updates a single pixel or palette hex on a PixelArtworkJson and re-decodes it.
 */
export function updatePixelPaletteColor(
  json: PixelArtworkJson,
  colorNumber: number,
  newHex: string
): PixelFactoryResult {
  const t0 = performance.now();
  const updatedJson: PixelArtworkJson = {
    ...json,
    palette: json.palette.map((c) =>
      c.number === colorNumber ? { ...c, hex: newHex.toUpperCase() } : c
    ),
  };
  return {
    json: updatedJson,
    decoded: decodePixelArtworkJson(updatedJson),
    processingMs: Math.round(performance.now() - t0),
  };
}

/**
 * Merges sourceColorNumber into targetColorNumber across the entire pixel grid.
 */
export function mergePixelPaletteColors(
  decoded: DecodedPixelArtwork,
  sourceColorNumber: number,
  targetColorNumber: number
): PixelFactoryResult {
  const t0 = performance.now();
  const nextGrid = new Uint8Array(decoded.pixels.length);
  for (let i = 0; i < decoded.pixels.length; i++) {
    const v = decoded.pixels[i];
    nextGrid[i] = v === sourceColorNumber ? targetColorNumber : v;
  }
  const compacted = compactPixelPalette(nextGrid, decoded.palette);
  const json: PixelArtworkJson = {
    id: decoded.id,
    size: decoded.size,
    palette: compacted.palette,
    rleRows: encodeGridToRleRows(compacted.grid, decoded.size),
  };
  return {
    json,
    decoded: decodePixelArtworkJson(json),
    processingMs: Math.round(performance.now() - t0),
  };
}

/**
 * Generates a standalone SVG export for a Pixel Color artwork (colored or numbered outline).
 */
export function buildPixelArtworkSvg(
  decoded: DecodedPixelArtwork,
  mode: 'colored' | 'numbered' = 'colored'
): string {
  const { size, pixels, hexByColor } = decoded;
  const cell = size <= 32 ? 16 : size === 64 ? 10 : 6;
  const dim = size * cell;
  const rects: string[] = [];
  const labels: string[] = [];

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const colorNum = pixels[y * size + x];
      if (colorNum === 0) continue;
      const px = x * cell;
      const py = y * cell;
      if (mode === 'colored') {
        const fill = hexByColor[colorNum] ?? '#CCCCCC';
        rects.push(`<rect x="${px}" y="${py}" width="${cell}" height="${cell}" fill="${fill}"/>`);
      } else {
        rects.push(
          `<rect x="${px}" y="${py}" width="${cell}" height="${cell}" fill="#FFFDF9" stroke="#D5CCC0" stroke-width="0.6"/>`
        );
        if (size <= 64) {
          labels.push(
            `<text x="${px + cell / 2}" y="${py + cell / 2}" text-anchor="middle" dominant-baseline="central" font-family="system-ui, sans-serif" font-size="${(cell * 0.44).toFixed(1)}" font-weight="600" fill="#5A605C">${colorNum}</text>`
          );
        }
      }
    }
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${dim} ${dim}" width="${dim}" height="${dim}">
  <rect width="${dim}" height="${dim}" fill="#FAF6EF"/>
  <g id="pixels">
    ${rects.join('\n    ')}
  </g>
  ${labels.length > 0 ? `<g id="labels">\n    ${labels.join('\n    ')}\n  </g>` : ''}
</svg>`;
}
