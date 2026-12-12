export type TabId = 'discover' | 'categories' | 'world' | 'collection';

export type ColoringMode = 'classic' | 'pixel' | 'art' | 'living';

export type CategoryId =
  | 'cozy-life'
  | 'cute-animals'
  | 'nature'
  | 'food-drinks'
  | 'landscapes'
  | 'anime'
  | 'mandala'
  | 'fantasy'
  | 'romance'
  | 'seasonal'
  | 'minimal'
  | 'flowers'
  | 'architecture';

export type LanguageCode =
  | 'en'
  | 'tr'
  | 'de'
  | 'fr'
  | 'es'
  | 'pt-BR'
  | 'it'
  | 'ru'
  | 'ar'
  | 'ja'
  | 'ko'
  | 'zh-CN'
  | 'hi'
  | 'id'
  | 'pl'
  | 'nl';

export type LanguagePreference = 'auto' | LanguageCode;

export type PixelGridSize = 16 | 32 | 64 | 128;

export type ArtPaintStyle = 'watercolor' | 'pastel' | 'pencil' | 'oil';

export type AnimationSpeed = 'calm' | 'normal' | 'brisk';

export type AmbientSoundId =
  | 'rain'
  | 'fireplace'
  | 'forest'
  | 'ocean'
  | 'birds'
  | 'wind'
  | 'cafe'
  | 'piano';

export type HapticStrength = 'off' | 'gentle' | 'medium' | 'strong';

export type RelaxationTimerOption = 0 | 15 | 30 | 60;

export interface RelaxationAudioPreferences {
  ambientEnabled: boolean;
  activeSounds: AmbientSoundId[];
  soundVolumes: Record<AmbientSoundId, number>;
  masterVolume: number;
  coloringSfxEnabled: boolean;
  completionSoundEnabled: boolean;
  hapticStrength: HapticStrength;
  timerMinutes: RelaxationTimerOption;
}

export interface StudioSettings {
  soundEnabled: boolean;
  completionSoundEnabled?: boolean;
  hapticsEnabled: boolean;
  hapticStrength?: HapticStrength;
  animationsEnabled: boolean;
  animationSpeed: AnimationSpeed;
  defaultArtStyle: ArtPaintStyle;
}

export interface PaletteColor {
  number: number;
  hex: string;
  name: string;
}

export interface SvgRegion {
  id: string;
  colorNumber: number;
  path: string;
  labelX: number;
  labelY: number;
  labelSize?: number;
}

export interface AmbientParticle {
  id: string;
  type: 'star' | 'firefly' | 'steam' | 'petal' | 'glow';
  x: number;
  y: number;
  size: number;
  color: string;
  delay: number;
}

export type LivingCollectionId =
  | 'cozy-life'
  | 'magical-worlds'
  | 'living-nature'
  | 'seasonal';

export type LivingAmbientSoundId =
  | 'rain'
  | 'fireplace'
  | 'forest'
  | 'ocean'
  | 'water'
  | 'wind'
  | 'cafe';

export type LivingRegionEffect =
  | 'breathing'
  | 'leaf-sway'
  | 'candle-glow'
  | 'water-shimmer'
  | 'window-pulse';

export interface LivingRegionAnimation {
  id: string;
  regionIds: string[];
  effect: LivingRegionEffect;
  originX: number;
  originY: number;
  duration?: number;
  delay?: number;
}

export type LivingLayerPlacement = 'behind-outlines' | 'front';

export type LivingOverlayLayer =
  | {
      id: string;
      type: 'rain';
      placement?: LivingLayerPlacement;
      clipRegionId?: string;
      bounds: { x: number; y: number; width: number; height: number };
      density?: number;
      color?: string;
      slant?: number;
    }
  | {
      id: string;
      type: 'snow';
      placement?: LivingLayerPlacement;
      clipRegionId?: string;
      bounds: { x: number; y: number; width: number; height: number };
      density?: number;
      color?: string;
    }
  | {
      id: string;
      type: 'clouds';
      placement?: LivingLayerPlacement;
      clipRegionId?: string;
      bounds: { x: number; y: number; width: number; height: number };
      count?: number;
      color?: string;
      opacity?: number;
    }
  | {
      id: string;
      type: 'candles';
      placement?: LivingLayerPlacement;
      items: {
        x: number;
        y: number;
        scale?: number;
        glowRadius?: number;
        color?: string;
        delay?: number;
      }[];
    }
  | {
      id: string;
      type: 'stars';
      placement?: LivingLayerPlacement;
      clipRegionId?: string;
      items: {
        x: number;
        y: number;
        size: number;
        color?: string;
        delay?: number;
      }[];
    }
  | {
      id: string;
      type: 'butterflies';
      placement?: LivingLayerPlacement;
      items: {
        x: number;
        y: number;
        scale?: number;
        wingColor: string;
        accentColor?: string;
        pathType?: 'figure8' | 'arc' | 'drift';
        duration?: number;
        delay?: number;
      }[];
    }
  | {
      id: string;
      type: 'leaves';
      placement?: LivingLayerPlacement;
      clipRegionId?: string;
      bounds: { x: number; y: number; width: number; height: number };
      count?: number;
      colors?: string[];
    }
  | {
      id: string;
      type: 'fireplace';
      placement?: LivingLayerPlacement;
      clipRegionId?: string;
      x: number;
      y: number;
      width: number;
      height: number;
      glowX?: number;
      glowY?: number;
      glowRadius?: number;
    }
  | {
      id: string;
      type: 'sleep-motes';
      placement?: LivingLayerPlacement;
      x: number;
      y: number;
      color?: string;
    }
  | {
      id: string;
      type: 'fireflies';
      placement?: LivingLayerPlacement;
      clipRegionId?: string;
      bounds: { x: number; y: number; width: number; height: number };
      count?: number;
      color?: string;
    }
  | {
      id: string;
      type: 'water-flow';
      placement?: LivingLayerPlacement;
      clipRegionId?: string;
      bounds: { x: number; y: number; width: number; height: number };
      direction: 'vertical' | 'horizontal';
      color?: string;
      foamColor?: string;
      density?: number;
    }
  | {
      id: string;
      type: 'swimming-fish';
      placement?: LivingLayerPlacement;
      clipRegionId?: string;
      bounds: { x: number; y: number; width: number; height: number };
      items: {
        x: number;
        y: number;
        scale?: number;
        bodyColor: string;
        accentColor?: string;
        direction: 'left' | 'right';
        duration?: number;
        delay?: number;
      }[];
    }
  | {
      id: string;
      type: 'ocean-waves';
      placement?: LivingLayerPlacement;
      clipRegionId?: string;
      bounds: { x: number; y: number; width: number; height: number };
      waveColor?: string;
      foamColor?: string;
      rows?: number;
    }
  | {
      id: string;
      type: 'petals';
      placement?: LivingLayerPlacement;
      clipRegionId?: string;
      bounds: { x: number; y: number; width: number; height: number };
      count?: number;
      colors?: string[];
    }
  | {
      id: string;
      type: 'chimney-smoke';
      placement?: LivingLayerPlacement;
      items: {
        x: number;
        y: number;
        scale?: number;
        color?: string;
        driftX?: number;
        delay?: number;
      }[];
    }
  | {
      id: string;
      type: 'aurora';
      placement?: LivingLayerPlacement;
      clipRegionId?: string;
      bounds: { x: number; y: number; width: number; height: number };
      colors?: [string, string, string];
      opacity?: number;
    }
  | {
      id: string;
      type: 'window-glow';
      placement?: LivingLayerPlacement;
      items: {
        x: number;
        y: number;
        rx: number;
        ry: number;
        color?: string;
        opacity?: number;
        delay?: number;
      }[];
    }
  | {
      id: string;
      type: 'coffee-steam';
      placement?: LivingLayerPlacement;
      items: {
        x: number;
        y: number;
        scale?: number;
        color?: string;
        delay?: number;
      }[];
    };

export interface LivingAnimationConfig {
  ambientSound?: LivingAmbientSoundId;
  regionAnimations?: LivingRegionAnimation[];
  layers: LivingOverlayLayer[];
}

export interface SvgCanvasTemplate {
  id: string;
  viewBox: string;
  backgroundFill: string;
  outlineWidth?: number;
  palette: PaletteColor[];
  regions: SvgRegion[];
  decorativeStrokes?: string[];
  ambientParticles?: AmbientParticle[];
  livingAnimations?: LivingAnimationConfig;
}

/**
 * Reusable JSON schema for Pixel Color artworks (16x16, 32x32, 64x64, 128x128).
 * New artworks can be added purely as JSON files without modifying engine code.
 */
export interface PixelArtworkJson {
  id: string;
  size: PixelGridSize;
  palette: PaletteColor[];
  /** Explicit 2D grid (ideal for 16x16 / 32x32) */
  grid?: number[][];
  /** Compact run-length encoded rows, e.g. "1:16,2:4" (ideal for 32x32 / 64x64 / 128x128) */
  rleRows?: string[];
}

/**
 * Decoded, typed-array-backed pixel artwork optimized for 60fps canvas rendering up to 128x128.
 */
export interface DecodedPixelArtwork {
  id: string;
  size: PixelGridSize;
  palette: PaletteColor[];
  /** Flat Uint8Array of length size * size (0 = transparent/non-paintable, >=1 = colorNumber) */
  pixels: Uint8Array;
  totalPaintable: number;
  countsByColor: Record<number, number>;
  hexByColor: Record<number, string>;
}

export type ArtworkDifficulty = 'calm' | 'medium' | 'detailed';

export interface Artwork {
  id: string;
  /** Shared artwork family identifier across coloring modes and difficulty levels */
  baseArtworkId?: string;
  titleKey: string;
  subtitleKey: string;
  localizedTitles?: Partial<Record<LanguageCode, string>>;
  localizedSubtitles?: Partial<Record<LanguageCode, string>>;
  categoryId: CategoryId;
  mode: ColoringMode;
  canvasType: 'svg' | 'pixel';
  templateId: string;
  gridSize?: PixelGridSize;
  coverImage?: string;
  accentTint: string;
  isNew?: boolean;
  isPopular?: boolean;
  isDailyFeatured?: boolean;
  isDailyChallenge?: boolean;
  estimatedMinutes: number;
  difficulty: ArtworkDifficulty;
  collectionIds?: string[];
  /** Painting style collection category for Art Color artworks */
  artStyle?: ArtPaintStyle;
  /** Curated collection category for Living Art artworks */
  livingCollection?: LivingCollectionId;
  /** Optional scene-specific relaxing ambient soundscape for Living Art */
  livingAmbientSound?: LivingAmbientSoundId;
  /** True when the SVG template JSON is lazily loaded from /classic-packs/ */
  isLazyClassicPack?: boolean;
  /** True when the SVG template JSON is lazily loaded from /art-packs/ */
  isLazyArtPack?: boolean;
  /** True when the SVG template JSON is lazily loaded from /living-packs/ */
  isLazyLivingPack?: boolean;
  /** Hidden from browsing catalogs while remaining resolvable for legacy saved progress */
  hiddenFromCatalog?: boolean;
  /** Precomputed region and color counts for instant difficulty selector display before lazy load */
  difficultyMeta?: { regions: number; colors: number };
  /** True when this artwork belongs exclusively to a My World miniature object */
  isWorldObject?: boolean;
  worldId?: WorldId;
  worldObjectId?: string;
  /** True when this artwork is an exclusive milestone reward unlocked via Daily Rewards */
  isExclusiveReward?: boolean;
}

export interface CategoryMeta {
  id: CategoryId;
  nameKey: string;
  descriptionKey: string;
  image?: string;
  tintBg: string;
  accentColor: string;
}

export interface RecommendedCollection {
  id: string;
  titleKey: string;
  subtitleKey: string;
  artworkIds: string[];
  tintBg: string;
  accentColor: string;
  coverImage?: string;
  categoryFallback: CategoryId;
}

export type ColoringHistoryStep =
  | {
      kind: 'svg';
      regionIds: string[];
      hex: string;
      style?: ArtPaintStyle;
      ts: number;
    }
  | {
      kind: 'pixel';
      indices: number[];
      colorNumber: number;
      ts: number;
    };

export interface OfflinePackageMeta {
  id: string;
  titleKey: string;
  subtitleKey: string;
  mode: ColoringMode;
  artworkIds: string[];
  accentTint: string;
  accentColor: string;
}

export interface DownloadedOfflinePackage {
  packageId: string;
  artworkIds: string[];
  downloadedAt: number;
  sizeBytes: number;
  version: number;
}

export interface ArtworkProgress {
  artworkId: string;
  /** Map of regionId -> hex color for SVG artworks */
  filled: Record<string, string>;
  /** Map of regionId -> ArtPaintStyle for Art Color textured regions */
  regionStyles?: Record<string, ArtPaintStyle>;
  /** Compact base64 bitset storing painted pixel indices for Pixel artworks (supports up to 128x128 in ~2.7KB) */
  pixelMask?: string;
  /** Chronological coloring steps recorded for exact Timelapse Replay */
  historySteps?: ColoringHistoryStep[];
  /** Exact studio resume state */
  lastSelectedColor?: number;
  lastArtStyle?: ArtPaintStyle;
  lastArtPaletteKey?: string;
  totalRegions: number;
  percent: number;
  completed: boolean;
  completedAt?: number;
  savedToCollection: boolean;
  favorite: boolean;
  lastUpdated: number;
}

export interface WorldItem {
  id: string;
  nameKey: string;
  descriptionKey: string;
  unlocked: boolean;
  placed: boolean;
  unlockRequirementKey: string;
  accentColor: string;
  position: { x: number; y: number };
}

export type WorldId =
  | 'cozy-village'
  | 'enchanted-forest'
  | 'dream-city'
  | 'ocean-paradise'
  | 'winter-wonderland'
  | 'zen-garden';

export type WorldTimeOfDay = 'day' | 'night';

export type WorldAssetStatus = 'ready' | 'in-production';

export type WorldAmbientSoundTheme = WorldId;

export type WorldUnlockRule =
  | { type: 'free' }
  | { type: 'world-percent'; worldId: WorldId; minPercent: number }
  | { type: 'completed-worlds'; count: number };

export type WorldObjectAmbient =
  | 'sway'
  | 'breathe'
  | 'glow'
  | 'ripple'
  | 'smoke'
  | 'bob'
  | 'float'
  | 'none';

export type WorldAmbientEffectType =
  | 'clouds'
  | 'fireflies'
  | 'sakura-petals'
  | 'sea-sparkles'
  | 'butterflies'
  | 'stars'
  | 'snow'
  | 'bubbles'
  | 'koi';

export interface WorldNightLight {
  x: number;
  y: number;
  r: number;
  color: string;
  flicker?: boolean;
}

export interface WorldThemeConfig {
  skyTop: string;
  skyBottom: string;
  islandTop: string;
  islandTopAccent: string;
  islandLeft: string;
  islandRight: string;
  rimColor: string;
  pathColor: string;
  waterColor?: string;
  waterDeep?: string;
  accentColor: string;
  accentSoft: string;
  isNight?: boolean;
  baseStyle:
    | 'village-brick'
    | 'forest-moss'
    | 'city-canal'
    | 'ocean-cove'
    | 'winter-snow'
    | 'zen-stone';
}

export interface WorldRevealZone {
  x: number;
  y: number;
  rx: number;
  ry: number;
}

export interface WorldObjectDifficultyMeta {
  regions: number;
  colors: number;
  estimatedMinutes: number;
}

export interface WorldObjectConfig {
  id: string;
  worldId: WorldId;
  assetKey: string;
  nameKey: string;
  descriptionKey: string;
  artworkId: string;
  zIndex: number;
  /** Center position in 1000x1000 diorama coordinate space */
  x: number;
  y: number;
  scale: number;
  /** Primary feathered color-restore ellipse radii in 1000x1000 diorama space */
  revealRadius: { rx: number; ry: number };
  /** Optional secondary color-restore zones (e.g. twin flowerbeds or fence segments) */
  extraZones?: WorldRevealZone[];
  /** Optional transparent object illustration thumbnail path */
  thumbUrl?: string;
  /** Optional thumbnail crop radius in 1000x1000 space */
  thumbRadius?: number;
  hotspot: { x: number; y: number };
  accentColor: string;
  ambientAnimation: WorldObjectAmbient;
  /** Difficulty metadata (regions, colors, estimated time) for ready worlds */
  difficultyMeta?: Record<ArtworkDifficulty, WorldObjectDifficultyMeta>;
  /** Night-mode warm glowing lights anchored to this object */
  nightLights?: WorldNightLight[];
  defaultUnlocked?: boolean;
}

export interface WorldAmbientEffectConfig {
  id: string;
  type: WorldAmbientEffectType;
  color: string;
  count: number;
}

export interface WorldConfig {
  id: WorldId;
  nameKey: string;
  subtitleKey: string;
  dioramaImage?: string;
  assetStatus: WorldAssetStatus;
  packageVersion: number;
  unlockRule: WorldUnlockRule;
  ambientSoundTheme: WorldAmbientSoundTheme;
  completionBadgeKey: string;
  theme: WorldThemeConfig;
  ambientEffects: WorldAmbientEffectConfig[];
  nightLights?: WorldNightLight[];
  objects: WorldObjectConfig[];
}

export interface PersistedWorldState {
  activeWorldId: WorldId;
  unlockedObjectIds: string[];
  hiddenObjectIds: string[];
  unseenUnlockedObjectIds: string[];
  timeOfDay: WorldTimeOfDay;
  ambientSoundEnabled: boolean;
  ambientSoundVolume: number;
  animationsEnabled: boolean;
  completedWorldIds: WorldId[];
  celebratedWorldIds: WorldId[];
  lastDifficultyByObject: Record<string, ArtworkDifficulty>;
  /** Independent progress storage for My World object coloring sessions (keyed by world:<worldId>:<objectId>:<difficulty>) */
  worldObjectProgress: Record<string, ArtworkProgress>;
}

export interface UnlockedWorldNotification {
  worldId: WorldId;
  worldNameKey: string;
  objectId: string;
  objectNameKey: string;
}

// ============================================================================
// Daily Challenges, Non-Punitive Activity Streaks, Weekly Summary & Reminders
// ============================================================================

export type DailyChallengeId =
  | 'complete-artwork'
  | 'color-units'
  | 'discover-modes'
  | 'world-object';

export type DailyMilestoneRewardId =
  | 'milestone-1d'
  | 'milestone-3d'
  | 'milestone-7d';

export interface DailyActivityRecord {
  /** Local calendar date key YYYY-MM-DD */
  dateKey: string;
  regionsColored: number;
  pixelsColored: number;
  artworksCompleted: number;
  completedArtworkIds: string[];
  worldObjectsCompleted: number;
  completedWorldObjectIds: string[];
  modesUsed: ColoringMode[];
  activeSeconds: number;
}

export interface DailyReminderSettings {
  enabled: boolean;
  /** Local 24-hour time string HH:MM (e.g. "19:30") */
  time: string;
  /** Local YYYY-MM-DD when the reminder was last delivered to prevent duplicates */
  lastNotifiedDate?: string;
}

export interface UnlockedAchievementRecord {
  unlockedAt: number;
  rewardClaimed: boolean;
}

export interface PersistedActivityState {
  dailyLogs: Record<string, DailyActivityRecord>;
  /** Keys like "YYYY-MM-DD:complete-artwork" or "YYYY-MM-DD:all-complete" to prevent duplicate claims */
  claimedDailyChallengeIds: string[];
  /** Keys like "milestone-1d", "milestone-3d", "milestone-7d" to prevent duplicate claims */
  claimedMilestoneRewardIds: DailyMilestoneRewardId[];
  /** Base artwork IDs of exclusive reward artworks unlocked by the user */
  unlockedRewardArtworkIds: string[];
  /** Permanently unlocked achievements with timestamp & duplicate-claim guard */
  unlockedAchievements: Record<string, UnlockedAchievementRecord>;
  dailyReminder: DailyReminderSettings;
  /** Cumulative real coloring telemetry (never fabricated; derived from real coloring events) */
  totalActiveSeconds: number;
  totalRegionsColored: number;
  totalPixelsColored: number;
  modeUnitsColored: Record<ColoringMode, number>;
}

export interface DailyChallengeStatus {
  id: DailyChallengeId;
  claimKey: string;
  titleKey: string;
  descKey: string;
  current: number;
  target: number;
  percent: number;
  completed: boolean;
  claimed: boolean;
  hintReward: number;
}

export interface StreakCalendarDay {
  dateKey: string;
  dayOfMonth: number;
  /** 0 = Sunday .. 6 = Saturday */
  weekday: number;
  isToday: boolean;
  isActive: boolean;
  isFuture: boolean;
  unitsColored: number;
  artworksCompleted: number;
}

export interface StreakSummary {
  /** Current gentle consecutive active days (includes yesterday gracefully if today hasn't started yet) */
  currentStreak: number;
  longestStreak: number;
  totalActiveDays: number;
  activeToday: boolean;
  activeDaysThisWeek: number;
  activeDaysThisMonth: number;
  /** Last 28 local calendar days ending today for the calm activity grid */
  calendarDays: StreakCalendarDay[];
}

export interface WeeklyActivityDay {
  dateKey: string;
  weekday: number;
  dayOfMonth: number;
  units: number;
  artworksCompleted: number;
  activeMinutes: number;
  isActive: boolean;
  isToday: boolean;
}

export interface WeeklyActivitySummary {
  activeDays: number;
  totalUnits: number;
  artworksCompleted: number;
  worldObjectsCompleted: number;
  activeMinutes: number;
  modesExplored: ColoringMode[];
  days: WeeklyActivityDay[];
}

export interface DailyMilestoneStatus {
  id: DailyMilestoneRewardId;
  requiredActiveDays: number;
  currentActiveDays: number;
  hintReward: number;
  rewardArtworkBaseId: string;
  titleKey: string;
  descKey: string;
  reached: boolean;
  claimed: boolean;
}

// ============================================================================
// Achievements & Real Personal Coloring Statistics
// ============================================================================

export type AchievementCategory = 'milestones' | 'streak' | 'modes' | 'world';

export type AchievementBadgeVariant =
  | 'first-bloom'
  | 'milestone-laurel'
  | 'milestone-crown'
  | 'streak-petal'
  | 'streak-moon'
  | 'mode-classic'
  | 'mode-pixel'
  | 'mode-art'
  | 'mode-living'
  | 'world-cottage'
  | 'world-sanctuary';

export interface PersonalColoringStats {
  totalCompletedArtworks: number;
  totalRegionsColored: number;
  totalPixelsColored: number;
  totalUnitsColored: number;
  activeColoringSeconds: number;
  favoriteMode: ColoringMode | null;
  completedWorlds: number;
  totalWorlds: number;
  completedByMode: Record<ColoringMode, number>;
  completedWorldObjects: number;
  currentStreak: number;
  longestStreak: number;
  totalActiveDays: number;
}

export interface AchievementStatus {
  id: string;
  category: AchievementCategory;
  badgeVariant: AchievementBadgeVariant;
  accentBg: string;
  accentPrimary: string;
  accentSecondary: string;
  titleKey: string;
  descKey: string;
  current: number;
  target: number;
  percent: number;
  unlocked: boolean;
  unlockedAt?: number;
  hintReward: number;
}

export type SubscriptionProductId =
  | 'com.colorlune.plus.monthly'
  | 'com.colorlune.plus.yearly';

export type SubscriptionBillingPeriod = 'monthly' | 'yearly';

export type ArtisticPaperTexture = 'smooth' | 'cold-press' | 'linen' | 'velvet';

export interface ColorluneEntitlement {
  isPremium: boolean;
  productId?: SubscriptionProductId;
  platform: 'ios' | 'android' | 'none';
  expiresAt?: number;
  autoRenewing?: boolean;
  lastVerifiedAt?: number;
  isSandbox?: boolean;
}

export type GdprConsentStatus = 'unknown' | 'not_required' | 'required' | 'obtained';

export type IosAttStatus =
  | 'not_applicable'
  | 'not_determined'
  | 'restricted'
  | 'denied'
  | 'authorized';

export interface PrivacyConsentState {
  gdprConsentStatus: GdprConsentStatus;
  personalizedAdsAllowed: boolean;
  attStatus: IosAttStatus;
  consentUpdatedAt?: number;
}

export type RewardedAdPlacement = 'hints' | 'bonus-artwork' | 'daily-reward';

export interface PersistedMonetizationState {
  entitlement: ColorluneEntitlement;
  /** Local YYYY-MM-DD date when daily 5 free hints were last refreshed */
  dailyFreeHintsDateKey: string;
  /** Remaining free hints for the current local calendar day (resets to 5 daily) */
  freeDailyHintsRemaining: number;
  /** Persistent bonus hints earned from achievements, daily challenges, and rewarded ads */
  bonusHintsRemaining: number;
  /** Number of user sessions launched (session 1 never displays interstitial ads) */
  sessionCount: number;
  /** Artworks completed since the last interstitial ad was shown */
  completedArtworksSinceLastInterstitial: number;
  /** Timestamp (ms) of the last shown interstitial ad (0 if never shown) */
  lastInterstitialShownAt: number;
  /** Base artwork IDs unlocked via verified opt-in rewarded advertisements */
  rewardedBonusArtworkIds: string[];
  /** Local YYYY-MM-DD date when the optional daily rewarded bonus was last claimed */
  lastRewardedDailyBonusDateKey?: string;
  /** GDPR / UMP and iOS ATT privacy consent state */
  privacyConsent: PrivacyConsentState;
  /** Selected Art Color paper surface texture */
  artisticTexture: ArtisticPaperTexture;
}



