import React from 'react';
import {
  LivingLayerPlacement,
  LivingOverlayLayer,
  LivingRegionAnimation,
} from '../types';

/**
 * Deterministic pseudo-random helper so particles render identically across
 * renders and replays without React hydration/re-render jitter.
 */
function seeded(seed: number): number {
  const x = Math.sin(seed * 9301 + 49297) * 233280;
  return x - Math.floor(x);
}

export function getRegionAnimationProps(
  regionId: string,
  regionAnimations: LivingRegionAnimation[] | undefined,
  active: boolean
): { className?: string; style?: React.CSSProperties } {
  if (!active || !regionAnimations || regionAnimations.length === 0) {
    return {};
  }

  const anim = regionAnimations.find((entry) => entry.regionIds.includes(regionId));
  if (!anim) return {};

  const classMap: Record<LivingRegionAnimation['effect'], string> = {
    breathing: 'living-animal-breathe',
    'leaf-sway': 'living-leaf-sway',
    'candle-glow': 'living-halo-pulse',
    'water-shimmer': 'living-water-shimmer',
    'window-pulse': 'living-halo-pulse',
  };

  return {
    className: classMap[anim.effect],
    style: {
      transformOrigin: `${anim.originX}px ${anim.originY}px`,
      ...(anim.duration ? { animationDuration: `${anim.duration}s` } : {}),
      ...(anim.delay ? { animationDelay: `${anim.delay}s` } : {}),
    },
  };
}

interface LivingAnimationLayersProps {
  layers: LivingOverlayLayer[];
  placement: LivingLayerPlacement;
  uid: string;
  active: boolean;
  paused: boolean;
  replayKey: number;
  /** Compact mode reduces particle count slightly for miniature collection thumbnails */
  compact?: boolean;
}

function defaultPlacementForLayer(layer: LivingOverlayLayer): LivingLayerPlacement {
  if (layer.placement) return layer.placement;
  if (
    layer.type === 'rain' ||
    layer.type === 'snow' ||
    layer.type === 'clouds' ||
    layer.type === 'fireplace' ||
    layer.type === 'aurora' ||
    layer.type === 'chimney-smoke'
  ) {
    return 'behind-outlines';
  }
  return 'front';
}

/**
 * Reusable, 60fps GPU-composited SVG layered animation renderer for Colorlune Living Art.
 * Supports falling rain, falling snow, moving clouds, flickering candles, glowing stars,
 * floating butterflies, drifting leaves, gentle fireplace flames, and sleepy animal motes.
 */
export const LivingAnimationLayers: React.FC<LivingAnimationLayersProps> = ({
  layers,
  placement,
  uid,
  active,
  paused,
  replayKey,
  compact = false,
}) => {
  if (!active || layers.length === 0) return null;

  const matchingLayers = layers.filter((layer) => defaultPlacementForLayer(layer) === placement);
  if (matchingLayers.length === 0) return null;

  return (
    <g
      key={`living-${placement}-${replayKey}`}
      className={`pointer-events-none living-awaken ${paused ? 'living-paused' : ''}`}
    >
      {matchingLayers.map((layer) => {
        const clipRegionId = 'clipRegionId' in layer ? layer.clipRegionId : undefined;
        const hasBounds = 'bounds' in layer && Boolean(layer.bounds);
        const boundsClipId = hasBounds ? `bclip-${uid}-${layer.id}` : undefined;
        const clipAttr = clipRegionId
          ? `url(#rclip-${uid}-${clipRegionId})`
          : boundsClipId
            ? `url(#${boundsClipId})`
            : undefined;

        const renderBoundsDef = () =>
          hasBounds && 'bounds' in layer && boundsClipId ? (
            <defs>
              <clipPath id={boundsClipId}>
                <rect
                  x={layer.bounds.x}
                  y={layer.bounds.y}
                  width={layer.bounds.width}
                  height={layer.bounds.height}
                  rx="8"
                />
              </clipPath>
            </defs>
          ) : null;

        switch (layer.type) {
          case 'clouds': {
            const count = compact ? Math.min(2, layer.count ?? 3) : (layer.count ?? 3);
            const color = layer.color ?? '#FFFDF9';
            const opacity = layer.opacity ?? 0.3;
            const { x, y, width, height } = layer.bounds;

            return (
              <g key={layer.id}>
                {renderBoundsDef()}
                <g clipPath={clipAttr}>
                {Array.from({ length: count }).map((_, idx) => {
                  const cy = y + height * (0.2 + idx * 0.24);
                  const scale = 0.72 + seeded(idx * 7 + 3) * 0.42;
                  const duration = 17 + idx * 5.5;
                  const delay = -(idx * (duration / count));

                  return (
                    <g
                      key={`${layer.id}-c-${idx}`}
                      className="living-cloud"
                      style={{
                        animationDuration: `${duration}s`,
                        animationDelay: `${delay}s`,
                      }}
                    >
                      <g transform={`translate(${x - 20}, ${cy}) scale(${scale})`}>
                        <path
                          d="M 0 14 Q 14 0 32 8 Q 48 -4 68 8 Q 84 6 88 18 Q 44 24 0 14 Z"
                          fill={color}
                          opacity={opacity}
                        />
                      </g>
                    </g>
                  );
                })}
                </g>
              </g>
            );
          }

          case 'rain': {
            const density = compact
              ? Math.max(8, Math.round((layer.density ?? 20) * 0.5))
              : (layer.density ?? 20);
            const color = layer.color ?? '#CFE3F5';
            const slant = layer.slant ?? 5;
            const { x, y, width, height } = layer.bounds;

            return (
              <g key={layer.id}>
                {renderBoundsDef()}
                <g clipPath={clipAttr}>
                {Array.from({ length: density }).map((_, idx) => {
                  const rx = x + seeded(idx * 13 + 1) * (width + 24);
                  const ry = y + seeded(idx * 19 + 5) * (height * 0.25);
                  const len = 10 + seeded(idx * 23 + 2) * 10;
                  const dur = 1.05 + seeded(idx * 17 + 7) * 0.6;
                  const delay = -seeded(idx * 31 + 3) * dur;

                  return (
                    <line
                      key={`${layer.id}-r-${idx}`}
                      x1={rx}
                      y1={ry}
                      x2={rx - slant}
                      y2={ry + len}
                      stroke={color}
                      strokeWidth={idx % 3 === 0 ? 1.5 : 1.05}
                      strokeLinecap="round"
                      className="living-rain-drop"
                      style={{
                        animationDuration: `${dur.toFixed(2)}s`,
                        animationDelay: `${delay.toFixed(2)}s`,
                      }}
                    />
                  );
                })}

                {/* Delicate window-sill rain splashes */}
                {!compact &&
                  Array.from({ length: 5 }).map((_, idx) => {
                    const sx = x + width * (0.14 + idx * 0.18);
                    const sy = y + height - 4;
                    const delay = -(idx * 0.32);
                    return (
                      <ellipse
                        key={`${layer.id}-sp-${idx}`}
                        cx={sx}
                        cy={sy}
                        rx="5"
                        ry="1.8"
                        fill="none"
                        stroke={color}
                        strokeWidth="1.1"
                        className="living-rain-splash"
                        style={{
                          transformOrigin: `${sx}px ${sy}px`,
                          animationDelay: `${delay.toFixed(2)}s`,
                        }}
                      />
                    );
                  })}
                </g>
              </g>
            );
          }

          case 'snow': {
            const density = compact
              ? Math.max(10, Math.round((layer.density ?? 24) * 0.5))
              : (layer.density ?? 24);
            const color = layer.color ?? '#FFFDF9';
            const { x, y, width, height } = layer.bounds;

            return (
              <g key={layer.id}>
                {renderBoundsDef()}
                <g clipPath={clipAttr}>
                {Array.from({ length: density }).map((_, idx) => {
                  const sx = x + seeded(idx * 11 + 4) * width;
                  const sy = y + seeded(idx * 29 + 2) * (height * 0.18);
                  const r = 1.6 + seeded(idx * 17 + 9) * 2.2;
                  const dur = 4.2 + seeded(idx * 37 + 1) * 3.4;
                  const delay = -seeded(idx * 41 + 6) * dur;

                  return (
                    <circle
                      key={`${layer.id}-sn-${idx}`}
                      cx={sx}
                      cy={sy}
                      r={r}
                      fill={color}
                      className="living-snowflake"
                      style={{
                        animationDuration: `${dur.toFixed(2)}s`,
                        animationDelay: `${delay.toFixed(2)}s`,
                      }}
                    />
                  );
                })}
                </g>
              </g>
            );
          }

          case 'stars': {
            return (
              <g key={layer.id} clipPath={clipAttr}>
                {layer.items.map((star, idx) => {
                  const color = star.color ?? '#F8DE94';
                  const s = star.size;
                  const dur = 2.6 + (idx % 4) * 0.55;
                  const d = `M ${star.x} ${star.y - s} L ${star.x + s * 0.28} ${star.y - s * 0.28} L ${star.x + s} ${star.y} L ${star.x + s * 0.28} ${star.y + s * 0.28} L ${star.x} ${star.y + s} L ${star.x - s * 0.28} ${star.y + s * 0.28} L ${star.x - s} ${star.y} L ${star.x - s * 0.28} ${star.y - s * 0.28} Z`;

                  return (
                    <g key={`${layer.id}-st-${idx}`}>
                      <circle
                        cx={star.x}
                        cy={star.y}
                        r={s * 1.35}
                        fill={color}
                        opacity="0.24"
                        className="living-halo-pulse"
                        style={{
                          transformOrigin: `${star.x}px ${star.y}px`,
                          animationDuration: `${dur + 0.6}s`,
                          animationDelay: `${star.delay ?? idx * 0.35}s`,
                        }}
                      />
                      <path
                        d={d}
                        fill={color}
                        className="living-star-glow"
                        style={{
                          transformOrigin: `${star.x}px ${star.y}px`,
                          animationDuration: `${dur}s`,
                          animationDelay: `${star.delay ?? idx * 0.35}s`,
                        }}
                      />
                    </g>
                  );
                })}
              </g>
            );
          }

          case 'candles': {
            return (
              <g key={layer.id}>
                {layer.items.map((candle, idx) => {
                  const scale = candle.scale ?? 1;
                  const glowR = candle.glowRadius ?? 26;
                  const flameColor = candle.color ?? '#F8B955';
                  const delay = candle.delay ?? idx * 0.45;
                  const gradId = `cnd-glow-${uid}-${layer.id}-${idx}`;

                  return (
                    <g key={`${layer.id}-cd-${idx}`}>
                      <defs>
                        <radialGradient id={gradId} cx="50%" cy="50%" r="50%">
                          <stop offset="0%" stopColor="#FFF6D6" stopOpacity="0.65" />
                          <stop offset="48%" stopColor={flameColor} stopOpacity="0.28" />
                          <stop offset="100%" stopColor={flameColor} stopOpacity="0" />
                        </radialGradient>
                      </defs>

                      {/* Warm breathing halo */}
                      <circle
                        cx={candle.x}
                        cy={candle.y - 4 * scale}
                        r={glowR}
                        fill={`url(#${gradId})`}
                        className="living-halo-pulse"
                        style={{
                          transformOrigin: `${candle.x}px ${candle.y - 4 * scale}px`,
                          animationDuration: `${2.1 + idx * 0.3}s`,
                          animationDelay: `${delay}s`,
                        }}
                      />

                      {/* Flickering outer teardrop flame + bright cream core */}
                      <g
                        className="living-candle-flame"
                        style={{
                          transformOrigin: `${candle.x}px ${candle.y + 4 * scale}px`,
                          animationDuration: `${1.55 + idx * 0.25}s`,
                          animationDelay: `${delay}s`,
                        }}
                      >
                        <path
                          d={`M ${candle.x} ${candle.y - 13 * scale} C ${candle.x + 6.5 * scale} ${candle.y - 4 * scale} ${candle.x + 5.5 * scale} ${candle.y + 4 * scale} ${candle.x} ${candle.y + 5 * scale} C ${candle.x - 5.5 * scale} ${candle.y + 4 * scale} ${candle.x - 6.5 * scale} ${candle.y - 4 * scale} ${candle.x} ${candle.y - 13 * scale} Z`}
                          fill={flameColor}
                        />
                        <path
                          d={`M ${candle.x} ${candle.y - 7.5 * scale} C ${candle.x + 3.2 * scale} ${candle.y - 2 * scale} ${candle.x + 2.8 * scale} ${candle.y + 3 * scale} ${candle.x} ${candle.y + 3.8 * scale} C ${candle.x - 2.8 * scale} ${candle.y + 3 * scale} ${candle.x - 3.2 * scale} ${candle.y - 2 * scale} ${candle.x} ${candle.y - 7.5 * scale} Z`}
                          fill="#FFFDF2"
                        />
                      </g>
                    </g>
                  );
                })}
              </g>
            );
          }

          case 'butterflies': {
            return (
              <g key={layer.id}>
                {layer.items.map((bf, idx) => {
                  const sc = bf.scale ?? 1;
                  const pathClass =
                    bf.pathType === 'arc'
                      ? 'living-butterfly-path-b'
                      : bf.pathType === 'drift'
                        ? 'living-butterfly-path-c'
                        : 'living-butterfly-path-a';
                  const dur = bf.duration ?? 9 + idx * 1.4;
                  const delay = bf.delay ?? idx * 0.9;
                  const accent = bf.accentColor ?? '#FFFDF9';

                  return (
                    <g key={`${layer.id}-bf-${idx}`} transform={`translate(${bf.x}, ${bf.y})`}>
                      <g
                        className={pathClass}
                        style={{
                          animationDuration: `${dur}s`,
                          animationDelay: `${-delay}s`,
                        }}
                      >
                        <g transform={`scale(${sc})`}>
                          {/* Soft pastel aura behind butterfly */}
                          <circle cx="0" cy="0" r="14" fill={bf.wingColor} opacity="0.16" />

                          {/* Fluttering left & right wings */}
                          <g
                            className="living-butterfly-wing"
                            style={{
                              transformOrigin: '0px 0px',
                              animationDuration: `${0.36 + (idx % 3) * 0.08}s`,
                              animationDelay: `${delay * 0.3}s`,
                            }}
                          >
                            {/* Upper wings */}
                            <path
                              d="M 0 0 C -4 -11 -16 -12 -15 -2 C -14 4 -5 4 0 1 Z"
                              fill={bf.wingColor}
                              stroke="#363B38"
                              strokeWidth="1.15"
                              strokeLinejoin="round"
                            />
                            <path
                              d="M 0 0 C 4 -11 16 -12 15 -2 C 14 4 5 4 0 1 Z"
                              fill={bf.wingColor}
                              stroke="#363B38"
                              strokeWidth="1.15"
                              strokeLinejoin="round"
                            />
                            {/* Lower wings */}
                            <path
                              d="M 0 1 C -5 3 -12 9 -7 12 C -3 13 0 8 0 4 Z"
                              fill={accent}
                              stroke="#363B38"
                              strokeWidth="1.05"
                              strokeLinejoin="round"
                            />
                            <path
                              d="M 0 1 C 5 3 12 9 7 12 C 3 13 0 8 0 4 Z"
                              fill={accent}
                              stroke="#363B38"
                              strokeWidth="1.05"
                              strokeLinejoin="round"
                            />
                            {/* Delicate wing dots */}
                            <circle cx="-8.5" cy="-3.5" r="2" fill={accent} opacity="0.85" />
                            <circle cx="8.5" cy="-3.5" r="2" fill={accent} opacity="0.85" />
                          </g>

                          {/* Body & antennae */}
                          <line
                            x1="0"
                            y1="-4"
                            x2="0"
                            y2="6"
                            stroke="#363B38"
                            strokeWidth="1.6"
                            strokeLinecap="round"
                          />
                          <path
                            d="M 0 -4 Q -3 -9 -5 -8 M 0 -4 Q 3 -9 5 -8"
                            fill="none"
                            stroke="#363B38"
                            strokeWidth="0.95"
                            strokeLinecap="round"
                          />
                        </g>
                      </g>
                    </g>
                  );
                })}
              </g>
            );
          }

          case 'leaves': {
            const count = compact
              ? Math.max(3, Math.round((layer.count ?? 6) * 0.5))
              : (layer.count ?? 6);
            const colors = layer.colors ?? ['#B5C9B2', '#95B591', '#F2C1AF'];
            const { x, y, width, height } = layer.bounds;

            return (
              <g key={layer.id} clipPath={clipAttr}>
                {Array.from({ length: count }).map((_, idx) => {
                  const lx = x + seeded(idx * 17 + 2) * width;
                  const ly = y + seeded(idx * 23 + 9) * (height * 0.35);
                  const fill = colors[idx % colors.length];
                  const dur = 6.2 + seeded(idx * 19 + 4) * 3.4;
                  const delay = -seeded(idx * 29 + 1) * dur;
                  const sc = 0.72 + seeded(idx * 13 + 7) * 0.42;

                  return (
                    <g key={`${layer.id}-lf-${idx}`} transform={`translate(${lx}, ${ly})`}>
                      <g
                        className="living-leaf-drift"
                        style={{
                          animationDuration: `${dur.toFixed(2)}s`,
                          animationDelay: `${delay.toFixed(2)}s`,
                        }}
                      >
                        <path
                          d="M 0 0 Q 7 -6 14 0 Q 7 6 0 0 Z"
                          transform={`scale(${sc})`}
                          fill={fill}
                          stroke="#363B38"
                          strokeWidth="0.9"
                        />
                      </g>
                    </g>
                  );
                })}
              </g>
            );
          }

          case 'fireplace': {
            const cx = layer.x + layer.width / 2;
            const bottomY = layer.y + layer.height;
            const w = layer.width;
            const h = layer.height;
            const glowX = layer.glowX ?? cx;
            const glowY = layer.glowY ?? bottomY - h * 0.32;
            const glowR = layer.glowRadius ?? w * 1.15;
            const fireGlowId = `fp-glow-${uid}-${layer.id}`;

            return (
              <g key={layer.id}>
                <defs>
                  <radialGradient id={fireGlowId} cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="#FFE49E" stopOpacity="0.48" />
                    <stop offset="55%" stopColor="#F49A5E" stopOpacity="0.2" />
                    <stop offset="100%" stopColor="#F49A5E" stopOpacity="0" />
                  </radialGradient>
                </defs>

                {/* Warm hearthlight radiating gently onto the stone & room */}
                <circle
                  cx={glowX}
                  cy={glowY}
                  r={glowR}
                  fill={`url(#${fireGlowId})`}
                  className="living-halo-pulse"
                  style={{
                    transformOrigin: `${glowX}px ${glowY}px`,
                    animationDuration: '2.4s',
                  }}
                />

                {/* Clipped dancing flames + embers strictly inside the hearth opening */}
                <g clipPath={clipAttr}>
                  {/* Outer warm terracotta-orange flame */}
                  <path
                    d={`M ${cx - w * 0.34} ${bottomY} C ${cx - w * 0.4} ${bottomY - h * 0.45} ${cx - w * 0.14} ${bottomY - h * 0.72} ${cx} ${bottomY - h * 0.96} C ${cx + w * 0.16} ${bottomY - h * 0.68} ${cx + w * 0.4} ${bottomY - h * 0.42} ${cx + w * 0.34} ${bottomY} Z`}
                    fill="#EB7B4C"
                    className="living-fire-outer"
                    style={{ transformOrigin: `${cx}px ${bottomY}px` }}
                  />

                  {/* Secondary side tongues */}
                  <path
                    d={`M ${cx - w * 0.38} ${bottomY} C ${cx - w * 0.42} ${bottomY - h * 0.34} ${cx - w * 0.24} ${bottomY - h * 0.56} ${cx - w * 0.16} ${bottomY - h * 0.68} C ${cx - w * 0.08} ${bottomY - h * 0.44} ${cx - w * 0.06} ${bottomY - h * 0.18} ${cx - w * 0.08} ${bottomY} Z`}
                    fill="#F4A258"
                    className="living-fire-inner"
                    style={{
                      transformOrigin: `${cx - w * 0.22}px ${bottomY}px`,
                      animationDelay: '0.25s',
                    }}
                  />
                  <path
                    d={`M ${cx + w * 0.08} ${bottomY} C ${cx + w * 0.08} ${bottomY - h * 0.24} ${cx + w * 0.14} ${bottomY - h * 0.54} ${cx + w * 0.22} ${bottomY - h * 0.72} C ${cx + w * 0.32} ${bottomY - h * 0.48} ${cx + w * 0.42} ${bottomY - h * 0.3} ${cx + w * 0.36} ${bottomY} Z`}
                    fill="#F4A258"
                    className="living-fire-inner"
                    style={{
                      transformOrigin: `${cx + w * 0.22}px ${bottomY}px`,
                      animationDelay: '0.52s',
                    }}
                  />

                  {/* Warm honey-gold inner flame */}
                  <path
                    d={`M ${cx - w * 0.21} ${bottomY} C ${cx - w * 0.24} ${bottomY - h * 0.34} ${cx - w * 0.08} ${bottomY - h * 0.54} ${cx} ${bottomY - h * 0.72} C ${cx + w * 0.1} ${bottomY - h * 0.52} ${cx + w * 0.24} ${bottomY - h * 0.32} ${cx + w * 0.21} ${bottomY} Z`}
                    fill="#F9D272"
                    className="living-fire-inner"
                    style={{ transformOrigin: `${cx}px ${bottomY}px` }}
                  />

                  {/* Bright cream core */}
                  <path
                    d={`M ${cx - w * 0.11} ${bottomY} C ${cx - w * 0.12} ${bottomY - h * 0.22} ${cx - w * 0.03} ${bottomY - h * 0.36} ${cx} ${bottomY - h * 0.44} C ${cx + w * 0.04} ${bottomY - h * 0.34} ${cx + w * 0.12} ${bottomY - h * 0.2} ${cx + w * 0.11} ${bottomY} Z`}
                    fill="#FFF7DC"
                    className="living-fire-outer"
                    style={{
                      transformOrigin: `${cx}px ${bottomY}px`,
                      animationDuration: '0.95s',
                    }}
                  />

                  {/* Rising glowing embers */}
                  {Array.from({ length: compact ? 3 : 6 }).map((_, idx) => {
                    const ex = cx - w * 0.28 + seeded(idx * 19 + 3) * (w * 0.56);
                    const ey = bottomY - h * 0.28 - seeded(idx * 11 + 2) * (h * 0.22);
                    const dur = 2.0 + seeded(idx * 23 + 5) * 1.4;
                    const delay = -seeded(idx * 17 + 7) * dur;

                    return (
                      <circle
                        key={`${layer.id}-em-${idx}`}
                        cx={ex}
                        cy={ey}
                        r={idx % 2 === 0 ? 2.1 : 1.5}
                        fill="#FFE69A"
                        className="living-ember"
                        style={{
                          animationDuration: `${dur.toFixed(2)}s`,
                          animationDelay: `${delay.toFixed(2)}s`,
                        }}
                      />
                    );
                  })}
                </g>
              </g>
            );
          }

          case 'sleep-motes': {
            const color = layer.color ?? '#8C65B5';
            return (
              <g key={layer.id}>
                {[0, 1, 2].map((idx) => (
                  <text
                    key={`${layer.id}-z-${idx}`}
                    x={layer.x + idx * 7}
                    y={layer.y - idx * 5}
                    fontSize={9 + idx * 2}
                    fontWeight={700}
                    fill={color}
                    className="living-sleep-mote font-display select-none"
                    style={{
                      animationDuration: '4.2s',
                      animationDelay: `${idx * 1.35}s`,
                    }}
                  >
                    z
                  </text>
                ))}
              </g>
            );
          }

          case 'fireflies': {
            const count = compact
              ? Math.max(5, Math.round((layer.count ?? 14) * 0.5))
              : (layer.count ?? 14);
            const color = layer.color ?? '#FFE885';
            const { x, y, width, height } = layer.bounds;
            const gradId = `ff-glow-${uid}-${layer.id}`;

            return (
              <g key={layer.id}>
                <defs>
                  <radialGradient id={gradId} cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
                    <stop offset="40%" stopColor={color} stopOpacity="0.65" />
                    <stop offset="100%" stopColor={color} stopOpacity="0" />
                  </radialGradient>
                </defs>
                {Array.from({ length: count }).map((_, idx) => {
                  const fx = x + seeded(idx * 19 + 3) * width;
                  const fy = y + seeded(idx * 29 + 7) * height;
                  const r = 4.2 + seeded(idx * 11 + 5) * 4.8;
                  const dur = 3.8 + seeded(idx * 23 + 2) * 3.0;
                  const delay = -seeded(idx * 31 + 1) * dur;

                  return (
                    <g key={`${layer.id}-ff-${idx}`} transform={`translate(${fx}, ${fy})`}>
                      <circle
                        cx="0"
                        cy="0"
                        r={r}
                        fill={`url(#${gradId})`}
                        className="living-firefly"
                        style={{
                          animationDuration: `${dur.toFixed(2)}s`,
                          animationDelay: `${delay.toFixed(2)}s`,
                        }}
                      />
                    </g>
                  );
                })}
              </g>
            );
          }

          case 'water-flow': {
            const { x, y, width, height } = layer.bounds;
            const density = compact
              ? Math.max(4, Math.round((layer.density ?? 10) * 0.5))
              : (layer.density ?? 10);
            const color = layer.color ?? '#B5E9FF';
            const foamColor = layer.foamColor ?? '#FFFFFF';
            const mistGradId = `wf-mist-${uid}-${layer.id}`;

            return (
              <g key={layer.id}>
                {renderBoundsDef()}
                {layer.direction === 'vertical' && (
                  <defs>
                    <radialGradient id={mistGradId} cx="50%" cy="50%" r="50%">
                      <stop offset="0%" stopColor={foamColor} stopOpacity="0.48" />
                      <stop offset="60%" stopColor={color} stopOpacity="0.18" />
                      <stop offset="100%" stopColor={color} stopOpacity="0" />
                    </radialGradient>
                  </defs>
                )}
                <g clipPath={clipAttr}>
                  {Array.from({ length: density }).map((_, idx) => {
                    if (layer.direction === 'vertical') {
                      const sx = x + width * (0.08 + seeded(idx * 13 + 2) * 0.84);
                      const sy = y + seeded(idx * 19 + 5) * (height * 0.25);
                      const len = 18 + seeded(idx * 23 + 3) * 24;
                      const dur = 1.4 + seeded(idx * 17 + 7) * 0.9;
                      const delay = -seeded(idx * 31 + 1) * dur;
                      return (
                        <line
                          key={`${layer.id}-wv-${idx}`}
                          x1={sx}
                          y1={sy}
                          x2={sx}
                          y2={sy + len}
                          stroke={idx % 2 === 0 ? foamColor : color}
                          strokeWidth={idx % 3 === 0 ? 2.6 : 1.7}
                          strokeLinecap="round"
                          className="living-waterfall-stream"
                          style={{
                            animationDuration: `${dur.toFixed(2)}s`,
                            animationDelay: `${delay.toFixed(2)}s`,
                          }}
                        />
                      );
                    }

                    // Horizontal river / pond / lake shimmer streaks
                    const rx = x + seeded(idx * 17 + 4) * (width * 0.72);
                    const ry = y + height * (0.08 + seeded(idx * 29 + 1) * 0.84);
                    const len = 18 + seeded(idx * 13 + 8) * 32;
                    const dur = 3.4 + seeded(idx * 23 + 6) * 2.4;
                    const delay = -seeded(idx * 37 + 2) * dur;
                    return (
                      <path
                        key={`${layer.id}-wh-${idx}`}
                        d={`M ${rx} ${ry} Q ${rx + len * 0.5} ${ry - 2.4} ${rx + len} ${ry}`}
                        fill="none"
                        stroke={idx % 2 === 0 ? foamColor : color}
                        strokeWidth={idx % 3 === 0 ? 1.9 : 1.3}
                        strokeLinecap="round"
                        className="living-water-glide"
                        style={{
                          animationDuration: `${dur.toFixed(2)}s`,
                          animationDelay: `${delay.toFixed(2)}s`,
                        }}
                      />
                    );
                  })}

                  {layer.direction === 'vertical' && (
                    <ellipse
                      cx={x + width / 2}
                      cy={y + height - 8}
                      rx={width * 0.72}
                      ry={18}
                      fill={`url(#${mistGradId})`}
                      className="living-halo-pulse"
                      style={{
                        transformOrigin: `${x + width / 2}px ${y + height - 8}px`,
                        animationDuration: '3.2s',
                      }}
                    />
                  )}
                </g>
              </g>
            );
          }

          case 'swimming-fish': {
            const items = compact ? layer.items.slice(0, 2) : layer.items;
            return (
              <g key={layer.id}>
                {renderBoundsDef()}
                <g clipPath={clipAttr}>
                  {items.map((fish, idx) => {
                    const sc = fish.scale ?? 1;
                    const dirScale = fish.direction === 'left' ? -1 : 1;
                    const dur = fish.duration ?? 9.5 + idx * 1.2;
                    const delay = -(fish.delay ?? idx * 1.4);
                    const accent = fish.accentColor ?? '#FFFDF9';

                    return (
                      <g key={`${layer.id}-fsh-${idx}`} transform={`translate(${fish.x}, ${fish.y})`}>
                        <g
                          className={
                            fish.direction === 'left'
                              ? 'living-fish-swim-left'
                              : 'living-fish-swim-right'
                          }
                          style={{
                            animationDuration: `${dur.toFixed(2)}s`,
                            animationDelay: `${delay.toFixed(2)}s`,
                          }}
                        >
                          <g transform={`scale(${dirScale * sc}, ${sc})`}>
                            {/* Soft shadow beneath fish */}
                            <ellipse cx="0" cy="7" rx="11" ry="3.2" fill="#1C3A3A" opacity="0.16" />
                            {/* Swishing forked tail */}
                            <path
                              d="M -9 0 L -18 -6 Q -15 0 -18 6 Z"
                              fill={fish.bodyColor}
                              stroke="#2F3B3A"
                              strokeWidth="0.9"
                              strokeLinejoin="round"
                              className="living-fish-tail"
                              style={{ transformOrigin: '-9px 0px' }}
                            />
                            {/* Streamlined fish body */}
                            <path
                              d="M -10 0 C -6 -6 6 -6.5 13 0 C 6 6.5 -6 6 -10 0 Z"
                              fill={fish.bodyColor}
                              stroke="#2F3B3A"
                              strokeWidth="0.95"
                              strokeLinejoin="round"
                            />
                            {/* Organic koi / reef stripe marking */}
                            <path
                              d="M -3 -4.2 Q 1 0 -3 4.2 Q 3 4.8 5 0 Q 3 -4.8 -3 -4.2 Z"
                              fill={accent}
                              opacity="0.9"
                            />
                            {/* Pectoral fin */}
                            <path
                              d="M 1 2.5 Q -2 7 -6 5.5"
                              fill="none"
                              stroke={accent}
                              strokeWidth="1.4"
                              strokeLinecap="round"
                            />
                            {/* Eye */}
                            <circle cx="8.2" cy="-1.2" r="1.2" fill="#262D2C" />
                          </g>
                        </g>
                      </g>
                    );
                  })}
                </g>
              </g>
            );
          }

          case 'ocean-waves': {
            const { x, y, width, height } = layer.bounds;
            const rows = compact ? Math.min(3, layer.rows ?? 4) : (layer.rows ?? 4);
            const waveColor = layer.waveColor ?? '#79B2BF';
            const foamColor = layer.foamColor ?? '#FFFDF6';

            return (
              <g key={layer.id}>
                {renderBoundsDef()}
                <g clipPath={clipAttr}>
                  {Array.from({ length: rows }).map((_, idx) => {
                    const wy = y + ((idx + 1) / (rows + 1)) * height;
                    const dur = 4.6 + idx * 0.9;
                    const delay = -(idx * 1.1);
                    const amp = 5.5 + (idx % 2) * 2.5;
                    return (
                      <g
                        key={`${layer.id}-ow-${idx}`}
                        className="living-ocean-wave"
                        style={{
                          animationDuration: `${dur.toFixed(2)}s`,
                          animationDelay: `${delay.toFixed(2)}s`,
                        }}
                      >
                        <path
                          d={`M ${x - 36} ${wy} Q ${x + width * 0.22} ${wy - amp} ${x + width * 0.48} ${wy} T ${x + width + 36} ${wy}`}
                          fill="none"
                          stroke={waveColor}
                          strokeWidth={4.2}
                          strokeOpacity="0.28"
                          strokeLinecap="round"
                        />
                        <path
                          d={`M ${x - 28} ${wy - 1.5} Q ${x + width * 0.22} ${wy - amp - 1.5} ${x + width * 0.48} ${wy - 1.5} T ${x + width + 28} ${wy - 1.5}`}
                          fill="none"
                          stroke={foamColor}
                          strokeWidth={1.9}
                          strokeOpacity="0.62"
                          strokeLinecap="round"
                          strokeDasharray="24 14 42 18"
                        />
                      </g>
                    );
                  })}
                </g>
              </g>
            );
          }

          case 'petals': {
            const count = compact
              ? Math.max(5, Math.round((layer.count ?? 14) * 0.5))
              : (layer.count ?? 14);
            const colors = layer.colors ?? ['#FFBBD2', '#FFD6E5', '#F99DBB'];
            const { x, y, width, height } = layer.bounds;

            return (
              <g key={layer.id}>
                {renderBoundsDef()}
                <g clipPath={clipAttr}>
                  {Array.from({ length: count }).map((_, idx) => {
                    const px = x + seeded(idx * 17 + 3) * width;
                    const py = y + seeded(idx * 23 + 8) * (height * 0.35);
                    const fill = colors[idx % colors.length];
                    const dur = 5.8 + seeded(idx * 19 + 5) * 3.4;
                    const delay = -seeded(idx * 29 + 2) * dur;
                    const sc = 0.72 + seeded(idx * 13 + 7) * 0.45;

                    return (
                      <g key={`${layer.id}-pt-${idx}`} transform={`translate(${px}, ${py})`}>
                        <g
                          className="living-petal-drift"
                          style={{
                            animationDuration: `${dur.toFixed(2)}s`,
                            animationDelay: `${delay.toFixed(2)}s`,
                          }}
                        >
                          {/* Delicate notched sakura blossom petal */}
                          <path
                            d="M 0 0 C 3 -4 8 -3 9 1 C 6 4 2 5 0 2 C -2 5 -6 4 -9 1 C -8 -3 -3 -4 0 0 Z"
                            transform={`scale(${sc * 0.7})`}
                            fill={fill}
                            stroke="#C97F99"
                            strokeWidth="0.65"
                            opacity="0.92"
                          />
                        </g>
                      </g>
                    );
                  })}
                </g>
              </g>
            );
          }

          case 'chimney-smoke': {
            return (
              <g key={layer.id}>
                {layer.items.map((sm, idx) => {
                  const sc = sm.scale ?? 1;
                  const color = sm.color ?? '#E8EFF8';
                  const puffCount = compact ? 2 : 4;
                  return (
                    <g key={`${layer.id}-sm-${idx}`} transform={`translate(${sm.x}, ${sm.y})`}>
                      {Array.from({ length: puffCount }).map((_, pIdx) => (
                        <circle
                          key={`${layer.id}-sm-${idx}-${pIdx}`}
                          cx={(pIdx % 2 === 0 ? -2 : 2) * sc}
                          cy={0}
                          r={(6.5 + pIdx * 1.4) * sc}
                          fill={color}
                          className="living-chimney-smoke"
                          style={{
                            animationDuration: `${4.6 + idx * 0.4}s`,
                            animationDelay: `${-((sm.delay ?? 0) + pIdx * 1.15)}s`,
                          }}
                        />
                      ))}
                    </g>
                  );
                })}
              </g>
            );
          }

          case 'aurora': {
            const { x, y, width, height } = layer.bounds;
            const colors = layer.colors ?? ['#5EF2B8', '#4AC8E8', '#A57CF6'];
            const opacity = layer.opacity ?? 0.42;
            const g1 = `aur-g1-${uid}-${layer.id}`;
            const g2 = `aur-g2-${uid}-${layer.id}`;

            return (
              <g key={layer.id}>
                {renderBoundsDef()}
                <defs>
                  <linearGradient id={g1} x1="0%" y1="100%" x2="15%" y2="0%">
                    <stop offset="0%" stopColor={colors[0]} stopOpacity="0" />
                    <stop offset="35%" stopColor={colors[0]} stopOpacity="0.82" />
                    <stop offset="72%" stopColor={colors[1]} stopOpacity="0.55" />
                    <stop offset="100%" stopColor={colors[2]} stopOpacity="0" />
                  </linearGradient>
                  <linearGradient id={g2} x1="0%" y1="100%" x2="-10%" y2="0%">
                    <stop offset="0%" stopColor={colors[1]} stopOpacity="0" />
                    <stop offset="42%" stopColor={colors[2]} stopOpacity="0.72" />
                    <stop offset="80%" stopColor={colors[0]} stopOpacity="0.48" />
                    <stop offset="100%" stopColor={colors[0]} stopOpacity="0" />
                  </linearGradient>
                </defs>
                <g clipPath={clipAttr} opacity={opacity}>
                  <path
                    d={`M ${x} ${y + height * 0.85} C ${x + width * 0.22} ${y + height * 0.35} ${x + width * 0.42} ${y + height * 0.72} ${x + width * 0.68} ${y + height * 0.25} C ${x + width * 0.84} ${y + height * 0.08} ${x + width * 0.94} ${y + height * 0.22} ${x + width} ${y + height * 0.12} L ${x + width} ${y + height * 0.56} C ${x + width * 0.78} ${y + height * 0.68} ${x + width * 0.52} ${y + height * 0.96} ${x + width * 0.28} ${y + height * 0.78} C ${x + width * 0.14} ${y + height * 0.72} ${x + width * 0.04} ${y + height * 0.95} ${x} ${y + height} Z`}
                    fill={`url(#${g1})`}
                    className="living-aurora-wave"
                    style={{ transformOrigin: `${x + width * 0.5}px ${y + height * 0.5}px` }}
                  />
                  <path
                    d={`M ${x + width * 0.1} ${y + height * 0.7} C ${x + width * 0.34} ${y + height * 0.15} ${x + width * 0.58} ${y + height * 0.52} ${x + width * 0.92} ${y + height * 0.08} L ${x + width * 0.96} ${y + height * 0.48} C ${x + width * 0.66} ${y + height * 0.76} ${x + width * 0.38} ${y + height * 0.54} ${x + width * 0.12} ${y + height * 0.9} Z`}
                    fill={`url(#${g2})`}
                    className="living-aurora-wave"
                    style={{
                      transformOrigin: `${x + width * 0.5}px ${y + height * 0.5}px`,
                      animationDuration: '11.5s',
                      animationDelay: '-3.2s',
                    }}
                  />
                </g>
              </g>
            );
          }

          case 'window-glow': {
            return (
              <g key={layer.id}>
                {layer.items.map((w, idx) => {
                  const color = w.color ?? '#FFD884';
                  const opacity = w.opacity ?? 0.36;
                  const gradId = `wg-glow-${uid}-${layer.id}-${idx}`;
                  return (
                    <g key={`${layer.id}-wg-${idx}`}>
                      <defs>
                        <radialGradient id={gradId} cx="50%" cy="50%" r="50%">
                          <stop offset="0%" stopColor="#FFF7DB" stopOpacity={Math.min(0.85, opacity * 1.4)} />
                          <stop offset="48%" stopColor={color} stopOpacity={opacity} />
                          <stop offset="100%" stopColor={color} stopOpacity="0" />
                        </radialGradient>
                      </defs>
                      <ellipse
                        cx={w.x}
                        cy={w.y}
                        rx={w.rx}
                        ry={w.ry}
                        fill={`url(#${gradId})`}
                        className="living-halo-pulse"
                        style={{
                          transformOrigin: `${w.x}px ${w.y}px`,
                          animationDuration: `${3.2 + (idx % 3) * 0.6}s`,
                          animationDelay: `${w.delay ?? idx * 0.4}s`,
                        }}
                      />
                    </g>
                  );
                })}
              </g>
            );
          }

          case 'coffee-steam': {
            return (
              <g key={layer.id}>
                {layer.items.map((st, idx) => {
                  const sc = st.scale ?? 1;
                  const color = st.color ?? '#FFFDF9';
                  return (
                    <g key={`${layer.id}-cs-${idx}`} transform={`translate(${st.x}, ${st.y})`}>
                      {[-5, 0, 5].map((dx, wIdx) => (
                        <path
                          key={`${layer.id}-cs-${idx}-${wIdx}`}
                          d={`M ${dx * sc} ${6 * sc} Q ${(dx - 5) * sc} ${-4 * sc} ${(dx + 3) * sc} ${-14 * sc} T ${(dx - 2) * sc} ${-28 * sc}`}
                          fill="none"
                          stroke={color}
                          strokeWidth={(wIdx === 1 ? 2.4 : 1.8) * sc}
                          strokeLinecap="round"
                          className="living-coffee-steam"
                          style={{
                            animationDuration: `${3.2 + wIdx * 0.45}s`,
                            animationDelay: `${-((st.delay ?? 0) + wIdx * 0.95)}s`,
                          }}
                        />
                      ))}
                    </g>
                  );
                })}
              </g>
            );
          }

          default:
            return null;
        }
      })}
    </g>
  );
};
