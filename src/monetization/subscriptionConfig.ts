import {
  AmbientSoundId,
  ArtisticPaperTexture,
  Artwork,
  ColoringMode,
  SubscriptionBillingPeriod,
  SubscriptionProductId,
} from '../types';

export interface SubscriptionPlanDefinition {
  productId: SubscriptionProductId;
  period: SubscriptionBillingPeriod;
  targetPriceUsd: number;
  fallbackDisplayPrice: string;
  fallbackMonthlyEquivalent?: string;
  savingsPercent?: number;
  isRecommended?: boolean;
}

// First App Store release: keep the subscription configuration for a later version.
export const COLORLUNE_PLUS_ENABLED = false;

export const COLORLUNE_PLUS_BRAND_NAME = 'Colorlune Plus';

export const COLORLUNE_PLUS_PRODUCTS: SubscriptionPlanDefinition[] = [
  {
    productId: 'com.colorlune.plus.yearly',
    period: 'yearly',
    targetPriceUsd: 24.99,
    fallbackDisplayPrice: '$24.99',
    fallbackMonthlyEquivalent: '$2.08',
    savingsPercent: 58,
    isRecommended: true,
  },
  {
    productId: 'com.colorlune.plus.monthly',
    period: 'monthly',
    targetPriceUsd: 4.99,
    fallbackDisplayPrice: '$4.99',
  },
];

export const DAILY_FREE_HINTS_COUNT = 5;
export const REWARDED_AD_HINTS_BONUS = 3;

export interface MonetizationCatalogConfig {
  /** Target fraction of initial catalog artworks marked as Colorlune Plus (default: 0.15 => ~85% free / 15% premium) */
  targetPremiumRatio: number;
  /** Relaxation sounds included for free */
  freeRelaxationSounds: AmbientSoundId[];
  /** Relaxation sounds exclusive to Colorlune Plus */
  premiumRelaxationSounds: AmbientSoundId[];
  /** Artistic paper textures included for free */
  freeArtisticTextures: ArtisticPaperTexture[];
  /** Artistic paper textures exclusive to Colorlune Plus */
  premiumArtisticTextures: ArtisticPaperTexture[];
}

export const MONETIZATION_CATALOG_CONFIG: MonetizationCatalogConfig = {
  targetPremiumRatio: COLORLUNE_PLUS_ENABLED ? 0.15 : 0,
  freeRelaxationSounds: ['rain', 'fireplace', 'forest', 'ocean', 'wind'],
  premiumRelaxationSounds: ['birds', 'cafe', 'piano'],
  freeArtisticTextures: ['smooth'],
  premiumArtisticTextures: ['cold-press', 'linen', 'velvet'],
};

const ALWAYS_FREE_BASE_IDS = new Set<string>([
  'cozy-fireplace',
  // Keep iconic starter artworks in each mode always free
  'classic-cozy-sunlit-bakery',
  'classic-animal-sleepy-fox',
  'pixel-sleepy-cat',
  'art-wc-cottage-garden',
  'living-cozy-rainy-window',
]);

/**
 * Deterministic, configurable free/premium catalog allocator.
 *
 * Guarantees:
 * - Free users always have rich access to ALL four coloring modes (Classic, Pixel, Art, Living).
 * - Daily featured artworks, exclusive reward artworks, My World objects, and custom Factory artworks stay free.
 * - Changing `config.targetPremiumRatio` dynamically adjusts the free/premium split without rewriting artwork files.
 */
export function computePremiumBaseArtworkIds(
  catalogArtworks: Artwork[],
  config: Pick<MonetizationCatalogConfig, 'targetPremiumRatio'> = MONETIZATION_CATALOG_CONFIG
): Set<string> {
  const ratio = Math.max(0, Math.min(0.9, config.targetPremiumRatio));
  const premiumSet = new Set<string>();
  if (ratio <= 0) return premiumSet;

  // Group unique base artworks per mode so each mode preserves a balanced split
  const byMode = new Map<ColoringMode, string[]>();
  const seenBaseGlobal = new Set<string>();

  for (const art of catalogArtworks) {
    if (
      art.hiddenFromCatalog ||
      art.isExclusiveReward ||
      art.isWorldObject ||
      art.id.startsWith('custom-') ||
      art.id.startsWith('factory-')
    ) {
      continue;
    }
    const baseId = art.baseArtworkId ?? art.id;
    if (seenBaseGlobal.has(baseId)) continue;
    seenBaseGlobal.add(baseId);

    const list = byMode.get(art.mode) ?? [];
    list.push(baseId);
    byMode.set(art.mode, list);
  }

  for (const [, baseIds] of byMode.entries()) {
    const eligible = baseIds.filter((id) => !ALWAYS_FREE_BASE_IDS.has(id));
    if (eligible.length === 0) continue;

    // Target premium count for this mode based on total base artworks in this mode
    const targetCount = Math.min(eligible.length, Math.round(baseIds.length * ratio));
    if (targetCount <= 0) continue;

    // Below the former 30% tier, remove locks without creating locks on previously free art.
    const formerCount = Math.min(eligible.length, Math.round(baseIds.length * 0.3));
    const candidates = targetCount < formerCount
      ? Array.from({ length: formerCount }, (_, i) =>
          eligible[Math.min(eligible.length - 1, Math.floor((i + 0.65) * eligible.length / formerCount))])
      : eligible;
    const step = candidates.length / targetCount;
    for (let i = 0; i < targetCount; i++) {
      const idx = Math.min(candidates.length - 1, Math.floor((i + 0.65) * step));
      premiumSet.add(candidates[idx]);
    }
  }

  return premiumSet;
}

let cachedPremiumIds: Set<string> | null = null;
let cachedRatio = MONETIZATION_CATALOG_CONFIG.targetPremiumRatio;

/**
 * Checks whether an artwork requires Colorlune Plus.
 * Uses a lazily initialized deterministic catalog assignment.
 */
export function isArtworkPremium(
  artwork: Artwork,
  allCatalogArtworks?: Artwork[],
  config: Pick<MonetizationCatalogConfig, 'targetPremiumRatio'> = MONETIZATION_CATALOG_CONFIG
): boolean {
  if (
    artwork.isExclusiveReward ||
    artwork.isWorldObject ||
    artwork.isDailyFeatured ||
    artwork.isDailyChallenge ||
    artwork.id.startsWith('custom-') ||
    artwork.id.startsWith('factory-')
  ) {
    return false;
  }

  const baseId = artwork.baseArtworkId ?? artwork.id;
  if (ALWAYS_FREE_BASE_IDS.has(baseId)) {
    return false;
  }

  if (allCatalogArtworks) {
    const set = computePremiumBaseArtworkIds(allCatalogArtworks, config);
    return set.has(baseId);
  }

  if (cachedPremiumIds && cachedRatio === config.targetPremiumRatio) {
    return cachedPremiumIds.has(baseId);
  }

  return false;
}

export function registerPremiumCatalogSnapshot(
  primaryCatalog: Artwork[],
  config: Pick<MonetizationCatalogConfig, 'targetPremiumRatio'> = MONETIZATION_CATALOG_CONFIG
): Set<string> {
  cachedRatio = config.targetPremiumRatio;
  cachedPremiumIds = computePremiumBaseArtworkIds(primaryCatalog, config);
  return cachedPremiumIds;
}

export function getCatalogFreePremiumStats(
  primaryCatalog: Artwork[],
  config: Pick<MonetizationCatalogConfig, 'targetPremiumRatio'> = MONETIZATION_CATALOG_CONFIG
): {
  total: number;
  freeCount: number;
  premiumCount: number;
  freePercent: number;
  premiumPercent: number;
} {
  const premiumSet = computePremiumBaseArtworkIds(primaryCatalog, config);
  let total = 0;
  let premiumCount = 0;
  const seen = new Set<string>();

  for (const art of primaryCatalog) {
    if (art.hiddenFromCatalog || art.isExclusiveReward || art.isWorldObject) continue;
    const baseId = art.baseArtworkId ?? art.id;
    if (seen.has(baseId)) continue;
    seen.add(baseId);
    total++;
    if (premiumSet.has(baseId)) premiumCount++;
  }

  const freeCount = total - premiumCount;
  const premiumPercent = total > 0 ? Math.round((premiumCount / total) * 100) : 0;
  const freePercent = total > 0 ? 100 - premiumPercent : 100;

  return {
    total,
    freeCount,
    premiumCount,
    freePercent,
    premiumPercent,
  };
}

export function isRelaxationSoundPremium(
  soundId: AmbientSoundId,
  config: MonetizationCatalogConfig = MONETIZATION_CATALOG_CONFIG
): boolean {
  return COLORLUNE_PLUS_ENABLED && config.premiumRelaxationSounds.includes(soundId);
}

export function isArtisticTexturePremium(
  texture: ArtisticPaperTexture,
  config: MonetizationCatalogConfig = MONETIZATION_CATALOG_CONFIG
): boolean {
  return COLORLUNE_PLUS_ENABLED && config.premiumArtisticTextures.includes(texture);
}
