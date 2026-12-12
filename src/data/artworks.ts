import {
  ArtPaintStyle,
  Artwork,
  ArtworkDifficulty,
  ArtworkProgress,
  ColoringMode,
  LivingAmbientSoundId,
  LivingCollectionId,
  RecommendedCollection,
} from '../types';
import classicCatalogMetaJson from './classicCatalogMeta.json';
import artCatalogMetaJson from './artCatalogMeta.json';
import livingCatalogMetaJson from './livingCatalogMeta.json';
import rewardCatalogMetaJson from './rewardCatalogMeta.json';
import { LIVING_SCENE_PRESETS } from './livingScenePresets';
import { registerPremiumCatalogSnapshot } from '../monetization/subscriptionConfig';

interface ClassicCatalogMetaEntry {
  categoryId: Artwork['categoryId'];
  difficulties: Record<
    ArtworkDifficulty,
    { regions: number; colors: number; estimatedMinutes: number }
  >;
}

interface ArtCatalogMetaEntry {
  artStyle: ArtPaintStyle;
  difficulties: Record<
    ArtworkDifficulty,
    { regions: number; colors: number; estimatedMinutes: number }
  >;
}

interface LivingCatalogMetaEntry {
  collection: LivingCollectionId;
  ambientSound: LivingAmbientSoundId;
  difficulties: Record<
    ArtworkDifficulty,
    { regions: number; colors: number; estimatedMinutes: number }
  >;
}

interface RewardCatalogMetaEntry {
  difficulties: Record<
    ArtworkDifficulty,
    { regions: number; colors: number; estimatedMinutes: number }
  >;
}

const CLASSIC_CATALOG_META = classicCatalogMetaJson as Record<string, ClassicCatalogMetaEntry>;
const ART_CATALOG_META = artCatalogMetaJson as Record<string, ArtCatalogMetaEntry>;
const LIVING_CATALOG_META = livingCatalogMetaJson as Record<string, LivingCatalogMetaEntry>;
const REWARD_CATALOG_META = rewardCatalogMetaJson as Record<string, RewardCatalogMetaEntry>;

export const DIFFICULTY_ORDER: ArtworkDifficulty[] = ['calm', 'medium', 'detailed'];

/**
 * Legacy artwork ID migration map so existing localStorage progress from earlier
 * versions transfers cleanly into the exact (mode, baseArtwork, difficulty) key.
 */
export const LEGACY_ARTWORK_ID_MAP: Record<string, string> = {
  'cozy-fireplace-easy': 'living:cozy-fireplace:calm',
  'cozy-fireplace': 'living:cozy-fireplace:medium',
  'cozy-fireplace-hard': 'living:cozy-fireplace:detailed',
  'cozy-fireplace-pixel': 'pixel:cozy-fireplace:medium',
};

/**
 * Builds deterministic playable artwork variants for every independent coloring mode
 * and its supported difficulty levels so progress is strictly isolated per
 * (mode, baseArtworkId, difficulty) combination.
 */
function buildCozyFireplaceModeVariants(): Artwork[] {
  const shared = {
    baseArtworkId: 'cozy-fireplace',
    titleKey: 'art.cozy-fireplace.title',
    subtitleKey: 'art.cozy-fireplace.subtitle',
    categoryId: 'seasonal' as const,
    accentTint: '#F6ECE4',
    isNew: true,
    isPopular: true,
    collectionIds: ['twilight-nooks'],
  };

  const svgDifficultySpecs: {
    difficulty: ArtworkDifficulty;
    templateId: string;
    estimatedMinutes: number;
  }[] = [
    { difficulty: 'calm', templateId: 'cozy-fireplace-easy', estimatedMinutes: 8 },
    { difficulty: 'medium', templateId: 'cozy-fireplace', estimatedMinutes: 14 },
    { difficulty: 'detailed', templateId: 'cozy-fireplace-hard', estimatedMinutes: 22 },
  ];

  const pixelDifficultySpecs: {
    difficulty: ArtworkDifficulty;
    templateId: string;
    gridSize: 32 | 64 | 128;
    estimatedMinutes: number;
  }[] = [
    { difficulty: 'calm', templateId: 'cozy-fireplace-pixel-32', gridSize: 32, estimatedMinutes: 6 },
    { difficulty: 'medium', templateId: 'cozy-fireplace-pixel', gridSize: 64, estimatedMinutes: 14 },
    {
      difficulty: 'detailed',
      templateId: 'cozy-fireplace-pixel-128',
      gridSize: 128,
      estimatedMinutes: 26,
    },
  ];

  const variants: Artwork[] = [];

  // 1. Living Art independent catalog (primary featured hero artwork)
  for (const spec of svgDifficultySpecs) {
    variants.push({
      ...shared,
      id: `living:cozy-fireplace:${spec.difficulty}`,
      mode: 'living',
      livingCollection: 'cozy-life',
      livingAmbientSound: 'fireplace',
      canvasType: 'svg',
      templateId: spec.templateId,
      difficulty: spec.difficulty,
      estimatedMinutes: spec.estimatedMinutes,
      isDailyFeatured: spec.difficulty === 'medium',
      isDailyChallenge: spec.difficulty === 'medium',
    });
  }

  // 2. Classic Color legacy compatibility entry (hidden from browsing catalogs so Classic
  //    remains strictly non-duplicated while preserving any existing saved user progress)
  for (const spec of svgDifficultySpecs) {
    variants.push({
      ...shared,
      id: `classic:cozy-fireplace:${spec.difficulty}`,
      mode: 'classic',
      canvasType: 'svg',
      templateId: spec.templateId,
      difficulty: spec.difficulty,
      estimatedMinutes: spec.estimatedMinutes,
      hiddenFromCatalog: true,
    });
  }

  // 3. Art Color legacy compatibility entry (hidden from browsing catalogs so Art Color
  //    remains strictly non-duplicated with exact style filters while preserving saved progress)
  for (const spec of svgDifficultySpecs) {
    variants.push({
      ...shared,
      id: `art:cozy-fireplace:${spec.difficulty}`,
      mode: 'art',
      canvasType: 'svg',
      templateId: spec.templateId,
      difficulty: spec.difficulty,
      estimatedMinutes: spec.estimatedMinutes,
      hiddenFromCatalog: true,
    });
  }

  // 4. Pixel Color legacy compatibility entry (hidden from browsing catalogs so Pixel Color
  //    remains strictly non-duplicated while preserving any existing saved user progress)
  for (const spec of pixelDifficultySpecs) {
    variants.push({
      ...shared,
      id: `pixel:cozy-fireplace:${spec.difficulty}`,
      categoryId: 'cozy-life',
      mode: 'pixel',
      canvasType: 'pixel',
      templateId: spec.templateId,
      gridSize: spec.gridSize,
      accentTint: '#F3EAE3',
      difficulty: spec.difficulty,
      estimatedMinutes: spec.estimatedMinutes,
      hiddenFromCatalog: true,
    });
  }

  return variants;
}

interface OriginalClassicCatalogEntry {
  baseId: string;
  categoryId: Artwork['categoryId'];
  accentTint: string;
  isNew?: boolean;
  isPopular?: boolean;
  inClassicStarterPack?: boolean;
}

/**
 * 30 original storybook-quality coloring-book illustrations exclusively for Classic Color mode:
 * - Cozy Life: 5 artworks
 * - Cute Animals: 5 artworks
 * - Landscapes: 4 artworks
 * - Flowers: 4 artworks
 * - Fantasy: 3 artworks
 * - Mandala: 3 artworks
 * - Romance: 3 artworks
 * - Seasonal: 3 artworks
 * Each entry generates Easy (calm), Medium (medium), and Detailed (detailed) variants
 * while appearing strictly once as a single catalog card in Classic Color.
 */
const ORIGINAL_CLASSIC_CATALOG: OriginalClassicCatalogEntry[] = [
  // Cozy Life (5)
  { baseId: 'classic-cozy-sunlit-bakery', categoryId: 'cozy-life', accentTint: '#FAF0E4', isNew: true, isPopular: true, inClassicStarterPack: true },
  { baseId: 'classic-cozy-teatime-veranda', categoryId: 'cozy-life', accentTint: '#F4F1E8', isNew: true, isPopular: true },
  { baseId: 'classic-cozy-attic-studio', categoryId: 'cozy-life', accentTint: '#F6EEE6', isNew: true },
  { baseId: 'classic-cozy-knitting-armchair', categoryId: 'cozy-life', accentTint: '#F5ECEA', isNew: true, isPopular: true },
  { baseId: 'classic-cozy-herb-kitchen', categoryId: 'cozy-life', accentTint: '#EEF3EA', isNew: true },

  // Cute Animals (5)
  { baseId: 'classic-animal-sleepy-fox', categoryId: 'cute-animals', accentTint: '#F9EFE6', isNew: true, isPopular: true, inClassicStarterPack: true },
  { baseId: 'classic-animal-hedgehog-berries', categoryId: 'cute-animals', accentTint: '#F6ECE9', isNew: true, isPopular: true },
  { baseId: 'classic-animal-otter-lilypad', categoryId: 'cute-animals', accentTint: '#E9F2F4', isNew: true },
  { baseId: 'classic-animal-owl-branch', categoryId: 'cute-animals', accentTint: '#EDEAF5', isNew: true, isPopular: true },
  { baseId: 'classic-animal-shiba-scarf', categoryId: 'cute-animals', accentTint: '#FAF1E4', isNew: true },

  // Landscapes (4)
  { baseId: 'classic-land-windmill-valley', categoryId: 'landscapes', accentTint: '#EFF4E9', isNew: true, isPopular: true, inClassicStarterPack: true },
  { baseId: 'classic-land-alpine-chalet', categoryId: 'landscapes', accentTint: '#EAF2F7', isNew: true },
  { baseId: 'classic-land-desert-oasis', categoryId: 'landscapes', accentTint: '#F9EEE2', isNew: true },
  { baseId: 'classic-land-coastal-cliffs', categoryId: 'landscapes', accentTint: '#EBF3F8', isNew: true, isPopular: true },

  // Flowers (4)
  { baseId: 'classic-flower-peony-vase', categoryId: 'flowers', accentTint: '#FAEEF1', isNew: true, isPopular: true, inClassicStarterPack: true },
  { baseId: 'classic-flower-wisteria-arch', categoryId: 'flowers', accentTint: '#F1ECF8', isNew: true, isPopular: true },
  { baseId: 'classic-flower-lotus-pond', categoryId: 'flowers', accentTint: '#EAF4F1', isNew: true },
  { baseId: 'classic-flower-rose-trellis', categoryId: 'flowers', accentTint: '#F9ECEF', isNew: true },

  // Fantasy (3)
  { baseId: 'classic-fantasy-cloud-castle', categoryId: 'fantasy', accentTint: '#EFEBF8', isNew: true, isPopular: true, inClassicStarterPack: true },
  { baseId: 'classic-fantasy-lantern-whale', categoryId: 'fantasy', accentTint: '#EAEAF6', isNew: true, isPopular: true },
  { baseId: 'classic-fantasy-treehouse-library', categoryId: 'fantasy', accentTint: '#F2EFE6', isNew: true },

  // Mandala (3)
  { baseId: 'classic-mandala-sun-lotus', categoryId: 'mandala', accentTint: '#FAF3E4', isNew: true, isPopular: true, inClassicStarterPack: true },
  { baseId: 'classic-mandala-moon-garden', categoryId: 'mandala', accentTint: '#EFEBF7', isNew: true },
  { baseId: 'classic-mandala-stained-bloom', categoryId: 'mandala', accentTint: '#F5ECF4', isNew: true, isPopular: true },

  // Romance (3)
  { baseId: 'classic-romance-venice-gondola', categoryId: 'romance', accentTint: '#F2ECF6', isNew: true, isPopular: true, inClassicStarterPack: true },
  { baseId: 'classic-romance-lantern-picnic', categoryId: 'romance', accentTint: '#F9EFE8', isNew: true },
  { baseId: 'classic-romance-garden-gazebo', categoryId: 'romance', accentTint: '#F7EDF0', isNew: true },

  // Seasonal (3)
  { baseId: 'classic-season-spring-greenhouse', categoryId: 'seasonal', accentTint: '#EEF5EC', isNew: true, isPopular: true, inClassicStarterPack: true },
  { baseId: 'classic-season-autumn-pumpkin-cart', categoryId: 'seasonal', accentTint: '#FAEDE2', isNew: true },
  { baseId: 'classic-season-winter-skating-pond', categoryId: 'seasonal', accentTint: '#E9F1F8', isNew: true, isPopular: true },
];

function buildOriginalClassicArtworks(): Artwork[] {
  const variants: Artwork[] = [];
  for (const entry of ORIGINAL_CLASSIC_CATALOG) {
    const meta = CLASSIC_CATALOG_META[entry.baseId];
    for (const difficulty of DIFFICULTY_ORDER) {
      const diffMeta = meta?.difficulties[difficulty];
      const id = `classic:${entry.baseId}:${difficulty}`;
      variants.push({
        id,
        baseArtworkId: entry.baseId,
        titleKey: `art.${entry.baseId}.title`,
        subtitleKey: `art.${entry.baseId}.subtitle`,
        categoryId: entry.categoryId,
        mode: 'classic',
        canvasType: 'svg',
        templateId: id,
        coverImage: `/classic-packs/thumbs/${entry.baseId}.png`,
        isLazyClassicPack: true,
        difficultyMeta: diffMeta
          ? { regions: diffMeta.regions, colors: diffMeta.colors }
          : undefined,
        accentTint: entry.accentTint,
        estimatedMinutes:
          diffMeta?.estimatedMinutes ??
          (difficulty === 'calm' ? 11 : difficulty === 'medium' ? 24 : 38),
        difficulty,
        isNew: entry.isNew,
        isPopular: entry.isPopular,
        collectionIds: entry.inClassicStarterPack ? ['classic-essentials'] : undefined,
      });
    }
  }
  return variants;
}

interface OriginalPixelCatalogEntry {
  baseId: string;
  categoryId: Artwork['categoryId'];
  accentTint: string;
  isNew?: boolean;
  isPopular?: boolean;
  inFeaturedPixelPack?: boolean;
}

/**
 * 20 original handcrafted pixel art illustrations exclusively for Pixel Color mode:
 * - Cute Animals: 4
 * - Cozy Life: 4
 * - Fantasy: 3
 * - Food & Drinks: 3
 * - Nature: 3
 * - Seasonal: 3
 * Each entry generates Easy (32x32), Medium (64x64), and Detailed (128x128) variants
 * while appearing strictly once as a single catalog card in Pixel Color.
 */
const ORIGINAL_PIXEL_CATALOG: OriginalPixelCatalogEntry[] = [
  // Cute Animals (4)
  { baseId: 'pixel-sleepy-cat', categoryId: 'cute-animals', accentTint: '#EFEAF7', isNew: true, isPopular: true, inFeaturedPixelPack: true },
  { baseId: 'pixel-red-panda', categoryId: 'cute-animals', accentTint: '#E9F1E4', isNew: true, isPopular: true, inFeaturedPixelPack: true },
  { baseId: 'pixel-cozy-corgi', categoryId: 'cute-animals', accentTint: '#FAF2DE', isNew: true },
  { baseId: 'pixel-teacup-bunny', categoryId: 'cute-animals', accentTint: '#FAF0F3', isNew: true, isPopular: true },

  // Cozy Life (4)
  { baseId: 'pixel-rainy-desk', categoryId: 'cozy-life', accentTint: '#E7ECF4', isNew: true, isPopular: true, inFeaturedPixelPack: true },
  { baseId: 'pixel-bookshelf-nook', categoryId: 'cozy-life', accentTint: '#F5ECE2', isNew: true },
  { baseId: 'pixel-bakery-porch', categoryId: 'cozy-life', accentTint: '#F2EBF8', isNew: true },
  { baseId: 'pixel-vinyl-corner', categoryId: 'cozy-life', accentTint: '#F7EFE2', isNew: true },

  // Fantasy (3)
  { baseId: 'pixel-crystal-dragon', categoryId: 'fantasy', accentTint: '#EBE7F7', isNew: true, isPopular: true, inFeaturedPixelPack: true },
  { baseId: 'pixel-mushroom-cottage', categoryId: 'fantasy', accentTint: '#F6E8E5', isNew: true, isPopular: true },
  { baseId: 'pixel-potion-shelf', categoryId: 'fantasy', accentTint: '#EFE8F5', isNew: true },

  // Food & Drinks (3)
  { baseId: 'pixel-strawberry-cake', categoryId: 'food-drinks', accentTint: '#FBEAE8', isNew: true, isPopular: true, inFeaturedPixelPack: true },
  { baseId: 'pixel-matcha-latte', categoryId: 'food-drinks', accentTint: '#E9F0E4', isNew: true },
  { baseId: 'pixel-ramen-bowl', categoryId: 'food-drinks', accentTint: '#F4EAE2', isNew: true },

  // Nature (3)
  { baseId: 'pixel-sakura-bridge', categoryId: 'nature', accentTint: '#F9EAF0', isNew: true, isPopular: true, inFeaturedPixelPack: true },
  { baseId: 'pixel-sunflower-field', categoryId: 'nature', accentTint: '#FAF3DC', isNew: true },
  { baseId: 'pixel-lighthouse-cove', categoryId: 'nature', accentTint: '#F2EAF6', isNew: true },

  // Seasonal (3)
  { baseId: 'pixel-autumn-lantern', categoryId: 'seasonal', accentTint: '#F9ECE0', isNew: true },
  { baseId: 'pixel-winter-cabin', categoryId: 'seasonal', accentTint: '#E6EEF6', isNew: true, isPopular: true, inFeaturedPixelPack: true },
  { baseId: 'pixel-spring-picnic', categoryId: 'seasonal', accentTint: '#EDF4E8', isNew: true },
];

function buildOriginalPixelArtworks(): Artwork[] {
  const specs: {
    difficulty: ArtworkDifficulty;
    suffix: '32' | '64' | '128';
    gridSize: 32 | 64 | 128;
    estimatedMinutes: number;
  }[] = [
    { difficulty: 'calm', suffix: '32', gridSize: 32, estimatedMinutes: 5 },
    { difficulty: 'medium', suffix: '64', gridSize: 64, estimatedMinutes: 12 },
    { difficulty: 'detailed', suffix: '128', gridSize: 128, estimatedMinutes: 24 },
  ];

  const variants: Artwork[] = [];
  for (const entry of ORIGINAL_PIXEL_CATALOG) {
    for (const spec of specs) {
      variants.push({
        id: `pixel:${entry.baseId}:${spec.difficulty}`,
        baseArtworkId: entry.baseId,
        titleKey: `art.${entry.baseId}.title`,
        subtitleKey: `art.${entry.baseId}.subtitle`,
        categoryId: entry.categoryId,
        mode: 'pixel',
        canvasType: 'pixel',
        templateId: `${entry.baseId}-${spec.suffix}`,
        gridSize: spec.gridSize,
        accentTint: entry.accentTint,
        estimatedMinutes: spec.estimatedMinutes,
        difficulty: spec.difficulty,
        isNew: entry.isNew,
        isPopular: entry.isPopular,
        collectionIds: entry.inFeaturedPixelPack ? ['pixel-friends'] : undefined,
      });
    }
  }
  return variants;
}

interface OriginalArtColorEntry {
  baseId: string;
  artStyle: ArtPaintStyle;
  categoryId: Artwork['categoryId'];
  accentTint: string;
  isNew?: boolean;
  isPopular?: boolean;
  inAtelierPack?: boolean;
}

/**
 * 20 original fine-art illustrations exclusively for Art Color mode:
 * - Watercolor: 5 artworks
 * - Soft Pastel: 5 artworks
 * - Colored Pencil: 5 artworks
 * - Oil Painting: 5 artworks
 * Each entry generates Easy (calm), Medium (medium), and Detailed (detailed) variants
 * while appearing strictly once as a single catalog card in Art Color.
 */
const ORIGINAL_ART_COLOR_CATALOG: OriginalArtColorEntry[] = [
  // Watercolor (5)
  { baseId: 'art-wc-cottage-garden', artStyle: 'watercolor', categoryId: 'flowers', accentTint: '#F4F1EA', isNew: true, isPopular: true, inAtelierPack: true },
  { baseId: 'art-wc-cherry-blossom', artStyle: 'watercolor', categoryId: 'landscapes', accentTint: '#F9EDF1', isNew: true, isPopular: true, inAtelierPack: true },
  { baseId: 'art-wc-wildflower-bouquet', artStyle: 'watercolor', categoryId: 'flowers', accentTint: '#F9F6EE', isNew: true },
  { baseId: 'art-wc-mediterranean-seaside', artStyle: 'watercolor', categoryId: 'landscapes', accentTint: '#EAF4F9', isNew: true, isPopular: true },
  { baseId: 'art-wc-birds-botanical', artStyle: 'watercolor', categoryId: 'nature', accentTint: '#F7F5F0', isNew: true },

  // Soft Pastel (5)
  { baseId: 'art-ps-lavender-sunset', artStyle: 'pastel', categoryId: 'landscapes', accentTint: '#F4ECF8', isNew: true, isPopular: true, inAtelierPack: true },
  { baseId: 'art-ps-sleeping-kitten', artStyle: 'pastel', categoryId: 'cute-animals', accentTint: '#F7EDE8', isNew: true, isPopular: true, inAtelierPack: true },
  { baseId: 'art-ps-dreamy-mountain', artStyle: 'pastel', categoryId: 'landscapes', accentTint: '#F2EEF8', isNew: true },
  { baseId: 'art-ps-moonlit-forest', artStyle: 'pastel', categoryId: 'nature', accentTint: '#E8EEF5', isNew: true, isPopular: true },
  { baseId: 'art-ps-cozy-bedroom', artStyle: 'pastel', categoryId: 'cozy-life', accentTint: '#F6EFE7', isNew: true },

  // Colored Pencil (5)
  { baseId: 'art-pn-butterfly-garden', artStyle: 'pencil', categoryId: 'nature', accentTint: '#FAF5E8', isNew: true, isPopular: true, inAtelierPack: true },
  { baseId: 'art-pn-tropical-bird', artStyle: 'pencil', categoryId: 'cute-animals', accentTint: '#EEF4EA', isNew: true, isPopular: true },
  { baseId: 'art-pn-vintage-bicycle', artStyle: 'pencil', categoryId: 'cozy-life', accentTint: '#F5F2EA', isNew: true, inAtelierPack: true },
  { baseId: 'art-pn-botanical-illustration', artStyle: 'pencil', categoryId: 'flowers', accentTint: '#FBF6EA', isNew: true },
  { baseId: 'art-pn-woodland-animals', artStyle: 'pencil', categoryId: 'cute-animals', accentTint: '#FAF4E7', isNew: true, isPopular: true },

  // Oil Painting (5)
  { baseId: 'art-ol-italian-village', artStyle: 'oil', categoryId: 'architecture', accentTint: '#EEF2F7', isNew: true, isPopular: true, inAtelierPack: true },
  { baseId: 'art-ol-sunflower-field', artStyle: 'oil', categoryId: 'landscapes', accentTint: '#FAF3DF', isNew: true, isPopular: true },
  { baseId: 'art-ol-paris-street', artStyle: 'oil', categoryId: 'romance', accentTint: '#F8EFE6', isNew: true, isPopular: true, inAtelierPack: true },
  { baseId: 'art-ol-autumn-landscape', artStyle: 'oil', categoryId: 'seasonal', accentTint: '#F9ECE2', isNew: true },
  { baseId: 'art-ol-countryside-cottage', artStyle: 'oil', categoryId: 'cozy-life', accentTint: '#F5EFE7', isNew: true },
];

function buildOriginalArtColorArtworks(): Artwork[] {
  const variants: Artwork[] = [];
  for (const entry of ORIGINAL_ART_COLOR_CATALOG) {
    const meta = ART_CATALOG_META[entry.baseId];
    for (const difficulty of DIFFICULTY_ORDER) {
      const diffMeta = meta?.difficulties[difficulty];
      const id = `art:${entry.baseId}:${difficulty}`;
      variants.push({
        id,
        baseArtworkId: entry.baseId,
        titleKey: `art.${entry.baseId}.title`,
        subtitleKey: `art.${entry.baseId}.subtitle`,
        categoryId: entry.categoryId,
        mode: 'art',
        artStyle: entry.artStyle,
        canvasType: 'svg',
        templateId: id,
        coverImage: `/art-packs/thumbs/${entry.baseId}.png`,
        isLazyArtPack: true,
        difficultyMeta: diffMeta
          ? { regions: diffMeta.regions, colors: diffMeta.colors }
          : undefined,
        accentTint: entry.accentTint,
        estimatedMinutes:
          diffMeta?.estimatedMinutes ??
          (difficulty === 'calm' ? 11 : difficulty === 'medium' ? 22 : 38),
        difficulty,
        isNew: entry.isNew,
        isPopular: entry.isPopular,
        collectionIds: entry.inAtelierPack ? ['art-atelier'] : undefined,
      });
    }
  }
  return variants;
}

/**
 * 20 original storybook-quality animated illustrations exclusively for Living Art mode:
 * - Cozy Life: 5 artworks
 * - Magical Worlds: 5 artworks
 * - Living Nature: 5 artworks
 * - Seasonal: 5 artworks
 * Each entry generates Easy (calm), Medium (medium), and Detailed (detailed) variants
 * while appearing strictly once as a single catalog card in Living Art.
 */
function buildOriginalLivingArtworks(): Artwork[] {
  const variants: Artwork[] = [];
  for (const preset of LIVING_SCENE_PRESETS) {
    const meta = LIVING_CATALOG_META[preset.baseId];
    for (const difficulty of DIFFICULTY_ORDER) {
      const diffMeta = meta?.difficulties[difficulty];
      const id = `living:${preset.baseId}:${difficulty}`;
      variants.push({
        id,
        baseArtworkId: preset.baseId,
        titleKey: `art.${preset.baseId}.title`,
        subtitleKey: `art.${preset.baseId}.subtitle`,
        categoryId: preset.categoryId,
        mode: 'living',
        livingCollection: preset.collection,
        livingAmbientSound: preset.ambientSound,
        canvasType: 'svg',
        templateId: id,
        coverImage: `/living-packs/thumbs/${preset.baseId}.png`,
        isLazyLivingPack: true,
        difficultyMeta: diffMeta
          ? { regions: diffMeta.regions, colors: diffMeta.colors }
          : undefined,
        accentTint: preset.accentTint,
        estimatedMinutes:
          diffMeta?.estimatedMinutes ??
          (difficulty === 'calm' ? 12 : difficulty === 'medium' ? 22 : 34),
        difficulty,
        isNew: preset.isNew,
        isPopular: preset.isPopular,
        collectionIds: preset.inLivingShowcasePack ? ['living-showcase'] : undefined,
      });
    }
  }
  return variants;
}

interface ExclusiveRewardEntry {
  baseId: string;
  categoryId: Artwork['categoryId'];
  artStyle: ArtPaintStyle;
  accentTint: string;
}

const EXCLUSIVE_REWARD_CATALOG: ExclusiveRewardEntry[] = [
  {
    baseId: 'reward-starlit-conservatory',
    categoryId: 'flowers',
    artStyle: 'watercolor',
    accentTint: '#E9EEF6',
  },
  {
    baseId: 'reward-aurora-teahouse',
    categoryId: 'landscapes',
    artStyle: 'pastel',
    accentTint: '#F2EBF6',
  },
  {
    baseId: 'reward-moonflower-courtyard',
    categoryId: 'fantasy',
    artStyle: 'oil',
    accentTint: '#E9ECF5',
  },
];

function buildExclusiveRewardArtworks(): Artwork[] {
  const variants: Artwork[] = [];
  for (const entry of EXCLUSIVE_REWARD_CATALOG) {
    const meta = REWARD_CATALOG_META[entry.baseId];
    for (const difficulty of DIFFICULTY_ORDER) {
      const diffMeta = meta?.difficulties[difficulty];
      const id = `art:${entry.baseId}:${difficulty}`;
      variants.push({
        id,
        baseArtworkId: entry.baseId,
        titleKey: `art.${entry.baseId}.title`,
        subtitleKey: `art.${entry.baseId}.subtitle`,
        categoryId: entry.categoryId,
        mode: 'art',
        artStyle: entry.artStyle,
        canvasType: 'svg',
        templateId: id,
        coverImage: `/art-packs/thumbs/${entry.baseId}.png`,
        isLazyArtPack: true,
        isExclusiveReward: true,
        difficultyMeta: diffMeta
          ? { regions: diffMeta.regions, colors: diffMeta.colors }
          : undefined,
        accentTint: entry.accentTint,
        estimatedMinutes:
          diffMeta?.estimatedMinutes ??
          (difficulty === 'calm' ? 12 : difficulty === 'medium' ? 22 : 36),
        difficulty,
      });
    }
  }
  return variants;
}

/**
 * Full playable registry of all (mode, artwork, difficulty) combinations.
 * Used by persistent storage, Continue Coloring, Collection, and gameplay studio.
 * For browsing catalogs (Discover, Categories, Mode screens), always use
 * `getCatalogForMode` or `getPrimaryCatalog` so each artwork appears only once.
 */
export const ARTWORKS: Artwork[] = [
  ...buildCozyFireplaceModeVariants(),
  ...buildOriginalClassicArtworks(),
  ...buildOriginalLivingArtworks(),
  ...buildOriginalPixelArtworks(),
  ...buildOriginalArtColorArtworks(),
  ...buildExclusiveRewardArtworks(),
];

export function getExclusiveRewardArtworkByBaseId(baseId: string): Artwork | undefined {
  return (
    ARTWORKS.find(
      (item) => item.isExclusiveReward && getBaseArtworkId(item) === baseId && item.difficulty === 'medium'
    ) ?? ARTWORKS.find((item) => item.isExclusiveReward && getBaseArtworkId(item) === baseId)
  );
}

export const RECOMMENDED_COLLECTIONS: RecommendedCollection[] = [
  {
    id: 'classic-essentials',
    titleKey: 'pack.classicStarter.title',
    subtitleKey: 'pack.classicStarter.subtitle',
    artworkIds: [
      'classic:classic-cozy-sunlit-bakery:medium',
      'classic:classic-animal-sleepy-fox:medium',
      'classic:classic-land-windmill-valley:medium',
      'classic:classic-flower-peony-vase:medium',
      'classic:classic-fantasy-cloud-castle:medium',
      'classic:classic-mandala-sun-lotus:medium',
      'classic:classic-romance-venice-gondola:medium',
      'classic:classic-season-spring-greenhouse:medium',
    ],
    tintBg: '#F6EFE6',
    accentColor: '#7A9A77',
    categoryFallback: 'cozy-life',
  },
  {
    id: 'living-showcase',
    titleKey: 'pack.livingShowcase.title',
    subtitleKey: 'pack.livingShowcase.subtitle',
    artworkIds: [
      'living:living-cozy-rainy-window:medium',
      'living:living-cozy-fireplace-snow:medium',
      'living:living-magic-enchanted-forest:medium',
      'living:living-magic-floating-island:medium',
      'living:living-nature-koi-garden:medium',
      'living:living-nature-coral-reef:medium',
      'living:living-season-christmas-village:medium',
      'living:living-season-northern-lights:medium',
    ],
    tintBg: '#EAE6F6',
    accentColor: '#7C56A8',
    categoryFallback: 'cozy-life',
  },
  {
    id: 'twilight-nooks',
    titleKey: 'pack.twilight.title',
    subtitleKey: 'pack.twilight.subtitle',
    artworkIds: ['living:cozy-fireplace:medium'],
    tintBg: '#F6ECE4',
    accentColor: '#8C65B5',
    categoryFallback: 'seasonal',
  },
  {
    id: 'art-atelier',
    titleKey: 'pack.artAtelier.title',
    subtitleKey: 'pack.artAtelier.subtitle',
    artworkIds: [
      'art:art-wc-cottage-garden:medium',
      'art:art-wc-cherry-blossom:medium',
      'art:art-ps-lavender-sunset:medium',
      'art:art-ps-sleeping-kitten:medium',
      'art:art-pn-butterfly-garden:medium',
      'art:art-pn-vintage-bicycle:medium',
      'art:art-ol-italian-village:medium',
      'art:art-ol-paris-street:medium',
    ],
    tintBg: '#EFEAF7',
    accentColor: '#8C65B5',
    categoryFallback: 'flowers',
  },
  {
    id: 'pixel-friends',
    titleKey: 'pack.pixel.title',
    subtitleKey: 'pack.pixel.subtitle',
    artworkIds: [
      'pixel:pixel-sleepy-cat:medium',
      'pixel:pixel-red-panda:medium',
      'pixel:pixel-rainy-desk:medium',
      'pixel:pixel-crystal-dragon:medium',
      'pixel:pixel-strawberry-cake:medium',
      'pixel:pixel-sakura-bridge:medium',
      'pixel:pixel-winter-cabin:medium',
      'pixel:pixel-teacup-bunny:medium',
    ],
    tintBg: '#FBE9E2',
    accentColor: '#CC7F68',
    categoryFallback: 'cute-animals',
  },
];

export function getBaseArtworkId(artwork: Artwork): string {
  return artwork.baseArtworkId ?? artwork.id;
}

export function normalizeArtworkId(id: string): string {
  return LEGACY_ARTWORK_ID_MAP[id] ?? id;
}

export function getArtworkById(id: string): Artwork | undefined {
  const normalized = normalizeArtworkId(id);
  return ARTWORKS.find((item) => item.id === normalized);
}

/**
 * Returns ONE canonical catalog entry per unique base artwork within a single coloring mode.
 * Guarantees each artwork is displayed only once inside its mode catalog.
 */
export function getCatalogForMode(mode: ColoringMode): Artwork[] {
  const grouped = new Map<string, Artwork[]>();
  for (const item of ARTWORKS) {
    if (item.mode !== mode || item.isExclusiveReward || item.hiddenFromCatalog) continue;
    const baseId = getBaseArtworkId(item);
    const list = grouped.get(baseId);
    if (list) list.push(item);
    else grouped.set(baseId, [item]);
  }

  const catalog: Artwork[] = [];
  for (const variants of grouped.values()) {
    const representative =
      variants.find((v) => v.difficulty === 'medium') ??
      variants.find((v) => v.difficulty === 'calm') ??
      variants[0];
    catalog.push(representative);
  }
  return catalog;
}

/**
 * Returns ONE canonical catalog entry per unique base artwork across the overall
 * Discover / All Categories overview (preferring featured/primary mode) so the same
 * illustration is never duplicated across cards in a single shelf.
 */
export function getPrimaryCatalog(): Artwork[] {
  const modePriority: Record<ColoringMode, number> = {
    living: 0,
    classic: 1,
    art: 2,
    pixel: 3,
  };

  const grouped = new Map<string, Artwork[]>();
  for (const item of ARTWORKS) {
    if (item.isExclusiveReward || item.hiddenFromCatalog) continue;
    const baseId = getBaseArtworkId(item);
    const list = grouped.get(baseId);
    if (list) list.push(item);
    else grouped.set(baseId, [item]);
  }

  const catalog: Artwork[] = [];
  for (const variants of grouped.values()) {
    const sorted = [...variants].sort((a, b) => {
      const featDiff = (b.isDailyFeatured ? 1 : 0) - (a.isDailyFeatured ? 1 : 0);
      if (featDiff !== 0) return featDiff;
      const modeDiff = modePriority[a.mode] - modePriority[b.mode];
      if (modeDiff !== 0) return modeDiff;
      const medDiff = (b.difficulty === 'medium' ? 1 : 0) - (a.difficulty === 'medium' ? 1 : 0);
      return medDiff;
    });
    catalog.push(sorted[0]);
  }
  return catalog;
}

/**
 * Returns ONLY the supported difficulty levels (Easy / Medium / Detailed) for the given
 * artwork strictly within a single preserved coloring mode. Never mixes other modes.
 */
export function getDifficultyVariantsForArtwork(
  artwork: Artwork,
  modeOverride?: ColoringMode
): Artwork[] {
  const targetMode = modeOverride ?? artwork.mode;
  const baseId = getBaseArtworkId(artwork);

  const matches = ARTWORKS.filter(
    (item) => getBaseArtworkId(item) === baseId && item.mode === targetMode
  );

  if (matches.length === 0) {
    return [artwork];
  }

  return [...matches].sort(
    (a, b) => DIFFICULTY_ORDER.indexOf(a.difficulty) - DIFFICULTY_ORDER.indexOf(b.difficulty)
  );
}

export function resolveArtworkVariant(
  baseArtworkId: string,
  mode: ColoringMode,
  difficulty: ArtworkDifficulty
): Artwork | undefined {
  return ARTWORKS.find(
    (item) =>
      getBaseArtworkId(item) === baseArtworkId &&
      item.mode === mode &&
      item.difficulty === difficulty
  );
}

/**
 * Aggregates progress/favorite state across difficulties within the SAME mode so a
 * single catalog card accurately reflects activity in that mode without leaking
 * progress across different coloring modes.
 */
export function getModeCatalogProgress(
  catalogArtwork: Artwork,
  progressByArtwork: Record<string, ArtworkProgress>
): ArtworkProgress | undefined {
  const variants = getDifficultyVariantsForArtwork(catalogArtwork, catalogArtwork.mode);
  const direct = progressByArtwork[catalogArtwork.id];

  let mostRecentActive: ArtworkProgress | undefined;
  let anyFavorite = Boolean(direct?.favorite);

  for (const v of variants) {
    const p = progressByArtwork[v.id];
    if (!p) continue;
    if (p.favorite) anyFavorite = true;
    if (p.percent > 0) {
      if (!mostRecentActive || p.lastUpdated > mostRecentActive.lastUpdated) {
        mostRecentActive = p;
      }
    }
  }

  if (mostRecentActive) {
    return {
      ...mostRecentActive,
      favorite: anyFavorite,
    };
  }
  if (direct) {
    return {
      ...direct,
      favorite: anyFavorite,
    };
  }
  if (anyFavorite) {
    return {
      artworkId: catalogArtwork.id,
      filled: {},
      totalRegions: 1,
      percent: 0,
      completed: false,
      savedToCollection: false,
      favorite: true,
      lastUpdated: 0,
    };
  }
  return undefined;
}

/**
 * Dynamically registers or updates a custom artwork generated by Artwork Factory
 * so Discover, Categories, Collection, Studio, and Timelapse Replay all support it seamlessly.
 */
export function registerCustomArtwork(artwork: Artwork): void {
  const normalized: Artwork = {
    ...artwork,
    baseArtworkId: artwork.baseArtworkId ?? artwork.id,
  };
  const existingIdx = ARTWORKS.findIndex((item) => item.id === normalized.id);
  if (existingIdx !== -1) {
    ARTWORKS[existingIdx] = normalized;
  } else {
    ARTWORKS.unshift(normalized);
  }
}

export function unregisterCustomArtwork(artworkId: string): void {
  const idx = ARTWORKS.findIndex((item) => item.id === artworkId);
  if (idx !== -1) {
    ARTWORKS.splice(idx, 1);
  }
}

// Initialize configurable ~85% Free / 15% Colorlune Plus catalog assignment
registerPremiumCatalogSnapshot(getPrimaryCatalog());
