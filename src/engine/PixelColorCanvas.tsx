import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
} from 'react';
import { DecodedPixelArtwork } from '../types';

export interface PixelColorCanvasHandle {
  zoomIn: () => void;
  zoomOut: () => void;
  resetView: () => void;
  focusPixel: (row: number, col: number) => void;
}

interface PixelColorCanvasProps {
  artwork: DecodedPixelArtwork;
  /** Mutable or immutable 0/1 Uint8Array of length size * size */
  mask: Uint8Array;
  selectedColorNumber: number;
  showNumbers: boolean;
  isCompleted: boolean;
  /** When true (e.g. Celebration screen), renders pure mosaic without grid lines, numbers, or gestures */
  readOnly?: boolean;
  /** 'smart' paints when starting on matching pixel & pans otherwise; 'pan' always pans */
  dragMode?: 'smart' | 'pan';
  hintPixelIndex: number | null;
  /** Called during/at end of tap or drag stroke with newly painted indices */
  onCommitStroke: (paintedIndices: number[]) => void;
  onLivePaintDelta?: (countDelta: number) => void;
  ariaLabel?: string;
}

interface CameraState {
  scale: number;
  x: number;
  y: number;
}

const POP_DURATION_MS = 230;
const DOUBLE_TAP_MS = 280;
const DRAG_THRESHOLD_PX = 6;

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

function easeOutBack(t: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

/** Bresenham integer line traversal so fast touch drags never skip pixels */
function traverseLine(
  r0: number,
  c0: number,
  r1: number,
  c1: number,
  visit: (r: number, c: number) => void
) {
  let x0 = c0;
  let y0 = r0;
  const x1 = c1;
  const y1 = r1;
  const dx = Math.abs(x1 - x0);
  const dy = Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx - dy;

  while (true) {
    visit(y0, x0);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 > -dy) {
      err -= dy;
      x0 += sx;
    }
    if (e2 < dx) {
      err += dx;
      y0 += sy;
    }
  }
}

function hexLuminance(hex: string): number {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return 180;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

/**
 * Builds a soft warm-paper monochrome preview lookup for unpainted cells so every
 * pixel illustration (32x32, 64x64, 128x128) is immediately visible & recognizable
 * upon opening, without highlighting or revealing the currently selected color.
 */
function buildMonochromeLookup(artwork: DecodedPixelArtwork): Record<number, string> {
  const lums = artwork.palette.map((p) => hexLuminance(p.hex));
  const minLum = lums.length > 0 ? Math.min(...lums) : 0;
  const maxLum = lums.length > 0 ? Math.max(...lums) : 255;
  const span = Math.max(24, maxLum - minLum);

  const map: Record<number, string> = {};
  for (const p of artwork.palette) {
    const lum = hexLuminance(p.hex);
    const absNorm = lum / 255;
    const relNorm = clamp((lum - minLum) / span, 0, 1);
    const blended = absNorm * 0.52 + relNorm * 0.48;
    // Soft warm-paper tonal range (#A9A49B .. #F6F2EB): clear sketch contrast & vivid painted pop
    const base = Math.round(166 + blended * 79);
    const mr = Math.min(255, base + 3);
    const mg = Math.min(255, base + 1);
    const mb = Math.max(0, base - 3);
    map[p.number] = `rgb(${mr},${mg},${mb})`;
  }
  return map;
}

export const PixelColorCanvas = forwardRef<PixelColorCanvasHandle, PixelColorCanvasProps>(
  (
    {
      artwork,
      mask,
      selectedColorNumber,
      showNumbers,
      isCompleted,
      readOnly = false,
      dragMode = 'smart',
      hintPixelIndex,
      onCommitStroke,
      onLivePaintDelta,
      ariaLabel,
    },
    ref
  ) => {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const canvasRef = useRef<HTMLCanvasElement | null>(null);

    // Responsive canvas logical CSS dimensions
    const dimsRef = useRef<{ width: number; height: number; dpr: number }>({
      width: 360,
      height: 360,
      dpr: 1,
    });

    // Camera transform (scale = 1 fits full artwork cleanly centered with zero sideways drift)
    const cameraRef = useRef<CameraState>({ scale: 1, x: 0, y: 0 });
    const cameraAnimRef = useRef<{
      start: CameraState;
      target: CameraState;
      startTime: number;
      duration: number;
    } | null>(null);

    // Live transient stroke buffer (for instant 60fps painting before committing React state)
    const liveStrokeSetRef = useRef<Set<number>>(new Set());
    const popAnimationsRef = useRef<Map<number, number>>(new Map());
    const wrongFlashRef = useRef<{ idx: number; startTime: number } | null>(null);
    const rafIdRef = useRef<number | null>(null);
    const monochromeCacheRef = useRef<{ artworkId: string; map: Record<number, string> }>({
      artworkId: '',
      map: {},
    });

    // Multi-touch pointer tracking
    const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
    const gestureRef = useRef<{
      kind: 'none' | 'paint' | 'pan' | 'pinch';
      startX: number;
      startY: number;
      camStart: CameraState;
      pinchDist: number;
      pinchMidX: number;
      pinchMidY: number;
      lastCell: { r: number; c: number } | null;
      moved: boolean;
    }>({
      kind: 'none',
      startX: 0,
      startY: 0,
      camStart: { scale: 1, x: 0, y: 0 },
      pinchDist: 0,
      pinchMidX: 0,
      pinchMidY: 0,
      lastCell: null,
      moved: false,
    });
    const lastTapRef = useRef<{ time: number; x: number; y: number } | null>(null);

    // Keep latest props accessible inside rAF render loop without stale closures
    const propsRef = useRef({
      artwork,
      mask,
      selectedColorNumber,
      showNumbers,
      isCompleted,
      readOnly,
      dragMode,
      hintPixelIndex,
      onCommitStroke,
      onLivePaintDelta,
    });
    propsRef.current = {
      artwork,
      mask,
      selectedColorNumber,
      showNumbers,
      isCompleted,
      readOnly,
      dragMode,
      hintPixelIndex,
      onCommitStroke,
      onLivePaintDelta,
    };

    const getMaxScale = useCallback(() => {
      const size = propsRef.current.artwork.size;
      if (size <= 16) return 4.5;
      if (size <= 32) return 8;
      if (size <= 64) return 14;
      return 24;
    }, []);

    const getBoardGeometry = useCallback((cam: CameraState) => {
      const { width, height } = dimsRef.current;
      const padding = propsRef.current.readOnly ? 6 : 12;
      const baseBoardSize = Math.max(40, Math.min(width, height) - padding * 2);
      const boardPx = baseBoardSize * cam.scale;
      const originX = (width - boardPx) / 2 + cam.x;
      const originY = (height - boardPx) / 2 + cam.y;
      const cellPx = boardPx / propsRef.current.artwork.size;
      return { boardPx, originX, originY, cellPx, baseBoardSize };
    }, []);

    const clampCamera = useCallback(
      (scale: number, x: number, y: number): CameraState => {
        const s = clamp(scale, 1, getMaxScale());
        // Strictly lock board centered when not zoomed in so it never drifts left or right
        if (s <= 1.001) {
          return { scale: 1, x: 0, y: 0 };
        }
        const { width, height } = dimsRef.current;
        const padding = propsRef.current.readOnly ? 6 : 12;
        const baseBoardSize = Math.max(40, Math.min(width, height) - padding * 2);
        const boardPx = baseBoardSize * s;
        const maxPanX = Math.max(0, (boardPx - width) / 2 + padding);
        const maxPanY = Math.max(0, (boardPx - height) / 2 + padding);
        return {
          scale: s,
          x: clamp(x, -maxPanX, maxPanX),
          y: clamp(y, -maxPanY, maxPanY),
        };
      },
      [getMaxScale]
    );

    const screenToCell = useCallback(
      (clientX: number, clientY: number): { r: number; c: number; idx: number } | null => {
        const canvas = canvasRef.current;
        if (!canvas) return null;
        const rect = canvas.getBoundingClientRect();
        const lx = clientX - rect.left;
        const ly = clientY - rect.top;
        const { originX, originY, cellPx } = getBoardGeometry(cameraRef.current);
        const c = Math.floor((lx - originX) / cellPx);
        const r = Math.floor((ly - originY) / cellPx);
        const size = propsRef.current.artwork.size;
        if (r < 0 || r >= size || c < 0 || c >= size) return null;
        return { r, c, idx: r * size + c };
      },
      [getBoardGeometry]
    );

    const drawFrame = useCallback(() => {
      rafIdRef.current = null;
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const now = performance.now();
      let needsNextFrame = false;

      // Step smooth camera animation if running
      const camAnim = cameraAnimRef.current;
      if (camAnim) {
        const elapsed = now - camAnim.startTime;
        const t = Math.min(1, elapsed / camAnim.duration);
        const ease = 1 - Math.pow(1 - t, 3);
        cameraRef.current = {
          scale: camAnim.start.scale + (camAnim.target.scale - camAnim.start.scale) * ease,
          x: camAnim.start.x + (camAnim.target.x - camAnim.start.x) * ease,
          y: camAnim.start.y + (camAnim.target.y - camAnim.start.y) * ease,
        };
        if (t < 1) {
          needsNextFrame = true;
        } else {
          cameraAnimRef.current = null;
        }
      }

      const { width, height, dpr } = dimsRef.current;
      const {
        artwork: art,
        mask: currentMask,
        showNumbers: shouldShowNumbers,
        isCompleted: completed,
        readOnly: isReadOnly,
        hintPixelIndex: hintIdx,
      } = propsRef.current;

      if (monochromeCacheRef.current.artworkId !== art.id) {
        monochromeCacheRef.current = {
          artworkId: art.id,
          map: buildMonochromeLookup(art),
        };
      }
      const monoByColor = monochromeCacheRef.current.map;

      const cam = cameraRef.current;
      const { boardPx, originX, originY, cellPx } = getBoardGeometry(cam);
      const size = art.size;
      const hideGridAndNumbers = completed || isReadOnly;

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, width, height);

      // Soft warm canvas backing behind pixel board
      if (!hideGridAndNumbers) {
        ctx.fillStyle = '#F3ECE1';
        ctx.beginPath();
        if (typeof ctx.roundRect === 'function') {
          ctx.roundRect(originX - 4, originY - 4, boardPx + 8, boardPx + 8, 12);
        } else {
          ctx.rect(originX - 4, originY - 4, boardPx + 8, boardPx + 8);
        }
        ctx.fill();
      }

      // Viewport culling: compute visible row/column bounds only!
      const minCol = Math.max(0, Math.floor(-originX / cellPx) - 1);
      const maxCol = Math.min(size - 1, Math.ceil((width - originX) / cellPx) + 1);
      const minRow = Math.max(0, Math.floor(-originY / cellPx) - 1);
      const maxRow = Math.min(size - 1, Math.ceil((height - originY) / cellPx) + 1);

      const liveSet = liveStrokeSetRef.current;
      const popMap = popAnimationsRef.current;
      const wrongFlash = wrongFlashRef.current;
      const showGridLines = !hideGridAndNumbers && cellPx >= 4.5;
      const drawNumbers = !hideGridAndNumbers && shouldShowNumbers && cellPx >= 10;

      // Pass 1: Draw all visible cell fills (with fillStyle deduping for fast 128x128 rendering)
      let lastFill = '';
      for (let r = minRow; r <= maxRow; r++) {
        const y = originY + r * cellPx;
        const rowOffset = r * size;

        for (let c = minCol; c <= maxCol; c++) {
          const idx = rowOffset + c;
          const colorNum = art.pixels[idx];
          if (colorNum === 0) continue;

          const x = originX + c * cellPx;
          const isPainted =
            isReadOnly || currentMask[idx] === 1 || liveSet.has(idx);

          if (isPainted) {
            const hex = art.hexByColor[colorNum] ?? '#C7BCD9';
            const animStart = popMap.get(idx);

            if (animStart !== undefined && !isReadOnly) {
              const progress = Math.min(1, (now - animStart) / POP_DURATION_MS);
              if (progress < 1) {
                needsNextFrame = true;
                const scaleFactor = 0.42 + 0.58 * easeOutBack(progress);
                const drawW = cellPx * scaleFactor;
                const offset = (cellPx - drawW) / 2;
                if (hex !== lastFill) {
                  ctx.fillStyle = hex;
                  lastFill = hex;
                }
                ctx.fillRect(x + offset, y + offset, drawW + 0.4, drawW + 0.4);
              } else {
                popMap.delete(idx);
                if (hex !== lastFill) {
                  ctx.fillStyle = hex;
                  lastFill = hex;
                }
                ctx.fillRect(x, y, cellPx + 0.5, cellPx + 0.5);
              }
            } else {
              if (hex !== lastFill) {
                ctx.fillStyle = hex;
                lastFill = hex;
              }
              // Slight 0.5px overlap eliminates hairline subpixel seams on completed mosaic
              ctx.fillRect(x, y, cellPx + 0.5, cellPx + 0.5);
            }
          } else {
            // Unpainted cell: soft warm-paper monochrome tonal sketch (independent of selected color)
            const isHinted = hintIdx === idx;
            const isWrong =
              wrongFlash !== null &&
              wrongFlash.idx === idx &&
              now - wrongFlash.startTime < 320;

            let fill: string;
            if (isWrong) {
              needsNextFrame = true;
              fill = '#F9D6CE';
            } else if (isHinted) {
              fill = '#FCE6A8';
            } else {
              fill = monoByColor[colorNum] ?? ((r + c) % 2 === 0 ? '#EFEAE1' : '#E6E0D6');
            }

            if (fill !== lastFill) {
              ctx.fillStyle = fill;
              lastFill = fill;
            }
            ctx.fillRect(x, y, cellPx + 0.45, cellPx + 0.45);
          }
        }
      }

      // Pass 2: Draw crisp batched grid lines (only when not completed and cells are wide enough)
      if (showGridLines) {
        ctx.beginPath();
        ctx.strokeStyle = cellPx >= 11 ? 'rgba(54, 59, 56, 0.16)' : 'rgba(54, 59, 56, 0.09)';
        ctx.lineWidth = cellPx >= 11 ? 0.75 : 0.5;
        for (let c = minCol; c <= maxCol + 1; c++) {
          const gx = originX + c * cellPx;
          ctx.moveTo(gx, originY + minRow * cellPx);
          ctx.lineTo(gx, originY + (maxRow + 1) * cellPx);
        }
        for (let r = minRow; r <= maxRow + 1; r++) {
          const gy = originY + r * cellPx;
          ctx.moveTo(originX + minCol * cellPx, gy);
          ctx.lineTo(originX + (maxCol + 1) * cellPx, gy);
        }
        ctx.stroke();
      }

      // Pass 3: Draw legible pixel color numbers cleanly over grid
      if (drawNumbers) {
        const fontSize = Math.max(7, Math.min(18, Math.floor(cellPx * 0.44)));
        ctx.font = `700 ${fontSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        for (let r = minRow; r <= maxRow; r++) {
          const cy = originY + r * cellPx + cellPx / 2 + 0.5;
          const rowOffset = r * size;
          for (let c = minCol; c <= maxCol; c++) {
            const idx = rowOffset + c;
            const colorNum = art.pixels[idx];
            if (colorNum === 0) continue;
            if (currentMask[idx] === 1 || liveSet.has(idx)) continue;

            const cx = originX + c * cellPx + cellPx / 2;
            ctx.fillStyle = hintIdx === idx ? '#5B3C82' : '#3A3F3C';
            ctx.fillText(String(colorNum), cx, cy);
          }
        }
      }

      // Pulsing Hint Spotlight Target Ring
      if (hintIdx !== null && !hideGridAndNumbers && currentMask[hintIdx] !== 1 && !liveSet.has(hintIdx)) {
        needsNextFrame = true;
        const hr = Math.floor(hintIdx / size);
        const hc = hintIdx % size;
        const hx = originX + (hc + 0.5) * cellPx;
        const hy = originY + (hr + 0.5) * cellPx;
        const pulse = 0.5 + 0.5 * Math.sin(now / 180);
        const ringRadius = Math.max(14, cellPx * (0.72 + pulse * 0.18));

        ctx.save();
        ctx.strokeStyle = '#8C65B5';
        ctx.lineWidth = 2.8;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.arc(hx, hy, ringRadius, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = `rgba(246, 212, 131, ${0.18 + pulse * 0.18})`;
        ctx.beginPath();
        ctx.arc(hx, hy, Math.max(9, cellPx * 0.55), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      ctx.restore();

      if (needsNextFrame) {
        rafIdRef.current = window.requestAnimationFrame(drawFrame);
      }
    }, [getBoardGeometry]);

    const scheduleRender = useCallback(() => {
      if (rafIdRef.current === null) {
        rafIdRef.current = window.requestAnimationFrame(drawFrame);
      }
    }, [drawFrame]);

    const animateCameraTo = useCallback(
      (target: CameraState, duration = 240) => {
        cameraAnimRef.current = {
          start: { ...cameraRef.current },
          target: clampCamera(target.scale, target.x, target.y),
          startTime: performance.now(),
          duration,
        };
        scheduleRender();
      },
      [clampCamera, scheduleRender]
    );

    // Imperative zoom / focus controls for Studio toolbar & Hint system
    useImperativeHandle(
      ref,
      () => ({
        zoomIn: () => {
          const cur = cameraRef.current;
          animateCameraTo({
            scale: cur.scale * 1.45,
            x: cur.x * 1.45,
            y: cur.y * 1.45,
          });
        },
        zoomOut: () => {
          const cur = cameraRef.current;
          const nextScale = cur.scale / 1.45;
          if (nextScale <= 1.05) {
            animateCameraTo({ scale: 1, x: 0, y: 0 });
          } else {
            animateCameraTo({
              scale: nextScale,
              x: cur.x / 1.45,
              y: cur.y / 1.45,
            });
          }
        },
        resetView: () => {
          animateCameraTo({ scale: 1, x: 0, y: 0 });
        },
        focusPixel: (row: number, col: number) => {
          const { width, height } = dimsRef.current;
          const baseBoard = Math.max(40, Math.min(width, height) - 28);
          // Zoom so the hinted pixel is at least ~30px wide on screen
          const desiredCellPx = 30;
          const neededScale = clamp(
            (desiredCellPx * propsRef.current.artwork.size) / baseBoard,
            1.8,
            getMaxScale()
          );
          const boardPx = baseBoard * neededScale;
          const cellPx = boardPx / propsRef.current.artwork.size;
          const targetX = boardPx / 2 - (col + 0.5) * cellPx;
          const targetY = boardPx / 2 - (row + 0.5) * cellPx;
          animateCameraTo({ scale: neededScale, x: targetX, y: targetY }, 300);
        },
      }),
      [animateCameraTo, getMaxScale]
    );

    // Reset camera when switching artwork
    useEffect(() => {
      cameraRef.current = { scale: 1, x: 0, y: 0 };
      cameraAnimRef.current = null;
      liveStrokeSetRef.current.clear();
      popAnimationsRef.current.clear();
      scheduleRender();
    }, [artwork.id, scheduleRender]);

    // Trigger repaint when props update
    useEffect(() => {
      scheduleRender();
    }, [artwork, mask, selectedColorNumber, showNumbers, isCompleted, hintPixelIndex, scheduleRender]);

    // ResizeObserver for crisp Retina DPR canvas sizing
    useEffect(() => {
      const container = containerRef.current;
      const canvas = canvasRef.current;
      if (!container || !canvas) return;

      const updateSize = () => {
        const rect = container.getBoundingClientRect();
        const width = Math.max(120, Math.floor(rect.width));
        const height = Math.max(120, Math.floor(rect.height));
        const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
        dimsRef.current = { width, height, dpr };
        canvas.width = Math.floor(width * dpr);
        canvas.height = Math.floor(height * dpr);
        cameraRef.current = clampCamera(
          cameraRef.current.scale,
          cameraRef.current.x,
          cameraRef.current.y
        );
        drawFrame();
      };

      updateSize();
      const ro = new ResizeObserver(updateSize);
      ro.observe(container);
      return () => {
        ro.disconnect();
        if (rafIdRef.current !== null) {
          window.cancelAnimationFrame(rafIdRef.current);
          rafIdRef.current = null;
        }
      };
    }, [clampCamera, drawFrame]);

    const tryPaintCell = useCallback(
      (r: number, c: number): boolean => {
        const { artwork: art, mask: currentMask, selectedColorNumber: activeColor } =
          propsRef.current;
        if (r < 0 || r >= art.size || c < 0 || c >= art.size) return false;
        const idx = r * art.size + c;
        if (art.pixels[idx] !== activeColor) return false;
        if (currentMask[idx] === 1 || liveStrokeSetRef.current.has(idx)) return false;

        liveStrokeSetRef.current.add(idx);
        popAnimationsRef.current.set(idx, performance.now());
        propsRef.current.onLivePaintDelta?.(1);
        scheduleRender();
        return true;
      },
      [scheduleRender]
    );

    const flushStrokeIfAny = useCallback(() => {
      if (liveStrokeSetRef.current.size === 0) return;
      const painted = Array.from(liveStrokeSetRef.current);
      liveStrokeSetRef.current.clear();
      propsRef.current.onCommitStroke(painted);
    }, []);

    const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (propsRef.current.readOnly) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      cameraAnimRef.current = null;
      pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

      const pts = Array.from(pointersRef.current.values());
      if (pts.length === 2) {
        // Switching to two-finger pinch/pan — commit any partial paint stroke first
        flushStrokeIfAny();
        const dist = Math.max(10, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y));
        const midX = (pts[0].x + pts[1].x) / 2;
        const midY = (pts[0].y + pts[1].y) / 2;
        gestureRef.current = {
          kind: 'pinch',
          startX: midX,
          startY: midY,
          camStart: { ...cameraRef.current },
          pinchDist: dist,
          pinchMidX: midX,
          pinchMidY: midY,
          lastCell: null,
          moved: true,
        };
        return;
      }

      if (pts.length === 1) {
        const cell = screenToCell(e.clientX, e.clientY);
        const {
          artwork: art,
          mask: currentMask,
          selectedColorNumber: activeColor,
          dragMode: mode,
          isCompleted: completed,
        } = propsRef.current;

        const isMatchingUnpainted =
          !completed &&
          cell !== null &&
          art.pixels[cell.idx] === activeColor &&
          currentMask[cell.idx] !== 1;

        if (mode === 'smart' && isMatchingUnpainted && cell) {
          // Immediately start responsive paint-and-drag stroke
          tryPaintCell(cell.r, cell.c);
          gestureRef.current = {
            kind: 'paint',
            startX: e.clientX,
            startY: e.clientY,
            camStart: { ...cameraRef.current },
            pinchDist: 0,
            pinchMidX: e.clientX,
            pinchMidY: e.clientY,
            lastCell: { r: cell.r, c: cell.c },
            moved: false,
          };
        } else {
          gestureRef.current = {
            kind: 'pan',
            startX: e.clientX,
            startY: e.clientY,
            camStart: { ...cameraRef.current },
            pinchDist: 0,
            pinchMidX: e.clientX,
            pinchMidY: e.clientY,
            lastCell: cell ? { r: cell.r, c: cell.c } : null,
            moved: false,
          };
        }
      }
    };

    const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (propsRef.current.readOnly || !pointersRef.current.has(e.pointerId)) return;
      pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const g = gestureRef.current;
      const pts = Array.from(pointersRef.current.values());

      if (pts.length === 2 && g.kind === 'pinch') {
        const dist = Math.max(10, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y));
        const midX = (pts[0].x + pts[1].x) / 2;
        const midY = (pts[0].y + pts[1].y) / 2;
        const rect = canvasRef.current?.getBoundingClientRect();
        const scaleRatio = dist / g.pinchDist;
        const nextScale = clamp(g.camStart.scale * scaleRatio, 1, getMaxScale());
        const actualRatio = nextScale / g.camStart.scale;

        const cx = rect ? g.pinchMidX - rect.left - rect.width / 2 : 0;
        const cy = rect ? g.pinchMidY - rect.top - rect.height / 2 : 0;
        const nextX = (g.camStart.x - cx) * actualRatio + cx + (midX - g.pinchMidX);
        const nextY = (g.camStart.y - cy) * actualRatio + cy + (midY - g.pinchMidY);

        cameraRef.current = clampCamera(nextScale, nextX, nextY);
        scheduleRender();
        return;
      }

      if (pts.length === 1) {
        const distMoved = Math.hypot(e.clientX - g.startX, e.clientY - g.startY);
        if (distMoved > DRAG_THRESHOLD_PX) {
          g.moved = true;
        }

        if (g.kind === 'paint') {
          const cell = screenToCell(e.clientX, e.clientY);
          if (cell) {
            if (g.lastCell) {
              traverseLine(g.lastCell.r, g.lastCell.c, cell.r, cell.c, (r, c) => {
                tryPaintCell(r, c);
              });
            } else {
              tryPaintCell(cell.r, cell.c);
            }
            g.lastCell = { r: cell.r, c: cell.c };
          }
          return;
        }

        if (g.kind === 'pan' && g.moved) {
          // Never pan or drift sideways when unzoomed (scale <= 1)
          if (g.camStart.scale <= 1.001) {
            return;
          }
          const dx = e.clientX - g.startX;
          const dy = e.clientY - g.startY;
          cameraRef.current = clampCamera(g.camStart.scale, g.camStart.x + dx, g.camStart.y + dy);
          scheduleRender();
        }
      }
    };

    const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (propsRef.current.readOnly) return;
      pointersRef.current.delete(e.pointerId);
      const g = gestureRef.current;

      if (g.kind === 'paint') {
        flushStrokeIfAny();
      } else if (g.kind === 'pan' && !g.moved && pointersRef.current.size === 0) {
        // Clean tap on non-matching pixel or background: check double-tap zoom or gentle wrong-color flash
        const now = Date.now();
        const prevTap = lastTapRef.current;
        if (
          prevTap &&
          now - prevTap.time < DOUBLE_TAP_MS &&
          Math.hypot(e.clientX - prevTap.x, e.clientY - prevTap.y) < 36
        ) {
          lastTapRef.current = null;
          const cur = cameraRef.current;
          if (cur.scale > 1.45) {
            animateCameraTo({ scale: 1, x: 0, y: 0 });
          } else {
            const cell = screenToCell(e.clientX, e.clientY);
            if (cell) {
              const { width, height } = dimsRef.current;
              const baseBoard = Math.max(40, Math.min(width, height) - 28);
              const desiredScale = clamp(
                Math.max(2.4, (24 * propsRef.current.artwork.size) / baseBoard),
                2.2,
                getMaxScale()
              );
              const boardPx = baseBoard * desiredScale;
              const cellPx = boardPx / propsRef.current.artwork.size;
              animateCameraTo({
                scale: desiredScale,
                x: boardPx / 2 - (cell.c + 0.5) * cellPx,
                y: boardPx / 2 - (cell.r + 0.5) * cellPx,
              });
            } else {
              animateCameraTo({ scale: 2.5, x: 0, y: 0 });
            }
          }
        } else {
          lastTapRef.current = { time: now, x: e.clientX, y: e.clientY };
          // Subtle wrong-color flash if user tapped an unpainted cell of a different color
          const cell = screenToCell(e.clientX, e.clientY);
          if (
            cell &&
            !propsRef.current.isCompleted &&
            propsRef.current.artwork.pixels[cell.idx] > 0 &&
            propsRef.current.artwork.pixels[cell.idx] !== propsRef.current.selectedColorNumber &&
            propsRef.current.mask[cell.idx] !== 1
          ) {
            wrongFlashRef.current = { idx: cell.idx, startTime: performance.now() };
            scheduleRender();
          }
        }
      }

      if (pointersRef.current.size === 1) {
        const remaining = Array.from(pointersRef.current.values())[0];
        gestureRef.current = {
          kind: 'pan',
          startX: remaining.x,
          startY: remaining.y,
          camStart: { ...cameraRef.current },
          pinchDist: 0,
          pinchMidX: remaining.x,
          pinchMidY: remaining.y,
          lastCell: null,
          moved: true,
        };
      } else if (pointersRef.current.size === 0) {
        gestureRef.current.kind = 'none';
      }
    };

    // Native non-passive wheel listener so zoom prevents page scroll without console warnings
    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const onWheel = (e: WheelEvent) => {
        if (propsRef.current.readOnly) return;
        e.preventDefault();
        cameraAnimRef.current = null;
        const rect = canvas.getBoundingClientRect();
        const cursorX = e.clientX - rect.left - rect.width / 2;
        const cursorY = e.clientY - rect.top - rect.height / 2;
        const cur = cameraRef.current;
        const factor = e.deltaY < 0 ? 1.15 : 0.87;
        const nextScale = clamp(cur.scale * factor, 1, getMaxScale());
        const ratio = nextScale / cur.scale;

        if (nextScale <= 1.02 && factor < 1) {
          cameraRef.current = { scale: 1, x: 0, y: 0 };
        } else {
          cameraRef.current = clampCamera(
            nextScale,
            (cur.x - cursorX) * ratio + cursorX,
            (cur.y - cursorY) * ratio + cursorY
          );
        }
        scheduleRender();
      };
      canvas.addEventListener('wheel', onWheel, { passive: false });
      return () => {
        canvas.removeEventListener('wheel', onWheel);
      };
    }, [clampCamera, getMaxScale, scheduleRender]);

    return (
      <div
        ref={containerRef}
        dir="ltr"
        className="w-full h-full relative overflow-hidden select-none touch-none"
      >
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className={`w-full h-full block touch-none ${
            readOnly
              ? 'pointer-events-none'
              : dragMode === 'pan'
                ? 'cursor-grab active:cursor-grabbing'
                : 'cursor-crosshair'
          }`}
          aria-label={ariaLabel ?? artwork.id}
        />
      </div>
    );
  }
);

PixelColorCanvas.displayName = 'PixelColorCanvas';
