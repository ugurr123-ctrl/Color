import { DecodedPixelArtwork } from '../types';

/**
 * Compact 1-bit-per-pixel Base64 bitset encoder/decoder for fast, lightweight
 * localStorage persistence even on 128x128 (16,384 pixel) artworks (~2.7 KB).
 */

export function encodePixelMask(mask: Uint8Array): string {
  const byteLength = Math.ceil(mask.length / 8);
  const packed = new Uint8Array(byteLength);
  for (let i = 0; i < mask.length; i++) {
    if (mask[i]) {
      packed[i >> 3] |= 1 << (i & 7);
    }
  }
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < packed.length; i += chunkSize) {
    binary += String.fromCharCode(...packed.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

export function decodePixelMask(
  base64: string | undefined,
  length: number,
  legacyFilled?: Record<string, string>,
  size?: number
): Uint8Array {
  const mask = new Uint8Array(length);

  if (base64) {
    try {
      const binary = atob(base64);
      const byteCount = binary.length;
      for (let b = 0; b < byteCount; b++) {
        const byte = binary.charCodeAt(b);
        if (byte === 0) continue;
        const baseIndex = b << 3;
        for (let bit = 0; bit < 8; bit++) {
          const idx = baseIndex + bit;
          if (idx < length && (byte & (1 << bit)) !== 0) {
            mask[idx] = 1;
          }
        }
      }
      return mask;
    } catch {
      // Fallback gracefully if corrupted
    }
  }

  // Backward-compatible migration if older Record<"r-c", hex> exists
  if (legacyFilled && size) {
    for (const key of Object.keys(legacyFilled)) {
      const [rStr, cStr] = key.split('-');
      const r = Number(rStr);
      const c = Number(cStr);
      if (!Number.isNaN(r) && !Number.isNaN(c) && r >= 0 && r < size && c >= 0 && c < size) {
        mask[r * size + c] = 1;
      }
    }
  }

  return mask;
}

export function countPaintedPixels(
  mask: Uint8Array,
  artwork: DecodedPixelArtwork
): { totalDone: number; doneByColor: Record<number, number> } {
  const doneByColor: Record<number, number> = {};
  for (const p of artwork.palette) {
    doneByColor[p.number] = 0;
  }

  let totalDone = 0;
  const { pixels } = artwork;
  const len = Math.min(mask.length, pixels.length);
  for (let i = 0; i < len; i++) {
    if (mask[i]) {
      const colorNum = pixels[i];
      if (colorNum > 0) {
        totalDone++;
        doneByColor[colorNum] = (doneByColor[colorNum] ?? 0) + 1;
      }
    }
  }
  return { totalDone, doneByColor };
}
