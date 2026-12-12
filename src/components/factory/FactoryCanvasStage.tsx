import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Eye,
  Hand,
  Layers,
  Move,
  Palette,
  Play,
  RotateCcw,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { PixelColorCanvas, PixelColorCanvasHandle } from '../../engine/PixelColorCanvas';
import { SvgColorCanvas } from '../../engine/SvgColorCanvas';
import { FactoryMode, FactoryRegionStats, QualityReport } from '../../factory/types';
import { useTranslation } from '../../i18n/I18nContext';
import { DecodedPixelArtwork, SvgCanvasTemplate } from '../../types';

export type StageViewMode = 'editor' | 'outlines' | 'completed' | 'live';

interface FactoryCanvasStageProps {
  mode: FactoryMode;
  viewMode: StageViewMode;
  onViewModeChange: (v: StageViewMode) => void;
  template: SvgCanvasTemplate | null;
  regionStats: Record<string, FactoryRegionStats>;
  pixelDecoded: DecodedPixelArtwork | null;
  qualityReport: QualityReport | null;
  selectedRegionId: string | null;
  selectedColorNumber: number | null;
  mergeSourceRegionId: string | null;
  showOriginalOverlay: boolean;
  quantizedDataUrl: string | null;
  isProcessing: boolean;
  onSelectRegion: (regionId: string | null) => void;
  onSelectColorNumber: (colorNumber: number) => void;
  onMergeRegionTarget: (targetRegionId: string) => void;
  onMoveRegionLabel: (regionId: string, x: number, y: number) => void;
}

const PixelPreviewCanvas: React.FC<{
  decoded: DecodedPixelArtwork;
  mode: 'editor' | 'outlines' | 'completed';
  selectedColorNumber: number | null;
  onPickColorNumber: (num: number) => void;
}> = ({ decoded, mode, selectedColorNumber, onPickColorNumber }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { size, pixels, hexByColor } = decoded;
    const renderSize = 512;
    canvas.width = renderSize;
    canvas.height = renderSize;
    const cell = renderSize / size;

    ctx.fillStyle = '#FAF6EF';
    ctx.fillRect(0, 0, renderSize, renderSize);

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const cNum = pixels[y * size + x];
        if (cNum === 0) continue;
        const px = x * cell;
        const py = y * cell;

        if (mode === 'outlines') {
          ctx.fillStyle =
            selectedColorNumber === cNum ? '#EFEAF7' : (x + y) % 2 === 0 ? '#FFFDF9' : '#F6F0E6';
          ctx.fillRect(px, py, cell, cell);
        } else {
          ctx.fillStyle = hexByColor[cNum] ?? '#CCCCCC';
          ctx.fillRect(px, py, cell, cell);
          if (mode === 'editor' && selectedColorNumber && cNum !== selectedColorNumber) {
            ctx.fillStyle = 'rgba(250, 246, 239, 0.52)';
            ctx.fillRect(px, py, cell, cell);
          }
        }
      }
    }

    // Crisp grid lines in editor / outlines mode
    if (mode !== 'completed' && size <= 64) {
      ctx.strokeStyle = 'rgba(54, 59, 56, 0.14)';
      ctx.lineWidth = 0.75;
      ctx.beginPath();
      for (let i = 0; i <= size; i++) {
        const p = Math.round(i * cell) + 0.5;
        ctx.moveTo(p, 0);
        ctx.lineTo(p, renderSize);
        ctx.moveTo(0, p);
        ctx.lineTo(renderSize, p);
      }
      ctx.stroke();
    }

    // Numbers in outlines mode for 16 & 32
    if (mode === 'outlines' && size <= 32) {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `600 ${Math.max(8, Math.floor(cell * 0.42))}px system-ui, sans-serif`;
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const cNum = pixels[y * size + x];
          if (cNum === 0) continue;
          ctx.fillStyle = selectedColorNumber === cNum ? '#6B4894' : '#6A716D';
          ctx.fillText(String(cNum), x * cell + cell / 2, y * cell + cell / 2);
        }
      }
    }
  }, [decoded, mode, selectedColorNumber]);

  const handleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;
    const gx = Math.floor(nx * decoded.size);
    const gy = Math.floor(ny * decoded.size);
    if (gx >= 0 && gx < decoded.size && gy >= 0 && gy < decoded.size) {
      const colorNum = decoded.pixels[gy * decoded.size + gx];
      if (colorNum > 0) onPickColorNumber(colorNum);
    }
  };

  return (
    <canvas
      ref={canvasRef}
      onClick={handleClick}
      className="w-full h-full max-w-[440px] max-h-[440px] aspect-square rounded-2xl border border-[#E7DFD3] bg-[#FAF6EF] cursor-pointer shadow-cozy-sm"
      style={{ imageRendering: decoded.size <= 32 ? 'pixelated' : 'auto' }}
    />
  );
};

export const FactoryCanvasStage: React.FC<FactoryCanvasStageProps> = ({
  mode,
  viewMode,
  onViewModeChange,
  template,
  pixelDecoded,
  qualityReport,
  selectedRegionId,
  selectedColorNumber,
  mergeSourceRegionId,
  showOriginalOverlay,
  quantizedDataUrl,
  isProcessing,
  onSelectRegion,
  onSelectColorNumber,
  onMergeRegionTarget,
  onMoveRegionLabel,
}) => {
  const { t } = useTranslation();
  const svgRef = useRef<SVGSVGElement | null>(null);
  const pixelCanvasRef = useRef<PixelColorCanvasHandle | null>(null);

  // Zoom state for vector editor/outlines/completed
  const [zoom, setZoom] = useState(1);
  const [draggingLabelId, setDraggingLabelId] = useState<string | null>(null);

  // Live Test coloring state (completely isolated from persisted progress)
  const [liveSvgFilled, setLiveSvgFilled] = useState<Record<string, string>>({});
  const [livePixelMask, setLivePixelMask] = useState<Uint8Array>(() => new Uint8Array(0));
  const [livePixelVersion, setLivePixelVersion] = useState(0);
  const [liveColorNum, setLiveColorNum] = useState<number>(1);
  const [liveWrongToast, setLiveWrongToast] = useState<string | null>(null);
  const wrongToastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (wrongToastTimerRef.current !== null) {
        window.clearTimeout(wrongToastTimerRef.current);
      }
    };
  }, []);

  // Reset live test state whenever template/pixelDecoded changes
  useEffect(() => {
    setLiveSvgFilled({});
    setLiveColorNum(template?.palette[0]?.number ?? pixelDecoded?.palette[0]?.number ?? 1);
    setZoom(1);
  }, [template?.id, template?.regions.length, pixelDecoded?.id, pixelDecoded?.size]);

  useEffect(() => {
    if (pixelDecoded) {
      setLivePixelMask(new Uint8Array(pixelDecoded.pixels.length));
      setLivePixelVersion((v) => v + 1);
    }
  }, [pixelDecoded]);

  const issueRegionIds = useMemo(() => {
    const map = new Map<string, 'error' | 'warning'>();
    if (!qualityReport) return map;
    for (const issue of qualityReport.issues) {
      if (!issue.regionId) continue;
      const prev = map.get(issue.regionId);
      if (prev !== 'error') {
        map.set(issue.regionId, issue.severity);
      }
    }
    return map;
  }, [qualityReport]);

  const paletteHexByNum = useMemo(() => {
    const m = new Map<number, string>();
    template?.palette.forEach((p) => m.set(p.number, p.hex));
    return m;
  }, [template]);

  const clientToSvgCoords = (clientX: number, clientY: number): { x: number; y: number } | null => {
    const svg = svgRef.current;
    if (!svg) return null;
    const ctm = svg.getScreenCTM();
    if (!ctm) return null;
    const pt = svg.createSVGPoint();
    pt.x = clientX;
    pt.y = clientY;
    const local = pt.matrixTransform(ctm.inverse());
    return {
      x: Math.max(4, Math.min(396, local.x)),
      y: Math.max(4, Math.min(476, local.y)),
    };
  };

  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!draggingLabelId) return;
    e.preventDefault();
    const pt = clientToSvgCoords(e.clientX, e.clientY);
    if (pt) {
      onMoveRegionLabel(draggingLabelId, +pt.x.toFixed(1), +pt.y.toFixed(1));
    }
  };

  const handleSvgPointerUp = () => {
    if (draggingLabelId) setDraggingLabelId(null);
  };

  const activePalette =
    mode === 'vector' ? template?.palette ?? [] : pixelDecoded?.palette ?? [];
  const liveSelectedHex =
    activePalette.find((c) => c.number === liveColorNum)?.hex ?? activePalette[0]?.hex ?? '#8C65B5';

  const livePercent = useMemo(() => {
    if (mode === 'vector' && template) {
      return template.regions.length > 0
        ? Math.round((Object.keys(liveSvgFilled).length / template.regions.length) * 100)
        : 0;
    }
    if (mode === 'pixel' && pixelDecoded) {
      let painted = 0;
      for (let i = 0; i < pixelDecoded.pixels.length; i++) {
        if (pixelDecoded.pixels[i] > 0 && livePixelMask[i] === 1) painted++;
      }
      return pixelDecoded.totalPaintable > 0
        ? Math.round((painted / pixelDecoded.totalPaintable) * 100)
        : 0;
    }
    return 0;
  }, [livePixelMask, livePixelVersion, liveSvgFilled, mode, pixelDecoded, template]);

  const handleLiveFillSvgRegion = (regionId: string, hex: string) => {
    setLiveSvgFilled((prev) => {
      const next = { ...prev, [regionId]: hex };
      // Auto-advance to next unfinished color if current color is completed
      if (template) {
        const remainingForCurrent = template.regions.some(
          (r) => r.colorNumber === liveColorNum && !next[r.id]
        );
        if (!remainingForCurrent) {
          const nextUnfinished = template.palette.find((c) =>
            template.regions.some((r) => r.colorNumber === c.number && !next[r.id])
          );
          if (nextUnfinished) {
            setLiveColorNum(nextUnfinished.number);
          }
        }
      }
      return next;
    });
  };

  const handleLiveCommitPixelStroke = (indices: number[]) => {
    if (!pixelDecoded || indices.length === 0) return;
    const nextMask = new Uint8Array(livePixelMask);
    for (const idx of indices) {
      nextMask[idx] = 1;
    }
    setLivePixelMask(nextMask);
    setLivePixelVersion((v) => v + 1);

    // Auto-advance to next unfinished pixel color if current color is complete
    let remainingForCurrent = false;
    for (let i = 0; i < pixelDecoded.pixels.length; i++) {
      if (pixelDecoded.pixels[i] === liveColorNum && nextMask[i] !== 1) {
        remainingForCurrent = true;
        break;
      }
    }
    if (!remainingForCurrent) {
      const nextUnfinished = pixelDecoded.palette.find((c) => {
        for (let i = 0; i < pixelDecoded.pixels.length; i++) {
          if (pixelDecoded.pixels[i] === c.number && nextMask[i] !== 1) return true;
        }
        return false;
      });
      if (nextUnfinished) {
        setLiveColorNum(nextUnfinished.number);
      }
    }
  };

  const viewTabs: { id: StageViewMode; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'editor', label: t('factory.view.editor'), icon: Move },
    { id: 'outlines', label: t('factory.view.outlines'), icon: Layers },
    { id: 'completed', label: t('factory.view.completed'), icon: Eye },
    { id: 'live', label: t('factory.view.live'), icon: Play },
  ];

  const hasResult = mode === 'vector' ? Boolean(template) : Boolean(pixelDecoded);

  return (
    <div className="rounded-[26px] bg-[#FFFDF9] border border-[#EAE2D6] shadow-cozy-md overflow-hidden flex flex-col">
      {/* Top Stage Toolbar */}
      <div className="px-3.5 py-3 border-b border-[#EFE8DC] flex flex-wrap items-center justify-between gap-2 bg-[#FAF6EF]/65">
        <div className="inline-flex items-center p-1 rounded-2xl bg-[#EFE9DF] gap-1 overflow-x-auto no-scrollbar max-w-full">
          {viewTabs.map((tab) => {
            const Icon = tab.icon;
            const active = viewMode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onViewModeChange(tab.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-all whitespace-nowrap ${
                  active
                    ? 'bg-[#8C65B5] text-white shadow-cozy-sm'
                    : 'text-[#5A615D] hover:text-[#363B38]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5">
          {viewMode === 'live' ? (
            <button
              type="button"
              onClick={() => {
                setLiveSvgFilled({});
                if (pixelDecoded) {
                  setLivePixelMask(new Uint8Array(pixelDecoded.pixels.length));
                  setLivePixelVersion((v) => v + 1);
                }
              }}
              className="px-2.5 py-1.5 rounded-xl bg-[#FFFDF9] border border-[#E5DDD0] text-xs font-semibold text-[#5A615D] hover:text-[#363B38] inline-flex items-center gap-1"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{t('factory.live.reset')}</span>
            </button>
          ) : (
            mode === 'vector' && (
              <>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(1, +(z - 0.35).toFixed(2)))}
                  aria-label={t('studio.zoomOut')}
                  className="w-8 h-8 rounded-xl bg-[#FFFDF9] border border-[#E5DDD0] flex items-center justify-center text-[#5A615D] hover:text-[#363B38]"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <span className="text-[11px] font-semibold text-[#6F7672] tabular-nums w-10 text-center">
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(6, +(z + 0.5).toFixed(2)))}
                  aria-label={t('studio.zoomIn')}
                  className="w-8 h-8 rounded-xl bg-[#FFFDF9] border border-[#E5DDD0] flex items-center justify-center text-[#5A615D] hover:text-[#363B38]"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
              </>
            )
          )}
        </div>
      </div>

      {/* Contextual Helper Banner for Merge / Label Drag / Live Test */}
      {mergeSourceRegionId && viewMode === 'editor' && mode === 'vector' && (
        <div className="px-4 py-2 bg-[#EFEAF7] border-b border-[#D8CCE9] text-xs font-semibold text-[#5F3F86] flex items-center justify-between gap-2">
          <span>{t('factory.editor.mergePrompt', { id: mergeSourceRegionId })}</span>
        </div>
      )}

      {viewMode === 'live' && hasResult && (
        <div className="px-4 py-2 bg-[#E9F1E7] border-b border-[#D3E2D0] text-xs font-semibold text-[#3C5C39] flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5">
            <Palette className="w-3.5 h-3.5" />
            {t('factory.live.banner')}
          </span>
          <span className="tabular-nums font-bold">{livePercent}%</span>
        </div>
      )}

      {/* Main Canvas Viewport */}
      <div
        dir="ltr"
        className="relative min-h-[380px] md:min-h-[470px] bg-[#F5EFE5] flex items-center justify-center p-4 overflow-auto"
      >
        {isProcessing && (
          <div className="absolute inset-0 z-20 bg-[#FAF6EF]/85 backdrop-blur-xs flex flex-col items-center justify-center gap-3">
            <div className="w-10 h-10 rounded-full border-3 border-[#C7BCD9] border-t-[#8C65B5] animate-spin" />
            <p className="text-sm font-semibold text-[#363B38]">{t('factory.processing')}</p>
          </div>
        )}

        {!hasResult ? (
          <div className="text-center max-w-xs py-12">
            <div className="w-14 h-14 rounded-2xl bg-[#EFEAF7] text-[#8C65B5] flex items-center justify-center mx-auto mb-3">
              <Hand className="w-7 h-7" />
            </div>
            <p className="text-sm font-semibold text-[#363B38]">{t('factory.stage.emptyTitle')}</p>
            <p className="text-xs text-[#6F7672] mt-1">{t('factory.stage.emptyBody')}</p>
          </div>
        ) : mode === 'vector' && template ? (
          viewMode === 'live' ? (
            <div className="w-full max-w-[390px] aspect-[5/6] rounded-2xl bg-[#FFFDF9] border border-[#E5DDD0] shadow-cozy-sm overflow-hidden p-1.5 relative">
              <SvgColorCanvas
                template={template}
                mode="classic"
                filled={liveSvgFilled}
                selectedColorNumber={liveColorNum}
                selectedColorHex={liveSelectedHex}
                showNumbers
                livingMotion={false}
                hintRegionId={null}
                didDragRecently={() => false}
                onFillRegion={handleLiveFillSvgRegion}
                onWrongRegionTap={(expected) => {
                  setLiveWrongToast(t('studio.selectNumberHint', { num: expected }));
                  if (wrongToastTimerRef.current !== null) {
                    window.clearTimeout(wrongToastTimerRef.current);
                  }
                  wrongToastTimerRef.current = window.setTimeout(() => {
                    wrongToastTimerRef.current = null;
                    setLiveWrongToast(null);
                  }, 1500);
                }}
              />
              {liveWrongToast && (
                <div className="absolute top-3 left-1/2 -translate-x-1/2 px-3 py-1 rounded-xl bg-[#363B38]/90 text-white text-[11px] font-semibold shadow-cozy-sm">
                  {liveWrongToast}
                </div>
              )}
            </div>
          ) : (
            <div
              className="transition-transform duration-150 origin-center"
              style={{
                width: `${Math.round(370 * zoom)}px`,
                maxWidth: zoom === 1 ? '100%' : 'none',
              }}
            >
              <svg
                ref={svgRef}
                viewBox={template.viewBox}
                onPointerMove={handleSvgPointerMove}
                onPointerUp={handleSvgPointerUp}
                onPointerLeave={handleSvgPointerUp}
                className="w-full h-auto rounded-2xl bg-[#FFFDF9] border border-[#E5DDD0] shadow-cozy-sm select-none touch-none"
              >
                <rect width="400" height="480" fill={template.backgroundFill || '#FAF6EF'} />

                {/* Optional quantized bitmap underlay in Editor mode */}
                {viewMode === 'editor' && showOriginalOverlay && quantizedDataUrl && (
                  <image
                    href={quantizedDataUrl}
                    x="0"
                    y="0"
                    width="400"
                    height="480"
                    opacity="0.32"
                    className="pointer-events-none"
                  />
                )}

                {/* Regions Layer */}
                <g>
                  {template.regions.map((region) => {
                    const hex = paletteHexByNum.get(region.colorNumber) ?? '#EAE2D6';
                    const isSelected = selectedRegionId === region.id;
                    const isMergeSource = mergeSourceRegionId === region.id;
                    const matchesColor =
                      selectedColorNumber !== null && region.colorNumber === selectedColorNumber;
                    const issueSev = issueRegionIds.get(region.id);

                    let fill = '#FFFDF9';
                    let fillOpacity = 1;
                    if (viewMode === 'completed') {
                      fill = hex;
                    } else if (viewMode === 'outlines') {
                      fill = matchesColor ? '#EFEAF7' : '#FFFDF9';
                    } else {
                      // Editor view: show color tint with clear selection contrast
                      fill = hex;
                      fillOpacity =
                        selectedColorNumber !== null && !matchesColor && !isSelected ? 0.28 : 0.88;
                    }

                    const baseStrokeW = template.outlineWidth ?? 0.65;
                    const strokeColor =
                      viewMode === 'completed'
                        ? hex
                        : isMergeSource
                          ? '#D47B5F'
                          : isSelected
                            ? '#8C65B5'
                            : viewMode === 'editor' && issueSev === 'error'
                              ? '#D64545'
                              : viewMode === 'editor' && issueSev === 'warning'
                                ? '#D48A2F'
                                : '#46413C';

                    const strokeW =
                      viewMode === 'completed'
                        ? 0.45
                        : isSelected || isMergeSource
                          ? Math.max(1.8, baseStrokeW + 1.0)
                          : baseStrokeW;

                    return (
                      <path
                        key={region.id}
                        d={region.path}
                        fill={fill}
                        fillOpacity={fillOpacity}
                        fillRule="evenodd"
                        stroke={strokeColor}
                        strokeWidth={strokeW}
                        strokeLinejoin="round"
                        onClick={() => {
                          if (viewMode !== 'editor') return;
                          if (mergeSourceRegionId) {
                            if (mergeSourceRegionId !== region.id) {
                              onMergeRegionTarget(region.id);
                            }
                            return;
                          }
                          onSelectRegion(region.id);
                        }}
                        className={viewMode === 'editor' ? 'cursor-pointer transition-opacity' : ''}
                      />
                    );
                  })}
                </g>

                {/* Number Labels Layer (interactive draggable handle on selected region in Editor) */}
                {viewMode !== 'completed' && (
                  <g>
                    {template.regions.map((region) => {
                      const isSelected = selectedRegionId === region.id;
                      const isDraggable = viewMode === 'editor' && isSelected;
                      const fontSize = region.labelSize ?? 9;

                      return (
                        <g
                          key={`lbl-${region.id}`}
                          onPointerDown={(e) => {
                            if (!isDraggable) return;
                            e.stopPropagation();
                            (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
                            setDraggingLabelId(region.id);
                          }}
                          className={isDraggable ? 'cursor-grab active:cursor-grabbing' : 'pointer-events-none'}
                        >
                          {isDraggable && (
                            <circle
                              cx={region.labelX}
                              cy={region.labelY}
                              r={Math.max(10, fontSize + 3)}
                              fill="#8C65B5"
                              fillOpacity="0.2"
                              stroke="#8C65B5"
                              strokeWidth="1.5"
                              strokeDasharray="3 2"
                            />
                          )}
                          <text
                            x={region.labelX}
                            y={region.labelY}
                            textAnchor="middle"
                            dominantBaseline="central"
                            fontSize={fontSize}
                            fontWeight={isSelected ? 800 : 700}
                            fill={
                              viewMode === 'editor'
                                ? isSelected
                                  ? '#FFFFFF'
                                  : '#262A28'
                                : '#525855'
                            }
                            stroke={viewMode === 'editor' ? (isSelected ? '#8C65B5' : '#FFFDF9') : 'none'}
                            strokeWidth={viewMode === 'editor' ? (isSelected ? 3.2 : 2.2) : 0}
                            paintOrder="stroke"
                            className="select-none font-sans"
                          >
                            {region.colorNumber}
                          </text>
                        </g>
                      );
                    })}
                  </g>
                )}
              </svg>
            </div>
          )
        ) : mode === 'pixel' && pixelDecoded ? (
          viewMode === 'live' ? (
            <div className="w-full max-w-[420px] aspect-square rounded-2xl bg-[#FFFDF9] border border-[#E5DDD0] shadow-cozy-sm overflow-hidden">
              <PixelColorCanvas
                ref={pixelCanvasRef}
                artwork={pixelDecoded}
                mask={livePixelMask}
                selectedColorNumber={liveColorNum}
                showNumbers
                isCompleted={livePercent >= 100}
                hintPixelIndex={null}
                onCommitStroke={handleLiveCommitPixelStroke}
              />
            </div>
          ) : (
            <PixelPreviewCanvas
              decoded={pixelDecoded}
              mode={viewMode}
              selectedColorNumber={selectedColorNumber}
              onPickColorNumber={onSelectColorNumber}
            />
          )
        ) : null}
      </div>

      {/* Live Coloring Palette Strip (shown in Live Test view) */}
      {viewMode === 'live' && activePalette.length > 0 && (
        <div className="px-3.5 py-3 border-t border-[#EFE8DC] bg-[#FFFDF9]">
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {activePalette.map((swatch) => {
              const active = swatch.number === liveColorNum;
              const isDone =
                mode === 'vector' && template
                  ? template.regions
                      .filter((r) => r.colorNumber === swatch.number)
                      .every((r) => Boolean(liveSvgFilled[r.id]))
                  : mode === 'pixel' && pixelDecoded
                    ? (() => {
                        let total = 0;
                        for (let i = 0; i < pixelDecoded.pixels.length; i++) {
                          if (pixelDecoded.pixels[i] === swatch.number) {
                            total++;
                            if (livePixelMask[i] !== 1) return false;
                          }
                        }
                        return total > 0;
                      })()
                    : false;
              return (
                <button
                  key={swatch.number}
                  type="button"
                  onClick={() => setLiveColorNum(swatch.number)}
                  className={`shrink-0 h-10 min-w-[40px] px-2 rounded-xl flex items-center justify-center gap-1 text-xs font-bold border-2 transition-transform ${
                    active
                      ? 'border-[#8C65B5] scale-105 shadow-cozy-sm'
                      : 'border-white/80 opacity-90 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: swatch.hex }}
                  title={`${swatch.number}: ${swatch.name}`}
                >
                  <span className="px-1.5 py-0.5 rounded-md bg-[#FFFDF9]/85 text-[#363B38] text-[11px] leading-none">
                    {isDone ? <Check className="w-3 h-3 text-[#5A8256]" /> : swatch.number}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
