import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Film, Pause, Play, RotateCcw, X } from 'lucide-react';
import { PIXEL_TEMPLATES } from '../data/pixelTemplates';
import { SVG_TEMPLATES } from '../data/svgTemplates';
import { ensureArtArtworkLoaded, isLazySvgArtwork } from '../engine/artPackageLoader';
import { decodePixelMask } from '../engine/pixelBitset';
import { SvgColorCanvas } from '../engine/SvgColorCanvas';
import { useTranslation } from '../i18n/I18nContext';
import {
  ArtPaintStyle,
  Artwork,
  ArtworkProgress,
  ColoringHistoryStep,
  DecodedPixelArtwork,
} from '../types';

interface TimelapseReplayModalProps {
  open: boolean;
  artwork: Artwork;
  progress?: ArtworkProgress;
  onClose: () => void;
}

type ReplaySpeed = 1 | 2 | 4;

/**
 * High-speed miniature/full canvas for Pixel Timelapse frames (supports 16x16 to 128x128 cleanly).
 */
const PixelTimelapseCanvas: React.FC<{
  template: DecodedPixelArtwork;
  mask: Uint8Array;
  isAtEnd: boolean;
}> = ({ template, mask, isAtEnd }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const outSize = 512;
    canvas.width = outSize;
    canvas.height = outSize;
    ctx.fillStyle = '#FAF6EF';
    ctx.fillRect(0, 0, outSize, outSize);

    const size = template.size;
    const cell = outSize / size;
    const { pixels, hexByColor } = template;

    for (let r = 0; r < size; r++) {
      const rowOffset = r * size;
      for (let c = 0; c < size; c++) {
        const idx = rowOffset + c;
        const colorNum = pixels[idx];
        if (colorNum === 0) continue;

        if (mask[idx] === 1) {
          ctx.fillStyle = hexByColor[colorNum] ?? '#C7BCD9';
        } else {
          ctx.fillStyle = (r + c) % 2 === 0 ? '#FFFDF9' : '#F3ECE2';
        }
        ctx.fillRect(c * cell, r * cell, Math.ceil(cell), Math.ceil(cell));
      }
    }

    // Hide grid lines cleanly once completed at 100%
    if (!isAtEnd && size <= 32) {
      ctx.strokeStyle = 'rgba(54, 59, 56, 0.1)';
      ctx.lineWidth = 1;
      for (let i = 0; i <= size; i++) {
        const pos = Math.round(i * cell) + 0.5;
        ctx.beginPath();
        ctx.moveTo(pos, 0);
        ctx.lineTo(pos, outSize);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, pos);
        ctx.lineTo(outSize, pos);
        ctx.stroke();
      }
    }
  }, [isAtEnd, mask, template]);

  return (
    <canvas
      ref={canvasRef}
      className="w-full h-full object-contain rounded-[20px]"
      style={{ imageRendering: 'pixelated' }}
    />
  );
};

/**
 * Interactive Timelapse Replay modal that replays the user's real recorded
 * coloring session step-by-step for Classic, Pixel, Art Color, and Living Art.
 */
export const TimelapseReplayModal: React.FC<TimelapseReplayModalProps> = ({
  open,
  artwork,
  progress,
  onClose,
}) => {
  const { t, getArtworkTitle } = useTranslation();
  const artworkTitle = getArtworkTitle(artwork);
  const isPixel = artwork.canvasType === 'pixel';
  const [lazyTemplateTick, setLazyTemplateTick] = useState(0);
  const svgTemplate = !isPixel ? SVG_TEMPLATES[artwork.templateId] : undefined;
  const pixelTemplate = isPixel ? PIXEL_TEMPLATES[artwork.templateId] : undefined;

  useEffect(() => {
    if (!open || isPixel || svgTemplate || !isLazySvgArtwork(artwork)) return;
    let active = true;
    void ensureArtArtworkLoaded(artwork).then((ok) => {
      if (ok && active) {
        setLazyTemplateTick((n) => n + 1);
      }
    });
    return () => {
      active = false;
    };
  }, [artwork, isPixel, open, svgTemplate]);

  // Keep lint happy that lazyTemplateTick drives recomputation when SVG_TEMPLATES populates
  void lazyTemplateTick;

  // Build ordered timeline steps from recorded session history (or reconstruct deterministically for legacy/seeded items)
  const steps: ColoringHistoryStep[] = useMemo(() => {
    const recorded = progress?.historySteps ?? [];

    if (!isPixel && svgTemplate) {
      const validRecorded = recorded.filter(
        (s): s is Extract<ColoringHistoryStep, { kind: 'svg' }> =>
          s.kind === 'svg' && s.regionIds.length > 0
      );
      if (validRecorded.length > 0) {
        // Append any missing filled regions (e.g. from pre-v3 sessions) so replay always reaches 100%
        const covered = new Set<string>();
        validRecorded.forEach((s) => s.regionIds.forEach((id) => covered.add(id)));
        const extras: ColoringHistoryStep[] = [];
        const filled = progress?.filled ?? {};
        for (const reg of svgTemplate.regions) {
          if (filled[reg.id] && !covered.has(reg.id)) {
            extras.push({
              kind: 'svg',
              regionIds: [reg.id],
              hex: filled[reg.id],
              style: progress?.regionStyles?.[reg.id],
              ts: progress?.lastUpdated ?? Date.now(),
            });
          }
        }
        return [...validRecorded, ...extras];
      }

      // Deterministic fallback ordered by palette number
      const filled = progress?.filled ?? {};
      const byPalette = [...svgTemplate.regions]
        .filter((r) => Boolean(filled[r.id]))
        .sort((a, b) => a.colorNumber - b.colorNumber);
      return byPalette.map((reg) => ({
        kind: 'svg' as const,
        regionIds: [reg.id],
        hex: filled[reg.id],
        style: progress?.regionStyles?.[reg.id],
        ts: progress?.lastUpdated ?? Date.now(),
      }));
    }

    if (isPixel && pixelTemplate) {
      const validRecorded = recorded.filter(
        (s): s is Extract<ColoringHistoryStep, { kind: 'pixel' }> =>
          s.kind === 'pixel' && s.indices.length > 0
      );
      const fullMask = decodePixelMask(
        progress?.pixelMask,
        pixelTemplate.pixels.length,
        progress?.filled,
        pixelTemplate.size
      );

      if (validRecorded.length >= 2) {
        // Ensure final mask completeness
        const covered = new Uint8Array(pixelTemplate.pixels.length);
        validRecorded.forEach((s) => s.indices.forEach((idx) => (covered[idx] = 1)));
        const missing: number[] = [];
        for (let i = 0; i < fullMask.length; i++) {
          if (fullMask[i] === 1 && covered[i] !== 1) missing.push(i);
        }
        if (missing.length > 0) {
          return [
            ...validRecorded,
            {
              kind: 'pixel',
              indices: missing,
              colorNumber: pixelTemplate.pixels[missing[0]] || 1,
              ts: progress?.lastUpdated ?? Date.now(),
            },
          ];
        }
        return validRecorded;
      }

      // Group painted pixels by palette color into ~24 crisp animated chunks
      const chunks: ColoringHistoryStep[] = [];
      for (const color of pixelTemplate.palette) {
        const indicesForColor: number[] = [];
        for (let i = 0; i < pixelTemplate.pixels.length; i++) {
          if (pixelTemplate.pixels[i] === color.number && fullMask[i] === 1) {
            indicesForColor.push(i);
          }
        }
        if (indicesForColor.length === 0) continue;
        const perChunk = Math.max(1, Math.ceil(indicesForColor.length / 4));
        for (let offset = 0; offset < indicesForColor.length; offset += perChunk) {
          chunks.push({
            kind: 'pixel',
            indices: indicesForColor.slice(offset, offset + perChunk),
            colorNumber: color.number,
            ts: progress?.lastUpdated ?? Date.now(),
          });
        }
      }
      return chunks;
    }

    return [];
  }, [isPixel, pixelTemplate, progress, svgTemplate]);

  const totalSteps = steps.length;
  const [currentStep, setCurrentStep] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [speed, setSpeed] = useState<ReplaySpeed>(1);

  useEffect(() => {
    if (!open) return;
    setCurrentStep(0);
    setIsPlaying(true);
    setSpeed(1);
  }, [open, artwork.id]);

  useEffect(() => {
    if (!open || !isPlaying || totalSteps === 0) return;
    if (currentStep >= totalSteps) {
      setIsPlaying(false);
      return;
    }
    const baseMs = totalSteps > 40 ? 110 : totalSteps > 20 ? 190 : 300;
    const intervalMs = Math.max(45, Math.round(baseMs / speed));
    const timer = window.setTimeout(() => {
      setCurrentStep((prev) => Math.min(totalSteps, prev + 1));
    }, intervalMs);
    return () => window.clearTimeout(timer);
  }, [currentStep, isPlaying, open, speed, totalSteps]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === ' ') {
        e.preventDefault();
        setIsPlaying((v) => {
          if (!v && currentStep >= totalSteps) setCurrentStep(0);
          return !v;
        });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentStep, onClose, open, totalSteps]);

  // Compute reconstructed frame at `currentStep`
  const { frameFilled, frameStyles, framePixelMask } = useMemo(() => {
    if (!isPixel) {
      const f: Record<string, string> = {};
      const st: Record<string, ArtPaintStyle> = {};
      for (let i = 0; i < currentStep && i < steps.length; i++) {
        const s = steps[i];
        if (s.kind === 'svg') {
          for (const rid of s.regionIds) {
            f[rid] = s.hex;
            if (s.style) st[rid] = s.style;
          }
        }
      }
      return { frameFilled: f, frameStyles: st, framePixelMask: new Uint8Array(0) };
    }

    const mask = new Uint8Array(pixelTemplate?.pixels.length ?? 0);
    for (let i = 0; i < currentStep && i < steps.length; i++) {
      const s = steps[i];
      if (s.kind === 'pixel') {
        for (const idx of s.indices) {
          mask[idx] = 1;
        }
      }
    }
    return { frameFilled: {}, frameStyles: {}, framePixelMask: mask };
  }, [currentStep, isPixel, pixelTemplate?.pixels.length, steps]);

  if (!open) return null;

  const isAtEnd = totalSteps > 0 && currentStep >= totalSteps;
  const pct = totalSteps > 0 ? Math.round((currentStep / totalSteps) * 100) : 100;

  const handleTogglePlay = () => {
    if (isAtEnd) {
      setCurrentStep(0);
      setIsPlaying(true);
    } else {
      setIsPlaying((v) => !v);
    }
  };

  const handleRestart = () => {
    setCurrentStep(0);
    setIsPlaying(true);
  };

  return (
    <div
      className="fixed inset-0 z-[65] bg-[#363B38]/45 backdrop-blur-sm flex items-center justify-center p-4 pt-safe pb-safe"
      role="dialog"
      aria-modal="true"
      aria-label={`${t('timelapse.title')} — ${artworkTitle}`}
    >
      <div className="w-full max-w-md rounded-[32px] bg-[#FAF6EF] border border-[#EAE2D6] shadow-cozy-lg overflow-hidden flex flex-col max-h-[92dvh]">
        {/* Header */}
        <div className="px-5 pt-4 pb-3 flex items-center justify-between gap-3 border-b border-[#EAE2D6]/80">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#8C65B5]">
              <Film className="w-3.5 h-3.5" />
              <span>{t('timelapse.title')}</span>
            </div>
            <h2 className="font-display font-bold text-lg text-[#363B38] truncate">
              {artworkTitle}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t('action.close')}
            className="min-h-[44px] min-w-[44px] rounded-full bg-[#FFFDF9] border border-[#EAE2D6] shadow-cozy-sm flex items-center justify-center text-[#545B57] hover:bg-[#F3ECE1] shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Canvas Frame */}
        <div className="p-4 flex-1 min-h-0 flex items-center justify-center">
          <div
            dir="ltr"
            className="w-full max-w-[330px] rounded-[26px] bg-[#FFFDF9] p-3 border border-[#EAE2D6] shadow-cozy-sm"
          >
            <div
              className={`${isPixel ? 'aspect-square' : 'aspect-[5/6]'} w-full flex items-center justify-center`}
            >
              {isPixel && pixelTemplate ? (
                <PixelTimelapseCanvas
                  template={pixelTemplate}
                  mask={framePixelMask}
                  isAtEnd={isAtEnd}
                />
              ) : svgTemplate ? (
                <SvgColorCanvas
                  template={svgTemplate}
                  mode={artwork.mode}
                  filled={frameFilled}
                  regionStyles={frameStyles}
                  selectedColorNumber={1}
                  selectedColorHex="#8C65B5"
                  showNumbers={false}
                  livingMotion={isAtEnd && artwork.mode === 'living'}
                  animationsEnabled={false}
                  hintRegionId={null}
                  didDragRecently={() => true}
                  onFillRegion={() => {}}
                  ariaLabel={t('studio.canvasAria', { title: artworkTitle })}
                />
              ) : null}
            </div>
          </div>
        </div>

        {/* Scrub Bar + Playback Controls */}
        <div className="px-5 pb-5 pt-1 space-y-3">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs text-[#6C736F] tabular-nums">
              <span>
                {t('timelapse.stepCount', { current: currentStep, total: totalSteps })}
              </span>
              <span className="font-semibold text-[#363B38]">{pct}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={Math.max(1, totalSteps)}
              value={currentStep}
              onChange={(e) => {
                setIsPlaying(false);
                setCurrentStep(Number(e.target.value));
              }}
              aria-label={t('timelapse.scrub')}
              className="w-full accent-[#8C65B5] cursor-pointer"
            />
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleTogglePlay}
                className="min-h-[44px] px-5 rounded-2xl bg-[#8C65B5] hover:bg-[#744E9D] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 shadow-cozy-sm active:scale-95 transition-all"
              >
                {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                <span>
                  {isPlaying
                    ? t('celebration.pause')
                    : isAtEnd
                      ? t('celebration.replay')
                      : t('celebration.animate')}
                </span>
              </button>

              <button
                type="button"
                onClick={handleRestart}
                aria-label={t('celebration.replay')}
                className="min-h-[44px] min-w-[44px] rounded-2xl bg-[#FFFDF9] hover:bg-[#F3ECE1] border border-[#EAE2D6] text-[#545B57] flex items-center justify-center active:scale-95 transition-all"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>

            {/* Speed Selector: 1x / 2x / 4x */}
            <div
              className="inline-flex items-center gap-1 p-1 rounded-2xl bg-[#FFFDF9] border border-[#EAE2D6]"
              role="group"
              aria-label={t('timelapse.speed')}
            >
              {([1, 2, 4] as ReplaySpeed[]).map((sp) => (
                <button
                  key={sp}
                  type="button"
                  onClick={() => setSpeed(sp)}
                  className={`min-h-[36px] px-2.5 rounded-xl text-xs font-bold tabular-nums transition-colors ${
                    speed === sp
                      ? 'bg-[#EFEAF7] text-[#8C65B5]'
                      : 'text-[#6C736F] hover:text-[#363B38]'
                  }`}
                >
                  {sp}×
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
