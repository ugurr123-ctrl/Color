import {
  LivingAmbientSoundId,
  LivingAnimationConfig,
  LivingCollectionId,
  LivingRegionEffect,
  SvgCanvasTemplate,
} from '../types';

export interface LivingRegionBindingRule {
  id: string;
  effect: LivingRegionEffect;
  /** Target bounding box in 400x480 canonical canvas space */
  box: { minX: number; minY: number; maxX: number; maxY: number };
  originX: number;
  originY: number;
  duration?: number;
  delay?: number;
  /** Optional luminance filter (0..255) so e.g. only bright window panes or warm tones bind */
  minLum?: number;
  maxLum?: number;
  /** Maximum number of matching regions to bind so motion stays calm and battery-friendly */
  maxRegions?: number;
}

export interface LivingScenePreset {
  baseId: string;
  collection: LivingCollectionId;
  categoryId: 'cozy-life' | 'fantasy' | 'nature' | 'seasonal';
  ambientSound: LivingAmbientSoundId;
  accentTint: string;
  isNew?: boolean;
  isPopular?: boolean;
  inLivingShowcasePack?: boolean;
  animationConfig: LivingAnimationConfig;
  regionBindings?: LivingRegionBindingRule[];
}

export const LIVING_SCENE_PRESETS: LivingScenePreset[] = [
  // =========================================================================
  // 1. COZY LIFE (5 artworks)
  // =========================================================================
  {
    baseId: 'living-cozy-rainy-window',
    collection: 'cozy-life',
    categoryId: 'cozy-life',
    ambientSound: 'rain',
    accentTint: '#E8EDF4',
    isNew: true,
    isPopular: true,
    inLivingShowcasePack: true,
    animationConfig: {
      ambientSound: 'rain',
      layers: [
        {
          id: 'rw-clouds',
          type: 'clouds',
          placement: 'behind-outlines',
          bounds: { x: 46, y: 38, width: 304, height: 110 },
          count: 3,
          color: '#D7E4F2',
          opacity: 0.24,
        },
        {
          id: 'rw-rain-left',
          type: 'rain',
          placement: 'behind-outlines',
          bounds: { x: 44, y: 36, width: 138, height: 292 },
          density: 16,
          color: '#D5E7F7',
          slant: 6,
        },
        {
          id: 'rw-rain-right',
          type: 'rain',
          placement: 'behind-outlines',
          bounds: { x: 208, y: 36, width: 142, height: 292 },
          density: 16,
          color: '#D5E7F7',
          slant: 6,
        },
        {
          id: 'rw-lamp-glow',
          type: 'window-glow',
          placement: 'front',
          items: [
            { x: 344, y: 274, rx: 52, ry: 56, color: '#FFD27A', opacity: 0.34, delay: 0 },
            { x: 304, y: 158, rx: 24, ry: 24, color: '#FFE099', opacity: 0.42, delay: 0.8 },
            { x: 90, y: 236, rx: 14, ry: 14, color: '#FFDF91', opacity: 0.32, delay: 1.4 },
          ],
        },
        {
          id: 'rw-tea-steam',
          type: 'coffee-steam',
          placement: 'front',
          items: [{ x: 278, y: 356, scale: 0.92, color: '#FFFDF8', delay: 0 }],
        },
        {
          id: 'rw-cat-sleep',
          type: 'sleep-motes',
          placement: 'front',
          x: 194,
          y: 332,
          color: '#F5E4C8',
        },
      ],
    },
    regionBindings: [
      {
        id: 'rw-cat-breathe',
        effect: 'breathing',
        box: { minX: 74, minY: 318, maxX: 222, maxY: 398 },
        originX: 148,
        originY: 386,
        duration: 4.4,
        maxRegions: 14,
      },
    ],
  },
  {
    baseId: 'living-cozy-fireplace-snow',
    collection: 'cozy-life',
    categoryId: 'cozy-life',
    ambientSound: 'fireplace',
    accentTint: '#F6EAE2',
    isNew: true,
    isPopular: true,
    inLivingShowcasePack: true,
    animationConfig: {
      ambientSound: 'fireplace',
      layers: [
        {
          id: 'fp-snow',
          type: 'snow',
          placement: 'behind-outlines',
          bounds: { x: 312, y: 10, width: 84, height: 274 },
          density: 18,
          color: '#FFFDF9',
        },
        {
          id: 'fp-hearth',
          type: 'fireplace',
          placement: 'front',
          x: 96,
          y: 236,
          width: 118,
          height: 122,
          glowX: 156,
          glowY: 310,
          glowRadius: 132,
        },
        {
          id: 'fp-mantle-candles',
          type: 'candles',
          placement: 'front',
          items: [
            { x: 66, y: 108, scale: 0.72, glowRadius: 24, delay: 0 },
            { x: 88, y: 102, scale: 0.78, glowRadius: 26, delay: 0.35 },
            { x: 234, y: 106, scale: 0.72, glowRadius: 24, delay: 0.7 },
            { x: 256, y: 98, scale: 0.78, glowRadius: 26, delay: 1.05 },
          ],
        },
      ],
    },
  },
  {
    baseId: 'living-cozy-candlelit-reading',
    collection: 'cozy-life',
    categoryId: 'cozy-life',
    ambientSound: 'rain',
    accentTint: '#F3E9E4',
    isNew: true,
    isPopular: true,
    animationConfig: {
      ambientSound: 'rain',
      layers: [
        {
          id: 'cr-rain',
          type: 'rain',
          placement: 'behind-outlines',
          bounds: { x: 124, y: 42, width: 148, height: 324 },
          density: 14,
          color: '#D9E5F5',
          slant: 5,
        },
        {
          id: 'cr-candelabra',
          type: 'candles',
          placement: 'front',
          items: [
            { x: 164, y: 318, scale: 0.74, glowRadius: 28, delay: 0 },
            { x: 188, y: 300, scale: 0.84, glowRadius: 34, delay: 0.3 },
            { x: 212, y: 318, scale: 0.74, glowRadius: 28, delay: 0.65 },
          ],
        },
        {
          id: 'cr-tea-steam',
          type: 'coffee-steam',
          placement: 'front',
          items: [{ x: 152, y: 378, scale: 0.85, color: '#FFFDF8', delay: 0.2 }],
        },
        {
          id: 'cr-lamp-outside',
          type: 'window-glow',
          placement: 'front',
          items: [{ x: 244, y: 298, rx: 14, ry: 14, color: '#FFD88A', opacity: 0.36, delay: 0.5 }],
        },
      ],
    },
  },
  {
    baseId: 'living-cozy-coffee-shop',
    collection: 'cozy-life',
    categoryId: 'cozy-life',
    ambientSound: 'cafe',
    accentTint: '#F5EDE4',
    isNew: true,
    isPopular: true,
    inLivingShowcasePack: true,
    animationConfig: {
      ambientSound: 'cafe',
      layers: [
        {
          id: 'cs-clouds',
          type: 'clouds',
          placement: 'behind-outlines',
          bounds: { x: 120, y: 12, width: 160, height: 74 },
          count: 2,
          color: '#E5ECF5',
          opacity: 0.22,
        },
        {
          id: 'cs-lights',
          type: 'window-glow',
          placement: 'front',
          items: [
            { x: 264, y: 196, rx: 58, ry: 44, color: '#FFD27A', opacity: 0.35, delay: 0 },
            { x: 204, y: 208, rx: 22, ry: 22, color: '#FFE099', opacity: 0.44, delay: 0.7 },
            { x: 88, y: 288, rx: 44, ry: 34, color: '#FFD786', opacity: 0.26, delay: 1.3 },
          ],
        },
        {
          id: 'cs-latte-steam',
          type: 'coffee-steam',
          placement: 'front',
          items: [{ x: 266, y: 386, scale: 1.25, color: '#FFFDF9', delay: 0 }],
        },
      ],
    },
    regionBindings: [
      {
        id: 'cs-ivy-sway',
        effect: 'leaf-sway',
        box: { minX: 290, minY: 120, maxX: 396, maxY: 268 },
        originX: 356,
        originY: 130,
        duration: 5.2,
        maxRegions: 8,
      },
    ],
  },
  {
    baseId: 'living-cozy-moonlit-bedroom',
    collection: 'cozy-life',
    categoryId: 'cozy-life',
    ambientSound: 'wind',
    accentTint: '#E9ECF6',
    isNew: true,
    animationConfig: {
      ambientSound: 'wind',
      layers: [
        {
          id: 'mb-clouds',
          type: 'clouds',
          placement: 'behind-outlines',
          bounds: { x: 96, y: 60, width: 196, height: 150 },
          count: 2,
          color: '#C7D6F5',
          opacity: 0.18,
        },
        {
          id: 'mb-stars',
          type: 'stars',
          placement: 'front',
          items: [
            { x: 132, y: 98, size: 5.2, color: '#FFF6CC', delay: 0 },
            { x: 244, y: 108, size: 4.6, color: '#E8F0FF', delay: 0.5 },
            { x: 262, y: 172, size: 5.0, color: '#FFF6CC', delay: 1.1 },
            { x: 126, y: 196, size: 4.2, color: '#E8F0FF', delay: 1.6 },
            { x: 210, y: 74, size: 4.0, color: '#FFF6CC', delay: 2.0 },
          ],
        },
        {
          id: 'mb-lantern',
          type: 'candles',
          placement: 'front',
          items: [{ x: 368, y: 348, scale: 0.82, glowRadius: 42, color: '#FFC96B', delay: 0.2 }],
        },
        {
          id: 'mb-moon-halo',
          type: 'window-glow',
          placement: 'front',
          items: [{ x: 186, y: 150, rx: 46, ry: 46, color: '#DCE9FF', opacity: 0.26, delay: 0 }],
        },
      ],
    },
    regionBindings: [
      {
        id: 'mb-plant-sway',
        effect: 'leaf-sway',
        box: { minX: 12, minY: 60, maxX: 110, maxY: 220 },
        originX: 60,
        originY: 60,
        duration: 5.6,
        maxRegions: 8,
      },
    ],
  },

  // =========================================================================
  // 2. MAGICAL WORLDS (5 artworks)
  // =========================================================================
  {
    baseId: 'living-magic-enchanted-forest',
    collection: 'magical-worlds',
    categoryId: 'fantasy',
    ambientSound: 'forest',
    accentTint: '#E4EFEA',
    isNew: true,
    isPopular: true,
    inLivingShowcasePack: true,
    animationConfig: {
      ambientSound: 'forest',
      layers: [
        {
          id: 'ef-fireflies',
          type: 'fireflies',
          placement: 'front',
          bounds: { x: 24, y: 92, width: 352, height: 346 },
          count: 18,
          color: '#FFE885',
        },
        {
          id: 'ef-glints',
          type: 'stars',
          placement: 'front',
          items: [
            { x: 194, y: 194, size: 4.5, color: '#FFF4B8', delay: 0.2 },
            { x: 136, y: 274, size: 4.2, color: '#E0F7DA', delay: 1.0 },
            { x: 278, y: 256, size: 4.6, color: '#FFF4B8', delay: 1.7 },
          ],
        },
      ],
    },
    regionBindings: [
      {
        id: 'ef-ferns-sway',
        effect: 'leaf-sway',
        box: { minX: 8, minY: 280, maxX: 112, maxY: 465 },
        originX: 44,
        originY: 460,
        duration: 5.4,
        maxRegions: 8,
      },
    ],
  },
  {
    baseId: 'living-magic-mushroom-village',
    collection: 'magical-worlds',
    categoryId: 'fantasy',
    ambientSound: 'forest',
    accentTint: '#F4EAE8',
    isNew: true,
    isPopular: true,
    inLivingShowcasePack: true,
    animationConfig: {
      ambientSound: 'forest',
      layers: [
        {
          id: 'mv-windows',
          type: 'window-glow',
          placement: 'front',
          items: [
            { x: 64, y: 386, rx: 22, ry: 22, color: '#FFD982', opacity: 0.42, delay: 0 },
            { x: 102, y: 332, rx: 16, ry: 16, color: '#FFE199', opacity: 0.38, delay: 0.4 },
            { x: 170, y: 382, rx: 16, ry: 16, color: '#FFD982', opacity: 0.36, delay: 0.8 },
            { x: 244, y: 384, rx: 16, ry: 16, color: '#FFD982', opacity: 0.38, delay: 1.1 },
            { x: 348, y: 394, rx: 22, ry: 22, color: '#FFE199', opacity: 0.42, delay: 1.5 },
          ],
        },
        {
          id: 'mv-lanterns',
          type: 'candles',
          placement: 'front',
          items: [
            { x: 116, y: 66, scale: 0.72, glowRadius: 28, color: '#FFD170', delay: 0 },
            { x: 224, y: 238, scale: 0.62, glowRadius: 22, color: '#FFD170', delay: 0.6 },
            { x: 274, y: 344, scale: 0.68, glowRadius: 26, color: '#FFD170', delay: 1.2 },
          ],
        },
        {
          id: 'mv-fireflies',
          type: 'fireflies',
          placement: 'front',
          bounds: { x: 20, y: 80, width: 360, height: 340 },
          count: 14,
          color: '#FFE894',
        },
      ],
    },
  },
  {
    baseId: 'living-magic-floating-island',
    collection: 'magical-worlds',
    categoryId: 'fantasy',
    ambientSound: 'water',
    accentTint: '#F9ECE4',
    isNew: true,
    isPopular: true,
    animationConfig: {
      ambientSound: 'water',
      layers: [
        {
          id: 'fi-clouds',
          type: 'clouds',
          placement: 'behind-outlines',
          bounds: { x: 0, y: 18, width: 400, height: 210 },
          count: 4,
          color: '#FFE6C9',
          opacity: 0.32,
        },
        {
          id: 'fi-waterfall',
          type: 'water-flow',
          placement: 'front',
          bounds: { x: 114, y: 366, width: 66, height: 112 },
          direction: 'vertical',
          color: '#B5E9FF',
          foamColor: '#FFFDF9',
          density: 10,
        },
        {
          id: 'fi-windows',
          type: 'window-glow',
          placement: 'front',
          items: [
            { x: 284, y: 284, rx: 16, ry: 16, color: '#FFE08F', opacity: 0.42, delay: 0 },
            { x: 318, y: 292, rx: 14, ry: 14, color: '#FFE08F', opacity: 0.36, delay: 0.7 },
          ],
        },
        {
          id: 'fi-sparkles',
          type: 'fireflies',
          placement: 'front',
          bounds: { x: 96, y: 356, width: 100, height: 114 },
          count: 8,
          color: '#E6F9FF',
        },
      ],
    },
  },
  {
    baseId: 'living-magic-crystal-waterfall',
    collection: 'magical-worlds',
    categoryId: 'fantasy',
    ambientSound: 'water',
    accentTint: '#E6F3F6',
    isNew: true,
    isPopular: true,
    animationConfig: {
      ambientSound: 'water',
      layers: [
        {
          id: 'cw-cascade',
          type: 'water-flow',
          placement: 'front',
          bounds: { x: 146, y: 66, width: 102, height: 248 },
          direction: 'vertical',
          color: '#B3F3FF',
          foamColor: '#FFFFFF',
          density: 14,
        },
        {
          id: 'cw-lagoon',
          type: 'water-flow',
          placement: 'front',
          bounds: { x: 36, y: 332, width: 328, height: 112 },
          direction: 'horizontal',
          color: '#9BEBF2',
          foamColor: '#E8FEFF',
          density: 10,
        },
        {
          id: 'cw-stars',
          type: 'stars',
          placement: 'front',
          items: [
            { x: 96, y: 118, size: 6.2, color: '#E8FEFF', delay: 0 },
            { x: 316, y: 134, size: 5.8, color: '#F6E4FF', delay: 0.5 },
            { x: 196, y: 356, size: 5.4, color: '#FFFFFF', delay: 1.0 },
            { x: 256, y: 392, size: 4.8, color: '#D7FCFF', delay: 1.5 },
            { x: 64, y: 198, size: 5.0, color: '#F6E4FF', delay: 2.0 },
          ],
        },
        {
          id: 'cw-mist-motes',
          type: 'fireflies',
          placement: 'front',
          bounds: { x: 80, y: 260, width: 240, height: 150 },
          count: 10,
          color: '#D8FBFF',
        },
      ],
    },
  },
  {
    baseId: 'living-magic-fairy-garden',
    collection: 'magical-worlds',
    categoryId: 'fantasy',
    ambientSound: 'forest',
    accentTint: '#F8EFE8',
    isNew: true,
    animationConfig: {
      ambientSound: 'forest',
      layers: [
        {
          id: 'fg-lanterns',
          type: 'candles',
          placement: 'front',
          items: [
            { x: 154, y: 104, scale: 0.62, glowRadius: 24, color: '#FFE08A', delay: 0 },
            { x: 214, y: 118, scale: 0.62, glowRadius: 24, color: '#FFE08A', delay: 0.45 },
            { x: 262, y: 150, scale: 0.62, glowRadius: 24, color: '#FFE08A', delay: 0.9 },
            { x: 336, y: 152, scale: 0.66, glowRadius: 26, color: '#FFE08A', delay: 1.35 },
          ],
        },
        {
          id: 'fg-butterflies',
          type: 'butterflies',
          placement: 'front',
          items: [
            { x: 104, y: 146, scale: 0.85, wingColor: '#D6B6F2', accentColor: '#FFF5E4', pathType: 'figure8', duration: 9.2, delay: 0 },
            { x: 184, y: 198, scale: 0.78, wingColor: '#F7C2A8', accentColor: '#FFFDF9', pathType: 'arc', duration: 10.6, delay: 1.8 },
            { x: 280, y: 204, scale: 0.72, wingColor: '#B8D8F8', accentColor: '#FFFDF9', pathType: 'drift', duration: 8.8, delay: 0.9 },
          ],
        },
        {
          id: 'fg-fireflies',
          type: 'fireflies',
          placement: 'front',
          bounds: { x: 40, y: 140, width: 320, height: 290 },
          count: 14,
          color: '#FFF0A8',
        },
      ],
    },
  },

  // =========================================================================
  // 3. LIVING NATURE (5 artworks)
  // =========================================================================
  {
    baseId: 'living-nature-koi-garden',
    collection: 'living-nature',
    categoryId: 'nature',
    ambientSound: 'water',
    accentTint: '#E8F2EC',
    isNew: true,
    isPopular: true,
    inLivingShowcasePack: true,
    animationConfig: {
      ambientSound: 'water',
      layers: [
        {
          id: 'kg-ripples',
          type: 'water-flow',
          placement: 'behind-outlines',
          bounds: { x: 32, y: 334, width: 320, height: 130 },
          direction: 'horizontal',
          color: '#9ED8C9',
          foamColor: '#E8FAF4',
          density: 8,
        },
        {
          id: 'kg-koi-fish',
          type: 'swimming-fish',
          placement: 'front',
          bounds: { x: 36, y: 342, width: 300, height: 118 },
          items: [
            { x: 110, y: 382, scale: 0.92, bodyColor: '#EF7C47', accentColor: '#FFFDF9', direction: 'right', duration: 9.5, delay: 0 },
            { x: 260, y: 406, scale: 0.85, bodyColor: '#F5B849', accentColor: '#FFF8E2', direction: 'left', duration: 11.2, delay: 2.1 },
            { x: 174, y: 438, scale: 0.78, bodyColor: '#E8693E', accentColor: '#FFFDF9', direction: 'right', duration: 10.4, delay: 4.0 },
          ],
        },
        {
          id: 'kg-leaves',
          type: 'leaves',
          placement: 'front',
          bounds: { x: 16, y: 12, width: 368, height: 250 },
          count: 7,
          colors: ['#E68B46', '#D45E3F', '#A4BE7B'],
        },
        {
          id: 'kg-lantern',
          type: 'window-glow',
          placement: 'front',
          items: [{ x: 64, y: 314, rx: 18, ry: 18, color: '#FFE199', opacity: 0.34, delay: 0.4 }],
        },
      ],
    },
  },
  {
    baseId: 'living-nature-butterfly-garden',
    collection: 'living-nature',
    categoryId: 'nature',
    ambientSound: 'wind',
    accentTint: '#F4F3E8',
    isNew: true,
    isPopular: true,
    animationConfig: {
      ambientSound: 'wind',
      layers: [
        {
          id: 'bg-clouds',
          type: 'clouds',
          placement: 'behind-outlines',
          bounds: { x: 0, y: 10, width: 400, height: 138 },
          count: 4,
          color: '#FFFDF9',
          opacity: 0.36,
        },
        {
          id: 'bg-butterflies',
          type: 'butterflies',
          placement: 'front',
          items: [
            { x: 88, y: 152, scale: 1.05, wingColor: '#F08834', accentColor: '#FFF4D8', pathType: 'figure8', duration: 9.0, delay: 0 },
            { x: 306, y: 120, scale: 0.96, wingColor: '#F29438', accentColor: '#FFF4D8', pathType: 'arc', duration: 10.2, delay: 1.6 },
            { x: 202, y: 232, scale: 0.84, wingColor: '#F5C45E', accentColor: '#363B38', pathType: 'drift', duration: 8.6, delay: 0.8 },
            { x: 314, y: 332, scale: 1.08, wingColor: '#4BA4EB', accentColor: '#E3F4FF', pathType: 'arc', duration: 11.4, delay: 2.5 },
          ],
        },
        {
          id: 'bg-petals',
          type: 'petals',
          placement: 'front',
          bounds: { x: 16, y: 130, width: 368, height: 290 },
          count: 8,
          colors: ['#F7B3C8', '#FFE08A', '#D7B8F3'],
        },
      ],
    },
  },
  {
    baseId: 'living-nature-coral-reef',
    collection: 'living-nature',
    categoryId: 'nature',
    ambientSound: 'ocean',
    accentTint: '#E2F3F4',
    isNew: true,
    isPopular: true,
    inLivingShowcasePack: true,
    animationConfig: {
      ambientSound: 'ocean',
      layers: [
        {
          id: 'cr-currents',
          type: 'water-flow',
          placement: 'behind-outlines',
          bounds: { x: 12, y: 24, width: 376, height: 390 },
          direction: 'horizontal',
          color: '#8BE6EB',
          foamColor: '#DDFDFF',
          density: 8,
        },
        {
          id: 'cr-fish',
          type: 'swimming-fish',
          placement: 'front',
          bounds: { x: 24, y: 74, width: 352, height: 290 },
          items: [
            { x: 124, y: 208, scale: 1.04, bodyColor: '#F37A37', accentColor: '#FFFDF9', direction: 'right', duration: 9.2, delay: 0 },
            { x: 274, y: 146, scale: 0.96, bodyColor: '#F5E489', accentColor: '#2E3A48', direction: 'left', duration: 10.8, delay: 1.5 },
            { x: 222, y: 318, scale: 0.9, bodyColor: '#F37A37', accentColor: '#FFFDF9', direction: 'left', duration: 8.8, delay: 3.0 },
            { x: 96, y: 118, scale: 0.78, bodyColor: '#F5E489', accentColor: '#2E3A48', direction: 'right', duration: 11.4, delay: 0.8 },
          ],
        },
        {
          id: 'cr-bubbles',
          type: 'fireflies',
          placement: 'front',
          bounds: { x: 30, y: 40, width: 340, height: 380 },
          count: 14,
          color: '#D8FEFF',
        },
      ],
    },
    regionBindings: [
      {
        id: 'cr-kelp-sway',
        effect: 'leaf-sway',
        box: { minX: 296, minY: 16, maxX: 396, maxY: 220 },
        originX: 354,
        originY: 220,
        duration: 4.8,
        maxRegions: 6,
      },
    ],
  },
  {
    baseId: 'living-nature-mountain-lake',
    collection: 'living-nature',
    categoryId: 'nature',
    ambientSound: 'wind',
    accentTint: '#E8F2F2',
    isNew: true,
    animationConfig: {
      ambientSound: 'wind',
      layers: [
        {
          id: 'ml-clouds',
          type: 'clouds',
          placement: 'behind-outlines',
          bounds: { x: 0, y: 8, width: 400, height: 110 },
          count: 4,
          color: '#FFFBF2',
          opacity: 0.34,
        },
        {
          id: 'ml-lake-shimmer',
          type: 'water-flow',
          placement: 'front',
          bounds: { x: 6, y: 248, width: 388, height: 220 },
          direction: 'horizontal',
          color: '#A7E6E2',
          foamColor: '#F0FFFE',
          density: 10,
        },
        {
          id: 'ml-glints',
          type: 'stars',
          placement: 'front',
          items: [
            { x: 112, y: 310, size: 4.2, color: '#FFFDF6', delay: 0 },
            { x: 204, y: 368, size: 4.5, color: '#E8FFFC', delay: 0.9 },
            { x: 146, y: 424, size: 4.0, color: '#FFFDF6', delay: 1.7 },
          ],
        },
      ],
    },
  },
  {
    baseId: 'living-nature-ocean-sunset',
    collection: 'living-nature',
    categoryId: 'nature',
    ambientSound: 'ocean',
    accentTint: '#F9EAE2',
    isNew: true,
    isPopular: true,
    animationConfig: {
      ambientSound: 'ocean',
      layers: [
        {
          id: 'os-clouds',
          type: 'clouds',
          placement: 'behind-outlines',
          bounds: { x: 0, y: 14, width: 400, height: 162 },
          count: 4,
          color: '#FFD5B3',
          opacity: 0.32,
        },
        {
          id: 'os-sun-glow',
          type: 'window-glow',
          placement: 'front',
          items: [{ x: 196, y: 230, rx: 64, ry: 42, color: '#FFE5A8', opacity: 0.36, delay: 0 }],
        },
        {
          id: 'os-waves',
          type: 'ocean-waves',
          placement: 'front',
          bounds: { x: 0, y: 256, width: 400, height: 214 },
          waveColor: '#79B2BF',
          foamColor: '#FFF3E0',
          rows: 5,
        },
      ],
    },
  },

  // =========================================================================
  // 4. SEASONAL (5 artworks)
  // =========================================================================
  {
    baseId: 'living-season-christmas-village',
    collection: 'seasonal',
    categoryId: 'seasonal',
    ambientSound: 'wind',
    accentTint: '#E9EEF6',
    isNew: true,
    isPopular: true,
    inLivingShowcasePack: true,
    animationConfig: {
      ambientSound: 'wind',
      layers: [
        {
          id: 'cv-snow',
          type: 'snow',
          placement: 'front',
          bounds: { x: 0, y: 0, width: 400, height: 448 },
          density: 28,
          color: '#FFFDF9',
        },
        {
          id: 'cv-smoke',
          type: 'chimney-smoke',
          placement: 'behind-outlines',
          items: [
            { x: 40, y: 170, scale: 1.05, color: '#E8EFF8', driftX: 22, delay: 0 },
            { x: 326, y: 216, scale: 0.85, color: '#E8EFF8', driftX: 16, delay: 1.2 },
            { x: 368, y: 194, scale: 0.9, color: '#E8EFF8', driftX: 18, delay: 2.1 },
          ],
        },
        {
          id: 'cv-windows',
          type: 'window-glow',
          placement: 'front',
          items: [
            { x: 80, y: 356, rx: 22, ry: 22, color: '#FFD87D', opacity: 0.44, delay: 0 },
            { x: 112, y: 356, rx: 18, ry: 18, color: '#FFD87D', opacity: 0.38, delay: 0.5 },
            { x: 146, y: 374, rx: 16, ry: 16, color: '#FFE099', opacity: 0.36, delay: 1.0 },
            { x: 318, y: 364, rx: 20, ry: 20, color: '#FFD87D', opacity: 0.42, delay: 0.3 },
            { x: 356, y: 396, rx: 22, ry: 22, color: '#FFE099', opacity: 0.4, delay: 1.3 },
          ],
        },
        {
          id: 'cv-tree-star',
          type: 'stars',
          placement: 'front',
          items: [
            { x: 202, y: 256, size: 7.5, color: '#FFF2A6', delay: 0 },
            { x: 190, y: 322, size: 3.6, color: '#FFE28A', delay: 0.7 },
            { x: 216, y: 352, size: 3.6, color: '#FFD479', delay: 1.4 },
          ],
        },
      ],
    },
  },
  {
    baseId: 'living-season-autumn-park',
    collection: 'seasonal',
    categoryId: 'seasonal',
    ambientSound: 'wind',
    accentTint: '#F9ECE0',
    isNew: true,
    isPopular: true,
    animationConfig: {
      ambientSound: 'wind',
      layers: [
        {
          id: 'ap-leaves',
          type: 'leaves',
          placement: 'front',
          bounds: { x: 14, y: 12, width: 372, height: 420 },
          count: 14,
          colors: ['#E88A3C', '#C94D35', '#F2B949', '#D96B38'],
        },
        {
          id: 'ap-lamps',
          type: 'window-glow',
          placement: 'front',
          items: [
            { x: 78, y: 132, rx: 32, ry: 32, color: '#FFE194', opacity: 0.42, delay: 0 },
            { x: 158, y: 240, rx: 18, ry: 18, color: '#FFE194', opacity: 0.36, delay: 0.8 },
          ],
        },
      ],
    },
  },
  {
    baseId: 'living-season-sakura-street',
    collection: 'seasonal',
    categoryId: 'seasonal',
    ambientSound: 'wind',
    accentTint: '#FAEDF2',
    isNew: true,
    isPopular: true,
    inLivingShowcasePack: true,
    animationConfig: {
      ambientSound: 'wind',
      layers: [
        {
          id: 'ss-petals',
          type: 'petals',
          placement: 'front',
          bounds: { x: 8, y: 12, width: 384, height: 438 },
          count: 18,
          colors: ['#FFBBD2', '#FFD6E5', '#F99DBB', '#FFF0F5'],
        },
        {
          id: 'ss-shop-glow',
          type: 'window-glow',
          placement: 'front',
          items: [
            { x: 46, y: 286, rx: 32, ry: 44, color: '#FFE19B', opacity: 0.3, delay: 0 },
            { x: 356, y: 298, rx: 28, ry: 38, color: '#FFE19B', opacity: 0.28, delay: 0.9 },
          ],
        },
      ],
    },
  },
  {
    baseId: 'living-season-summer-beach',
    collection: 'seasonal',
    categoryId: 'seasonal',
    ambientSound: 'ocean',
    accentTint: '#FAF0E2',
    isNew: true,
    animationConfig: {
      ambientSound: 'ocean',
      layers: [
        {
          id: 'sb-clouds',
          type: 'clouds',
          placement: 'behind-outlines',
          bounds: { x: 0, y: 18, width: 400, height: 184 },
          count: 4,
          color: '#FFD7B5',
          opacity: 0.32,
        },
        {
          id: 'sb-waves',
          type: 'ocean-waves',
          placement: 'front',
          bounds: { x: 0, y: 286, width: 274, height: 188 },
          waveColor: '#72BFC2',
          foamColor: '#FFFDF6',
          rows: 4,
        },
        {
          id: 'sb-sun-halo',
          type: 'window-glow',
          placement: 'front',
          items: [{ x: 138, y: 238, rx: 52, ry: 36, color: '#FFE7A8', opacity: 0.34, delay: 0 }],
        },
      ],
    },
    regionBindings: [
      {
        id: 'sb-palm-sway',
        effect: 'leaf-sway',
        box: { minX: 244, minY: 10, maxX: 396, maxY: 168 },
        originX: 344,
        originY: 146,
        duration: 5.0,
        maxRegions: 10,
      },
    ],
  },
  {
    baseId: 'living-season-northern-lights',
    collection: 'seasonal',
    categoryId: 'seasonal',
    ambientSound: 'fireplace',
    accentTint: '#E5EEF5',
    isNew: true,
    isPopular: true,
    inLivingShowcasePack: true,
    animationConfig: {
      ambientSound: 'fireplace',
      layers: [
        {
          id: 'nl-aurora',
          type: 'aurora',
          placement: 'behind-outlines',
          bounds: { x: 14, y: 16, width: 372, height: 244 },
          colors: ['#5EF2B8', '#4AC8E8', '#A57CF6'],
          opacity: 0.44,
        },
        {
          id: 'nl-stars',
          type: 'stars',
          placement: 'front',
          items: [
            { x: 58, y: 42, size: 4.2, color: '#FFFDF0', delay: 0 },
            { x: 142, y: 34, size: 4.8, color: '#E2FFF4', delay: 0.5 },
            { x: 248, y: 48, size: 4.4, color: '#F2E8FF', delay: 1.1 },
            { x: 344, y: 36, size: 4.6, color: '#FFFDF0', delay: 1.6 },
            { x: 358, y: 122, size: 4.0, color: '#E2FFF4', delay: 2.0 },
          ],
        },
        {
          id: 'nl-smoke',
          type: 'chimney-smoke',
          placement: 'behind-outlines',
          items: [{ x: 282, y: 262, scale: 1.0, color: '#DCE8F5', driftX: 28, delay: 0 }],
        },
        {
          id: 'nl-snow',
          type: 'snow',
          placement: 'front',
          bounds: { x: 0, y: 20, width: 400, height: 430 },
          density: 16,
          color: '#F2FAFF',
        },
        {
          id: 'nl-cabin-windows',
          type: 'window-glow',
          placement: 'front',
          items: [
            { x: 196, y: 344, rx: 22, ry: 22, color: '#FFD87D', opacity: 0.44, delay: 0 },
            { x: 164, y: 404, rx: 20, ry: 22, color: '#FFD87D', opacity: 0.4, delay: 0.5 },
            { x: 224, y: 404, rx: 20, ry: 22, color: '#FFE099', opacity: 0.42, delay: 0.9 },
            { x: 280, y: 402, rx: 20, ry: 20, color: '#FFD87D', opacity: 0.4, delay: 1.3 },
            { x: 318, y: 400, rx: 18, ry: 18, color: '#FFE099', opacity: 0.38, delay: 1.7 },
          ],
        },
      ],
    },
  },
];

export const LIVING_SCENE_PRESET_MAP: Record<string, LivingScenePreset> = Object.fromEntries(
  LIVING_SCENE_PRESETS.map((p) => [p.baseId, p])
);

function hexLuminance(hex: string): number {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return 128;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

/**
 * Inspects a vectorized Living Art template's actual SVG region centroids & palette
 * luminance to bind organic region-level animations (e.g. sleeping cat breathing,
 * swaying ferns/palms) directly onto the real painted illustration shapes.
 */
export function attachLivingPresetToTemplate(
  template: SvgCanvasTemplate,
  preset: LivingScenePreset
): SvgCanvasTemplate {
  const hexByNum = new Map(template.palette.map((p) => [p.number, p.hex]));
  const regionAnimations = [...(preset.animationConfig.regionAnimations ?? [])];

  if (preset.regionBindings && preset.regionBindings.length > 0) {
    for (const rule of preset.regionBindings) {
      const matchedIds: string[] = [];
      for (const reg of template.regions) {
        if (
          reg.labelX >= rule.box.minX &&
          reg.labelX <= rule.box.maxX &&
          reg.labelY >= rule.box.minY &&
          reg.labelY <= rule.box.maxY
        ) {
          if (rule.minLum !== undefined || rule.maxLum !== undefined) {
            const hex = hexByNum.get(reg.colorNumber) ?? '#808080';
            const lum = hexLuminance(hex);
            if (rule.minLum !== undefined && lum < rule.minLum) continue;
            if (rule.maxLum !== undefined && lum > rule.maxLum) continue;
          }
          matchedIds.push(reg.id);
        }
      }
      if (matchedIds.length > 0) {
        const capped = rule.maxRegions ? matchedIds.slice(0, rule.maxRegions) : matchedIds;
        regionAnimations.push({
          id: rule.id,
          regionIds: capped,
          effect: rule.effect,
          originX: rule.originX,
          originY: rule.originY,
          duration: rule.duration,
          delay: rule.delay,
        });
      }
    }
  }

  return {
    ...template,
    livingAnimations: {
      ambientSound: preset.ambientSound,
      regionAnimations: regionAnimations.length > 0 ? regionAnimations : undefined,
      layers: preset.animationConfig.layers,
    },
  };
}
