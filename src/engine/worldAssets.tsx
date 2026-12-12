import React, { useEffect, useState } from 'react';
import { getWorldById, getWorldObjectById } from '../data/worldsData';
import { WorldObjectConfig } from '../types';

/**
 * Renders an illustrated object thumbnail:
 * - Uses the object's transparent high-resolution illustration PNG (`thumbUrl`) when available.
 * - Falls back to a crisp zoomed-in crop of the world's isometric diorama for expansion worlds.
 * Uncolored objects display in soft monochrome storybook ink tones rather than blank placeholders.
 */
export const WorldObjectThumbnail: React.FC<{
  assetKey: string;
  object?: WorldObjectConfig;
  unlocked: boolean;
  className?: string;
}> = ({ assetKey, object, unlocked, className = 'w-12 h-12' }) => {
  const [thumbFailed, setThumbFailed] = useState(false);
  const [dioramaFailed, setDioramaFailed] = useState(false);

  const resolvedObj = object ?? getWorldObjectById(assetKey);
  const world = resolvedObj ? getWorldById(resolvedObj.worldId) : undefined;
  const thumbSrc = resolvedObj?.thumbUrl;
  const imgSrc = world?.dioramaImage;

  useEffect(() => {
    setThumbFailed(false);
    setDioramaFailed(false);
  }, [thumbSrc, imgSrc]);

  if (resolvedObj && thumbSrc && !thumbFailed) {
    return (
      <div
        className={`${className} rounded-[14px] overflow-hidden relative shrink-0 flex items-center justify-center bg-[#FAF6EF]`}
        aria-hidden="true"
      >
        <img
          src={thumbSrc}
          alt=""
          loading="lazy"
          draggable={false}
          onError={() => setThumbFailed(true)}
          className="w-full h-full object-contain p-1 transition-all duration-300"
          style={
            unlocked
              ? undefined
              : {
                  filter: 'grayscale(0.95) sepia(0.14) brightness(1.03) contrast(0.86) opacity(0.74)',
                }
          }
        />
      </div>
    );
  }

  if (!resolvedObj || !imgSrc || dioramaFailed) {
    return (
      <div
        className={`${className} rounded-xl flex items-center justify-center`}
        style={{
          backgroundColor: unlocked ? `${resolvedObj?.accentColor ?? '#8C65B5'}24` : '#E8E2D8',
        }}
        aria-hidden="true"
      />
    );
  }

  const r = resolvedObj.thumbRadius ?? 145;
  const minX = Math.max(0, Math.min(1000 - r * 2, resolvedObj.x - r));
  const minY = Math.max(0, Math.min(1000 - r * 2, resolvedObj.y - r));
  const size = Math.min(1000, r * 2);

  return (
    <div
      className={`${className} rounded-[14px] overflow-hidden relative shrink-0`}
      style={{ backgroundColor: world?.theme.skyTop ?? '#FAF6EF' }}
      aria-hidden="true"
    >
      <svg
        viewBox={`${minX} ${minY} ${size} ${size}`}
        className="w-full h-full block"
        preserveAspectRatio="xMidYMid slice"
      >
        <image
          href={imgSrc}
          x="0"
          y="0"
          width="1000"
          height="1000"
          preserveAspectRatio="xMidYMid slice"
          onError={() => setDioramaFailed(true)}
          style={
            unlocked
              ? undefined
              : {
                  filter: world?.theme.isNight
                    ? 'grayscale(0.95) brightness(0.92) contrast(0.86) opacity(0.68)'
                    : 'grayscale(0.95) sepia(0.18) brightness(1.04) contrast(0.84) opacity(0.72)',
                }
          }
        />
      </svg>
    </div>
  );
};
