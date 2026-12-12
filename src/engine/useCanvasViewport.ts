import React, { useCallback, useEffect, useRef, useState } from 'react';

export interface ViewportTransform {
  scale: number;
  x: number;
  y: number;
}

export interface CanvasViewportOptions {
  minScale?: number;
  maxScale?: number;
  /** Keep canvas strictly centered (no pan) at scale <= 1 and never pull edges inside container when zoomed */
  strictBounds?: boolean;
  /** Re-attaches wheel listener when container mounts conditionally (e.g. switching subviews/modals) */
  active?: boolean;
}

const DEFAULT_MIN_SCALE = 0.9;
const DEFAULT_MAX_SCALE = 8.0;
const DOUBLE_TAP_MS = 280;
const TAP_MOVE_THRESHOLD = 7;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function useCanvasViewport(
  containerRef: React.RefObject<HTMLDivElement | null>,
  options?: CanvasViewportOptions
) {
  const minScale = options?.minScale ?? DEFAULT_MIN_SCALE;
  const maxScale = options?.maxScale ?? DEFAULT_MAX_SCALE;
  const strictBounds = options?.strictBounds ?? false;
  const active = options?.active ?? true;

  const [transform, setTransform] = useState<ViewportTransform>({ scale: 1, x: 0, y: 0 });
  const [isTransitioning, setIsTransitioning] = useState(false);

  const transformRef = useRef<ViewportTransform>(transform);
  transformRef.current = transform;

  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const gestureStartRef = useRef<{
    x: number;
    y: number;
    tx: number;
    ty: number;
    scale: number;
    pinchDist: number;
    pinchMidX: number;
    pinchMidY: number;
    moved: boolean;
  } | null>(null);
  const lastTapRef = useRef<{ time: number; x: number; y: number } | null>(null);
  const dragOccurredRef = useRef(false);
  const transitionTimerRef = useRef<number | null>(null);

  const scheduleTransitionEnd = useCallback((ms: number) => {
    if (transitionTimerRef.current !== null) {
      window.clearTimeout(transitionTimerRef.current);
    }
    transitionTimerRef.current = window.setTimeout(() => {
      transitionTimerRef.current = null;
      setIsTransitioning(false);
    }, ms);
  }, []);

  useEffect(() => {
    return () => {
      if (transitionTimerRef.current !== null) {
        window.clearTimeout(transitionTimerRef.current);
      }
    };
  }, []);

  const clampPan = useCallback(
    (scale: number, x: number, y: number): ViewportTransform => {
      const clampedScale = clamp(scale, minScale, maxScale);
      const rect = containerRef.current?.getBoundingClientRect();

      if (strictBounds) {
        if (clampedScale <= 1.001 || !rect) {
          return { scale: clampedScale <= 1.001 ? 1 : clampedScale, x: 0, y: 0 };
        }
        const maxX = (rect.width * (clampedScale - 1)) / 2;
        const maxY = (rect.height * (clampedScale - 1)) / 2;
        return {
          scale: clampedScale,
          x: clamp(x, -maxX, maxX),
          y: clamp(y, -maxY, maxY),
        };
      }

      const maxX = rect ? (rect.width * Math.max(0.25, clampedScale - 0.65)) / 1.5 : 260;
      const maxY = rect ? (rect.height * Math.max(0.25, clampedScale - 0.65)) / 1.5 : 300;
      return {
        scale: clampedScale,
        x: clamp(x, -maxX, maxX),
        y: clamp(y, -maxY, maxY),
      };
    },
    [containerRef, maxScale, minScale, strictBounds]
  );

  const animateTo = useCallback(
    (next: ViewportTransform) => {
      setIsTransitioning(true);
      setTransform(clampPan(next.scale, next.x, next.y));
      scheduleTransitionEnd(260);
    },
    [clampPan, scheduleTransitionEnd]
  );

  const resetView = useCallback(() => {
    animateTo({ scale: 1, x: 0, y: 0 });
  }, [animateTo]);

  const zoomBy = useCallback(
    (factor: number) => {
      setIsTransitioning(true);
      setTransform((prev) => {
        const nextScale = clamp(prev.scale * factor, minScale, maxScale);
        if (nextScale <= 1.02) {
          return { scale: 1, x: 0, y: 0 };
        }
        return clampPan(nextScale, prev.x, prev.y);
      });
      scheduleTransitionEnd(220);
    },
    [clampPan, maxScale, minScale, scheduleTransitionEnd]
  );

  /** Smoothly centers and zooms onto a specific SVG coordinate (used by Hint) */
  const focusNormalizedPoint = useCallback(
    (normX: number, normY: number, targetScale = 2.15) => {
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect) {
        animateTo({ scale: targetScale, x: 0, y: 0 });
        return;
      }
      const offsetX = (0.5 - normX) * rect.width * 0.72 * targetScale;
      const offsetY = (0.5 - normY) * rect.height * 0.72 * targetScale;
      animateTo({ scale: targetScale, x: offsetX, y: offsetY });
    },
    [animateTo, containerRef]
  );

  // Native non-passive wheel listener to prevent page scroll cleanly without React passive warnings
  useEffect(() => {
    if (!active) return;
    const el = containerRef.current;
    if (!el) return;

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const delta = e.deltaY < 0 ? 1.12 : 0.89;
      setTransform((prev) => {
        const nextScale = clamp(prev.scale * delta, minScale, maxScale);
        if (nextScale <= 1.01 && delta < 1) {
          return { scale: 1, x: 0, y: 0 };
        }
        return clampPan(nextScale, prev.x, prev.y);
      });
    };

    const onWindowPointerEnd = (e: PointerEvent) => {
      if (pointersRef.current.has(e.pointerId)) {
        pointersRef.current.delete(e.pointerId);
        if (pointersRef.current.size === 0) {
          gestureStartRef.current = null;
        }
      }
    };

    el.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('pointerup', onWindowPointerEnd);
    window.addEventListener('pointercancel', onWindowPointerEnd);
    return () => {
      el.removeEventListener('wheel', onWheel);
      window.removeEventListener('pointerup', onWindowPointerEnd);
      window.removeEventListener('pointercancel', onWindowPointerEnd);
    };
  }, [active, clampPan, containerRef, maxScale, minScale]);

  const handlePointerDown = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    dragOccurredRef.current = false;
    setIsTransitioning(false);

    const cur = transformRef.current;
    const pts = Array.from(pointersRef.current.values());
    if (pts.length === 1) {
      gestureStartRef.current = {
        x: pts[0].x,
        y: pts[0].y,
        tx: cur.x,
        ty: cur.y,
        scale: cur.scale,
        pinchDist: 0,
        pinchMidX: pts[0].x,
        pinchMidY: pts[0].y,
        moved: false,
      };
    } else if (pts.length === 2) {
      const dx = pts[1].x - pts[0].x;
      const dy = pts[1].y - pts[0].y;
      const dist = Math.hypot(dx, dy);
      gestureStartRef.current = {
        x: (pts[0].x + pts[1].x) / 2,
        y: (pts[0].y + pts[1].y) / 2,
        tx: cur.x,
        ty: cur.y,
        scale: cur.scale,
        pinchDist: Math.max(10, dist),
        pinchMidX: (pts[0].x + pts[1].x) / 2,
        pinchMidY: (pts[0].y + pts[1].y) / 2,
        moved: true,
      };
      dragOccurredRef.current = true;
    }
  }, []);

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!pointersRef.current.has(e.pointerId)) return;
      pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const start = gestureStartRef.current;
      if (!start) return;

      const pts = Array.from(pointersRef.current.values());
      if (pts.length === 2 && start.pinchDist > 0) {
        const dx = pts[1].x - pts[0].x;
        const dy = pts[1].y - pts[0].y;
        const dist = Math.hypot(dx, dy);
        const midX = (pts[0].x + pts[1].x) / 2;
        const midY = (pts[0].y + pts[1].y) / 2;

        const nextScale = clamp((dist / start.pinchDist) * start.scale, minScale, maxScale);
        const panDx = midX - start.pinchMidX;
        const panDy = midY - start.pinchMidY;

        dragOccurredRef.current = true;
        setTransform(clampPan(nextScale, start.tx + panDx, start.ty + panDy));
      } else if (pts.length === 1) {
        // When strictBounds is enabled and not zoomed in, never pan or drift sideways
        if (strictBounds && start.scale <= 1.001) {
          return;
        }
        const dx = pts[0].x - start.x;
        const dy = pts[0].y - start.y;
        if (Math.hypot(dx, dy) > TAP_MOVE_THRESHOLD) {
          start.moved = true;
          dragOccurredRef.current = true;
        }
        if (start.moved) {
          setTransform(clampPan(start.scale, start.tx + dx, start.ty + dy));
        }
      }
    },
    [clampPan, maxScale, minScale, strictBounds]
  );

  const handlePointerUp = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      pointersRef.current.delete(e.pointerId);
      const start = gestureStartRef.current;

      // Double-tap zoom detection when a clean tap completes with no multi-touch
      if (pointersRef.current.size === 0 && start && !start.moved) {
        const now = Date.now();
        const prevTap = lastTapRef.current;
        if (
          prevTap &&
          now - prevTap.time < DOUBLE_TAP_MS &&
          Math.hypot(e.clientX - prevTap.x, e.clientY - prevTap.y) < 36
        ) {
          lastTapRef.current = null;
          dragOccurredRef.current = true; // Suppress region fill on double-tap zoom
          const rect = containerRef.current?.getBoundingClientRect();
          if (transformRef.current.scale > 1.35) {
            resetView();
          } else if (rect) {
            const relX = (e.clientX - rect.left) / rect.width;
            const relY = (e.clientY - rect.top) / rect.height;
            focusNormalizedPoint(relX, relY, 2.2);
          } else {
            animateTo({ scale: 2.2, x: 0, y: 0 });
          }
          gestureStartRef.current = null;
          return;
        } else {
          lastTapRef.current = { time: now, x: e.clientX, y: e.clientY };
        }
      }

      if (pointersRef.current.size === 1) {
        // Re-anchor cleanly to the remaining finger after releasing one finger from a pinch
        const remaining = Array.from(pointersRef.current.values())[0];
        const cur = transformRef.current;
        gestureStartRef.current = {
          x: remaining.x,
          y: remaining.y,
          tx: cur.x,
          ty: cur.y,
          scale: cur.scale,
          pinchDist: 0,
          pinchMidX: remaining.x,
          pinchMidY: remaining.y,
          moved: true,
        };
      } else if (pointersRef.current.size === 0) {
        gestureStartRef.current = null;
      }
    },
    [animateTo, containerRef, focusNormalizedPoint, resetView]
  );

  const didDragRecently = useCallback(() => dragOccurredRef.current, []);

  return {
    transform,
    isTransitioning,
    zoomIn: () => zoomBy(1.3),
    zoomOut: () => zoomBy(0.77),
    resetView,
    focusNormalizedPoint,
    didDragRecently,
    bind: {
      onPointerDown: handlePointerDown,
      onPointerMove: handlePointerMove,
      onPointerUp: handlePointerUp,
      onPointerCancel: handlePointerUp,
    },
  };
}
