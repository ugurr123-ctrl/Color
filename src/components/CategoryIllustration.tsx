import React, { useState } from 'react';
import { CategoryMeta } from '../types';

interface CategoryIllustrationProps {
  category: CategoryMeta;
  alt: string;
  className?: string;
}

/**
 * Renders generated high-fidelity storybook photography when available (with zero-broken-image fallback)
 * and rich, hand-crafted SVG storybook scenes for the remaining categories so all 12 look seamless.
 */
export const CategoryIllustration: React.FC<CategoryIllustrationProps> = ({
  category,
  alt,
  className = 'w-full h-full object-cover',
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  if (category.image && !imgFailed) {
    return (
      <img
        src={category.image}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className={className}
      />
    );
  }

  return (
    <div
      className="w-full h-full flex items-center justify-center overflow-hidden"
      style={{ backgroundColor: category.tintBg }}
      aria-label={alt}
      role="img"
    >
      <CategoryVectorScene categoryId={category.id} />
    </div>
  );
};

const CategoryVectorScene: React.FC<{ categoryId: CategoryMeta['id'] }> = ({ categoryId }) => {
  switch (categoryId) {
    case 'nature':
      return (
        <svg viewBox="0 0 240 180" className="w-full h-full" preserveAspectRatio="xMidYMid slice">
          <defs>
            <linearGradient id="nat-sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#E4EFE3" />
              <stop offset="100%" stopColor="#FAF6EF" />
            </linearGradient>
          </defs>
          <rect width="240" height="180" fill="url(#nat-sky)" />
          <circle cx="178" cy="46" r="22" fill="#F6DFB0" />
          <path d="M0 132 Q65 92 140 124 T240 116 L240 180 L0 180 Z" fill="#B5C9B2" />
          <path d="M0 150 Q92 122 182 146 T240 140 L240 180 L0 180 Z" fill="#8EAD8A" />
          <path d="M56 146 Q46 98 68 72 Q90 98 80 146 Z" fill="#6E926A" stroke="#363B38" strokeWidth="1.5" />
          <path d="M100 150 Q94 114 110 92 Q126 114 120 150 Z" fill="#82A57E" stroke="#363B38" strokeWidth="1.5" />
          <path d="M180 148 Q166 108 188 80 Q210 108 196 148 Z" fill="#6E926A" stroke="#363B38" strokeWidth="1.5" />
          <circle cx="96" cy="54" r="3" fill="#FAF6EF" />
          <circle cx="128" cy="68" r="2.5" fill="#F2C1AF" />
        </svg>
      );

    case 'food-drinks':
      return (
        <svg viewBox="0 0 240 180" className="w-full h-full" preserveAspectRatio="xMidYMid slice">
          <defs>
            <linearGradient id="food-bg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FDEEE7" />
              <stop offset="100%" stopColor="#F5E6D6" />
            </linearGradient>
          </defs>
          <rect width="240" height="180" fill="url(#food-bg)" />
          <ellipse cx="120" cy="144" rx="84" ry="20" fill="#FFFDF9" stroke="#D8C8B8" strokeWidth="2" />
          {/* Matcha Cup */}
          <path d="M58 96 H112 V122 C112 136 99 144 85 144 C71 144 58 136 58 122 Z" fill="#8EAD84" stroke="#363B38" strokeWidth="2" />
          <path d="M112 104 C122 104 122 124 112 124" fill="none" stroke="#363B38" strokeWidth="2" strokeLinecap="round" />
          <ellipse cx="85" cy="96" rx="27" ry="8" fill="#B6CE9F" stroke="#363B38" strokeWidth="1.8" />
          <path d="M85 99 C80 94 75 95 79 92 C82 90 85 93 85 93 C85 93 88 90 91 92 C95 95 90 94 85 99 Z" fill="#FFFDF9" />
          {/* Rising Steam */}
          <path d="M77 78 Q73 68 79 60" fill="none" stroke="#B7A99A" strokeWidth="2" strokeLinecap="round" opacity="0.65" />
          <path d="M93 76 Q89 66 95 58" fill="none" stroke="#B7A99A" strokeWidth="2" strokeLinecap="round" opacity="0.65" />
          {/* Strawberry Shortcake Slice */}
          <path d="M126 106 L186 92 L186 134 L126 142 Z" fill="#FFFDF9" stroke="#363B38" strokeWidth="2" strokeLinejoin="round" />
          <path d="M126 118 L186 106 L186 116 L126 127 Z" fill="#F2C89B" />
          <path d="M126 127 L186 116 L186 122 L126 133 Z" fill="#E47E87" />
          <path d="M126 106 L160 80 L186 92 Z" fill="#FFFDF9" stroke="#363B38" strokeWidth="2" strokeLinejoin="round" />
          <circle cx="158" cy="84" r="10" fill="#D9535E" stroke="#363B38" strokeWidth="1.8" />
          <path d="M153 74 Q158 68 164 74 Q159 77 153 74 Z" fill="#6D9B64" stroke="#363B38" strokeWidth="1.3" />
        </svg>
      );

    case 'anime':
      return (
        <svg viewBox="0 0 240 180" className="w-full h-full" preserveAspectRatio="xMidYMid slice">
          <defs>
            <linearGradient id="ani-bg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#E6DCF3" />
              <stop offset="100%" stopColor="#FBE5DC" />
            </linearGradient>
          </defs>
          <rect width="240" height="180" fill="url(#ani-bg)" />
          <circle cx="120" cy="94" r="64" fill="#FFFFFF" opacity="0.5" />
          <path d="M84 82 C82 36 158 36 156 82 L166 154 Q120 166 74 154 Z" fill="#6E554B" stroke="#363B38" strokeWidth="2" />
          <path d="M84 84 C84 36 156 36 156 84" fill="none" stroke="#8C65B5" strokeWidth="7" strokeLinecap="round" />
          <ellipse cx="120" cy="96" rx="31" ry="34" fill="#F6D8C2" stroke="#363B38" strokeWidth="2" />
          <path d="M89 88 C94 60 146 60 151 88 L138 78 L124 90 L110 78 Z" fill="#6E554B" stroke="#363B38" strokeWidth="1.6" />
          <rect x="78" y="82" width="14" height="30" rx="7" fill="#8C65B5" stroke="#363B38" strokeWidth="1.8" />
          <rect x="148" y="82" width="14" height="30" rx="7" fill="#8C65B5" stroke="#363B38" strokeWidth="1.8" />
          <path d="M104 98 Q110 103 115 98" stroke="#363B38" strokeWidth="2" fill="none" strokeLinecap="round" />
          <path d="M125 98 Q131 103 136 98" stroke="#363B38" strokeWidth="2" fill="none" strokeLinecap="round" />
          <path d="M116 112 Q120 116 124 112" stroke="#363B38" strokeWidth="1.8" fill="none" strokeLinecap="round" />
          <path d="M76 180 Q86 138 120 138 Q154 138 164 180 Z" fill="#F2C1AF" stroke="#363B38" strokeWidth="2" />
          <circle cx="182" cy="48" r="6" fill="#F7D78B" />
          <circle cx="56" cy="56" r="4" fill="#C7BCD9" />
        </svg>
      );

    case 'mandala':
      return (
        <svg viewBox="0 0 240 180" className="w-full h-full" preserveAspectRatio="xMidYMid slice">
          <rect width="240" height="180" fill="#F3ECF9" />
          <g transform="translate(120, 90)">
            {Array.from({ length: 12 }).map((_, i) => (
              <ellipse
                key={`o-${i}`}
                cx="0"
                cy="-48"
                rx="13"
                ry="26"
                fill={i % 2 === 0 ? '#C7BCD9' : '#F2C1AF'}
                stroke="#363B38"
                strokeWidth="1.4"
                transform={`rotate(${i * 30})`}
              />
            ))}
            {Array.from({ length: 8 }).map((_, i) => (
              <ellipse
                key={`m-${i}`}
                cx="0"
                cy="-28"
                rx="10"
                ry="20"
                fill={i % 2 === 0 ? '#8C65B5' : '#B5C9B2'}
                stroke="#363B38"
                strokeWidth="1.4"
                transform={`rotate(${i * 45})`}
              />
            ))}
            <circle r="15" fill="#F7DA96" stroke="#363B38" strokeWidth="1.6" />
            <circle r="6" fill="#E69A86" />
          </g>
        </svg>
      );

    case 'romance':
      return (
        <svg viewBox="0 0 240 180" className="w-full h-full" preserveAspectRatio="xMidYMid slice">
          <defs>
            <linearGradient id="rom-sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#C7BCD9" />
              <stop offset="55%" stopColor="#F2C1AF" />
              <stop offset="100%" stopColor="#F9E3C2" />
            </linearGradient>
          </defs>
          <rect width="240" height="180" fill="url(#rom-sky)" />
          <circle cx="120" cy="112" r="34" fill="#FFF2D6" opacity="0.92" />
          <path d="M0 144 Q64 128 124 142 T240 136 L240 180 L0 180 Z" fill="#5D4B66" />
          <circle cx="106" cy="108" r="10" fill="#3D3145" />
          <path d="M92 152 Q94 122 106 122 Q118 122 120 152 Z" fill="#3D3145" />
          <circle cx="134" cy="112" r="9.5" fill="#3D3145" />
          <path d="M120 152 Q122 125 134 125 Q146 125 148 152 Z" fill="#3D3145" />
          <path d="M120 74 C120 68 111 68 111 74 C111 80 120 84 120 86 C120 84 129 80 129 74 C129 68 120 68 120 74 Z" fill="#FAF6EF" opacity="0.85" />
        </svg>
      );

    case 'seasonal':
      return (
        <svg viewBox="0 0 240 180" className="w-full h-full" preserveAspectRatio="xMidYMid slice">
          <defs>
            <linearGradient id="sea-sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#566185" />
              <stop offset="100%" stopColor="#B8C4DA" />
            </linearGradient>
          </defs>
          <rect width="240" height="180" fill="url(#sea-sky)" />
          <path d="M0 140 Q120 122 240 142 L240 180 L0 180 Z" fill="#FAF6EF" />
          <polygon points="62,110 120,64 178,110" fill="#FAF6EF" stroke="#363B38" strokeWidth="2" />
          <rect x="76" y="106" width="88" height="46" rx="4" fill="#D5A07D" stroke="#363B38" strokeWidth="2" />
          <rect x="92" y="118" width="22" height="20" rx="3" fill="#F8D882" stroke="#363B38" strokeWidth="1.6" />
          <rect x="128" y="118" width="22" height="20" rx="3" fill="#F8D882" stroke="#363B38" strokeWidth="1.6" />
          <circle cx="44" cy="40" r="3" fill="#FAF6EF" />
          <circle cx="88" cy="30" r="2.2" fill="#FAF6EF" />
          <circle cx="176" cy="44" r="3" fill="#FAF6EF" />
          <circle cx="206" cy="74" r="2.5" fill="#FAF6EF" />
          <circle cx="38" cy="86" r="2.5" fill="#FAF6EF" />
        </svg>
      );

    case 'minimal':
      return (
        <svg viewBox="0 0 240 180" className="w-full h-full" preserveAspectRatio="xMidYMid slice">
          <rect width="240" height="180" fill="#F6EFE5" />
          <path d="M58 180 L58 84 A62 62 0 0 1 182 84 L182 180 Z" fill="#C7BCD9" />
          <circle cx="120" cy="78" r="24" fill="#F7DCAA" />
          <path d="M58 138 Q120 110 182 138 L182 180 L58 180 Z" fill="#F2C1AF" />
          <path d="M58 158 Q108 142 156 180 L58 180 Z" fill="#B5C9B2" />
          <path d="M126 180 Q158 148 182 158 L182 180 Z" fill="#8C65B5" />
        </svg>
      );

    case 'flowers':
      return (
        <svg viewBox="0 0 240 180" className="w-full h-full" preserveAspectRatio="xMidYMid slice">
          <rect width="240" height="180" fill="#F9EFF6" />
          <path d="M0 148 Q120 128 240 148 L240 180 L0 180 Z" fill="#B5C9B2" />
          <path d="M120 160 L120 88" stroke="#6E916A" strokeWidth="3" strokeLinecap="round" />
          <path d="M72 158 Q74 128 84 108" stroke="#6E916A" strokeWidth="2.5" strokeLinecap="round" fill="none" />
          <path d="M168 158 Q166 128 156 108" stroke="#6E916A" strokeWidth="2.5" strokeLinecap="round" fill="none" />
          {[0, 72, 144, 216, 288].map((deg) => (
            <ellipse
              key={deg}
              cx="120"
              cy="64"
              rx="15"
              ry="22"
              fill="#F2C1AF"
              stroke="#363B38"
              strokeWidth="1.5"
              transform={`rotate(${deg} 120 86)`}
            />
          ))}
          <circle cx="120" cy="86" r="12" fill="#F6D585" stroke="#363B38" strokeWidth="1.5" />
          <circle cx="84" cy="100" r="14" fill="#C7BCD9" stroke="#363B38" strokeWidth="1.5" />
          <circle cx="156" cy="100" r="14" fill="#8C65B5" stroke="#363B38" strokeWidth="1.5" />
        </svg>
      );

    case 'architecture':
    default:
      return (
        <svg viewBox="0 0 240 180" className="w-full h-full" preserveAspectRatio="xMidYMid slice">
          <rect width="240" height="180" fill="#EFECE2" />
          <path d="M40 180 L40 62 A80 56 0 0 1 200 62 L200 180 Z" fill="#D5DFD0" />
          <polygon points="56,96 120,44 184,96" fill="#8C65B5" stroke="#363B38" strokeWidth="2" />
          <rect x="72" y="96" width="96" height="68" fill="#FAF6EF" stroke="#363B38" strokeWidth="2" />
          <path d="M104 164 L104 128 A16 16 0 0 1 136 128 L136 164 Z" fill="#D6997A" stroke="#363B38" strokeWidth="1.8" />
          <rect x="82" y="114" width="16" height="20" rx="3" fill="#F7D78B" stroke="#363B38" strokeWidth="1.6" />
          <rect x="142" y="114" width="16" height="20" rx="3" fill="#F7D78B" stroke="#363B38" strokeWidth="1.6" />
          <path d="M0 164 L240 164 L240 180 L0 180 Z" fill="#B5C9B2" />
        </svg>
      );
  }
};
