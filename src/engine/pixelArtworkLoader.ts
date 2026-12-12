import { DecodedPixelArtwork, PixelArtworkJson, PixelGridSize } from '../types';

const SUPPORTED_SIZES: ReadonlySet<number> = new Set([16, 32, 64, 128]);

/**
 * Decodes any reusable JSON pixel artwork definition (grid or RLE rows)
 * into a flat Uint8Array structure ready for high-performance canvas rendering.
 */
export function decodePixelArtworkJson(json: PixelArtworkJson): DecodedPixelArtwork {
  const size: PixelGridSize = SUPPORTED_SIZES.has(json.size) ? json.size : 16;
  const pixels = new Uint8Array(size * size);

  if (Array.isArray(json.rleRows) && json.rleRows.length > 0) {
    for (let r = 0; r < Math.min(size, json.rleRows.length); r++) {
      const rowStr = json.rleRows[r];
      const tokens = rowStr.split(',');
      let col = 0;
      for (const token of tokens) {
        if (col >= size) break;
        const colonIdx = token.indexOf(':');
        if (colonIdx === -1) {
          const val = Number(token) || 0;
          pixels[r * size + col] = val;
          col++;
        } else {
          const val = Number(token.slice(0, colonIdx)) || 0;
          const count = Math.max(0, Number(token.slice(colonIdx + 1)) || 0);
          const end = Math.min(size, col + count);
          if (val !== 0) {
            pixels.fill(val, r * size + col, r * size + end);
          }
          col = end;
        }
      }
    }
  } else if (Array.isArray(json.grid)) {
    for (let r = 0; r < Math.min(size, json.grid.length); r++) {
      const row = json.grid[r];
      if (!Array.isArray(row)) continue;
      for (let c = 0; c < Math.min(size, row.length); c++) {
        pixels[r * size + c] = row[c] || 0;
      }
    }
  }

  const countsByColor: Record<number, number> = {};
  const hexByColor: Record<number, string> = {};
  for (const p of json.palette) {
    countsByColor[p.number] = 0;
    hexByColor[p.number] = p.hex;
  }

  let totalPaintable = 0;
  for (let i = 0; i < pixels.length; i++) {
    const colorNum = pixels[i];
    if (colorNum > 0) {
      totalPaintable++;
      countsByColor[colorNum] = (countsByColor[colorNum] ?? 0) + 1;
    }
  }

  return {
    id: json.id,
    size,
    palette: json.palette,
    pixels,
    totalPaintable: Math.max(1, totalPaintable),
    countsByColor,
    hexByColor,
  };
}
