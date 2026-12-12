import React, { useEffect, useId, useMemo, useState } from 'react';
import {
  WorldAmbientEffectConfig,
  WorldConfig,
  WorldNightLight,
  WorldObjectConfig,
  WorldTimeOfDay,
} from '../types';

interface IsometricWorldCanvasProps {
  world: WorldConfig;
  unlockedIds: Set<string>;
  hiddenIds: Set<string>;
  selectedObjectId: string | null;
  animatingUnlockId: string | null;
  unlockReplayNonce?: number;
  timeOfDay?: WorldTimeOfDay;
  ambientPaused?: boolean;
  interactive?: boolean;
  /** Optional map of objectId -> highest in-progress percentage (1..99) */
  inProgressByObjectId?: Record<string, number>;
  /** Optional drag guard from useCanvasViewport so panning never triggers object tap */
  didDragRecently?: () => boolean;
  onSelectObject?: (obj: WorldObjectConfig) => void;
  getObjectLabel?: (obj: WorldObjectConfig) => string;
  ariaLabel?: string;
  svgRef?: React.RefObject<SVGSVGElement | null>;
}

const SPARK_OFFSETS = [
  { x: '-44px', y: '-56px', delay: '0ms' },
  { x: '46px', y: '-58px', delay: '60ms' },
  { x: '-64px', y: '-18px', delay: '110ms' },
  { x: '66px', y: '-22px', delay: '140ms' },
  { x: '0px', y: '-78px', delay: '80ms' },
  { x: '26px', y: '-42px', delay: '180ms' },
];

/**
 * Localized ambient visual accents layered directly over completed/unlocked landmarks
 * (chimney smoke, flickering lantern, fountain & pond ripples, breathing sleeping cat,
 * drifting blossom petals, butterfly shimmer).
 */
const LandmarkAmbientAccent: React.FC<{ obj: WorldObjectConfig; isNightMode: boolean }> = ({
  obj,
  isNightMode,
}) => {
  if (obj.id === 'cv-cottage') {
    return (
      <g pointerEvents="none">
        {/* Soft chimney smoke rising */}
        <circle cx={568} cy={148} r={12} fill="#FFFFFF" opacity="0.58" className="world-chimney-smoke" />
        <circle
          cx={584}
          cy={122}
          r={16}
          fill="#FFFFFF"
          opacity="0.44"
          className="world-chimney-smoke"
          style={{ animationDelay: '1.4s' }}
        />
        <circle
          cx={602}
          cy={98}
          r={19}
          fill="#FFFFFF"
          opacity="0.30"
          className="world-chimney-smoke"
          style={{ animationDelay: '2.8s' }}
        />
        {/* Warm glowing windows */}
        <circle
          cx={456}
          cy={318}
          r={isNightMode ? 36 : 22}
          fill="#FFE08A"
          opacity={isNightMode ? 0.56 : 0.24}
          className="living-halo-pulse"
          style={{ transformOrigin: '456px 318px' }}
        />
        <circle
          cx={546}
          cy={302}
          r={isNightMode ? 32 : 20}
          fill="#FFE08A"
          opacity={isNightMode ? 0.52 : 0.22}
          className="living-halo-pulse"
          style={{ transformOrigin: '546px 302px', animationDelay: '0.6s' }}
        />
      </g>
    );
  }

  if (obj.id === 'cv-lantern') {
    return (
      <g pointerEvents="none">
        <circle
          cx={502}
          cy={548}
          r={isNightMode ? 62 : 42}
          fill="#FFE48E"
          opacity={isNightMode ? 0.54 : 0.30}
          className="living-halo-pulse"
          style={{ transformOrigin: '502px 548px' }}
        />
        <circle
          cx={502}
          cy={548}
          r={isNightMode ? 24 : 15}
          fill="#FFF8D8"
          opacity={isNightMode ? 0.78 : 0.48}
          className="living-halo-pulse"
          style={{ transformOrigin: '502px 548px', animationDelay: '0.35s' }}
        />
      </g>
    );
  }

  if (obj.id === 'cv-cat') {
    return (
      <g pointerEvents="none">
        {/* Subtle breathing warmth around curled cat */}
        <ellipse
          cx={622}
          cy={616}
          rx={36}
          ry={22}
          fill="#FFE5C4"
          opacity={isNightMode ? 0.14 : 0.18}
          className="living-halo-pulse"
          style={{ transformOrigin: '622px 616px', animationDuration: '4.2s' }}
        />
        <text
          x={646}
          y={590}
          fontSize="19"
          fontWeight="700"
          fill={isNightMode ? '#EFE6FF' : '#8C65B5'}
          className="living-sleep-mote"
        >
          z
        </text>
        <text
          x={664}
          y={572}
          fontSize="14"
          fontWeight="700"
          fill={isNightMode ? '#D8C7F5' : '#A886CC'}
          className="living-sleep-mote"
          style={{ animationDelay: '1.8s' }}
        >
          z
        </text>
      </g>
    );
  }

  if (obj.id === 'cv-cherry-tree') {
    const petals = [
      [152, 290],
      [212, 268],
      [182, 342],
      [236, 326],
    ];
    return (
      <g pointerEvents="none">
        {petals.map(([px, py], i) => (
          <ellipse
            key={i}
            cx={px}
            cy={py}
            rx="6"
            ry="3.4"
            fill="#F9B4C8"
            className="world-petal-drift"
            style={{
              transformOrigin: `${px}px ${py}px`,
              animationDelay: `${i * 1.1}s`,
              animationDuration: `${5.6 + i * 0.7}s`,
            }}
          />
        ))}
      </g>
    );
  }

  if (obj.id === 'cv-butterfly-garden') {
    return (
      <g pointerEvents="none">
        <g transform="translate(860, 446) scale(1.2)">
          <g className="living-butterfly-path-b" style={{ animationDelay: '0.4s' }}>
            <g className="living-butterfly-wing" style={{ transformOrigin: '0px 0px' }}>
              <ellipse cx="-5" cy="-2" rx="5" ry="3.4" fill="#F8C882" stroke="#8C65B5" strokeWidth="0.7" />
              <ellipse cx="5" cy="-2" rx="5" ry="3.4" fill="#F8C882" stroke="#8C65B5" strokeWidth="0.7" />
            </g>
          </g>
        </g>
      </g>
    );
  }

  if (obj.id === 'op-lighthouse') {
    return (
      <g pointerEvents="none" className="living-halo-pulse" style={{ transformOrigin: '364px 160px' }}>
        <circle cx={364} cy={160} r={54} fill="#FFE8A3" opacity={isNightMode ? 0.52 : 0.3} />
        <polygon points="382,148 530,104 530,204 382,172" fill="#FFF3BD" opacity={isNightMode ? 0.34 : 0.2} />
      </g>
    );
  }

  if (obj.id === 'ef-magical-tree' || obj.id === 'dc-park-trees' || obj.id === 'zg-cherry-blossom') {
    const cx = obj.x;
    const cy = obj.y;
    const petals = [
      [cx - 34, cy - 22],
      [cx + 18, cy - 36],
      [cx - 8, cy + 16],
      [cx + 32, cy + 8],
    ];
    return (
      <g pointerEvents="none">
        {petals.map(([px, py], i) => (
          <ellipse
            key={i}
            cx={px}
            cy={py}
            rx="5.6"
            ry="3.2"
            fill="#F9B4C8"
            className="world-petal-drift"
            style={{
              transformOrigin: `${px}px ${py}px`,
              animationDelay: `${i * 1.15}s`,
              animationDuration: `${5.8 + i * 0.65}s`,
            }}
          />
        ))}
      </g>
    );
  }

  if (obj.id === 'ef-glowing-mushrooms' || obj.id === 'ef-crystal-cave' || obj.id === 'op-glowing-corals' || obj.id === 'op-jellyfish') {
    const glowColor =
      obj.id === 'ef-crystal-cave' || obj.id === 'op-jellyfish' ? '#D6B8FF' : '#7AF0DF';
    return (
      <g pointerEvents="none">
        <circle
          cx={obj.x}
          cy={obj.y - 6}
          r={isNightMode ? 52 : 34}
          fill={glowColor}
          opacity={isNightMode ? 0.42 : 0.24}
          className="living-halo-pulse"
          style={{ transformOrigin: `${obj.x}px ${obj.y - 6}px`, animationDuration: '3.6s' }}
        />
        <circle
          cx={obj.x + 14}
          cy={obj.y - 16}
          r={isNightMode ? 18 : 12}
          fill="#FFFFFF"
          opacity={isNightMode ? 0.34 : 0.22}
          className="living-halo-pulse"
          style={{ transformOrigin: `${obj.x + 14}px ${obj.y - 16}px`, animationDelay: '0.9s' }}
        />
      </g>
    );
  }

  if (obj.id === 'ef-butterfly-garden') {
    return (
      <g pointerEvents="none">
        <g transform={`translate(${obj.x}, ${obj.y - 24}) scale(1.15)`}>
          <g className="living-butterfly-path-b" style={{ animationDelay: '0.5s' }}>
            <g className="living-butterfly-wing" style={{ transformOrigin: '0px 0px' }}>
              <ellipse cx="-5" cy="-2" rx="5" ry="3.4" fill="#A5E4F0" stroke="#6E5A9E" strokeWidth="0.7" />
              <ellipse cx="5" cy="-2" rx="5" ry="3.4" fill="#F8C882" stroke="#6E5A9E" strokeWidth="0.7" />
            </g>
          </g>
        </g>
      </g>
    );
  }

  if (obj.id === 'ww-wooden-cabin') {
    return (
      <g pointerEvents="none">
        <circle cx={obj.x + 38} cy={obj.y - 84} r={11} fill="#FFFFFF" opacity="0.62" className="world-chimney-smoke" />
        <circle
          cx={obj.x + 52}
          cy={obj.y - 108}
          r={15}
          fill="#FFFFFF"
          opacity="0.46"
          className="world-chimney-smoke"
          style={{ animationDelay: '1.3s' }}
        />
        <circle
          cx={obj.x + 68}
          cy={obj.y - 130}
          r={18}
          fill="#FFFFFF"
          opacity="0.32"
          className="world-chimney-smoke"
          style={{ animationDelay: '2.6s' }}
        />
        <circle
          cx={obj.x}
          cy={obj.y + 18}
          r={isNightMode ? 42 : 24}
          fill="#FFD87A"
          opacity={isNightMode ? 0.56 : 0.24}
          className="living-halo-pulse"
          style={{ transformOrigin: `${obj.x}px ${obj.y + 18}px` }}
        />
      </g>
    );
  }

  if (obj.id === 'ww-campfire') {
    return (
      <g pointerEvents="none">
        <circle
          cx={obj.x}
          cy={obj.y - 4}
          r={isNightMode ? 54 : 36}
          fill="#FFAC58"
          opacity={isNightMode ? 0.52 : 0.28}
          className="living-halo-pulse"
          style={{ transformOrigin: `${obj.x}px ${obj.y - 4}px`, animationDuration: '2.1s' }}
        />
        <circle
          cx={obj.x}
          cy={obj.y - 8}
          r={isNightMode ? 22 : 14}
          fill="#FFF0B8"
          opacity={isNightMode ? 0.72 : 0.42}
          className="living-halo-pulse"
          style={{ transformOrigin: `${obj.x}px ${obj.y - 8}px`, animationDelay: '0.4s', animationDuration: '1.8s' }}
        />
      </g>
    );
  }

  if (obj.id === 'ww-decorated-tree') {
    const lights = [
      [obj.x, obj.y - 48, '#FFF2A6'],
      [obj.x - 18, obj.y - 18, '#FFD88A'],
      [obj.x + 16, obj.y - 6, '#F9B4C8'],
      [obj.x - 10, obj.y + 14, '#B8E8F5'],
    ] as const;
    return (
      <g pointerEvents="none">
        {lights.map(([lx, ly, col], idx) => (
          <circle
            key={idx}
            cx={lx}
            cy={ly}
            r={idx === 0 ? 9 : 6}
            fill={col}
            opacity={isNightMode ? 0.85 : 0.46}
            className="living-star-glow"
            style={{
              transformOrigin: `${lx}px ${ly}px`,
              animationDelay: `${idx * 0.5}s`,
            }}
          />
        ))}
      </g>
    );
  }

  if (obj.id === 'zg-stone-lantern' || obj.id === 'dc-street-lamps' || obj.id === 'ef-fairy-lanterns') {
    return (
      <g pointerEvents="none">
        <circle
          cx={obj.x}
          cy={obj.y - 18}
          r={isNightMode ? 54 : 34}
          fill="#FFE48E"
          opacity={isNightMode ? 0.52 : 0.26}
          className="living-halo-pulse"
          style={{ transformOrigin: `${obj.x}px ${obj.y - 18}px` }}
        />
        <circle
          cx={obj.x}
          cy={obj.y - 18}
          r={isNightMode ? 20 : 12}
          fill="#FFF8D8"
          opacity={isNightMode ? 0.76 : 0.44}
          className="living-halo-pulse"
          style={{ transformOrigin: `${obj.x}px ${obj.y - 18}px`, animationDelay: '0.35s' }}
        />
      </g>
    );
  }

  if (obj.ambientAnimation === 'ripple') {
    return (
      <g pointerEvents="none">
        <ellipse
          cx={obj.x}
          cy={obj.y + 8}
          rx={40}
          ry={20}
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="2.8"
          opacity="0.62"
          className="world-water-ripple"
          style={{ transformOrigin: `${obj.x}px ${obj.y + 8}px` }}
        />
        <ellipse
          cx={obj.x}
          cy={obj.y + 8}
          rx={24}
          ry={12}
          fill="none"
          stroke="#E4FBFF"
          strokeWidth="2.2"
          opacity="0.52"
          className="world-water-ripple"
          style={{ transformOrigin: `${obj.x}px ${obj.y + 8}px`, animationDelay: '1.1s' }}
        />
      </g>
    );
  }

  if (obj.ambientAnimation === 'glow' || obj.ambientAnimation === 'float') {
    return (
      <g pointerEvents="none">
        <circle
          cx={obj.x}
          cy={obj.y - 8}
          r={isNightMode ? 48 : 34}
          fill="#FFE494"
          opacity={isNightMode ? 0.38 : 0.2}
          className="living-halo-pulse"
          style={{ transformOrigin: `${obj.x}px ${obj.y - 8}px` }}
        />
      </g>
    );
  }

  return null;
};

/**
 * World-wide lightweight ambient effects (drifting clouds, fluttering butterflies,
 * fireflies, falling sakura petals, twilight stars, falling snow, bubbles, koi ripples).
 */
const WorldAmbientOverlay: React.FC<{
  effects: WorldAmbientEffectConfig[];
  isNightMode: boolean;
}> = ({ effects, isNightMode }) => (
  <g pointerEvents="none">
    {effects.map((eff) => {
      if (eff.type === 'clouds' && !isNightMode) {
        return (
          <g key={eff.id} opacity="0.52">
            <g className="living-cloud" style={{ animationDuration: '32s', animationDelay: '-5s' }}>
              <ellipse cx="140" cy="112" rx="58" ry="20" fill={eff.color} />
              <ellipse cx="178" cy="102" rx="36" ry="16" fill={eff.color} />
            </g>
            <g className="living-cloud" style={{ animationDuration: '38s', animationDelay: '-18s' }}>
              <ellipse cx="520" cy="88" rx="64" ry="22" fill={eff.color} />
              <ellipse cx="562" cy="78" rx="38" ry="16" fill={eff.color} />
            </g>
          </g>
        );
      }

      if (eff.type === 'stars') {
        const coords = [
          [112, 92], [248, 64], [392, 108], [610, 74], [786, 118],
          [888, 178], [164, 198], [834, 242], [496, 56],
        ];
        return (
          <g key={eff.id}>
            {coords.slice(0, eff.count).map(([cx, cy], i) => (
              <circle
                key={i}
                cx={cx}
                cy={cy}
                r={i % 3 === 0 ? 4.2 : 2.8}
                fill={eff.color}
                className="living-star-glow"
                style={{
                  transformOrigin: `${cx}px ${cy}px`,
                  animationDelay: `${i * 0.45}s`,
                }}
              />
            ))}
          </g>
        );
      }

      if (eff.type === 'fireflies') {
        const coords = [
          [210, 390], [380, 310], [640, 290], [770, 460], [510, 440],
          [320, 560], [660, 620], [450, 660], [720, 260], [260, 510],
        ];
        return (
          <g key={eff.id}>
            {coords.slice(0, eff.count).map(([cx, cy], i) => (
              <g
                key={i}
                className="world-firefly-float"
                style={{
                  transformOrigin: `${cx}px ${cy}px`,
                  animationDelay: `${i * 0.55}s`,
                  animationDuration: `${4.2 + (i % 3) * 0.9}s`,
                }}
              >
                <circle cx={cx} cy={cy} r="13" fill={eff.color} opacity="0.24" />
                <circle cx={cx} cy={cy} r="4" fill={eff.color} />
              </g>
            ))}
          </g>
        );
      }

      if (eff.type === 'sakura-petals') {
        const coords = [
          [210, 220], [350, 170], [540, 190], [700, 220], [480, 270],
          [280, 330], [740, 300], [610, 350], [230, 290], [520, 230],
        ];
        return (
          <g key={eff.id}>
            {coords.slice(0, eff.count).map(([cx, cy], i) => (
              <ellipse
                key={i}
                cx={cx}
                cy={cy}
                rx="6.8"
                ry="3.8"
                fill={eff.color}
                className="world-petal-drift"
                style={{
                  transformOrigin: `${cx}px ${cy}px`,
                  animationDelay: `${i * 0.72}s`,
                  animationDuration: `${6.4 + (i % 3) * 1.1}s`,
                }}
              />
            ))}
          </g>
        );
      }

      if (eff.type === 'butterflies') {
        const items = [
          { x: 310, y: 390, cls: 'living-butterfly-path-a', delay: '0s' },
          { x: 675, y: 425, cls: 'living-butterfly-path-b', delay: '1.8s' },
          { x: 468, y: 610, cls: 'living-butterfly-path-c', delay: '3.2s' },
        ];
        return (
          <g key={eff.id} opacity={isNightMode ? 0.55 : 0.92}>
            {items.slice(0, eff.count).map((b, i) => (
              <g key={i} transform={`translate(${b.x}, ${b.y}) scale(1.25)`}>
                <g className={b.cls} style={{ animationDelay: b.delay }}>
                  <g className="living-butterfly-wing" style={{ transformOrigin: '0px 0px' }}>
                    <ellipse cx="-5" cy="-2" rx="5" ry="3.4" fill={eff.color} stroke="#8C65B5" strokeWidth="0.8" />
                    <ellipse cx="5" cy="-2" rx="5" ry="3.4" fill={eff.color} stroke="#8C65B5" strokeWidth="0.8" />
                    <ellipse cx="-3.8" cy="2.6" rx="3.2" ry="2.4" fill="#C7BCD9" />
                    <ellipse cx="3.8" cy="2.6" rx="3.2" ry="2.4" fill="#C7BCD9" />
                  </g>
                </g>
              </g>
            ))}
          </g>
        );
      }

      if (eff.type === 'sea-sparkles') {
        const coords = [
          [190, 560], [260, 620], [380, 690], [540, 770],
          [660, 690], [240, 680], [440, 790], [320, 730],
        ];
        return (
          <g key={eff.id}>
            {coords.slice(0, eff.count).map(([cx, cy], i) => (
              <path
                key={i}
                d={`M${cx},${cy - 9} L${cx + 2.5},${cy - 2.5} L${cx + 9},${cy} L${cx + 2.5},${cy + 2.5} L${cx},${cy + 9} L${cx - 2.5},${cy + 2.5} L${cx - 9},${cy} L${cx - 2.5},${cy - 2.5} Z`}
                fill={eff.color}
                className="living-star-glow"
                style={{
                  transformOrigin: `${cx}px ${cy}px`,
                  animationDelay: `${i * 0.45}s`,
                }}
              />
            ))}
          </g>
        );
      }

      if (eff.type === 'snow') {
        const coords = [
          [120, 120], [220, 180], [310, 95], [420, 160], [510, 110], [620, 190],
          [730, 130], [840, 210], [180, 320], [380, 360], [590, 340], [780, 380],
          [260, 490], [470, 510], [690, 530], [160, 610], [560, 660], [820, 620],
        ];
        return (
          <g key={eff.id}>
            {coords.slice(0, eff.count).map(([cx, cy], i) => (
              <circle
                key={i}
                cx={cx}
                cy={cy}
                r={i % 3 === 0 ? 4.4 : 2.8}
                fill={eff.color}
                opacity="0.82"
                className="world-petal-drift"
                style={{
                  transformOrigin: `${cx}px ${cy}px`,
                  animationDelay: `${i * 0.4}s`,
                  animationDuration: `${5.5 + (i % 4) * 1.1}s`,
                }}
              />
            ))}
          </g>
        );
      }

      if (eff.type === 'bubbles') {
        const coords = [
          [210, 670], [295, 720], [375, 640], [490, 760],
          [590, 690], [670, 730], [740, 650], [430, 700],
        ];
        return (
          <g key={eff.id}>
            {coords.slice(0, eff.count).map(([cx, cy], i) => (
              <circle
                key={i}
                cx={cx}
                cy={cy}
                r={i % 2 === 0 ? 6.5 : 4.2}
                fill="none"
                stroke={eff.color}
                strokeWidth="1.8"
                opacity="0.72"
                className="world-chimney-smoke"
                style={{
                  animationDelay: `${i * 0.65}s`,
                  animationDuration: `${4.5 + (i % 3) * 0.8}s`,
                }}
              />
            ))}
          </g>
        );
      }

      if (eff.type === 'koi') {
        const coords = [
          [285, 618], [348, 645], [312, 588],
        ];
        return (
          <g key={eff.id}>
            {coords.slice(0, eff.count).map(([cx, cy], i) => (
              <ellipse
                key={i}
                cx={cx}
                cy={cy}
                rx="11"
                ry="4.5"
                fill={eff.color}
                opacity="0.72"
                className="world-firefly-float"
                style={{
                  transformOrigin: `${cx}px ${cy}px`,
                  animationDelay: `${i * 1.3}s`,
                  animationDuration: '6s',
                }}
              />
            ))}
          </g>
        );
      }

      return null;
    })}
  </g>
);

export const IsometricWorldCanvas: React.FC<IsometricWorldCanvasProps> = ({
  world,
  unlockedIds,
  hiddenIds,
  selectedObjectId,
  animatingUnlockId,
  unlockReplayNonce = 0,
  timeOfDay = 'day',
  ambientPaused = false,
  interactive = true,
  inProgressByObjectId,
  didDragRecently,
  onSelectObject,
  getObjectLabel,
  ariaLabel,
  svgRef,
}) => {
  const uid = useId().replace(/:/g, '');
  const [imgFailed, setImgFailed] = useState(false);
  const [tabHidden, setTabHidden] = useState(
    typeof document !== 'undefined' ? document.hidden : false
  );

  useEffect(() => {
    setImgFailed(false);
  }, [world.dioramaImage]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const onVis = () => setTabHidden(document.hidden);
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  const sortedObjects = useMemo(
    () => [...world.objects].sort((a, b) => a.zIndex - b.zIndex),
    [world.objects]
  );

  const visibleUnlockedObjects = useMemo(
    () => sortedObjects.filter((o) => unlockedIds.has(o.id) && !hiddenIds.has(o.id)),
    [hiddenIds, sortedObjects, unlockedIds]
  );

  const allRestored =
    world.objects.length > 0 && visibleUnlockedObjects.length === world.objects.length;

  const isNightMode = timeOfDay === 'night';
  const effectiveNightTheme = Boolean(world.theme.isNight) || isNightMode;
  const effectivePaused = ambientPaused || tabHidden;

  // Gather warm night lights from unlocked objects (or all world night lights when world is completed / previewed)
  const activeNightLights: WorldNightLight[] = useMemo(() => {
    if (!isNightMode) return [];
    const lights: WorldNightLight[] = [];
    for (const obj of visibleUnlockedObjects) {
      if (obj.nightLights?.length) {
        lights.push(...obj.nightLights);
      }
    }
    if (lights.length === 0 && world.nightLights?.length && allRestored) {
      lights.push(...world.nightLights);
    }
    return lights;
  }, [allRestored, isNightMode, visibleUnlockedObjects, world.nightLights]);

  const maskId = `world-restore-mask-${uid}`;
  const featherGradId = `world-feather-grad-${uid}`;
  const sketchFilterId = `world-sketch-filter-${uid}`;
  const nightSkyGradId = `world-night-sky-${uid}`;
  const lightGlowGradId = `world-night-glow-${uid}`;

  const handleObjectActivate = (obj: WorldObjectConfig) => {
    if (!interactive || !onSelectObject) return;
    if (didDragRecently && didDragRecently()) return;
    onSelectObject(obj);
  };

  return (
    <svg
      ref={svgRef}
      viewBox="0 0 1000 1000"
      preserveAspectRatio="xMidYMid slice"
      className={`w-full h-full select-none block overflow-hidden ${effectivePaused ? 'living-paused' : ''}`}
      style={{ direction: 'ltr' }}
      role="img"
      aria-label={ariaLabel ?? world.id}
    >
      <defs>
        {/* Organic soft-feathered radial reveal brush for each restored landmark */}
        <radialGradient id={featherGradId} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="1" />
          <stop offset="68%" stopColor="#FFFFFF" stopOpacity="0.98" />
          <stop offset="88%" stopColor="#FFFFFF" stopOpacity="0.58" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </radialGradient>

        {/* Soft warm night-lamp halo */}
        <radialGradient id={lightGlowGradId} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FFF7D4" stopOpacity="0.92" />
          <stop offset="42%" stopColor="#FFE184" stopOpacity="0.48" />
          <stop offset="100%" stopColor="#FFCE5C" stopOpacity="0" />
        </radialGradient>

        {/* Smooth twilight overlay for Night Mode (never replaces the diorama artwork) */}
        <linearGradient id={nightSkyGradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#121C38" stopOpacity="0.62" />
          <stop offset="55%" stopColor="#1B284D" stopOpacity="0.44" />
          <stop offset="100%" stopColor="#141E3A" stopOpacity="0.52" />
        </linearGradient>

        {/* Dreamy uncolored storybook parchment/twilight filter for uncolored regions */}
        <filter id={sketchFilterId} x="-5%" y="-5%" width="110%" height="110%">
          {effectiveNightTheme ? (
            <feColorMatrix
              type="matrix"
              values="
                0.26 0.34 0.16 0 0.04
                0.24 0.38 0.20 0 0.07
                0.24 0.38 0.28 0 0.12
                0    0    0    1 0
              "
            />
          ) : (
            <feColorMatrix
              type="matrix"
              values="
                0.38 0.46 0.16 0 0.12
                0.35 0.46 0.15 0 0.10
                0.31 0.41 0.18 0 0.08
                0    0    0    1 0
              "
            />
          )}
        </filter>

        {/* Dynamic Color-Restore Mask: reveals full rich painterly color over completed objects */}
        <mask id={maskId}>
          <rect x="0" y="0" width="1000" height="1000" fill="#000000" />
          {allRestored ? (
            <rect x="0" y="0" width="1000" height="1000" fill="#FFFFFF" />
          ) : (
            visibleUnlockedObjects.map((obj) => {
              const isBlooming = animatingUnlockId === obj.id;
              return (
                <g
                  key={isBlooming ? `${obj.id}-bloom-${unlockReplayNonce}` : obj.id}
                  className={isBlooming ? 'world-color-bloom' : undefined}
                  style={
                    isBlooming
                      ? { transformOrigin: `${obj.x}px ${obj.y}px` }
                      : undefined
                  }
                >
                  <ellipse
                    cx={obj.x}
                    cy={obj.y}
                    rx={obj.revealRadius.rx}
                    ry={obj.revealRadius.ry}
                    fill={`url(#${featherGradId})`}
                  />
                  {obj.extraZones?.map((zone, zIdx) => (
                    <ellipse
                      key={zIdx}
                      cx={zone.x}
                      cy={zone.y}
                      rx={zone.rx}
                      ry={zone.ry}
                      fill={`url(#${featherGradId})`}
                    />
                  ))}
                </g>
              );
            })
          )}
        </mask>
      </defs>

      {/* Solid Matching Sky Backdrop */}
      <rect
        x="0"
        y="0"
        width="1000"
        height="1000"
        fill={isNightMode ? '#182340' : world.theme.skyTop}
        className="transition-colors duration-500"
      />

      {/* Layer 1: Dreamy Uncolored Storybook Sketch Diorama */}
      {world.dioramaImage && !imgFailed ? (
        <image
          href={world.dioramaImage}
          x="0"
          y="0"
          width="1000"
          height="1000"
          preserveAspectRatio="xMidYMid slice"
          filter={`url(#${sketchFilterId})`}
          opacity={effectiveNightTheme ? 0.72 : 0.85}
          onError={() => setImgFailed(true)}
        />
      ) : (
        <rect x="0" y="0" width="1000" height="1000" fill={world.theme.skyBottom} />
      )}

      {/* Layer 2: Full-Color Painterly Diorama Masked Organically by Completed Objects */}
      {world.dioramaImage && !imgFailed && (
        <image
          href={world.dioramaImage}
          x="0"
          y="0"
          width="1000"
          height="1000"
          preserveAspectRatio="xMidYMid slice"
          mask={`url(#${maskId})`}
        />
      )}

      {/* Layer 2.5: Lightweight Night Mode Atmospheric Lighting + Moonlight + Stars + Fireflies */}
      {isNightMode && (
        <g pointerEvents="none">
          <rect
            x="0"
            y="0"
            width="1000"
            height="1000"
            fill={`url(#${nightSkyGradId})`}
            style={{ mixBlendMode: 'multiply' }}
          />
          {/* Subtle glowing crescent moon */}
          <g transform="translate(868, 108)">
            <circle cx="0" cy="0" r="34" fill="#FFF2C2" opacity="0.16" />
            <path
              d="M 4,-20 A 20,20 0 1,0 18,12 A 15,15 0 1,1 4,-20 Z"
              fill="#FFF5D4"
              opacity="0.92"
            />
          </g>
          {/* Twinkling night stars */}
          {[
            [118, 86], [238, 62], [380, 94], [540, 64], [705, 82],
            [168, 152], [650, 128], [790, 165],
          ].map(([cx, cy], idx) => (
            <circle
              key={`nstar-${idx}`}
              cx={cx}
              cy={cy}
              r={idx % 2 === 0 ? 3.4 : 2.3}
              fill="#FFF4CE"
              className="living-star-glow"
              style={{
                transformOrigin: `${cx}px ${cy}px`,
                animationDelay: `${idx * 0.45}s`,
              }}
            />
          ))}
          {/* Gentle twilight fireflies */}
          {[
            [240, 460], [420, 560], [670, 520], [780, 410], [540, 680],
          ].map(([cx, cy], idx) => (
            <g
              key={`nfly-${idx}`}
              className="world-firefly-float"
              style={{
                transformOrigin: `${cx}px ${cy}px`,
                animationDelay: `${idx * 0.7}s`,
                animationDuration: `${4.6 + (idx % 3) * 0.8}s`,
              }}
            >
              <circle cx={cx} cy={cy} r="14" fill="#FFE68C" opacity="0.24" />
              <circle cx={cx} cy={cy} r="3.6" fill="#FFF3B8" />
            </g>
          ))}
          {/* Glowing warm windows & flickering lanterns anchored to completed landmarks */}
          {activeNightLights.map((light, idx) => (
            <circle
              key={`nlight-${idx}`}
              cx={light.x}
              cy={light.y}
              r={light.r * 1.45}
              fill={`url(#${lightGlowGradId})`}
              className={light.flicker ? 'living-halo-pulse' : undefined}
              style={{
                transformOrigin: `${light.x}px ${light.y}px`,
                animationDuration: light.flicker ? '2.4s' : undefined,
              }}
            />
          ))}
        </g>
      )}

      {/* Layer 3: Localized Ambient Animations on Completed Landmarks */}
      {visibleUnlockedObjects.map((obj) => (
        <LandmarkAmbientAccent key={`amb-${obj.id}`} obj={obj} isNightMode={isNightMode} />
      ))}

      {/* Layer 4: World-Wide Gentle Ambient Atmosphere */}
      <WorldAmbientOverlay effects={world.ambientEffects} isNightMode={isNightMode} />

      {/* Layer 5: Interactive Object Selection Rings, Unlock Sparkles & Refined Progress Pins */}
      <g>
        {sortedObjects.map((obj) => {
          const isUnlocked = unlockedIds.has(obj.id);
          const isHidden = isUnlocked && hiddenIds.has(obj.id);
          const isSelected = selectedObjectId === obj.id;
          const isAnimatingUnlock = isUnlocked && animatingUnlockId === obj.id;
          const inProgPct = !isUnlocked ? (inProgressByObjectId?.[obj.id] ?? 0) : 0;
          const label = getObjectLabel ? getObjectLabel(obj) : obj.id;

          // Circular progress ring math for partially colored objects
          const ringR = isSelected ? 27 : 22;
          const ringCirc = 2 * Math.PI * ringR;
          const ringOffset = ringCirc * (1 - inProgPct / 100);

          return (
            <g
              key={obj.id}
              transform={`translate(${obj.x}, ${obj.y})`}
              onClick={interactive ? () => handleObjectActivate(obj) : undefined}
              onKeyDown={
                interactive && onSelectObject
                  ? (e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onSelectObject(obj);
                      }
                    }
                  : undefined
              }
              role={interactive ? 'button' : undefined}
              tabIndex={interactive ? 0 : undefined}
              aria-label={label}
              className={interactive ? 'cursor-pointer focus:outline-none' : undefined}
            >
              {/* Subtle Isometric Selection Ring */}
              {isSelected && (
                <g pointerEvents="none">
                  <ellipse
                    cx="0"
                    cy="20"
                    rx={Math.min(108, obj.revealRadius.rx * 0.62)}
                    ry={Math.min(58, obj.revealRadius.ry * 0.36)}
                    fill={isUnlocked ? obj.accentColor : '#8C65B5'}
                    fillOpacity="0.16"
                    stroke={isUnlocked ? '#FFFDF9' : '#8C65B5'}
                    strokeWidth="4.2"
                    strokeDasharray={isUnlocked ? undefined : '10 8'}
                  />
                  <ellipse
                    cx="0"
                    cy="20"
                    rx={Math.min(108, obj.revealRadius.rx * 0.62)}
                    ry={Math.min(58, obj.revealRadius.ry * 0.36)}
                    fill="none"
                    stroke={isUnlocked ? obj.accentColor : '#FFFDF9'}
                    strokeWidth="2"
                    opacity="0.88"
                  />
                </g>
              )}

              {/* Smooth Unlock Celebration Ring + Golden Sparkles */}
              {isAnimatingUnlock && (
                <g key={`unlock-fx-${unlockReplayNonce}`} pointerEvents="none">
                  <ellipse
                    cx="0"
                    cy="16"
                    rx="72"
                    ry="40"
                    fill="none"
                    stroke="#FFE28C"
                    strokeWidth="6"
                    className="world-unlock-ring"
                    style={{ transformOrigin: '0px 16px' }}
                  />
                  {SPARK_OFFSETS.map((sp, i) => (
                    <circle
                      key={i}
                      cx="0"
                      cy="0"
                      r={i % 2 === 0 ? 7.5 : 5.5}
                      fill={i % 2 === 0 ? '#FFE28C' : '#FFFFFF'}
                      className="world-unlock-spark"
                      style={
                        {
                          animationDelay: sp.delay,
                          '--spark-x': sp.x,
                          '--spark-y': sp.y,
                        } as React.CSSProperties
                      }
                    />
                  ))}
                </g>
              )}

              {/* Refined Paintbrush / Progress Medallion on Uncolored Objects (only in interactive view) */}
              {interactive && !isUnlocked && (
                <g pointerEvents="none">
                  <circle
                    cx="0"
                    cy="0"
                    r={ringR}
                    fill={isSelected ? '#8C65B5' : '#FFFDF9'}
                    fillOpacity={isSelected ? 0.96 : 0.88}
                    stroke={isSelected ? '#FFFDF9' : '#D2C8E0'}
                    strokeWidth="3"
                  />
                  {inProgPct > 0 && (
                    <circle
                      cx="0"
                      cy="0"
                      r={ringR}
                      fill="none"
                      stroke={isSelected ? '#FFE28C' : '#8C65B5'}
                      strokeWidth="4"
                      strokeLinecap="round"
                      strokeDasharray={ringCirc}
                      strokeDashoffset={ringOffset}
                      transform="rotate(-90)"
                    />
                  )}
                  {inProgPct > 0 ? (
                    <text
                      x="0"
                      y="1"
                      textAnchor="middle"
                      dominantBaseline="central"
                      fontSize={isSelected ? '13' : '11.5'}
                      fontWeight="700"
                      fill={isSelected ? '#FFFFFF' : '#6A4C93'}
                    >
                      {inProgPct}%
                    </text>
                  ) : (
                    /* Clean minimal paintbrush tip glyph instead of harsh padlock */
                    <g transform="scale(0.88)">
                      <path
                        d="M7,-8 L11,-4 L-1,8 L-5,4 Z"
                        fill={isSelected ? '#FFFDF9' : '#8C65B5'}
                      />
                      <path
                        d="M-3,6 C-6,6 -9,8 -9,11 C-5,11 -2,10 -1,8 Z"
                        fill={isSelected ? '#FFE28C' : '#B594D8'}
                      />
                    </g>
                  )}
                </g>
              )}

              {/* Subtle Hidden Indicator if User Intentionally Hid an Unlocked Object */}
              {isHidden && (
                <circle
                  cx="0"
                  cy="0"
                  r="17"
                  fill="#FFFDF9"
                  fillOpacity="0.82"
                  stroke="#969D99"
                  strokeWidth="3"
                  strokeDasharray="6 4"
                  pointerEvents="none"
                />
              )}

              {/* Generous Invisible Mobile Touch Hitbox */}
              {interactive && <circle cx="0" cy="0" r="64" fill="transparent" />}
            </g>
          );
        })}
      </g>
    </svg>
  );
};
