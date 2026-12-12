import React, { useEffect, useId, useRef, useState } from 'react';
import {
  AnimationSpeed,
  ArtPaintStyle,
  ColoringMode,
  SvgCanvasTemplate,
} from '../types';
import {
  getRegionAnimationProps,
  LivingAnimationLayers,
} from './LivingAnimationLayers';

interface PaintBurst {
  id: string;
  regionId: string;
  x: number;
  y: number;
  color: string;
  style: ArtPaintStyle | 'classic';
}

interface SvgColorCanvasProps {
  template: SvgCanvasTemplate;
  mode: ColoringMode;
  filled: Record<string, string>;
  /** Per-region painting styles (for Art Color textured rendering) */
  regionStyles?: Record<string, ArtPaintStyle>;
  /** Currently active brush style in Art Color mode */
  activeArtStyle?: ArtPaintStyle;
  selectedColorNumber: number;
  selectedColorHex: string;
  showNumbers: boolean;
  livingMotion: boolean;
  /** Pauses all Living Art layers cleanly in place */
  livingPaused?: boolean;
  /** Incrementing this restarts all Living Art animations from frame 0 */
  livingReplayKey?: number;
  /** Reduces particle density slightly for miniature Collection thumbnails */
  compact?: boolean;
  animationsEnabled?: boolean;
  animationSpeed?: AnimationSpeed;
  /** Current viewport zoom scale so tiny detail labels stay uncluttered at 1x and fade in on zoom */
  zoomScale?: number;
  hintRegionId: string | null;
  didDragRecently: () => boolean;
  onFillRegion: (regionId: string, hex: string, style?: ArtPaintStyle) => void;
  onWrongRegionTap?: (expectedNumber: number) => void;
  ariaLabel?: string;
}

const SPEED_DURATION_MS: Record<AnimationSpeed, number> = {
  calm: 820,
  normal: 580,
  brisk: 360,
};

/**
 * Pure, data-driven SVG region coloring engine powering Classic Color,
 * Art Color (Watercolor, Soft Pastel, Colored Pencil, Oil Paint), and
 * Living Art (layered 100%-activated animations with outline preservation).
 */
export const SvgColorCanvas: React.FC<SvgColorCanvasProps> = ({
  template,
  mode,
  filled,
  regionStyles,
  activeArtStyle = 'watercolor',
  selectedColorNumber,
  selectedColorHex,
  showNumbers,
  livingMotion,
  livingPaused = false,
  livingReplayKey = 0,
  compact = false,
  animationsEnabled = true,
  animationSpeed = 'normal',
  zoomScale = 1,
  hintRegionId,
  didDragRecently,
  onFillRegion,
  onWrongRegionTap,
  ariaLabel,
}) => {
  const uid = useId().replace(/:/g, '');
  const svgRef = useRef<SVGSVGElement | null>(null);
  const timersRef = useRef<Set<number>>(new Set());
  const [bursts, setBursts] = useState<PaintBurst[]>([]);
  const [wrongRegionId, setWrongRegionId] = useState<string | null>(null);

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((id) => window.clearTimeout(id));
      timers.clear();
    };
  }, []);

  const [isPageHidden, setIsPageHidden] = useState<boolean>(
    typeof document !== 'undefined' ? document.hidden : false
  );

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const onVisibility = () => setIsPageHidden(document.hidden);
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  const isArtTexturedMode = mode === 'art';
  const isDetailedArtwork = template.regions.length >= 60;
  const animDurationMs = SPEED_DURATION_MS[animationSpeed] ?? 580;
  const vbParts = template.viewBox.trim().split(/\s+/).map(Number);
  const vbX = vbParts.length === 4 && Number.isFinite(vbParts[0]) ? vbParts[0] : 0;
  const vbY = vbParts.length === 4 && Number.isFinite(vbParts[1]) ? vbParts[1] : 0;
  const vbW = vbParts.length === 4 && vbParts[2] > 0 ? vbParts[2] : 400;
  const vbH = vbParts.length === 4 && vbParts[3] > 0 ? vbParts[3] : 480;

  // Living Art animations activate cleanly once coloring reaches 100%, and pause automatically in background
  const isFullyColored = Object.keys(filled).length >= template.regions.length;
  const isLivingActive = livingMotion && isFullyColored;
  const effectiveLivingPaused = livingPaused || isPageHidden;
  const hasRichLivingLayers = Boolean(template.livingAnimations?.layers.length);
  const showFallbackAmbientParticles = isLivingActive && !hasRichLivingLayers;

  // O(1) burst lookup per region & minimal clipPath set for 60fps on 500-1500+ region artworks
  const burstsByRegion = new Map<string, PaintBurst[]>();
  for (const b of bursts) {
    const arr = burstsByRegion.get(b.regionId);
    if (arr) arr.push(b);
    else burstsByRegion.set(b.regionId, [b]);
  }

  const livingClipIds = new Set<string>();
  if (isLivingActive && template.livingAnimations?.layers) {
    for (const layer of template.livingAnimations.layers) {
      if ('clipRegionId' in layer && layer.clipRegionId) {
        livingClipIds.add(layer.clipRegionId);
      }
    }
  }

  const watercolorTexId = `tex-wc-${uid}`;
  const watercolorWashGradId = `grad-wc-${uid}`;
  const pastelTexId = `tex-ps-${uid}`;
  const pastelGlowGradId = `grad-ps-${uid}`;
  const pencilTexId = `tex-pn-${uid}`;
  const pencilTexAltId = `tex-pn-alt-${uid}`;
  const oilTexId = `tex-ol-${uid}`;
  const oilTexAltId = `tex-ol-alt-${uid}`;
  const oilSheenGradId = `grad-ol-${uid}`;

  const getSvgCoords = (
    e: React.MouseEvent<SVGPathElement>,
    fallbackX: number,
    fallbackY: number
  ): { x: number; y: number } => {
    const svg = svgRef.current;
    if (!svg) return { x: fallbackX, y: fallbackY };
    try {
      const ctm = svg.getScreenCTM();
      if (!ctm) return { x: fallbackX, y: fallbackY };
      const pt = svg.createSVGPoint();
      pt.x = e.clientX;
      pt.y = e.clientY;
      const local = pt.matrixTransform(ctm.inverse());
      return { x: local.x, y: local.y };
    } catch {
      return { x: fallbackX, y: fallbackY };
    }
  };

  const triggerFill = (
    regionId: string,
    hex: string,
    x: number,
    y: number,
    style: ArtPaintStyle | 'classic'
  ) => {
    if (animationsEnabled) {
      const burstId = `${regionId}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setBursts((prev) => [...prev.slice(-5), { id: burstId, regionId, x, y, color: hex, style }]);
      const tid = window.setTimeout(() => {
        timersRef.current.delete(tid);
        setBursts((prev) => prev.filter((b) => b.id !== burstId));
      }, animDurationMs + 140);
      timersRef.current.add(tid);
    }
    onFillRegion(regionId, hex, style === 'classic' ? undefined : style);
  };

  const handleRegionClick = (
    e: React.MouseEvent<SVGPathElement>,
    regionId: string,
    colorNumber: number,
    labelX: number,
    labelY: number
  ) => {
    e.stopPropagation();
    if (didDragRecently()) return;

    const pt = getSvgCoords(e, labelX, labelY);

    // Already painted regions stay locked unless re-styling an Art Color region with its matching color
    if (filled[regionId]) {
      if (isArtTexturedMode && colorNumber === selectedColorNumber) {
        const currentStyle = regionStyles?.[regionId];
        if (currentStyle !== activeArtStyle) {
          triggerFill(regionId, selectedColorHex, pt.x, pt.y, activeArtStyle);
        }
      }
      return;
    }

    // Strictly enforce matching palette color number across Classic, Art Color, and Living Art
    if (colorNumber !== selectedColorNumber) {
      setWrongRegionId(regionId);
      onWrongRegionTap?.(colorNumber);
      const tid = window.setTimeout(() => {
        timersRef.current.delete(tid);
        setWrongRegionId((curr) => (curr === regionId ? null : curr));
      }, 360);
      timersRef.current.add(tid);
      return;
    }

    triggerFill(regionId, selectedColorHex, pt.x, pt.y, isArtTexturedMode ? activeArtStyle : 'classic');
  };

  const hintRegion = hintRegionId
    ? template.regions.find((r) => r.id === hintRegionId)
    : undefined;

  return (
    <svg
      ref={svgRef}
      viewBox={template.viewBox}
      className={`w-full h-full select-none touch-none ${effectiveLivingPaused ? 'living-paused' : ''}`}
      style={{ '--art-anim-dur': `${animDurationMs}ms`, direction: 'ltr' } as React.CSSProperties}
      role="img"
      aria-label={ariaLabel ?? template.id}
    >
      <defs>
        {/* 1) WATERCOLOR: Soft luminous wash, subtle cold-press paper granulation & wet-edge pooling */}
        <radialGradient id={watercolorWashGradId} cx="38%" cy="34%" r="68%">
          <stop offset="0%" stopColor="#FFFDF9" stopOpacity="0.34" />
          <stop offset="56%" stopColor="#FFFFFF" stopOpacity="0.06" />
          <stop offset="86%" stopColor="#3B2E46" stopOpacity="0.11" />
          <stop offset="100%" stopColor="#261C30" stopOpacity="0.26" />
        </radialGradient>
        <pattern id={watercolorTexId} width="24" height="24" patternUnits="userSpaceOnUse">
          <circle cx="5" cy="6" r="4.2" fill="#FFFDF9" opacity="0.2" />
          <circle cx="17" cy="12" r="5.6" fill="#2A2033" opacity="0.07" />
          <circle cx="9.5" cy="19.5" r="3.4" fill="#FFFDF9" opacity="0.15" />
          <circle cx="20" cy="4" r="2.6" fill="#2A2033" opacity="0.06" />
          <circle cx="14" cy="21" r="1.4" fill="#FFFDF9" opacity="0.18" />
        </pattern>

        {/* 2) SOFT PASTEL: Powdery chalk tooth, velvety stipple & gentle dreamy surface blend */}
        <radialGradient id={pastelGlowGradId} cx="46%" cy="42%" r="64%">
          <stop offset="0%" stopColor="#FFFDF9" stopOpacity="0.24" />
          <stop offset="68%" stopColor="#FFF8F1" stopOpacity="0.06" />
          <stop offset="100%" stopColor="#4A3F4B" stopOpacity="0.1" />
        </radialGradient>
        <pattern id={pastelTexId} width="12" height="12" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2.5" r="1.15" fill="#FFFDF9" opacity="0.54" />
          <circle cx="7.5" cy="1.8" r="0.85" fill="#3B3538" opacity="0.09" />
          <circle cx="10.2" cy="6.2" r="1.2" fill="#FFFDF9" opacity="0.48" />
          <circle cx="4.5" cy="8.8" r="0.95" fill="#3B3538" opacity="0.08" />
          <circle cx="8.8" cy="10.5" r="0.9" fill="#FFFDF9" opacity="0.44" />
          <circle cx="1.6" cy="9.4" r="0.7" fill="#FFFDF9" opacity="0.36" />
          <path d="M 0 11 L 12 1" stroke="#FFFDF9" strokeWidth="1.35" opacity="0.26" />
        </pattern>

        {/* 3) COLORED PENCIL: Fine directional strokes, subtle cross-shading & natural cream paper grain */}
        <pattern
          id={pencilTexId}
          width="9"
          height="9"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(34)"
        >
          <line x1="0" y1="1.6" x2="9" y2="1.6" stroke="#FFFDF6" strokeWidth="1.25" opacity="0.52" />
          <line x1="0" y1="4.4" x2="9" y2="4.4" stroke="#2D2824" strokeWidth="0.75" opacity="0.2" />
          <line x1="0" y1="7.2" x2="9" y2="7.2" stroke="#FFFDF6" strokeWidth="0.95" opacity="0.36" />
          <line x1="2.5" y1="0" x2="5.2" y2="9" stroke="#2D2824" strokeWidth="0.4" opacity="0.1" />
        </pattern>
        <pattern
          id={pencilTexAltId}
          width="9"
          height="9"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(-28)"
        >
          <line x1="0" y1="1.8" x2="9" y2="1.8" stroke="#FFFDF6" strokeWidth="1.2" opacity="0.48" />
          <line x1="0" y1="4.6" x2="9" y2="4.6" stroke="#2D2824" strokeWidth="0.75" opacity="0.19" />
          <line x1="0" y1="7.5" x2="9" y2="7.5" stroke="#FFFDF6" strokeWidth="0.9" opacity="0.34" />
          <line x1="6" y1="0" x2="3.2" y2="9" stroke="#2D2824" strokeWidth="0.4" opacity="0.09" />
        </pattern>

        {/* 4) OIL PAINTING: Rich layered impasto brushwork, tactile paint ridges & warm gallery depth */}
        <linearGradient id={oilSheenGradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.24" />
          <stop offset="44%" stopColor="#FFFFFF" stopOpacity="0.02" />
          <stop offset="100%" stopColor="#1E1726" stopOpacity="0.24" />
        </linearGradient>
        <pattern
          id={oilTexId}
          width="24"
          height="16"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(-14)"
        >
          <path d="M -2 4.5 Q 12 0.8 26 4.5" fill="none" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" opacity="0.34" />
          <path d="M -2 7.4 Q 12 3.8 26 7.4" fill="none" stroke="#221A2B" strokeWidth="1.35" strokeLinecap="round" opacity="0.18" />
          <path d="M -2 12.6 Q 12 8.8 26 12.6" fill="none" stroke="#FFFFFF" strokeWidth="1.9" strokeLinecap="round" opacity="0.26" />
          <path d="M -2 15 Q 12 11.4 26 15" fill="none" stroke="#221A2B" strokeWidth="1.1" strokeLinecap="round" opacity="0.15" />
        </pattern>
        <pattern
          id={oilTexAltId}
          width="24"
          height="16"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(18)"
        >
          <path d="M -2 4.5 Q 12 1 26 4.5" fill="none" stroke="#FFFFFF" strokeWidth="2.3" strokeLinecap="round" opacity="0.32" />
          <path d="M -2 7.4 Q 12 4 26 7.4" fill="none" stroke="#221A2B" strokeWidth="1.3" strokeLinecap="round" opacity="0.17" />
          <path d="M -2 12.8 Q 12 9.2 26 12.8" fill="none" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" opacity="0.24" />
          <path d="M -2 15.1 Q 12 11.6 26 15.1" fill="none" stroke="#221A2B" strokeWidth="1.05" strokeLinecap="round" opacity="0.14" />
        </pattern>

        {/* Exact per-region clip paths emitted on demand (textures, active bursts, living clips) for 60fps on 1500+ regions */}
        {template.regions.map((region) => {
          const needsClip =
            ((isArtTexturedMode || Boolean(regionStyles?.[region.id])) &&
              Boolean(filled[region.id])) ||
            burstsByRegion.has(region.id) ||
            livingClipIds.has(region.id);
          if (!needsClip) return null;
          return (
            <clipPath key={`cp-${region.id}`} id={`rclip-${uid}-${region.id}`}>
              <path d={region.path} clipRule="evenodd" />
            </clipPath>
          );
        })}
      </defs>

      {/* LAYER 1: Interactive Region Fills + Clipped Painting Textures + Clipped Organic Spreads */}
      <g>
        {template.regions.map((region, regionIdx) => {
          const paintedHex = filled[region.id];
          const isPainted = Boolean(paintedHex);
          const style: ArtPaintStyle | undefined = isPainted
            ? regionStyles?.[region.id] ?? (isArtTexturedMode ? activeArtStyle : undefined)
            : undefined;
          const isHinted = hintRegionId === region.id;
          const isWrongTap = wrongRegionId === region.id;
          const clipUrl = `url(#rclip-${uid}-${region.id})`;
          const useAltAngle = regionIdx % 2 === 1;

          let baseFill = '#FFFDF9';
          let baseOpacity = 1;
          if (isPainted) {
            baseFill = paintedHex;
            if (style === 'watercolor') baseOpacity = 0.85;
            else if (style === 'pastel') baseOpacity = 0.93;
            else if (style === 'pencil') baseOpacity = 0.86;
          } else if (isHinted) {
            baseFill = '#F9E8C8';
          } else if (isWrongTap) {
            baseFill = '#FBE2DC';
          }

          const regionBursts = burstsByRegion.get(region.id) ?? [];
          const regAnim = getRegionAnimationProps(
            region.id,
            template.livingAnimations?.regionAnimations,
            isLivingActive
          );

          return (
            <g
              key={regAnim.className ? `${region.id}-anim-${livingReplayKey}` : region.id}
              className={regAnim.className}
              style={regAnim.style}
            >
              {/* Warm cotton/drawing paper backing under translucent Watercolor, Pastel & Pencil */}
              {isPainted && (style === 'watercolor' || style === 'pastel' || style === 'pencil') && (
                <path
                  d={region.path}
                  fill={style === 'pencil' ? '#FBF7EE' : '#FFFDF9'}
                  fillRule="evenodd"
                  className="pointer-events-none"
                />
              )}

              {/* Clickable Base Fill (with subtle same-color hairline join when painted to prevent subpixel seams) */}
              <path
                d={region.path}
                fill={baseFill}
                fillRule="evenodd"
                fillOpacity={baseOpacity}
                stroke={isPainted ? baseFill : 'none'}
                strokeWidth={isPainted ? 0.45 : 0}
                strokeLinejoin="round"
                onClick={(e) =>
                  handleRegionClick(
                    e,
                    region.id,
                    region.colorNumber,
                    region.labelX,
                    region.labelY
                  )
                }
                className={`cursor-pointer transition-[fill,fill-opacity] duration-200 ${
                  isPainted && !style ? 'animate-pop-fill' : ''
                }`}
              />

              {/* Clipped Style-Specific Texture Layer (strictly inside region clipPath) */}
              {isPainted && style && (
                <g clipPath={clipUrl} className="pointer-events-none">
                  {style === 'watercolor' && (
                    <>
                      <path d={region.path} fillRule="evenodd" fill={`url(#${watercolorWashGradId})`} />
                      <path d={region.path} fillRule="evenodd" fill={`url(#${watercolorTexId})`} />
                      {/* Soft wet-edge pigment pooling strictly inside clipped boundary */}
                      <path
                        d={region.path}
                        fill="none"
                        stroke={paintedHex}
                        strokeWidth="6.5"
                        strokeOpacity="0.44"
                        strokeLinejoin="round"
                      />
                    </>
                  )}

                  {style === 'pastel' && (
                    <>
                      <path d={region.path} fillRule="evenodd" fill={`url(#${pastelGlowGradId})`} />
                      <path d={region.path} fillRule="evenodd" fill={`url(#${pastelTexId})`} />
                      <path
                        d={region.path}
                        fill="none"
                        stroke="#FFFDF9"
                        strokeWidth="4.8"
                        strokeOpacity="0.34"
                        strokeLinejoin="round"
                      />
                    </>
                  )}

                  {style === 'pencil' && (
                    <>
                      <path
                        d={region.path}
                        fillRule="evenodd"
                        fill={`url(#${useAltAngle ? pencilTexAltId : pencilTexId})`}
                      />
                      <path
                        d={region.path}
                        fill="none"
                        stroke={paintedHex}
                        strokeWidth="2.2"
                        strokeOpacity="0.28"
                        strokeLinejoin="round"
                      />
                    </>
                  )}

                  {style === 'oil' && (
                    <>
                      <path
                        d={region.path}
                        fillRule="evenodd"
                        fill={`url(#${useAltAngle ? oilTexAltId : oilTexId})`}
                      />
                      <path d={region.path} fillRule="evenodd" fill={`url(#${oilSheenGradId})`} />
                      <path
                        d={region.path}
                        fill="none"
                        stroke="#FFFFFF"
                        strokeWidth="3.2"
                        strokeOpacity="0.28"
                        strokeLinejoin="round"
                      />
                    </>
                  )}
                </g>
              )}

              {/* Clipped Organic Coloring Spread Animations (strictly inside region clipPath) */}
              {regionBursts.length > 0 && (
                <g clipPath={clipUrl} className="pointer-events-none">
                  {regionBursts.map((burst) => {
                    if (burst.style === 'watercolor') {
                      return (
                        <g key={burst.id}>
                          <circle
                            cx={burst.x}
                            cy={burst.y}
                            r="155"
                            fill={burst.color}
                            className="animate-watercolor-bloom"
                            style={{ transformOrigin: `${burst.x}px ${burst.y}px` }}
                          />
                          <circle
                            cx={burst.x + 16}
                            cy={burst.y - 12}
                            r="115"
                            fill="#FFFFFF"
                            opacity="0.42"
                            className="animate-watercolor-bloom"
                            style={{
                              transformOrigin: `${burst.x + 16}px ${burst.y - 12}px`,
                              animationDelay: '65ms',
                            }}
                          />
                          <circle
                            cx={burst.x - 14}
                            cy={burst.y + 14}
                            r="125"
                            fill={burst.color}
                            opacity="0.55"
                            className="animate-watercolor-bloom"
                            style={{
                              transformOrigin: `${burst.x - 14}px ${burst.y + 14}px`,
                              animationDelay: '110ms',
                            }}
                          />
                        </g>
                      );
                    }

                    if (burst.style === 'pastel') {
                      return (
                        <g key={burst.id}>
                          <ellipse
                            cx={burst.x}
                            cy={burst.y}
                            rx="145"
                            ry="110"
                            fill="#FFFDF9"
                            className="animate-pastel-sweep"
                            style={{ transformOrigin: `${burst.x}px ${burst.y}px` }}
                          />
                          <ellipse
                            cx={burst.x + 10}
                            cy={burst.y + 8}
                            rx="120"
                            ry="92"
                            fill={burst.color}
                            className="animate-pastel-sweep"
                            style={{
                              transformOrigin: `${burst.x + 10}px ${burst.y + 8}px`,
                              animationDelay: '55ms',
                            }}
                          />
                        </g>
                      );
                    }

                    if (burst.style === 'pencil') {
                      return (
                        <g key={burst.id}>
                          <rect
                            x={vbX}
                            y={vbY}
                            width={vbW}
                            height={vbH}
                            fill={`url(#${pencilTexId})`}
                            className="animate-pencil-wipe"
                          />
                          <rect
                            x={vbX}
                            y={vbY}
                            width={vbW}
                            height={vbH}
                            fill="#FFFDF9"
                            opacity="0.45"
                            className="animate-pencil-wipe"
                            style={{ animationDelay: '70ms' }}
                          />
                        </g>
                      );
                    }

                    if (burst.style === 'oil') {
                      return (
                        <g key={burst.id}>
                          <ellipse
                            cx={burst.x}
                            cy={burst.y}
                            rx="165"
                            ry="96"
                            fill={burst.color}
                            className="animate-oil-spread"
                            style={{ transformOrigin: `${burst.x}px ${burst.y}px` }}
                          />
                          <ellipse
                            cx={burst.x - 10}
                            cy={burst.y - 10}
                            rx="125"
                            ry="54"
                            fill="#FFFFFF"
                            opacity="0.38"
                            className="animate-oil-spread"
                            style={{
                              transformOrigin: `${burst.x - 10}px ${burst.y - 10}px`,
                              animationDelay: '60ms',
                            }}
                          />
                        </g>
                      );
                    }

                    // Classic soft radial fill ripple
                    return (
                      <circle
                        key={burst.id}
                        cx={burst.x}
                        cy={burst.y}
                        r="140"
                        fill={burst.color}
                        opacity="0.35"
                        className="animate-watercolor-bloom"
                        style={{ transformOrigin: `${burst.x}px ${burst.y}px` }}
                      />
                    );
                  })}
                </g>
              )}
            </g>
          );
        })}
      </g>

      {/* LAYER 1.5: Living Art Clipped Mid-Depth Layers (rain, snow, clouds, fireplace behind mullions & outlines) */}
      {template.livingAnimations && (
        <LivingAnimationLayers
          layers={template.livingAnimations.layers}
          placement="behind-outlines"
          uid={uid}
          active={isLivingActive}
          paused={effectiveLivingPaused}
          replayKey={livingReplayKey}
          compact={compact}
        />
      )}

      {/* LAYER 2 (TOP): Thin, Clean Artwork Outlines — crisp on unpainted regions, softly integrated once painted */}
      <g className="pointer-events-none">
        {template.regions.map((region) => {
          const isPainted = Boolean(filled[region.id]);
          const isHinted = hintRegionId === region.id;
          const isWrongTap = wrongRegionId === region.id;
          const baseOutlineW = template.outlineWidth ?? (isDetailedArtwork ? 0.65 : 2.1);
          const strokeOpacity =
            isHinted || isWrongTap
              ? 1
              : isDetailedArtwork
                ? isFullyColored
                  ? 0.12
                  : isPainted
                    ? 0.22
                    : 0.82
                : 1;
          const regAnim = getRegionAnimationProps(
            region.id,
            template.livingAnimations?.regionAnimations,
            isLivingActive
          );

          return (
            <path
              key={
                regAnim.className
                  ? `outline-${region.id}-${livingReplayKey}`
                  : `outline-${region.id}`
              }
              d={region.path}
              fill="none"
              stroke={isHinted ? '#8C65B5' : isWrongTap ? '#D97268' : isDetailedArtwork ? '#46413C' : '#363B38'}
              strokeOpacity={strokeOpacity}
              strokeWidth={
                isHinted
                  ? Math.max(1.8, baseOutlineW + 1.0)
                  : baseOutlineW
              }
              strokeLinejoin="round"
              className={regAnim.className}
              style={regAnim.style}
            />
          );
        })}

        {/* Decorative Hand-Drawn Linework (eyes, mullions, stems) */}
        {template.decorativeStrokes?.map((strokePath, idx) => (
          <path
            key={idx}
            d={strokePath}
            fill="none"
            stroke="#363B38"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ))}
      </g>

      {/* LAYER 3: Number Labels (Classic, Art Color & Living Art; removed immediately once colored, uncluttered on mobile) */}
      {showNumbers && (
        <g className="pointer-events-none">
          {template.regions.map((region) => {
            if (filled[region.id]) return null;
            const isHinted = hintRegionId === region.id;
            const baseSize = region.labelSize ?? 10;
            const effectiveSize = baseSize * zoomScale;

            // Keep 1x mobile view calm and readable by hiding tiny detail labels until zoomed in (unless hinted)
            if (isDetailedArtwork && !isHinted && effectiveSize < 4.4) {
              return null;
            }
            const labelOpacity =
              isDetailedArtwork && !isHinted
                ? Math.min(1, Math.max(0.28, (effectiveSize - 4.1) / 1.5))
                : 1;

            return (
              <text
                key={`num-${region.id}`}
                x={region.labelX}
                y={region.labelY}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={baseSize}
                fontWeight={isHinted ? 700 : 600}
                fill={isHinted ? '#5E3F85' : '#6A716D'}
                fillOpacity={labelOpacity}
                className="select-none font-sans"
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {region.colorNumber}
              </text>
            );
          })}
        </g>
      )}

      {/* LAYER 4: Active Hint Spotlight Pulse */}
      {hintRegion && !filled[hintRegion.id] && (
        <g className="pointer-events-none">
          <circle
            cx={hintRegion.labelX}
            cy={hintRegion.labelY}
            r="22"
            fill="none"
            stroke="#8C65B5"
            strokeWidth="3"
            strokeDasharray="6 4"
            className="animate-hint-pulse"
          />
          <circle
            cx={hintRegion.labelX}
            cy={hintRegion.labelY}
            r="14"
            fill="#F6D57C"
            opacity="0.28"
            className="animate-hint-pulse"
          />
        </g>
      )}

      {/* LAYER 5: Living Art Front Atmospheric Layers (candles, stars, butterflies, drifting leaves, sleep motes) */}
      {template.livingAnimations && (
        <LivingAnimationLayers
          layers={template.livingAnimations.layers}
          placement="front"
          uid={uid}
          active={isLivingActive}
          paused={effectiveLivingPaused}
          replayKey={livingReplayKey}
          compact={compact}
        />
      )}

      {/* Fallback Ambient Particles for Classic/Art artworks at 100% */}
      {showFallbackAmbientParticles && template.ambientParticles && (
        <g
          key={`ambient-${livingReplayKey}`}
          className={`pointer-events-none living-awaken ${effectiveLivingPaused ? 'living-paused' : ''}`}
        >
          {template.ambientParticles.map((p) => {
            if (p.type === 'steam') {
              return (
                <path
                  key={p.id}
                  d={`M ${p.x} ${p.y} Q ${p.x - 5} ${p.y - 10} ${p.x + 2} ${p.y - 20}`}
                  fill="none"
                  stroke={p.color}
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  className="animate-steam-rise"
                  style={{ animationDelay: `${p.delay}s` }}
                />
              );
            }
            if (p.type === 'glow') {
              return (
                <circle
                  key={p.id}
                  cx={p.x}
                  cy={p.y}
                  r={p.size}
                  fill={p.color}
                  opacity="0.22"
                  className="animate-twinkle-soft"
                  style={{ animationDelay: `${p.delay}s` }}
                />
              );
            }
            if (p.type === 'star') {
              return (
                <path
                  key={p.id}
                  d={`M ${p.x} ${p.y - p.size} L ${p.x + p.size * 0.28} ${p.y - p.size * 0.28} L ${p.x + p.size} ${p.y} L ${p.x + p.size * 0.28} ${p.y + p.size * 0.28} L ${p.x} ${p.y + p.size} L ${p.x - p.size * 0.28} ${p.y + p.size * 0.28} L ${p.x - p.size} ${p.y} L ${p.x - p.size * 0.28} ${p.y - p.size * 0.28} Z`}
                  fill={p.color}
                  className="animate-twinkle-soft"
                  style={{
                    transformOrigin: `${p.x}px ${p.y}px`,
                    animationDelay: `${p.delay}s`,
                  }}
                />
              );
            }
            return (
              <circle
                key={p.id}
                cx={p.x}
                cy={p.y}
                r={p.size * 0.55}
                fill={p.color}
                className="animate-float-slow"
                style={{ animationDelay: `${p.delay}s` }}
              />
            );
          })}
        </g>
      )}
    </svg>
  );
};
