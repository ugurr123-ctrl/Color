import React, { useEffect, useMemo, useRef, useState } from 'react';
import { PIXEL_TEMPLATES } from '../data/pixelTemplates';
import { SVG_TEMPLATES } from '../data/svgTemplates';
import { ensureArtArtworkLoaded, isLazySvgArtwork } from '../engine/artPackageLoader';
import { decodePixelMask } from '../engine/pixelBitset';
import { SvgColorCanvas } from '../engine/SvgColorCanvas';
import { Artwork, ArtworkProgress, DecodedPixelArtwork, SvgCanvasTemplate } from '../types';

interface ArtworkPreviewProps {
  artwork: Artwork;
  progress?: ArtworkProgress;
  /** When true, always renders the live coloring canvas (showing user's filled vs uncolored regions) */
  liveProgressOnly?: boolean;
  alt: string;
  className?: string;
}

/**
 * In-memory cache of crisp rasterized thumbnails generated directly from the
 * actual completed SVG coloring regions (supports 50 to 1,500+ regions at 60fps).
 */
const completedSvgThumbnailCache = new Map<string, string>();

function parseViewBox(viewBox: string): { x: number; y: number; w: number; h: number } {
  const parts = viewBox.trim().split(/\s+/).map(Number);
  if (parts.length === 4 && parts.every(Number.isFinite) && parts[2] > 0 && parts[3] > 0) {
    return { x: parts[0], y: parts[1], w: parts[2], h: parts[3] };
  }
  return { x: 0, y: 0, w: 400, h: 480 };
}

function renderSvgTemplateToCanvas(
  canvas: HTMLCanvasElement,
  template: SvgCanvasTemplate,
  filledOverride?: Record<string, string>
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const vb = parseViewBox(template.viewBox);
  const scale = 1.5; // 600 x 720 crisp retina thumbnail resolution
  const outW = Math.round(vb.w * scale);
  const outH = Math.round(vb.h * scale);

  if (canvas.width !== outW) canvas.width = outW;
  if (canvas.height !== outH) canvas.height = outH;

  ctx.save();
  ctx.fillStyle = template.backgroundFill || '#FFFDF9';
  ctx.fillRect(0, 0, outW, outH);

  ctx.scale(scale, scale);
  ctx.translate(-vb.x, -vb.y);

  const hexByNum = new Map(template.palette.map((p) => [p.number, p.hex]));
  const isDetailed = template.regions.length >= 60;
  const outlineW = template.outlineWidth ?? (isDetailed ? 0.65 : 2.1);

  for (const region of template.regions) {
    const path2d = new Path2D(region.path);
    const completedHex = hexByNum.get(region.colorNumber) ?? '#FAF6EF';
    const isPainted = filledOverride ? Boolean(filledOverride[region.id]) : true;
    const fill = filledOverride ? (filledOverride[region.id] ?? '#FFFDF9') : completedHex;

    ctx.fillStyle = fill;
    ctx.fill(path2d, 'evenodd');

    if (isPainted) {
      // Hairline same-color join removes anti-aliased subpixel seams between adjacent regions
      ctx.strokeStyle = fill;
      ctx.lineWidth = 0.55;
      ctx.lineJoin = 'round';
      ctx.stroke(path2d);
    }

    if (filledOverride && !isPainted) {
      ctx.strokeStyle = isDetailed ? 'rgba(70, 65, 60, 0.78)' : '#363B38';
      ctx.lineWidth = outlineW;
      ctx.lineJoin = 'round';
      ctx.stroke(path2d);
    } else if (!isDetailed) {
      ctx.strokeStyle = '#363B38';
      ctx.lineWidth = outlineW;
      ctx.lineJoin = 'round';
      ctx.stroke(path2d);
    } else {
      ctx.strokeStyle = 'rgba(70, 65, 60, 0.14)';
      ctx.lineWidth = Math.min(0.55, outlineW);
      ctx.lineJoin = 'round';
      ctx.stroke(path2d);
    }
  }

  if (template.decorativeStrokes) {
    ctx.strokeStyle = '#363B38';
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const d of template.decorativeStrokes) {
      ctx.stroke(new Path2D(d));
    }
  }

  ctx.restore();
}

function getCompletedSvgThumbnailDataUrl(template: SvgCanvasTemplate): string | null {
  if (typeof document === 'undefined' || typeof Path2D === 'undefined') return null;

  const firstHex = template.palette[0]?.hex ?? '';
  const lastHex = template.palette[template.palette.length - 1]?.hex ?? '';
  const cacheKey = `${template.id}:${template.regions.length}:${template.palette.length}:${firstHex}:${lastHex}:${template.outlineWidth ?? ''}`;
  const cached = completedSvgThumbnailCache.get(cacheKey);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  renderSvgTemplateToCanvas(canvas, template);
  try {
    const url = canvas.toDataURL('image/png');
    if (completedSvgThumbnailCache.size > 48) {
      const oldestKey = completedSvgThumbnailCache.keys().next().value;
      if (oldestKey) completedSvgThumbnailCache.delete(oldestKey);
    }
    completedSvgThumbnailCache.set(cacheKey, url);
    return url;
  } catch {
    return null;
  }
}

const completedPixelThumbnailCache = new Map<string, string>();

function hexToWarmMono(hex: string): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '#EAE4DB';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const lum = 0.299 * r + 0.587 * g + 0.114 * b;
  const base = Math.round(170 + (lum / 255) * 74);
  return `rgb(${Math.min(255, base + 3)},${Math.min(255, base + 1)},${Math.max(0, base - 3)})`;
}

function getCompletedPixelThumbnailDataUrl(
  template: DecodedPixelArtwork,
  accentTint: string
): string | null {
  if (typeof document === 'undefined') return null;

  const cacheKey = `${template.id}:${template.size}:${template.palette.length}:${accentTint}`;
  const cached = completedPixelThumbnailCache.get(cacheKey);
  if (cached) return cached;

  const size = template.size;
  const srcCanvas = document.createElement('canvas');
  srcCanvas.width = size;
  srcCanvas.height = size;
  const srcCtx = srcCanvas.getContext('2d');
  if (!srcCtx) return null;

  srcCtx.fillStyle = accentTint || '#FAF6EF';
  srcCtx.fillRect(0, 0, size, size);

  const { pixels, hexByColor } = template;
  for (let r = 0; r < size; r++) {
    const rowOffset = r * size;
    for (let c = 0; c < size; c++) {
      const colorNum = pixels[rowOffset + c];
      if (colorNum === 0) continue;
      srcCtx.fillStyle = hexByColor[colorNum] ?? '#C7BCD9';
      srcCtx.fillRect(c, r, 1, 1);
    }
  }

  // Integer nearest-neighbor upscale to 256x256 so every mobile & desktop browser renders crisp pixels
  const outSize = 256;
  const outCanvas = document.createElement('canvas');
  outCanvas.width = outSize;
  outCanvas.height = outSize;
  const outCtx = outCanvas.getContext('2d');
  if (!outCtx) return null;

  outCtx.imageSmoothingEnabled = false;
  outCtx.drawImage(srcCanvas, 0, 0, outSize, outSize);

  try {
    const url = outCanvas.toDataURL('image/png');
    if (completedPixelThumbnailCache.size > 96) {
      const oldestKey = completedPixelThumbnailCache.keys().next().value;
      if (oldestKey) completedPixelThumbnailCache.delete(oldestKey);
    }
    completedPixelThumbnailCache.set(cacheKey, url);
    return url;
  } catch {
    return null;
  }
}

/**
 * Live in-progress Pixel thumbnail canvas (used only on Continue Coloring / active progress cards).
 */
const PixelThumbnailCanvas: React.FC<{
  template: DecodedPixelArtwork;
  progress?: ArtworkProgress;
  liveProgressOnly: boolean;
  accentTint: string;
  alt: string;
  className: string;
}> = ({ template, progress, liveProgressOnly, accentTint, alt, className }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = template.size;
    canvas.width = size;
    canvas.height = size;
    ctx.fillStyle = accentTint || '#FAF6EF';
    ctx.fillRect(0, 0, size, size);

    const hasProgress = Boolean(
      liveProgressOnly && progress && (progress.pixelMask || Object.keys(progress.filled).length > 0)
    );
    const mask = hasProgress
      ? decodePixelMask(progress?.pixelMask, template.pixels.length, progress?.filled, size)
      : null;

    const { pixels, hexByColor } = template;
    for (let r = 0; r < size; r++) {
      const rowOffset = r * size;
      for (let c = 0; c < size; c++) {
        const idx = rowOffset + c;
        const colorNum = pixels[idx];
        if (colorNum === 0) continue;

        const hex = hexByColor[colorNum] ?? '#C7BCD9';
        if (mask && mask[idx] !== 1) {
          ctx.fillStyle = hexToWarmMono(hex);
        } else {
          ctx.fillStyle = hex;
        }
        ctx.fillRect(c, r, 1, 1);
      }
    }
  }, [accentTint, liveProgressOnly, progress, template]);

  return (
    <canvas
      ref={canvasRef}
      aria-label={alt}
      role="img"
      className={className}
      style={{ imageRendering: template.size <= 64 ? 'pixelated' : 'auto' }}
    />
  );
};

/**
 * Live in-progress SVG thumbnail canvas using Path2D so 500-1500+ region artworks
 * never create thousands of DOM nodes inside scrollable catalog/collection grids.
 */
const LiveSvgProgressCanvas: React.FC<{
  template: SvgCanvasTemplate;
  filled: Record<string, string>;
  alt: string;
  className: string;
}> = ({ template, filled, alt, className }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    renderSvgTemplateToCanvas(canvas, template, filled);
  }, [filled, template]);

  return (
    <canvas
      ref={canvasRef}
      aria-label={alt}
      role="img"
      className={className}
    />
  );
};

export const ArtworkPreview: React.FC<ArtworkPreviewProps> = ({
  artwork,
  progress,
  liveProgressOnly = false,
  alt,
  className = 'w-full h-full object-cover',
}) => {
  const [, setLazyTick] = useState(0);
  const svgTemplate = artwork.canvasType === 'svg' ? SVG_TEMPLATES[artwork.templateId] : undefined;
  const pixelTemplate =
    artwork.canvasType === 'pixel' ? PIXEL_TEMPLATES[artwork.templateId] : undefined;

  const needsLiveLazyTemplate = Boolean(
    isLazySvgArtwork(artwork) &&
      liveProgressOnly &&
      progress &&
      Object.keys(progress.filled).length > 0 &&
      !svgTemplate
  );

  useEffect(() => {
    if (!needsLiveLazyTemplate) return;
    let active = true;
    void ensureArtArtworkLoaded(artwork).then((ok) => {
      if (ok && active) {
        setLazyTick((n) => n + 1);
      }
    });
    return () => {
      active = false;
    };
  }, [artwork, needsLiveLazyTemplate]);

  const completedThumbUrl = useMemo(() => {
    if (artwork.coverImage && !liveProgressOnly) return artwork.coverImage;
    if (!svgTemplate || liveProgressOnly) return null;
    return getCompletedSvgThumbnailDataUrl(svgTemplate);
  }, [artwork.coverImage, liveProgressOnly, svgTemplate]);

  const completedPixelThumbUrl = useMemo(() => {
    if (!pixelTemplate || liveProgressOnly) return null;
    return getCompletedPixelThumbnailDataUrl(pixelTemplate, artwork.accentTint);
  }, [artwork.accentTint, liveProgressOnly, pixelTemplate]);

  // Pixel artwork preview (cached crisp PNG for catalog cards; live canvas for in-progress cards)
  if (artwork.canvasType === 'pixel') {
    if (!pixelTemplate) return null;

    if (!liveProgressOnly && completedPixelThumbUrl) {
      return (
        <img
          src={completedPixelThumbUrl}
          alt={alt}
          className={className}
          style={{ imageRendering: pixelTemplate.size <= 64 ? 'pixelated' : 'auto' }}
        />
      );
    }

    return (
      <div
        className="w-full h-full flex items-center justify-center overflow-hidden"
        style={{ backgroundColor: artwork.accentTint }}
      >
        <PixelThumbnailCanvas
          template={pixelTemplate}
          progress={progress}
          liveProgressOnly={liveProgressOnly}
          accentTint={artwork.accentTint}
          alt={alt}
          className={className}
        />
      </div>
    );
  }

  // Fast pre-rendered completed artwork preview for lazy Art Color packs
  const useUserProgress = liveProgressOnly && progress && Object.keys(progress.filled).length > 0;
  if (!svgTemplate) {
    if (artwork.coverImage) {
      return (
        <img
          src={artwork.coverImage}
          alt={alt}
          loading="lazy"
          decoding="async"
          className={className}
        />
      );
    }
    return null;
  }
  const showCompactLiving = Boolean(
    useUserProgress && progress?.completed && artwork.mode === 'living' && svgTemplate.livingAnimations
  );

  if (showCompactLiving) {
    return (
      <div
        className="w-full h-full flex items-center justify-center overflow-hidden"
        style={{ backgroundColor: artwork.accentTint }}
        role="img"
        aria-label={alt}
      >
        <SvgColorCanvas
          template={svgTemplate}
          mode="living"
          filled={progress?.filled ?? {}}
          regionStyles={progress?.regionStyles}
          selectedColorNumber={1}
          selectedColorHex="#8C65B5"
          showNumbers={false}
          livingMotion
          compact
          animationsEnabled={false}
          hintRegionId={null}
          didDragRecently={() => true}
          onFillRegion={() => {}}
        />
      </div>
    );
  }

  if (useUserProgress && progress) {
    return (
      <div
        className="w-full h-full flex items-center justify-center overflow-hidden"
        style={{ backgroundColor: artwork.accentTint }}
      >
        <LiveSvgProgressCanvas
          template={svgTemplate}
          filled={progress.filled}
          alt={alt}
          className={className}
        />
      </div>
    );
  }

  if (completedThumbUrl) {
    return (
      <img
        src={completedThumbUrl}
        alt={alt}
        className={className}
      />
    );
  }

  // Fallback inline SVG if Path2D/canvas is unavailable
  return (
    <div
      className="w-full h-full flex items-center justify-center overflow-hidden"
      style={{ backgroundColor: artwork.accentTint }}
      role="img"
      aria-label={alt}
    >
      <svg viewBox={svgTemplate.viewBox} className="w-full h-full">
        {svgTemplate.regions.map((region) => {
          const paletteHex =
            svgTemplate.palette.find((p) => p.number === region.colorNumber)?.hex ?? '#FAF6EF';
          return (
            <path
              key={region.id}
              d={region.path}
              fill={paletteHex}
              fillRule="evenodd"
              stroke={paletteHex}
              strokeWidth={0.45}
              strokeLinejoin="round"
            />
          );
        })}
      </svg>
    </div>
  );
};
