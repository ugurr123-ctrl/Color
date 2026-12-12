/**
 * Real browser-native image loader & normalizer supporting PNG, JPG, WebP, and SVG.
 * Rasterizes vector SVG files safely via object URLs, auto-trims uniform outer paper margins,
 * and normalizes images to Colorlune's canonical aspect ratio without external services.
 */

export class FactoryLoaderError extends Error {
  readonly i18nKey: string;

  constructor(i18nKey: string, fallbackMessage: string) {
    super(fallbackMessage);
    this.name = 'FactoryLoaderError';
    this.i18nKey = i18nKey;
  }
}

export interface LoadedSourceImage {
  image: HTMLImageElement;
  naturalWidth: number;
  naturalHeight: number;
  previewUrl: string;
  name: string;
}

export function loadSourceImageFromFile(file: File): Promise<LoadedSourceImage> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () =>
      reject(new FactoryLoaderError('factory.error.import', 'Could not read the selected image file.'));
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) {
        reject(new FactoryLoaderError('factory.error.decode', 'Selected file could not be decoded.'));
        return;
      }
      const img = new Image();
      img.onload = () => {
        const naturalWidth = img.naturalWidth || img.width || 400;
        const naturalHeight = img.naturalHeight || img.height || 480;
        resolve({
          image: img,
          naturalWidth,
          naturalHeight,
          previewUrl: dataUrl,
          name: file.name.replace(/\.[^.]+$/, ''),
        });
      };
      img.onerror = () =>
        reject(
          new FactoryLoaderError(
            'factory.error.unsupportedFormat',
            'Unsupported or corrupted image format.'
          )
        );
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

export function loadSourceImageFromUrl(url: string, name: string): Promise<LoadedSourceImage> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      resolve({
        image: img,
        naturalWidth: img.naturalWidth || img.width || 400,
        naturalHeight: img.naturalHeight || img.height || 480,
        previewUrl: url,
        name,
      });
    };
    img.onerror = () =>
      reject(new FactoryLoaderError('factory.error.sampleLoad', 'Could not load sample image.'));
    img.src = url;
  });
}

/**
 * Detects a uniform outer paper/frame margin (up to 6% on each edge) on scanned or printed illustrations
 * so the colored illustration fills the entire canvas cleanly edge-to-edge.
 */
export function detectUniformBorderCrop(
  data: Uint8ClampedArray,
  width: number,
  height: number
): { sx: number; sy: number; sw: number; sh: number } {
  const maxTrimX = Math.floor(width * 0.06);
  const maxTrimY = Math.floor(height * 0.06);

  // Sample 4 corners to verify all 4 corners share a bright/uniform margin color
  const corners = [
    0,
    (width - 1) * 4,
    (height - 1) * width * 4,
    ((height - 1) * width + (width - 1)) * 4,
  ];
  const r0 = data[corners[0]];
  const g0 = data[corners[0] + 1];
  const b0 = data[corners[0] + 2];

  // Only auto-trim very light paper margins (luma > 225) that appear on all 4 corners
  const cornerLuma = r0 * 0.299 + g0 * 0.587 + b0 * 0.114;
  if (cornerLuma < 225) {
    return { sx: 0, sy: 0, sw: width, sh: height };
  }
  for (const cIdx of corners) {
    if (
      Math.abs(data[cIdx] - r0) > 22 ||
      Math.abs(data[cIdx + 1] - g0) > 22 ||
      Math.abs(data[cIdx + 2] - b0) > 22
    ) {
      return { sx: 0, sy: 0, sw: width, sh: height };
    }
  }

  const isBorderPixel = (x: number, y: number) => {
    const p = (y * width + x) * 4;
    return (
      Math.abs(data[p] - r0) <= 24 &&
      Math.abs(data[p + 1] - g0) <= 24 &&
      Math.abs(data[p + 2] - b0) <= 24
    );
  };

  const isRowBorder = (y: number) => {
    let matches = 0;
    const step = Math.max(1, Math.floor(width / 80));
    let total = 0;
    for (let x = 0; x < width; x += step) {
      total++;
      if (isBorderPixel(x, y)) matches++;
    }
    return matches / Math.max(1, total) >= 0.9;
  };

  const isColBorder = (x: number) => {
    let matches = 0;
    const step = Math.max(1, Math.floor(height / 80));
    let total = 0;
    for (let y = 0; y < height; y += step) {
      total++;
      if (isBorderPixel(x, y)) matches++;
    }
    return matches / Math.max(1, total) >= 0.9;
  };

  let top = 0;
  while (top < maxTrimY && isRowBorder(top)) top++;
  let bottom = 0;
  while (bottom < maxTrimY && isRowBorder(height - 1 - bottom)) bottom++;
  let left = 0;
  while (left < maxTrimX && isColBorder(left)) left++;
  let right = 0;
  while (right < maxTrimX && isColBorder(width - 1 - right)) right++;

  // Only trim if a real symmetric frame/border was detected on at least 3 sides
  const sidesDetected = (top > 1 ? 1 : 0) + (bottom > 1 ? 1 : 0) + (left > 1 ? 1 : 0) + (right > 1 ? 1 : 0);
  if (sidesDetected < 3) {
    return { sx: 0, sy: 0, sw: width, sh: height };
  }

  // Add 1px safety inset to eliminate anti-aliased edge bleed from paper margin
  const pad = 1;
  const sx = Math.min(maxTrimX, left + pad);
  const sy = Math.min(maxTrimY, top + pad);
  const sw = Math.max(16, width - sx - Math.min(maxTrimX, right + pad));
  const sh = Math.max(16, height - sy - Math.min(maxTrimY, bottom + pad));

  return { sx, sy, sw, sh };
}

/**
 * Normalizes any loaded image onto a working canvas of exact dimensions (targetW x targetH)
 * using aspect-fill centered cropping on a warm cream backdrop, automatic uniform white-margin
 * trimming, and optional edge-preserving spatial pre-filtering to reduce JPEG noise before quantization.
 */
export function normalizeImageToPixels(
  img: HTMLImageElement,
  targetW: number,
  targetH: number,
  fitMode: 'cover' | 'contain' = 'cover',
  preSmoothStrength: number = 0
): { data: Uint8ClampedArray; width: number; height: number } {
  const srcW = img.naturalWidth || img.width || targetW;
  const srcH = img.naturalHeight || img.height || targetH;

  // Quick low-res border probe to detect uniform outer paper margins cleanly
  let crop = { sx: 0, sy: 0, sw: srcW, sh: srcH };
  if (fitMode === 'cover' && srcW >= 64 && srcH >= 64) {
    const probeW = Math.min(240, srcW);
    const probeH = Math.min(288, srcH);
    const probeCanvas = document.createElement('canvas');
    probeCanvas.width = probeW;
    probeCanvas.height = probeH;
    const pCtx = probeCanvas.getContext('2d', { willReadFrequently: true });
    if (pCtx) {
      pCtx.drawImage(img, 0, 0, probeW, probeH);
      const pImg = pCtx.getImageData(0, 0, probeW, probeH);
      const detected = detectUniformBorderCrop(pImg.data, probeW, probeH);
      if (detected.sx > 0 || detected.sy > 0 || detected.sw < probeW || detected.sh < probeH) {
        const rx = srcW / probeW;
        const ry = srcH / probeH;
        crop = {
          sx: Math.round(detected.sx * rx),
          sy: Math.round(detected.sy * ry),
          sw: Math.max(16, Math.round(detected.sw * rx)),
          sh: Math.max(16, Math.round(detected.sh * ry)),
        };
      }
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    throw new FactoryLoaderError(
      'factory.error.canvasUnavailable',
      'Canvas 2D context unavailable.'
    );
  }

  ctx.fillStyle = '#FAF6EF';
  ctx.fillRect(0, 0, targetW, targetH);

  const scale =
    fitMode === 'cover'
      ? Math.max(targetW / crop.sw, targetH / crop.sh)
      : Math.min(targetW / crop.sw, targetH / crop.sh);
  const drawW = crop.sw * scale;
  const drawH = crop.sh * scale;
  const offsetX = (targetW - drawW) / 2;
  const offsetY = (targetH - drawH) / 2;

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, crop.sx, crop.sy, crop.sw, crop.sh, offsetX, offsetY, drawW, drawH);

  const raw = ctx.getImageData(0, 0, targetW, targetH);
  if (preSmoothStrength <= 0) {
    return raw;
  }
  return bilateralLightSmoothPixels(
    raw.data,
    raw.width,
    raw.height,
    preSmoothStrength,
    preSmoothStrength >= 2 ? 2 : 1,
    preSmoothStrength >= 3 ? 44 : 34
  );
}

const RANGE_LUT_SIZE = 8192;
const rangeLutCache = new Map<number, Float32Array>();

function getBilateralRangeLut(sigma: number): Float32Array {
  const key = Math.round(sigma);
  const cached = rangeLutCache.get(key);
  if (cached) return cached;
  const lut = new Float32Array(RANGE_LUT_SIZE);
  const denom = 2 * key * key;
  for (let i = 0; i < RANGE_LUT_SIZE; i++) {
    lut[i] = Math.exp(-(i * 8) / denom);
  }
  rangeLutCache.set(key, lut);
  return lut;
}

/**
 * Edge-preserving painterly bilateral filter (3x3 or 5x5) using a cached Gaussian range LUT.
 * Flattens repetitive surface textures (brick grain, rug fibers, wood grain, brushstroke noise)
 * into clean, cohesive color planes while preserving strong illustration silhouettes and focal objects.
 */
export function bilateralLightSmoothPixels(
  srcData: Uint8ClampedArray,
  width: number,
  height: number,
  passes: number,
  radius: 1 | 2 = 1,
  rangeSigma: number = 32
): { data: Uint8ClampedArray; width: number; height: number } {
  let current = new Uint8ClampedArray(srcData);
  const rangeLut = getBilateralRangeLut(rangeSigma);
  const spatialSigmaSq = 2 * (radius === 2 ? 1.55 : 1.05) * (radius === 2 ? 1.55 : 1.05);

  // Precompute spatial weights for the (2*radius+1)^2 kernel
  const side = radius * 2 + 1;
  const spatialWeights = new Float32Array(side * side);
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      spatialWeights[(dy + radius) * side + (dx + radius)] = Math.exp(
        -(dx * dx + dy * dy) / spatialSigmaSq
      );
    }
  }

  for (let p = 0; p < passes; p++) {
    const next = new Uint8ClampedArray(current.length);
    for (let y = 0; y < height; y++) {
      const yMin = Math.max(-radius, -y);
      const yMax = Math.min(radius, height - 1 - y);
      for (let x = 0; x < width; x++) {
        const idx = (y * width + x) * 4;
        const r0 = current[idx];
        const g0 = current[idx + 1];
        const b0 = current[idx + 2];
        const a0 = current[idx + 3];

        let sumR = r0 * 1.4;
        let sumG = g0 * 1.4;
        let sumB = b0 * 1.4;
        let sumW = 1.4;

        const xMin = Math.max(-radius, -x);
        const xMax = Math.min(radius, width - 1 - x);

        for (let dy = yMin; dy <= yMax; dy++) {
          const nyRow = (y + dy) * width;
          const swRow = (dy + radius) * side + radius;
          for (let dx = xMin; dx <= xMax; dx++) {
            if (dx === 0 && dy === 0) continue;
            const nIdx = (nyRow + x + dx) * 4;
            const nr = current[nIdx];
            const ng = current[nIdx + 1];
            const nb = current[nIdx + 2];

            const dr = nr - r0;
            const dg = ng - g0;
            const db = nb - b0;
            const distBin = (dr * dr + dg * dg + db * db) >> 3;
            const rangeW = distBin < RANGE_LUT_SIZE ? rangeLut[distBin] : 0;
            if (rangeW < 0.015) continue;

            const w = spatialWeights[swRow + dx] * rangeW;
            sumR += nr * w;
            sumG += ng * w;
            sumB += nb * w;
            sumW += w;
          }
        }

        next[idx] = Math.round(sumR / sumW);
        next[idx + 1] = Math.round(sumG / sumW);
        next[idx + 2] = Math.round(sumB / sumW);
        next[idx + 3] = a0;
      }
    }
    current = next;
  }

  return { data: current, width, height };
}
