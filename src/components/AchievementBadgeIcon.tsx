import React from 'react';
import { AchievementBadgeVariant } from '../types';

interface AchievementBadgeIconProps {
  variant: AchievementBadgeVariant;
  unlocked: boolean;
  accentBg: string;
  accentPrimary: string;
  accentSecondary: string;
  size?: number;
  className?: string;
}

/**
 * Handcrafted original pastel medallion badges for Colorlune achievements.
 * Unlocked badges glow softly with layered storybook emblems; locked badges
 * present a serene warm-parchment frosted silhouette with a delicate clasp.
 */
export const AchievementBadgeIcon: React.FC<AchievementBadgeIconProps> = ({
  variant,
  unlocked,
  accentBg,
  accentPrimary,
  accentSecondary,
  size = 56,
  className = '',
}) => {
  const bg = unlocked ? accentBg : '#F2ECE3';
  const ring = unlocked ? accentSecondary : '#DDD4C6';
  const primary = unlocked ? accentPrimary : '#A69F95';
  const secondary = unlocked ? accentSecondary : '#C7BEB0';
  const innerPaper = unlocked ? '#FFFDF9' : '#FAF6EF';

  const renderEmblem = () => {
    switch (variant) {
      case 'first-bloom':
        return (
          <g>
            {/* 5-petal pastel bloom */}
            <circle cx="32" cy="23.5" r="5.2" fill={secondary} />
            <circle cx="39.8" cy="29.2" r="5.2" fill={secondary} />
            <circle cx="36.8" cy="38.2" r="5.2" fill={secondary} />
            <circle cx="27.2" cy="38.2" r="5.2" fill={secondary} />
            <circle cx="24.2" cy="29.2" r="5.2" fill={secondary} />
            <circle cx="32" cy="31.8" r="5.4" fill={primary} />
            <circle cx="32" cy="31.8" r="2.2" fill={innerPaper} opacity="0.9" />
          </g>
        );
      case 'milestone-laurel':
        return (
          <g fill="none" stroke={primary} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            {/* Left & right laurel sprigs */}
            <path d="M23 41 C18 35, 18 26, 24 21" />
            <path d="M41 41 C46 35, 46 26, 40 21" />
            <ellipse cx="20.5" cy="34.5" rx="3.2" ry="1.8" transform="rotate(-35 20.5 34.5)" fill={secondary} stroke="none" />
            <ellipse cx="19.5" cy="28.5" rx="3.2" ry="1.8" transform="rotate(-10 19.5 28.5)" fill={secondary} stroke="none" />
            <ellipse cx="22.5" cy="23.5" rx="3" ry="1.7" transform="rotate(20 22.5 23.5)" fill={secondary} stroke="none" />
            <ellipse cx="43.5" cy="34.5" rx="3.2" ry="1.8" transform="rotate(35 43.5 34.5)" fill={secondary} stroke="none" />
            <ellipse cx="44.5" cy="28.5" rx="3.2" ry="1.8" transform="rotate(10 44.5 28.5)" fill={secondary} stroke="none" />
            <ellipse cx="41.5" cy="23.5" rx="3" ry="1.7" transform="rotate(-20 41.5 23.5)" fill={secondary} stroke="none" />
            {/* Center 4-point star */}
            <path
              d="M32 22 L34.2 28.8 L41 31 L34.2 33.2 L32 40 L29.8 33.2 L23 31 L29.8 28.8 Z"
              fill={primary}
              stroke="none"
            />
          </g>
        );
      case 'milestone-crown':
        return (
          <g>
            <path
              d="M19 38 L22 25 L28.5 31 L32 22 L35.5 31 L42 25 L45 38 Z"
              fill={primary}
              stroke={primary}
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            <rect x="20" y="39.5" width="24" height="3.8" rx="1.9" fill={secondary} />
            <circle cx="22" cy="23.5" r="2.1" fill={secondary} />
            <circle cx="32" cy="20.5" r="2.4" fill={secondary} />
            <circle cx="42" cy="23.5" r="2.1" fill={secondary} />
            <circle cx="32" cy="33.5" r="2" fill={innerPaper} opacity="0.92" />
          </g>
        );
      case 'streak-petal':
        return (
          <g>
            {/* Layered teardrop flame/petal */}
            <path
              d="M32 18 C39 25, 43 31.5, 41 37.8 C39.5 42.5, 36 45, 32 45 C28 45, 24.5 42.5, 23 37.8 C21 31.5, 25 25, 32 18 Z"
              fill={secondary}
            />
            <path
              d="M32 24.5 C36.2 29, 38.2 33.5, 37 37.8 C36 40.8, 34.2 42.4, 32 42.4 C29.8 42.4, 28 40.8, 27 37.8 C25.8 33.5, 27.8 29, 32 24.5 Z"
              fill={primary}
            />
            <circle cx="32" cy="36.2" r="2.3" fill={innerPaper} opacity="0.85" />
          </g>
        );
      case 'streak-moon':
        return (
          <g>
            {/* Crescent moon & gentle stars */}
            <path
              d="M35.5 20.5 C27.8 21.2, 22 27.6, 22.8 35.4 C23.5 42.2, 29.8 46.8, 36.6 45.4 C39.4 44.8, 41.8 43.3, 43.4 41.2 C38.1 42.4, 32.6 39.2, 31.4 33.8 C30.3 28.8, 32.5 23.6, 36.8 20.8 C36.4 20.6, 36 20.5, 35.5 20.5 Z"
              fill={primary}
            />
            <path
              d="M40.5 22 L41.5 24.8 L44.3 25.8 L41.5 26.8 L40.5 29.6 L39.5 26.8 L36.7 25.8 L39.5 24.8 Z"
              fill={secondary}
            />
            <circle cx="43.5" cy="33.5" r="1.8" fill={secondary} />
          </g>
        );
      case 'mode-classic':
        return (
          <g>
            {/* Artist palette */}
            <path
              d="M32 19 C24.2 19, 18.5 24.6, 18.5 31.8 C18.5 39, 24.4 44.5, 32.2 44.5 C34.8 44.5, 36.5 43.2, 36.5 41.2 C36.5 39.8, 35.7 39, 35.7 37.8 C35.7 36.4, 36.9 35.6, 38.6 35.6 L40.4 35.6 C43.5 35.6, 45.5 33.5, 45.5 30.2 C45.5 23.8, 39.6 19, 32 19 Z"
              fill={primary}
            />
            <circle cx="25.5" cy="28" r="2.3" fill={innerPaper} />
            <circle cx="31.8" cy="24.8" r="2.3" fill={secondary} />
            <circle cx="38.2" cy="27.5" r="2.3" fill={innerPaper} />
            <circle cx="25.8" cy="35" r="2.3" fill={secondary} />
          </g>
        );
      case 'mode-pixel':
        return (
          <g>
            {/* Crisp mosaic pixel heart/grid */}
            <rect x="21" y="21" width="6.5" height="6.5" rx="1.4" fill={secondary} />
            <rect x="28.8" y="21" width="6.5" height="6.5" rx="1.4" fill={primary} />
            <rect x="36.6" y="21" width="6.5" height="6.5" rx="1.4" fill={secondary} />
            <rect x="21" y="28.8" width="6.5" height="6.5" rx="1.4" fill={primary} />
            <rect x="28.8" y="28.8" width="6.5" height="6.5" rx="1.4" fill={innerPaper} stroke={primary} strokeWidth="1.4" />
            <rect x="36.6" y="28.8" width="6.5" height="6.5" rx="1.4" fill={primary} />
            <rect x="21" y="36.6" width="6.5" height="6.5" rx="1.4" fill={secondary} />
            <rect x="28.8" y="36.6" width="6.5" height="6.5" rx="1.4" fill={primary} />
            <rect x="36.6" y="36.6" width="6.5" height="6.5" rx="1.4" fill={secondary} />
          </g>
        );
      case 'mode-art':
        return (
          <g>
            {/* Soft brush stroke & nib */}
            <path
              d="M21 41 C24.5 34.5, 29 31.5, 33 32 C35.5 32.3, 36.2 35.4, 34 38.2 C31.4 41.5, 25.8 43.2, 21 41 Z"
              fill={secondary}
            />
            <path
              d="M32 32.5 L42.5 21.5 C43.6 20.4, 45.2 22, 44.1 23.1 L33.6 34.1 Z"
              fill={primary}
            />
            <circle cx="24.5" cy="25.5" r="2.2" fill={primary} opacity="0.7" />
            <circle cx="29.5" cy="22" r="1.5" fill={secondary} />
          </g>
        );
      case 'mode-living':
        return (
          <g>
            {/* Living butterfly / sparkle emblem */}
            <path
              d="M32 32 C26.5 24, 19 23, 19.5 29.5 C20 33.8, 25.5 35.5, 32 33.5 C38.5 35.5, 44 33.8, 44.5 29.5 C45 23, 37.5 24, 32 32 Z"
              fill={primary}
            />
            <path
              d="M32 33.5 C27.2 35.2, 22.8 39.2, 25.5 42 C27.8 44.2, 31.2 40.5, 32 36.5 C32.8 40.5, 36.2 44.2, 38.5 42 C41.2 39.2, 36.8 35.2, 32 33.5 Z"
              fill={secondary}
            />
            <line x1="32" y1="26" x2="32" y2="41" stroke={innerPaper} strokeWidth="2" strokeLinecap="round" />
            <circle cx="32" cy="21" r="1.7" fill={secondary} />
          </g>
        );
      case 'world-cottage':
        return (
          <g>
            {/* Cozy miniature cottage */}
            <path d="M19 32 L32 21 L45 32 Z" fill={primary} />
            <rect x="23" y="31.5" width="18" height="12.5" rx="2" fill={secondary} />
            <path d="M29.5 44 V37.5 C29.5 36.1, 30.6 35, 32 35 C33.4 35, 34.5 36.1, 34.5 37.5 V44 Z" fill={primary} />
            <circle cx="39" cy="24.5" r="2.2" fill={secondary} />
          </g>
        );
      case 'world-sanctuary':
        return (
          <g>
            {/* Miniature floating island sanctuary */}
            <path d="M18 35 C18 31, 46 31, 46 35 C45 41.5, 38.5 45.5, 32 45.5 C25.5 45.5, 19 41.5, 18 35 Z" fill={secondary} />
            <ellipse cx="32" cy="34.5" rx="14" ry="4" fill={primary} opacity="0.88" />
            <circle cx="27" cy="27.5" r="5" fill={primary} />
            <circle cx="36.5" cy="28.5" r="4.2" fill={secondary} />
            <rect x="26.2" y="30.5" width="1.8" height="4.5" rx="0.9" fill={innerPaper} />
            <path d="M32 18.5 L33.1 21.4 L36 22.5 L33.1 23.6 L32 26.5 L30.9 23.6 L28 22.5 L30.9 21.4 Z" fill={primary} />
          </g>
        );
    }
  };

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      {/* Soft pastel medallion base */}
      <circle cx="32" cy="32" r="30" fill={bg} />
      <circle cx="32" cy="32" r="28.5" stroke={ring} strokeWidth="2" />
      <circle
        cx="32"
        cy="32"
        r="24.5"
        fill={innerPaper}
        stroke={ring}
        strokeWidth="1"
        strokeDasharray={unlocked ? undefined : '3 3'}
      />

      {/* Emblem */}
      <g opacity={unlocked ? 1 : 0.45}>{renderEmblem()}</g>

      {/* Subtle top-left gloss & sparkles when unlocked */}
      {unlocked && (
        <g>
          <circle cx="19" cy="18" r="1.6" fill={primary} opacity="0.55" />
          <circle cx="46.5" cy="18.5" r="1.2" fill={secondary} opacity="0.8" />
        </g>
      )}

      {/* Delicate calm lock clasp in corner when locked */}
      {!unlocked && (
        <g transform="translate(42, 42)">
          <circle cx="8" cy="8" r="8" fill="#FAF6EF" stroke="#D7CEC0" strokeWidth="1.4" />
          <path
            d="M5.5 7.4 V6.2 C5.5 4.8, 6.6 3.8, 8 3.8 C9.4 3.8, 10.5 4.8, 10.5 6.2 V7.4"
            stroke="#8B847B"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
          <rect x="4.6" y="7.4" width="6.8" height="5" rx="1.4" fill="#A69F95" />
        </g>
      )}
    </svg>
  );
};
