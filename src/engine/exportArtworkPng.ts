import { PIXEL_TEMPLATES } from '../data/pixelTemplates';
import { SVG_TEMPLATES } from '../data/svgTemplates';
import { saveArtworkPngNative, shareArtworkPngNative } from '../native/nativeMediaActions';
import { ArtPaintStyle, Artwork } from '../types';
import { ensureArtArtworkLoaded, isLazySvgArtwork } from './artPackageLoader';

/**
 * Renders an SVG, Art Color (with clipped painting textures), or Pixel artwork
 * into a crisp PNG Blob suitable for both download export and native mobile share.
 */
export async function renderArtworkPngBlob(
  artwork: Artwork,
  filled: Record<string, string>,
  pixelMask?: Uint8Array,
  regionStyles?: Record<string, ArtPaintStyle>
): Promise<Blob | null> {
  try {
    if (artwork.canvasType === 'pixel') {
      const tmpl = PIXEL_TEMPLATES[artwork.templateId];
      if (!tmpl) return null;

      const outSize = 1024;
      const padding = 48;
      const boardSize = outSize - padding * 2;
      const cellPx = boardSize / tmpl.size;

      const canvas = document.createElement('canvas');
      canvas.width = outSize;
      canvas.height = outSize;
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;

      ctx.fillStyle = '#FAF6EF';
      ctx.fillRect(0, 0, outSize, outSize);
      ctx.imageSmoothingEnabled = false;

      const { size, pixels, hexByColor } = tmpl;
      for (let r = 0; r < size; r++) {
        const rowOffset = r * size;
        for (let c = 0; c < size; c++) {
          const idx = rowOffset + c;
          const colorNum = pixels[idx];
          if (colorNum === 0) continue;
          if (pixelMask && pixelMask[idx] !== 1) continue;
          ctx.fillStyle = hexByColor[colorNum] ?? '#C7BCD9';
          ctx.fillRect(
            padding + c * cellPx,
            padding + r * cellPx,
            Math.ceil(cellPx),
            Math.ceil(cellPx)
          );
        }
      }

      return await new Promise<Blob | null>((resolve) => {
        canvas.toBlob((blob) => resolve(blob), 'image/png');
      });
    }

    // SVG / Art Color / Living Art export (with clipped textures & top-layer outlines)
    if (isLazySvgArtwork(artwork) && !SVG_TEMPLATES[artwork.templateId]) {
      await ensureArtArtworkLoaded(artwork);
    }
    const tmpl = SVG_TEMPLATES[artwork.templateId];
    if (!tmpl) return null;
    const width = 900;
    const height = 1080;

    const vbParts = tmpl.viewBox.split(/\s+/).map(Number);
    const vbW = Number.isFinite(vbParts[2]) && vbParts[2] > 0 ? vbParts[2] : 400;
    const vbH = Number.isFinite(vbParts[3]) && vbParts[3] > 0 ? vbParts[3] : 480;
    const bgFill = tmpl.backgroundFill || '#FAF6EF';
    const isDetailed = tmpl.regions.length >= 60;
    const outlineStrokeW = tmpl.outlineWidth ?? (isDetailed ? 0.65 : 2.2);

    const defaultStyle = artwork.mode === 'art' ? artwork.artStyle ?? 'watercolor' : undefined;
    const clipDefs = tmpl.regions
      .filter((reg) => Boolean(regionStyles?.[reg.id] ?? defaultStyle))
      .map(
        (reg) =>
          `<clipPath id="exp-cp-${reg.id}"><path d="${reg.path}" clip-rule="evenodd"/></clipPath>`
      )
      .join('');

    const styleDefs = `
      <radialGradient id="exp-wc-grad" cx="38%" cy="34%" r="68%">
        <stop offset="0%" stop-color="#FFFDF9" stop-opacity="0.34"/>
        <stop offset="56%" stop-color="#FFFFFF" stop-opacity="0.06"/>
        <stop offset="100%" stop-color="#261C30" stop-opacity="0.26"/>
      </radialGradient>
      <pattern id="exp-wc-tex" width="24" height="24" patternUnits="userSpaceOnUse">
        <circle cx="5" cy="6" r="4.2" fill="#FFFDF9" opacity="0.2"/>
        <circle cx="17" cy="12" r="5.6" fill="#2A2033" opacity="0.07"/>
      </pattern>
      <radialGradient id="exp-ps-grad" cx="46%" cy="42%" r="64%">
        <stop offset="0%" stop-color="#FFFDF9" stop-opacity="0.24"/>
        <stop offset="100%" stop-color="#4A3F4B" stop-opacity="0.1"/>
      </radialGradient>
      <pattern id="exp-ps-tex" width="12" height="12" patternUnits="userSpaceOnUse">
        <circle cx="2" cy="2.5" r="1.15" fill="#FFFDF9" opacity="0.54"/>
        <circle cx="10.2" cy="6.2" r="1.2" fill="#FFFDF9" opacity="0.48"/>
        <path d="M 0 11 L 12 1" stroke="#FFFDF9" stroke-width="1.35" opacity="0.26"/>
      </pattern>
      <pattern id="exp-pn-tex" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(34)">
        <line x1="0" y1="1.6" x2="9" y2="1.6" stroke="#FFFDF6" stroke-width="1.25" opacity="0.52"/>
        <line x1="0" y1="4.4" x2="9" y2="4.4" stroke="#2D2824" stroke-width="0.75" opacity="0.2"/>
      </pattern>
      <linearGradient id="exp-ol-grad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.24"/>
        <stop offset="100%" stop-color="#1E1726" stop-opacity="0.24"/>
      </linearGradient>
      <pattern id="exp-ol-tex" width="24" height="16" patternUnits="userSpaceOnUse" patternTransform="rotate(-14)">
        <path d="M -2 4.5 Q 12 0.8 26 4.5" fill="none" stroke="#FFFFFF" stroke-width="2.4" stroke-linecap="round" opacity="0.34"/>
        <path d="M -2 7.4 Q 12 3.8 26 7.4" fill="none" stroke="#221A2B" stroke-width="1.35" stroke-linecap="round" opacity="0.18"/>
      </pattern>
    `;

    const fillLayers = tmpl.regions
      .map((reg) => {
        const fill =
          filled[reg.id] ??
          tmpl.palette.find((p) => p.number === reg.colorNumber)?.hex ??
          '#FFFDF9';
        const style = regionStyles?.[reg.id] ?? defaultStyle;
        let overlay = '';
        if (style === 'watercolor') {
          overlay = `<g clip-path="url(#exp-cp-${reg.id})"><path d="${reg.path}" fill-rule="evenodd" fill="url(#exp-wc-grad)"/><path d="${reg.path}" fill-rule="evenodd" fill="url(#exp-wc-tex)"/><path d="${reg.path}" fill="none" stroke="${fill}" stroke-width="6.5" stroke-opacity="0.44"/></g>`;
        } else if (style === 'pastel') {
          overlay = `<g clip-path="url(#exp-cp-${reg.id})"><path d="${reg.path}" fill-rule="evenodd" fill="url(#exp-ps-grad)"/><path d="${reg.path}" fill-rule="evenodd" fill="url(#exp-ps-tex)"/><path d="${reg.path}" fill="none" stroke="#FFFDF9" stroke-width="4.8" stroke-opacity="0.34"/></g>`;
        } else if (style === 'pencil') {
          overlay = `<g clip-path="url(#exp-cp-${reg.id})"><path d="${reg.path}" fill-rule="evenodd" fill="url(#exp-pn-tex)"/></g>`;
        } else if (style === 'oil') {
          overlay = `<g clip-path="url(#exp-cp-${reg.id})"><path d="${reg.path}" fill-rule="evenodd" fill="url(#exp-ol-tex)"/><path d="${reg.path}" fill-rule="evenodd" fill="url(#exp-ol-grad)"/><path d="${reg.path}" fill="none" stroke="#FFFFFF" stroke-width="3.2" stroke-opacity="0.28"/></g>`;
        }
        return `<path d="${reg.path}" fill="${fill}" fill-rule="evenodd" stroke="${fill}" stroke-width="0.45" stroke-linejoin="round"/>${overlay}`;
      })
      .join('');

    const outlineOpacity = isDetailed ? 0.14 : 1;
    const outlineColor = isDetailed ? '#46413C' : '#363B38';
    const outlines = tmpl.regions
      .map(
        (reg) =>
          `<path d="${reg.path}" fill="none" stroke="${outlineColor}" stroke-opacity="${outlineOpacity}" stroke-width="${outlineStrokeW}" stroke-linejoin="round"/>`
      )
      .join('');

    const strokes = (tmpl.decorativeStrokes ?? [])
      .map(
        (d) =>
          `<path d="${d}" fill="none" stroke="#363B38" stroke-width="2.2" stroke-linecap="round"/>`
      )
      .join('');

    const svgMarkup = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${tmpl.viewBox}"><defs>${styleDefs}${clipDefs}</defs><rect width="${vbW}" height="${vbH}" fill="${bgFill}"/>${fillLayers}${outlines}${strokes}</svg>`;

    const svgBlob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);

    return await new Promise<Blob | null>((resolve) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(url);
          resolve(null);
          return;
        }
        ctx.fillStyle = '#FAF6EF';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        URL.revokeObjectURL(url);
        canvas.toBlob((blob) => resolve(blob), 'image/png');
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        resolve(null);
      };
      img.src = url;
    });
  } catch {
    return null;
  }
}

/**
 * Exports the user's finished SVG, Art Color (with clipped painting textures),
 * or Pixel artwork directly to a crisp PNG file.
 */
export async function exportArtworkAsPng(
  artwork: Artwork,
  filled: Record<string, string>,
  filename: string,
  pixelMask?: Uint8Array,
  regionStyles?: Record<string, ArtPaintStyle>
): Promise<boolean> {
  const blob = await renderArtworkPngBlob(artwork, filled, pixelMask, regionStyles);
  if (!blob) return false;

  // Prefer native Capacitor Filesystem save on iOS/Android
  const nativeSave = await saveArtworkPngNative(blob, filename);
  if (nativeSave.handled) {
    return nativeSave.ok;
  }

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${filename}.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  return true;
}

/**
 * Shares a completed artwork via native Capacitor Share Sheet (iOS/Android) or
 * Web Share API (with PNG file attachment when supported), falling back cleanly to clipboard copy.
 */
export async function shareCompletedArtwork(
  artwork: Artwork,
  title: string,
  filled: Record<string, string>,
  pixelMask?: Uint8Array,
  regionStyles?: Record<string, ArtPaintStyle>,
  customShareText?: string
): Promise<'shared' | 'copied'> {
  const shareText = customShareText ?? `Colorlune — ${title} (100%)`;
  try {
    const blob = await renderArtworkPngBlob(artwork, filled, pixelMask, regionStyles);

    // Prefer native iOS Share Sheet / Android Share Intent via @capacitor/share + @capacitor/filesystem
    const nativeShare = await shareArtworkPngNative(
      blob,
      `colorlune-${artwork.id}`,
      `Colorlune — ${title}`,
      shareText
    );
    if (nativeShare.handled) {
      return nativeShare.outcome === 'shared' ? 'shared' : 'copied';
    }

    if (blob && typeof navigator !== 'undefined' && navigator.share) {
      const file = new File([blob], `colorlune-${artwork.id}.png`, { type: 'image/png' });
      const nav = navigator as Navigator & {
        canShare?: (data: ShareData) => boolean;
      };
      if (nav.canShare && nav.canShare({ files: [file] })) {
        await navigator.share({
          title: `Colorlune — ${title}`,
          text: shareText,
          files: [file],
        });
        return 'shared';
      }
      await navigator.share({
        title: `Colorlune — ${title}`,
        text: shareText,
      });
      return 'shared';
    }
  } catch {
    // Fall back to clipboard if user canceled or share API unavailable
  }

  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      await navigator.clipboard.writeText(shareText);
    }
  } catch {
    // Ignore clipboard restrictions in sandboxed iframes
  }
  return 'copied';
}
