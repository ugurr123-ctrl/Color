import React from 'react';

interface BrandLogoProps {
  size?: 'sm' | 'md';
  showWordmark?: boolean;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  size = 'md',
  showWordmark = true,
}) => {
  const iconSize = size === 'sm' ? 28 : 34;

  return (
    <span className="inline-flex items-center gap-2.5 select-none whitespace-nowrap shrink-0">
      <svg
        width={iconSize}
        height={iconSize}
        viewBox="0 0 48 48"
        fill="none"
        aria-hidden="true"
        className="shrink-0 drop-shadow-[0_2px_6px_rgba(140,101,181,0.22)]"
      >
        <defs>
          <linearGradient id="colorlune-moon" x1="8" y1="6" x2="36" y2="42" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#F7D57E" />
            <stop offset="48%" stopColor="#F2C1AF" />
            <stop offset="100%" stopColor="#8C65B5" />
          </linearGradient>
          <linearGradient id="colorlune-brush" x1="20" y1="36" x2="40" y2="16" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#B5C9B2" />
            <stop offset="55%" stopColor="#C7BCD9" />
            <stop offset="100%" stopColor="#8C65B5" />
          </linearGradient>
        </defs>
        <path
          d="M28.5 7.5C18.5 7.5 10.5 15.5 10.5 25.5C10.5 35.5 18.5 43.5 28.5 43.5C33.4 43.5 37.8 41.5 41 38.4C38.4 39.2 35.5 39.4 32.5 38.7C24.5 36.8 19.6 28.8 21.5 20.8C22.7 15.7 26.2 11.7 30.8 9.8C30.1 7.9 29.3 7.5 28.5 7.5Z"
          fill="url(#colorlune-moon)"
          stroke="#4F3D66"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path
          d="M23.5 34.5L36.5 21.5"
          stroke="#4F3D66"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
        <path
          d="M22.2 35.8C19.6 36.4 18.8 39.2 18.5 40.5C20.2 40.3 23.1 39.5 24 37.2C24.4 36.3 23.1 35.6 22.2 35.8Z"
          fill="url(#colorlune-brush)"
          stroke="#4F3D66"
          strokeWidth="1.6"
        />
        <circle cx="34.5" cy="13.5" r="2.2" fill="#F7D57E" />
        <circle cx="39.5" cy="20" r="1.4" fill="#C7BCD9" />
      </svg>
      {showWordmark && (
        <span
          className={`font-display font-bold tracking-tight text-[#363B38] ${
            size === 'sm' ? 'text-lg' : 'text-[22px]'
          }`}
        >
          Colorlune
        </span>
      )}
    </span>
  );
};
