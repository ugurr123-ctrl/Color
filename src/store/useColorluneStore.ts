import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ARTWORKS,
  getArtworkById,
  getBaseArtworkId,
  normalizeArtworkId,
  registerCustomArtwork,
  unregisterCustomArtwork,
} from '../data/artworks';
import { OFFLINE_PACKAGES } from '../data/offlinePackages';
import {
  PIXEL_TEMPLATES,
  registerPixelArtworkJson,
  unregisterPixelTemplate,
} from '../data/pixelTemplates';
import {
  registerSvgTemplate,
  SVG_TEMPLATES,
  unregisterSvgTemplate,
} from '../data/svgTemplates';
import { INITIAL_WORLD_ITEMS } from '../data/worldData';
import {
  ALL_WORLD_IDS,
  getAllWorldObjects,
  getWorldById,
  getWorldObjectById,
  getWorldObjectsByArtworkId,
  isWorldUnlocked,
  normalizeWorldId,
  parseWorldObjectArtworkId,
  WorldCompletionMap,
  WORLDS,
} from '../data/worldsData';
import {
  cacheArtArtworkOffline,
  isLazySvgArtwork,
  removeArtArtworkOffline,
} from '../engine/artPackageLoader';
import {
  removeArtworkPackageAssets,
  STARTER_OFFLINE_ARTWORK_IDS,
} from '../engine/offlineManager';
import { mirrorKeyToNativePreferences } from '../native/nativeStorage';
import {
  ACHIEVEMENT_DEFINITIONS,
  computePersonalColoringStats,
  evaluateAchievements,
  findNewlyUnlockableAchievements,
} from '../engine/achievementsEngine';
import {
  createEmptyDailyRecord,
  createInitialActivityState,
  DAILY_ALL_COMPLETE_BONUS_HINTS,
  DAILY_MILESTONE_DEFINITIONS,
  getDailyChallengeClaimKey,
  getDailyChallengesForDate,
  getDailyMilestoneRewards,
  getLocalDateKey,
  getStreakSummary,
  getWeeklyActivitySummary,
} from '../engine/dailyActivityEngine';
import { countPaintedPixels, decodePixelMask, encodePixelMask } from '../engine/pixelBitset';
import {
  clampUnit,
  createDefaultRelaxationAudioPreferences,
  normalizeHapticStrength,
  normalizeRelaxationPreferences,
  toggleAmbientSoundSelection,
} from '../engine/relaxationAudioEngine';
import { encodeGridToRleRows } from '../factory/pixelPipeline';
import { CustomArtworkPackage, PublishFactoryPayload } from '../factory/types';
import {
  COLORLUNE_PLUS_ENABLED,
  DAILY_FREE_HINTS_COUNT,
  isArtisticTexturePremium,
  REWARDED_AD_HINTS_BONUS,
} from '../monetization/subscriptionConfig';
import {
  AchievementStatus,
  AmbientSoundId,
  ArtisticPaperTexture,
  ArtPaintStyle,
  Artwork,
  ArtworkDifficulty,
  ArtworkProgress,
  ColoringHistoryStep,
  ColoringMode,
  ColorluneEntitlement,
  DailyChallengeId,
  DailyMilestoneRewardId,
  DailyReminderSettings,
  DownloadedOfflinePackage,
  HapticStrength,
  PersistedActivityState,
  PersistedMonetizationState,
  PersistedWorldState,
  PrivacyConsentState,
  RelaxationAudioPreferences,
  StudioSettings,
  UnlockedWorldNotification,
  WorldId,
  WorldItem,
  WorldTimeOfDay,
} from '../types';

export const SCHEMA_VERSION = 8;
const STORAGE_KEY = 'colorlune.state.v4';
const CUSTOM_PACKAGES_KEY = 'colorlune.customPackages.v1';
const OFFLINE_PKG_PREFIX = 'colorlune.offline.pkg.v1:';
const OFFLINE_ART_PREFIX = 'colorlune.offline.art.v1:';

const MAX_HISTORY_STEPS = 400;

const DEFAULT_STUDIO_SETTINGS: StudioSettings = {
  soundEnabled: true,
  completionSoundEnabled: true,
  hapticsEnabled: true,
  hapticStrength: 'gentle',
  animationsEnabled: true,
  animationSpeed: 'normal',
  defaultArtStyle: 'watercolor',
};

interface PersistedState {
  schemaVersion: number;
  updatedAt: number;
  progressByArtwork: Record<string, ArtworkProgress>;
  offlinePackages: Record<string, DownloadedOfflinePackage>;
  offlineSingleArtworks: Record<string, { artworkId: string; downloadedAt: number; sizeBytes: number }>;
  worldItems: WorldItem[];
  worldState: PersistedWorldState;
  activityState: PersistedActivityState;
  hintsRemaining: number;
  wandsRemaining: number;
  studioSettings: StudioSettings;
  relaxationAudio: RelaxationAudioPreferences;
  monetizationState: PersistedMonetizationState;
}

const VALID_ARTISTIC_TEXTURES: ArtisticPaperTexture[] = [
  'smooth',
  'cold-press',
  'linen',
  'velvet',
];

function isEntitlementActive(entitlement: ColorluneEntitlement | undefined): boolean {
  if (!entitlement?.isPremium) return false;
  if (entitlement.expiresAt && entitlement.expiresAt <= Date.now()) return false;
  return true;
}

function createDefaultMonetizationState(
  todayKey: string,
  legacyHints?: number
): PersistedMonetizationState {
  const extraBonus =
    typeof legacyHints === 'number' && Number.isFinite(legacyHints)
      ? Math.max(0, Math.floor(legacyHints) - DAILY_FREE_HINTS_COUNT)
      : 0;
  return {
    entitlement: {
      isPremium: false,
      platform: 'none',
    },
    dailyFreeHintsDateKey: todayKey,
    freeDailyHintsRemaining: DAILY_FREE_HINTS_COUNT,
    bonusHintsRemaining: extraBonus,
    sessionCount: 0,
    completedArtworksSinceLastInterstitial: 0,
    lastInterstitialShownAt: 0,
    rewardedBonusArtworkIds: [],
    lastRewardedDailyBonusDateKey: undefined,
    privacyConsent: {
      gdprConsentStatus: 'unknown',
      personalizedAdsAllowed: false,
      attStatus: 'not_applicable',
    },
    artisticTexture: 'smooth',
  };
}

function normalizeMonetizationState(
  raw: Partial<PersistedMonetizationState> | undefined,
  todayKey: string,
  legacyHints?: number
): PersistedMonetizationState {
  const base = createDefaultMonetizationState(todayKey, legacyHints);
  if (!raw || typeof raw !== 'object') return base;

  const rawDate =
    typeof raw.dailyFreeHintsDateKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.dailyFreeHintsDateKey)
      ? raw.dailyFreeHintsDateKey
      : todayKey;

  const isSameDay = rawDate === todayKey;
  const freeDailyHintsRemaining = isSameDay
    ? typeof raw.freeDailyHintsRemaining === 'number' && Number.isFinite(raw.freeDailyHintsRemaining)
      ? Math.max(0, Math.min(DAILY_FREE_HINTS_COUNT, Math.floor(raw.freeDailyHintsRemaining)))
      : DAILY_FREE_HINTS_COUNT
    : DAILY_FREE_HINTS_COUNT;

  const bonusHintsRemaining =
    typeof raw.bonusHintsRemaining === 'number' && Number.isFinite(raw.bonusHintsRemaining)
      ? Math.max(0, Math.floor(raw.bonusHintsRemaining))
      : base.bonusHintsRemaining;

  const rawEnt = raw.entitlement;
  const entitlement: ColorluneEntitlement = {
    isPremium: Boolean(rawEnt?.isPremium),
    productId:
      rawEnt?.productId === 'com.colorlune.plus.monthly' ||
      rawEnt?.productId === 'com.colorlune.plus.yearly'
        ? rawEnt.productId
        : undefined,
    platform:
      rawEnt?.platform === 'ios' || rawEnt?.platform === 'android' ? rawEnt.platform : 'none',
    expiresAt: typeof rawEnt?.expiresAt === 'number' ? rawEnt.expiresAt : undefined,
    autoRenewing: typeof rawEnt?.autoRenewing === 'boolean' ? rawEnt.autoRenewing : undefined,
    lastVerifiedAt: typeof rawEnt?.lastVerifiedAt === 'number' ? rawEnt.lastVerifiedAt : undefined,
    isSandbox: typeof rawEnt?.isSandbox === 'boolean' ? rawEnt.isSandbox : undefined,
  };

  const rawConsent = raw.privacyConsent;
  const privacyConsent: PrivacyConsentState = {
    gdprConsentStatus:
      rawConsent?.gdprConsentStatus === 'not_required' ||
      rawConsent?.gdprConsentStatus === 'required' ||
      rawConsent?.gdprConsentStatus === 'obtained'
        ? rawConsent.gdprConsentStatus
        : 'unknown',
    personalizedAdsAllowed: Boolean(rawConsent?.personalizedAdsAllowed),
    attStatus:
      rawConsent?.attStatus === 'not_determined' ||
      rawConsent?.attStatus === 'restricted' ||
      rawConsent?.attStatus === 'denied' ||
      rawConsent?.attStatus === 'authorized'
        ? rawConsent.attStatus
        : 'not_applicable',
    consentUpdatedAt:
      typeof rawConsent?.consentUpdatedAt === 'number' ? rawConsent.consentUpdatedAt : undefined,
  };

  const rawTexture = raw.artisticTexture;
  const candidateTexture: ArtisticPaperTexture =
    rawTexture && VALID_ARTISTIC_TEXTURES.includes(rawTexture) ? rawTexture : 'smooth';
  const artisticTexture: ArtisticPaperTexture =
    isArtisticTexturePremium(candidateTexture) && !isEntitlementActive(entitlement)
      ? 'smooth'
      : candidateTexture;

  return {
    entitlement,
    dailyFreeHintsDateKey: todayKey,
    freeDailyHintsRemaining,
    bonusHintsRemaining,
    sessionCount:
      typeof raw.sessionCount === 'number' && Number.isFinite(raw.sessionCount)
        ? Math.max(0, Math.floor(raw.sessionCount))
        : 0,
    completedArtworksSinceLastInterstitial:
      typeof raw.completedArtworksSinceLastInterstitial === 'number' &&
      Number.isFinite(raw.completedArtworksSinceLastInterstitial)
        ? Math.max(0, Math.floor(raw.completedArtworksSinceLastInterstitial))
        : 0,
    lastInterstitialShownAt:
      typeof raw.lastInterstitialShownAt === 'number' && Number.isFinite(raw.lastInterstitialShownAt)
        ? Math.max(0, raw.lastInterstitialShownAt)
        : 0,
    rewardedBonusArtworkIds: Array.isArray(raw.rewardedBonusArtworkIds)
      ? raw.rewardedBonusArtworkIds.filter((id): id is string => typeof id === 'string')
      : [],
    lastRewardedDailyBonusDateKey:
      typeof raw.lastRewardedDailyBonusDateKey === 'string'
        ? raw.lastRewardedDailyBonusDateKey
        : undefined,
    privacyConsent,
    artisticTexture,
  };
}

function applyHintDelta(
  prevMonetization: PersistedMonetizationState,
  todayKey: string,
  options: { consumeOne?: boolean; addBonus?: number }
): { monetization: PersistedMonetizationState; totalHints: number } {
  const isNewDay = prevMonetization.dailyFreeHintsDateKey !== todayKey;
  let freeDaily = isNewDay ? DAILY_FREE_HINTS_COUNT : prevMonetization.freeDailyHintsRemaining;
  let bonus = prevMonetization.bonusHintsRemaining;
  const isPlus = isEntitlementActive(prevMonetization.entitlement);

  if (options.consumeOne && !isPlus) {
    if (freeDaily > 0) {
      freeDaily -= 1;
    } else if (bonus > 0) {
      bonus -= 1;
    }
  }

  if (options.addBonus && options.addBonus > 0) {
    bonus += Math.floor(options.addBonus);
  }

  const nextMonetization: PersistedMonetizationState = {
    ...prevMonetization,
    dailyFreeHintsDateKey: todayKey,
    freeDailyHintsRemaining: freeDaily,
    bonusHintsRemaining: bonus,
  };

  return {
    monetization: nextMonetization,
    totalHints: freeDaily + bonus,
  };
}

function deriveUnlockedWorldObjectIds(
  worldObjectProgress: Record<string, ArtworkProgress> = {},
  existingUnlockedIds: string[] = []
): string[] {
  const validIds = new Set(getAllWorldObjects().map((o) => o.id));
  const unlocked = new Set<string>(existingUnlockedIds.filter((id) => validIds.has(id)));

  // Any object completed at ANY difficulty level unlocks its colored world appearance
  for (const [key, prog] of Object.entries(worldObjectProgress)) {
    if (!prog?.completed) continue;
    const parsed = parseWorldObjectArtworkId(key);
    if (parsed && validIds.has(parsed.objectId)) {
      unlocked.add(parsed.objectId);
    }
  }

  for (const obj of getAllWorldObjects()) {
    if (obj.defaultUnlocked) {
      unlocked.add(obj.id);
    }
  }
  return Array.from(unlocked);
}

function computeCompletedWorldIds(unlockedObjectIds: string[]): WorldId[] {
  const unlockedSet = new Set(unlockedObjectIds);
  const completed: WorldId[] = [];
  for (const w of WORLDS) {
    if (w.objects.length > 0 && w.objects.every((o) => unlockedSet.has(o.id))) {
      completed.push(w.id);
    }
  }
  return completed;
}

export function getTotalRegionsForArtwork(artwork: Artwork): number {
  if (artwork.canvasType === 'pixel') {
    const tmpl = PIXEL_TEMPLATES[artwork.templateId];
    return tmpl ? tmpl.totalPaintable : 1;
  }
  const tmpl = SVG_TEMPLATES[artwork.templateId];
  return Math.max(1, tmpl?.regions.length ?? artwork.difficultyMeta?.regions ?? 1);
}

function serializeArtworkPayload(artwork: Artwork): string {
  if (artwork.canvasType === 'pixel') {
    const tmpl = PIXEL_TEMPLATES[artwork.templateId];
    if (!tmpl) return JSON.stringify({ id: artwork.id });
    return JSON.stringify({
      version: 1,
      id: artwork.id,
      canvasType: 'pixel',
      size: tmpl.size,
      palette: tmpl.palette,
      totalPaintable: tmpl.totalPaintable,
      rleRows: encodeGridToRleRows(tmpl.pixels, tmpl.size),
    });
  }
  const tmpl = SVG_TEMPLATES[artwork.templateId];
  return JSON.stringify({
    version: 1,
    id: artwork.id,
    canvasType: 'svg',
    template: tmpl ?? null,
  });
}

function persistStateNow(nextState: PersistedState): void {
  try {
    const serialized = JSON.stringify(nextState);
    localStorage.setItem(STORAGE_KEY, serialized);
    mirrorKeyToNativePreferences(STORAGE_KEY, serialized);
  } catch {
    // Ignore storage quota errors gracefully
  }
}

function createInitialSeedState(): PersistedState {
  const now = Date.now();
  const progressByArtwork: Record<string, ArtworkProgress> = {};

  return {
    schemaVersion: SCHEMA_VERSION,
    updatedAt: now,
    progressByArtwork,
    offlinePackages: {},
    offlineSingleArtworks: {},
    worldItems: INITIAL_WORLD_ITEMS,
    worldState: {
      activeWorldId: 'cozy-village',
      unlockedObjectIds: [],
      hiddenObjectIds: [],
      unseenUnlockedObjectIds: [],
      timeOfDay: 'day',
      ambientSoundEnabled: false,
      ambientSoundVolume: 0.55,
      animationsEnabled: true,
      completedWorldIds: [],
      celebratedWorldIds: [],
      lastDifficultyByObject: {},
      worldObjectProgress: {},
    },
    activityState: createInitialActivityState(),
    hintsRemaining: DAILY_FREE_HINTS_COUNT,
    wandsRemaining: 5,
    studioSettings: DEFAULT_STUDIO_SETTINGS,
    relaxationAudio: createDefaultRelaxationAudioPreferences(),
    monetizationState: createDefaultMonetizationState(getLocalDateKey(new Date(now))),
  };
}

function normalizeActivityState(
  raw: Partial<PersistedActivityState> | undefined
): PersistedActivityState {
  const base = createInitialActivityState();
  if (!raw || typeof raw !== 'object') return base;
  return {
    dailyLogs: raw.dailyLogs && typeof raw.dailyLogs === 'object' ? raw.dailyLogs : {},
    claimedDailyChallengeIds: Array.isArray(raw.claimedDailyChallengeIds)
      ? raw.claimedDailyChallengeIds
      : [],
    claimedMilestoneRewardIds: Array.isArray(raw.claimedMilestoneRewardIds)
      ? raw.claimedMilestoneRewardIds
      : [],
    unlockedRewardArtworkIds: Array.isArray(raw.unlockedRewardArtworkIds)
      ? raw.unlockedRewardArtworkIds
      : [],
    unlockedAchievements:
      raw.unlockedAchievements && typeof raw.unlockedAchievements === 'object'
        ? raw.unlockedAchievements
        : {},
    dailyReminder: {
      enabled: Boolean(raw.dailyReminder?.enabled),
      time:
        typeof raw.dailyReminder?.time === 'string' && /^\d{2}:\d{2}$/.test(raw.dailyReminder.time)
          ? raw.dailyReminder.time
          : '19:30',
      lastNotifiedDate:
        typeof raw.dailyReminder?.lastNotifiedDate === 'string'
          ? raw.dailyReminder.lastNotifiedDate
          : undefined,
    },
    totalActiveSeconds:
      typeof raw.totalActiveSeconds === 'number' && Number.isFinite(raw.totalActiveSeconds)
        ? Math.max(0, raw.totalActiveSeconds)
        : 0,
    totalRegionsColored:
      typeof raw.totalRegionsColored === 'number' && Number.isFinite(raw.totalRegionsColored)
        ? Math.max(0, raw.totalRegionsColored)
        : 0,
    totalPixelsColored:
      typeof raw.totalPixelsColored === 'number' && Number.isFinite(raw.totalPixelsColored)
        ? Math.max(0, raw.totalPixelsColored)
        : 0,
    modeUnitsColored: {
      classic: Math.max(0, raw.modeUnitsColored?.classic ?? 0),
      pixel: Math.max(0, raw.modeUnitsColored?.pixel ?? 0),
      art: Math.max(0, raw.modeUnitsColored?.art ?? 0),
      living: Math.max(0, raw.modeUnitsColored?.living ?? 0),
    },
  };
}

function recordActivityEvent(
  prevActivity: PersistedActivityState,
  event: {
    dateKey: string;
    regionsDelta?: number;
    pixelsDelta?: number;
    mode?: ColoringMode;
    completedArtworkId?: string;
    completedWorldObjectId?: string;
  }
): PersistedActivityState {
  const regionsDelta = Math.max(0, event.regionsDelta ?? 0);
  const pixelsDelta = Math.max(0, event.pixelsDelta ?? 0);
  const hasCompletion = Boolean(event.completedArtworkId || event.completedWorldObjectId);
  if (regionsDelta === 0 && pixelsDelta === 0 && !hasCompletion) {
    return prevActivity;
  }

  const prevLog = prevActivity.dailyLogs[event.dateKey] ?? createEmptyDailyRecord(event.dateKey);
  const nextModes = new Set<ColoringMode>(prevLog.modesUsed);
  if (event.mode && (regionsDelta > 0 || pixelsDelta > 0 || Boolean(event.completedArtworkId))) {
    nextModes.add(event.mode);
  }

  const completedArtworkIds = new Set(prevLog.completedArtworkIds);
  let artworksCompleted = prevLog.artworksCompleted;
  if (event.completedArtworkId && !completedArtworkIds.has(event.completedArtworkId)) {
    completedArtworkIds.add(event.completedArtworkId);
    artworksCompleted++;
  }

  const completedWorldObjectIds = new Set(prevLog.completedWorldObjectIds);
  let worldObjectsCompleted = prevLog.worldObjectsCompleted;
  if (event.completedWorldObjectId && !completedWorldObjectIds.has(event.completedWorldObjectId)) {
    completedWorldObjectIds.add(event.completedWorldObjectId);
    worldObjectsCompleted++;
  }

  const nextLog = {
    ...prevLog,
    regionsColored: prevLog.regionsColored + regionsDelta,
    pixelsColored: prevLog.pixelsColored + pixelsDelta,
    artworksCompleted,
    completedArtworkIds: Array.from(completedArtworkIds),
    worldObjectsCompleted,
    completedWorldObjectIds: Array.from(completedWorldObjectIds),
    modesUsed: Array.from(nextModes),
  };

  const nextModeUnits = { ...prevActivity.modeUnitsColored };
  if (event.mode) {
    nextModeUnits[event.mode] = (nextModeUnits[event.mode] ?? 0) + regionsDelta + pixelsDelta;
  }

  return {
    ...prevActivity,
    dailyLogs: {
      ...prevActivity.dailyLogs,
      [event.dateKey]: nextLog,
    },
    totalRegionsColored: prevActivity.totalRegionsColored + regionsDelta,
    totalPixelsColored: prevActivity.totalPixelsColored + pixelsDelta,
    modeUnitsColored: nextModeUnits,
  };
}

function applyAutoAchievements(
  nextProgressByArtwork: Record<string, ArtworkProgress>,
  nextWorldState: PersistedWorldState,
  nextActivity: PersistedActivityState,
  todayKey: string,
  now: number
): {
  activityState: PersistedActivityState;
  hintsBonus: number;
  newlyUnlockedIds: string[];
} {
  const stats = computePersonalColoringStats({
    todayKey,
    progressByArtwork: nextProgressByArtwork,
    worldState: nextWorldState,
    activityState: nextActivity,
    totalWorldsCount: Math.max(1, WORLDS.filter((w) => w.assetStatus === 'ready').length),
  });

  const newlyUnlockedDefs = findNewlyUnlockableAchievements(
    stats,
    nextActivity.unlockedAchievements
  );
  if (newlyUnlockedDefs.length === 0) {
    return { activityState: nextActivity, hintsBonus: 0, newlyUnlockedIds: [] };
  }

  const nextUnlocked = { ...nextActivity.unlockedAchievements };
  let hintsBonus = 0;
  const newlyUnlockedIds: string[] = [];

  for (const def of newlyUnlockedDefs) {
    if (nextUnlocked[def.id]?.rewardClaimed) continue;
    nextUnlocked[def.id] = {
      unlockedAt: nextUnlocked[def.id]?.unlockedAt ?? now,
      rewardClaimed: true,
    };
    hintsBonus += def.hintReward;
    newlyUnlockedIds.push(def.id);
  }

  return {
    activityState: {
      ...nextActivity,
      unlockedAchievements: nextUnlocked,
    },
    hintsBonus,
    newlyUnlockedIds,
  };
}

function migrateToV4(rawParsed: Partial<PersistedState>): PersistedState {
  const seed = createInitialSeedState();
  const progressByArtwork = rawParsed.progressByArtwork ?? seed.progressByArtwork;

  const validArtworkIds = new Set(ARTWORKS.map((a) => a.id));
  const normalizedProgress: Record<string, ArtworkProgress> = {};
  for (const [rawId, entry] of Object.entries(progressByArtwork)) {
    const id = normalizeArtworkId(rawId);
    // Skip archived legacy placeholders while preserving active catalog & custom Factory artworks
    if (!validArtworkIds.has(id) && !id.startsWith('factory-') && !id.startsWith('custom-')) {
      continue;
    }
    const existing = normalizedProgress[id];
    if (existing && (existing.lastUpdated ?? 0) >= (entry.lastUpdated ?? 0)) {
      continue;
    }

    const art = getArtworkById(id);
    const svgTmpl = art?.canvasType === 'svg' ? SVG_TEMPLATES[art.templateId] : SVG_TEMPLATES[id];
    if (svgTmpl && entry.filled) {
      const validRegIds = new Set(svgTmpl.regions.map((r) => r.id));
      const cleanFilled: Record<string, string> = {};
      for (const [rid, hex] of Object.entries(entry.filled)) {
        if (validRegIds.has(rid)) cleanFilled[rid] = hex;
      }
      const totalRegions = Math.max(1, svgTmpl.regions.length);
      const count = Object.keys(cleanFilled).length;
      if (count === 0 && !entry.favorite) {
        continue;
      }
      const percent = Math.round((count / totalRegions) * 100);
      const completed = count >= totalRegions;
      normalizedProgress[id] = {
        ...entry,
        artworkId: id,
        filled: cleanFilled,
        totalRegions,
        percent,
        completed,
        completedAt: completed ? entry.completedAt ?? entry.lastUpdated : undefined,
        savedToCollection: entry.savedToCollection || completed || percent > 0,
      };
      continue;
    }

    normalizedProgress[id] = {
      ...entry,
      artworkId: id,
      completedAt: entry.completed ? entry.completedAt ?? entry.lastUpdated : undefined,
      savedToCollection: entry.savedToCollection || entry.completed || entry.percent > 0,
    };
  }

  const rawWorld = rawParsed.worldState as Partial<PersistedWorldState> | undefined;
  const activeWorldId = normalizeWorldId(rawWorld?.activeWorldId);
  const worldObjectProgress: Record<string, ArtworkProgress> =
    rawWorld?.worldObjectProgress && typeof rawWorld.worldObjectProgress === 'object'
      ? rawWorld.worldObjectProgress
      : {};

  // Only keep object IDs that genuinely exist in the 6-world definitions
  const unlockedObjectIds = deriveUnlockedWorldObjectIds(
    worldObjectProgress,
    Array.isArray(rawWorld?.unlockedObjectIds) ? rawWorld.unlockedObjectIds : []
  );
  const completedWorldIds = computeCompletedWorldIds(unlockedObjectIds);
  const validWorldSet = new Set<WorldId>(ALL_WORLD_IDS);
  const celebratedWorldIds = Array.isArray(rawWorld?.celebratedWorldIds)
    ? rawWorld.celebratedWorldIds
        .map((id) => normalizeWorldId(id))
        .filter((id) => validWorldSet.has(id))
    : [];

  return {
    schemaVersion: SCHEMA_VERSION,
    updatedAt: Date.now(),
    progressByArtwork: normalizedProgress,
    offlinePackages: rawParsed.offlinePackages ?? {},
    offlineSingleArtworks: rawParsed.offlineSingleArtworks ?? {},
    worldItems: Array.isArray(rawParsed.worldItems) ? rawParsed.worldItems : seed.worldItems,
    worldState: {
      activeWorldId,
      unlockedObjectIds,
      hiddenObjectIds: Array.isArray(rawWorld?.hiddenObjectIds) ? rawWorld.hiddenObjectIds : [],
      unseenUnlockedObjectIds: Array.isArray(rawWorld?.unseenUnlockedObjectIds)
        ? rawWorld.unseenUnlockedObjectIds
        : [],
      timeOfDay: rawWorld?.timeOfDay === 'night' ? 'night' : 'day',
      ambientSoundEnabled: Boolean(rawWorld?.ambientSoundEnabled),
      ambientSoundVolume:
        typeof rawWorld?.ambientSoundVolume === 'number'
          ? Math.max(0, Math.min(1, rawWorld.ambientSoundVolume))
          : 0.55,
      animationsEnabled:
        typeof rawWorld?.animationsEnabled === 'boolean' ? rawWorld.animationsEnabled : true,
      completedWorldIds,
      celebratedWorldIds,
      lastDifficultyByObject:
        rawWorld?.lastDifficultyByObject && typeof rawWorld.lastDifficultyByObject === 'object'
          ? rawWorld.lastDifficultyByObject
          : {},
      worldObjectProgress,
    },
    activityState: normalizeActivityState(rawParsed.activityState),
    hintsRemaining: (() => {
      const m = normalizeMonetizationState(
        rawParsed.monetizationState,
        getLocalDateKey(),
        rawParsed.hintsRemaining
      );
      return m.freeDailyHintsRemaining + m.bonusHintsRemaining;
    })(),
    wandsRemaining:
      typeof rawParsed.wandsRemaining === 'number' ? rawParsed.wandsRemaining : seed.wandsRemaining,
    studioSettings: (() => {
      const mergedStudio: StudioSettings = {
        ...DEFAULT_STUDIO_SETTINGS,
        ...(rawParsed.studioSettings ?? {}),
      };
      const normalizedRelax = normalizeRelaxationPreferences(
        rawParsed.relaxationAudio,
        mergedStudio
      );
      return {
        ...mergedStudio,
        soundEnabled: normalizedRelax.coloringSfxEnabled,
        completionSoundEnabled: normalizedRelax.completionSoundEnabled,
        hapticStrength: normalizedRelax.hapticStrength,
        hapticsEnabled: normalizedRelax.hapticStrength !== 'off',
      };
    })(),
    relaxationAudio: normalizeRelaxationPreferences(
      rawParsed.relaxationAudio,
      rawParsed.studioSettings
    ),
    monetizationState: normalizeMonetizationState(
      rawParsed.monetizationState,
      getLocalDateKey(),
      rawParsed.hintsRemaining
    ),
  };
}

function loadState(): PersistedState {
  const todayKey = getLocalDateKey();
  try {
    const raw =
      localStorage.getItem(STORAGE_KEY) ??
      localStorage.getItem('colorlune.state.v3') ??
      localStorage.getItem('colorlune.state.v2') ??
      localStorage.getItem('colorlune.state.v1');
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      if (parsed && parsed.progressByArtwork) {
        const migrated = migrateToV4(parsed);
        const normalizedMonetization = normalizeMonetizationState(
          migrated.monetizationState,
          todayKey,
          migrated.hintsRemaining
        );
        const withSession: PersistedState = {
          ...migrated,
          monetizationState: {
            ...normalizedMonetization,
            sessionCount: normalizedMonetization.sessionCount + 1,
          },
          hintsRemaining:
            normalizedMonetization.freeDailyHintsRemaining +
            normalizedMonetization.bonusHintsRemaining,
        };
        persistStateNow(withSession);
        return withSession;
      }
    }
  } catch {
    // Fallback to clean seed
  }
  const initial = createInitialSeedState();
  const withFirstSession: PersistedState = {
    ...initial,
    monetizationState: {
      ...initial.monetizationState,
      sessionCount: 1,
    },
  };
  persistStateNow(withFirstSession);
  return withFirstSession;
}

function registerPackageIntoEngines(pkg: CustomArtworkPackage): void {
  if (pkg.svgTemplate) {
    registerSvgTemplate(pkg.svgTemplate);
  }
  if (pkg.pixelJson) {
    registerPixelArtworkJson(pkg.pixelJson);
  }
  registerCustomArtwork(pkg.artwork);
}

function loadCustomPackages(): CustomArtworkPackage[] {
  try {
    const raw = localStorage.getItem(CUSTOM_PACKAGES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as CustomArtworkPackage[];
    if (!Array.isArray(parsed)) return [];
    for (const pkg of parsed) {
      if (pkg?.artwork?.id) {
        registerPackageIntoEngines(pkg);
      }
    }
    return parsed;
  } catch {
    return [];
  }
}

function persistCustomPackages(packages: CustomArtworkPackage[]): boolean {
  try {
    localStorage.setItem(CUSTOM_PACKAGES_KEY, JSON.stringify(packages));
    return true;
  } catch {
    return false;
  }
}

export function useColorluneStore() {
  const [customPackages, setCustomPackages] = useState<CustomArtworkPackage[]>(loadCustomPackages);
  const [state, setState] = useState<PersistedState>(loadState);
  const [todayDateKey, setTodayDateKey] = useState<string>(() => getLocalDateKey());
  const [celebrationQueueIds, setCelebrationQueueIds] = useState<string[]>([]);
  const stateRef = useRef<PersistedState>(state);
  stateRef.current = state;

  // Automatically detect local calendar date rollover at midnight or on focus/return
  useEffect(() => {
    const syncDate = () => {
      const next = getLocalDateKey();
      setTodayDateKey((prev) => (prev === next ? prev : next));
    };
    const interval = window.setInterval(syncDate, 60_000);
    window.addEventListener('focus', syncDate);
    document.addEventListener('visibilitychange', syncDate);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', syncDate);
      document.removeEventListener('visibilitychange', syncDate);
    };
  }, []);

  const commitState = useCallback((updater: (prev: PersistedState) => PersistedState) => {
    setState((prev) => {
      const next = updater(prev);
      stateRef.current = next;
      persistStateNow(next);
      return next;
    });
  }, []);

  // Refresh the 5 daily free hints automatically when the user's local calendar date rolls over
  useEffect(() => {
    if (state.monetizationState.dailyFreeHintsDateKey === todayDateKey) return;
    commitState((prev) => {
      const { monetization, totalHints } = applyHintDelta(prev.monetizationState, todayDateKey, {});
      return {
        ...prev,
        updatedAt: Date.now(),
        hintsRemaining: totalHints,
        monetizationState: monetization,
      };
    });
  }, [commitState, state.monetizationState.dailyFreeHintsDateKey, todayDateKey]);

  const updateStudioSettings = useCallback(
    (patch: Partial<StudioSettings>) => {
      commitState((prev) => {
        const nextStudio: StudioSettings = {
          ...DEFAULT_STUDIO_SETTINGS,
          ...(prev.studioSettings ?? {}),
          ...patch,
        };
        const prevRelax = normalizeRelaxationPreferences(prev.relaxationAudio, prev.studioSettings);

        let nextHapticStrength: HapticStrength = prevRelax.hapticStrength;
        if (patch.hapticStrength !== undefined) {
          nextHapticStrength = normalizeHapticStrength(patch.hapticStrength);
          nextStudio.hapticsEnabled = nextHapticStrength !== 'off';
        } else if (patch.hapticsEnabled !== undefined) {
          nextHapticStrength = patch.hapticsEnabled
            ? prevRelax.hapticStrength === 'off'
              ? 'gentle'
              : prevRelax.hapticStrength
            : 'off';
          nextStudio.hapticStrength = nextHapticStrength;
        }

        const nextRelax: RelaxationAudioPreferences = {
          ...prevRelax,
          coloringSfxEnabled:
            patch.soundEnabled !== undefined ? patch.soundEnabled : prevRelax.coloringSfxEnabled,
          completionSoundEnabled:
            patch.completionSoundEnabled !== undefined
              ? patch.completionSoundEnabled
              : prevRelax.completionSoundEnabled,
          hapticStrength: nextHapticStrength,
        };

        return {
          ...prev,
          updatedAt: Date.now(),
          studioSettings: {
            ...nextStudio,
            soundEnabled: nextRelax.coloringSfxEnabled,
            completionSoundEnabled: nextRelax.completionSoundEnabled,
            hapticStrength: nextRelax.hapticStrength,
            hapticsEnabled: nextRelax.hapticStrength !== 'off',
          },
          relaxationAudio: nextRelax,
        };
      });
    },
    [commitState]
  );

  const updateRelaxationAudio = useCallback(
    (patch: Partial<RelaxationAudioPreferences>) => {
      commitState((prev) => {
        const prevRelax = normalizeRelaxationPreferences(prev.relaxationAudio, prev.studioSettings);
        const nextRelax = normalizeRelaxationPreferences(
          {
            ...prevRelax,
            ...patch,
            soundVolumes: patch.soundVolumes
              ? { ...prevRelax.soundVolumes, ...patch.soundVolumes }
              : prevRelax.soundVolumes,
          },
          prev.studioSettings
        );
        return {
          ...prev,
          updatedAt: Date.now(),
          relaxationAudio: nextRelax,
          studioSettings: {
            ...DEFAULT_STUDIO_SETTINGS,
            ...(prev.studioSettings ?? {}),
            soundEnabled: nextRelax.coloringSfxEnabled,
            completionSoundEnabled: nextRelax.completionSoundEnabled,
            hapticStrength: nextRelax.hapticStrength,
            hapticsEnabled: nextRelax.hapticStrength !== 'off',
          },
        };
      });
    },
    [commitState]
  );

  const toggleRelaxationSound = useCallback(
    (soundId: AmbientSoundId): { action: 'added' | 'removed' | 'limit-reached'; activeSounds: AmbientSoundId[] } => {
      const current = normalizeRelaxationPreferences(
        stateRef.current.relaxationAudio,
        stateRef.current.studioSettings
      );
      const res = toggleAmbientSoundSelection(current.activeSounds, soundId);
      if (res.action === 'limit-reached') {
        return { action: 'limit-reached', activeSounds: current.activeSounds };
      }
      commitState((prev) => {
        const prevRelax = normalizeRelaxationPreferences(prev.relaxationAudio, prev.studioSettings);
        const toggled = toggleAmbientSoundSelection(prevRelax.activeSounds, soundId);
        return {
          ...prev,
          updatedAt: Date.now(),
          relaxationAudio: {
            ...prevRelax,
            activeSounds: toggled.next,
            ambientEnabled: toggled.next.length > 0 ? true : false,
          },
        };
      });
      return { action: res.action, activeSounds: res.next };
    },
    [commitState]
  );

  const setRelaxationSoundVolume = useCallback(
    (soundId: AmbientSoundId, volume: number) => {
      const clamped = clampUnit(volume, 0.7);
      commitState((prev) => {
        const prevRelax = normalizeRelaxationPreferences(prev.relaxationAudio, prev.studioSettings);
        return {
          ...prev,
          updatedAt: Date.now(),
          relaxationAudio: {
            ...prevRelax,
            soundVolumes: {
              ...prevRelax.soundVolumes,
              [soundId]: clamped,
            },
          },
        };
      });
    },
    [commitState]
  );

  const updateResumeState = useCallback(
    (
      artworkId: string,
      patch: {
        lastSelectedColor?: number;
        lastArtStyle?: ArtPaintStyle;
        lastArtPaletteKey?: string;
      }
    ) => {
      if (artworkId.startsWith('world:')) {
        commitState((prev) => {
          const existing = prev.worldState.worldObjectProgress[artworkId];
          if (!existing) return prev;
          return {
            ...prev,
            updatedAt: Date.now(),
            worldState: {
              ...prev.worldState,
              worldObjectProgress: {
                ...prev.worldState.worldObjectProgress,
                [artworkId]: {
                  ...existing,
                  ...patch,
                },
              },
            },
          };
        });
        return;
      }

      const artwork = ARTWORKS.find((a) => a.id === artworkId);
      if (!artwork) return;

      commitState((prev) => {
        const existing = prev.progressByArtwork[artworkId];
        if (!existing) return prev;
        return {
          ...prev,
          updatedAt: Date.now(),
          progressByArtwork: {
            ...prev.progressByArtwork,
            [artworkId]: {
              ...existing,
              ...patch,
            },
          },
        };
      });
    },
    [commitState]
  );

  const updateArtworkFill = useCallback(
    (
      artworkId: string,
      nextFilled: Record<string, string>,
      options?: {
        consumeHint?: boolean;
        consumeWand?: boolean;
        regionStyles?: Record<string, ArtPaintStyle>;
        historyStep?: ColoringHistoryStep;
        replaceHistory?: ColoringHistoryStep[];
        lastSelectedColor?: number;
        lastArtStyle?: ArtPaintStyle;
        lastArtPaletteKey?: string;
      }
    ): { justCompleted: boolean; unlockedWorldItem: boolean } => {
      // Dedicated isolated My World object coloring flow (never touches Discover/Mode catalogs)
      const parsedWorld = parseWorldObjectArtworkId(artworkId);
      if (parsedWorld) {
        const worldObj = getWorldObjectById(parsedWorld.objectId);
        const tmpl = SVG_TEMPLATES[artworkId];
        if (!worldObj || !tmpl) {
          return { justCompleted: false, unlockedWorldItem: false };
        }

        const totalRegions = Math.max(1, tmpl.regions.length);
        const filledCount = Object.keys(nextFilled).length;
        const isNowCompleted = filledCount >= totalRegions;
        const percent = isNowCompleted
          ? 100
          : filledCount === 0
            ? 0
            : Math.min(99, Math.max(1, Math.round((filledCount / totalRegions) * 100)));

        const currentState = stateRef.current;
        const existingNow = currentState.worldState.worldObjectProgress[artworkId];
        const wasCompleted = existingNow?.completed ?? false;
        const justCompleted = isNowCompleted && !wasCompleted;
        const alreadyUnlocked = currentState.worldState.unlockedObjectIds.includes(worldObj.id);
        const unlockedWorldItem = isNowCompleted && !alreadyUnlocked;

        const now = Date.now();
        const dateKey = getLocalDateKey(new Date(now));
        let earnedAchievementIds: string[] = [];

        commitState((prev) => {
          const existing = prev.worldState.worldObjectProgress[artworkId];
          const prevFilledCount = Object.keys(existing?.filled ?? {}).length;
          const regionsDelta = Math.max(0, filledCount - prevFilledCount);

          let nextHistory: ColoringHistoryStep[] = existing?.historySteps ?? [];
          if (options?.replaceHistory !== undefined) {
            nextHistory = options.replaceHistory;
          } else if (filledCount === 0) {
            nextHistory = [];
          } else if (options?.historyStep) {
            nextHistory = [...nextHistory.slice(-(MAX_HISTORY_STEPS - 1)), options.historyStep];
          }

          const updatedProg: ArtworkProgress = {
            artworkId,
            filled: nextFilled,
            regionStyles: options?.regionStyles ?? existing?.regionStyles,
            historySteps: nextHistory,
            lastSelectedColor: options?.lastSelectedColor ?? existing?.lastSelectedColor,
            lastArtStyle: options?.lastArtStyle ?? existing?.lastArtStyle,
            lastArtPaletteKey: options?.lastArtPaletteKey ?? existing?.lastArtPaletteKey,
            totalRegions,
            percent,
            completed: isNowCompleted,
            completedAt: isNowCompleted ? existing?.completedAt ?? now : undefined,
            savedToCollection: true,
            favorite: existing?.favorite ?? false,
            lastUpdated: now,
          };

          const prevUnlocked = new Set(prev.worldState.unlockedObjectIds);
          const prevUnseen = new Set(prev.worldState.unseenUnlockedObjectIds);
          if (isNowCompleted) {
            if (!prevUnlocked.has(worldObj.id)) {
              prevUnlocked.add(worldObj.id);
            }
            // Mark unseen so returning to My World animates this object cleanly
            if (!existing?.completed) {
              prevUnseen.add(worldObj.id);
            }
          }

          const nextUnlockedIds = Array.from(prevUnlocked);
          const nextCompletedWorlds = computeCompletedWorldIds(nextUnlockedIds);
          const nextWorldState: PersistedWorldState = {
            ...prev.worldState,
            unlockedObjectIds: nextUnlockedIds,
            unseenUnlockedObjectIds: Array.from(prevUnseen),
            completedWorldIds: nextCompletedWorlds,
            lastDifficultyByObject: {
              ...prev.worldState.lastDifficultyByObject,
              [worldObj.id]: parsedWorld.difficulty,
            },
            worldObjectProgress: {
              ...prev.worldState.worldObjectProgress,
              [artworkId]: updatedProg,
            },
          };

          const loggedActivity = recordActivityEvent(prev.activityState, {
            dateKey,
            regionsDelta,
            completedWorldObjectId:
              isNowCompleted && !existing?.completed ? worldObj.id : undefined,
          });
          const achResult = applyAutoAchievements(
            prev.progressByArtwork,
            nextWorldState,
            loggedActivity,
            dateKey,
            now
          );
          earnedAchievementIds = achResult.newlyUnlockedIds;

          const hintResult = applyHintDelta(prev.monetizationState, dateKey, {
            consumeOne: options?.consumeHint,
            addBonus: achResult.hintsBonus,
          });

          return {
            ...prev,
            updatedAt: now,
            worldState: nextWorldState,
            activityState: achResult.activityState,
            hintsRemaining: hintResult.totalHints,
            monetizationState: hintResult.monetization,
            wandsRemaining: options?.consumeWand
              ? Math.max(0, prev.wandsRemaining - 1)
              : prev.wandsRemaining,
          };
        });

        if (earnedAchievementIds.length > 0) {
          setCelebrationQueueIds((q) => [...q, ...earnedAchievementIds]);
        }

        return { justCompleted, unlockedWorldItem };
      }

      const artwork = ARTWORKS.find((a) => a.id === artworkId);
      if (!artwork) return { justCompleted: false, unlockedWorldItem: false };

      const totalRegions = getTotalRegionsForArtwork(artwork);
      const filledCount = Object.keys(nextFilled).length;
      const isNowCompleted = filledCount >= totalRegions;
      const percent = isNowCompleted
        ? 100
        : filledCount === 0
          ? 0
          : Math.min(99, Math.max(1, Math.round((filledCount / totalRegions) * 100)));

      const currentState = stateRef.current;
      const existingNow = currentState.progressByArtwork[artworkId];
      const wasCompleted = existingNow?.completed ?? false;
      const justCompleted = isNowCompleted && !wasCompleted;

      const matchingWorldObjects = getWorldObjectsByArtworkId(artworkId);
      const alreadyUnlockedSet = new Set(currentState.worldState.unlockedObjectIds);
      const newlyUnlockedObjects: UnlockedWorldNotification[] = isNowCompleted
        ? matchingWorldObjects
            .filter((obj) => !alreadyUnlockedSet.has(obj.id))
            .map((obj) => ({
              worldId: obj.worldId,
              worldNameKey: getWorldById(obj.worldId).nameKey,
              objectId: obj.id,
              objectNameKey: obj.nameKey,
            }))
        : [];
      const unlockedWorldItem = newlyUnlockedObjects.length > 0;

      const now = Date.now();
      const dateKey = getLocalDateKey(new Date(now));
      let earnedAchievementIds: string[] = [];

      commitState((prev) => {
        const existing = prev.progressByArtwork[artworkId];
        const prevCompleted = existing?.completed ?? false;
        const prevFilledCount = Object.keys(existing?.filled ?? {}).length;
        const regionsDelta = Math.max(0, filledCount - prevFilledCount);

        let nextWorldItems = prev.worldItems;
        if (isNowCompleted && !prevCompleted) {
          const lockedIndex = prev.worldItems.findIndex((item) => !item.unlocked);
          if (lockedIndex !== -1) {
            nextWorldItems = prev.worldItems.map((item, idx) =>
              idx === lockedIndex ? { ...item, unlocked: true, placed: true } : item
            );
          }
        }

        let nextWorldState = prev.worldState;
        if (isNowCompleted && matchingWorldObjects.length > 0) {
          const prevUnlocked = new Set(prev.worldState.unlockedObjectIds);
          const prevUnseen = new Set(prev.worldState.unseenUnlockedObjectIds);
          let changed = false;
          for (const obj of matchingWorldObjects) {
            if (!prevUnlocked.has(obj.id)) {
              prevUnlocked.add(obj.id);
              prevUnseen.add(obj.id);
              changed = true;
            }
          }
          if (changed) {
            const nextUnlockedIds = Array.from(prevUnlocked);
            nextWorldState = {
              ...prev.worldState,
              unlockedObjectIds: nextUnlockedIds,
              unseenUnlockedObjectIds: Array.from(prevUnseen),
              completedWorldIds: computeCompletedWorldIds(nextUnlockedIds),
            };
          }
        }

        let nextHistory: ColoringHistoryStep[] = existing?.historySteps ?? [];
        if (options?.replaceHistory !== undefined) {
          nextHistory = options.replaceHistory;
        } else if (filledCount === 0) {
          nextHistory = [];
        } else if (options?.historyStep) {
          nextHistory = [...nextHistory.slice(-(MAX_HISTORY_STEPS - 1)), options.historyStep];
        }

        const updatedProgress: ArtworkProgress = {
          artworkId,
          filled: nextFilled,
          regionStyles: options?.regionStyles ?? existing?.regionStyles,
          historySteps: nextHistory,
          lastSelectedColor: options?.lastSelectedColor ?? existing?.lastSelectedColor,
          lastArtStyle: options?.lastArtStyle ?? existing?.lastArtStyle,
          lastArtPaletteKey: options?.lastArtPaletteKey ?? existing?.lastArtPaletteKey,
          totalRegions,
          percent,
          completed: isNowCompleted,
          completedAt: isNowCompleted ? existing?.completedAt ?? now : undefined,
          savedToCollection: existing?.savedToCollection || isNowCompleted || filledCount > 0,
          favorite: existing?.favorite ?? false,
          lastUpdated: now,
        };

        const nextProgressByArtwork = {
          ...prev.progressByArtwork,
          [artworkId]: updatedProgress,
        };

        const loggedActivity = recordActivityEvent(prev.activityState, {
          dateKey,
          regionsDelta,
          mode: artwork.mode,
          completedArtworkId: isNowCompleted && !prevCompleted ? artworkId : undefined,
        });
        const achResult = applyAutoAchievements(
          nextProgressByArtwork,
          nextWorldState,
          loggedActivity,
          dateKey,
          now
        );
        earnedAchievementIds = achResult.newlyUnlockedIds;

        const hintResult = applyHintDelta(prev.monetizationState, dateKey, {
          consumeOne: options?.consumeHint,
          addBonus: achResult.hintsBonus,
        });
        const nextMonetization: PersistedMonetizationState =
          isNowCompleted && !prevCompleted
            ? {
                ...hintResult.monetization,
                completedArtworksSinceLastInterstitial:
                  hintResult.monetization.completedArtworksSinceLastInterstitial + 1,
              }
            : hintResult.monetization;

        return {
          ...prev,
          updatedAt: now,
          progressByArtwork: nextProgressByArtwork,
          worldItems: nextWorldItems,
          worldState: nextWorldState,
          activityState: achResult.activityState,
          hintsRemaining: hintResult.totalHints,
          monetizationState: nextMonetization,
          wandsRemaining: options?.consumeWand
            ? Math.max(0, prev.wandsRemaining - 1)
            : prev.wandsRemaining,
        };
      });

      if (earnedAchievementIds.length > 0) {
        setCelebrationQueueIds((q) => [...q, ...earnedAchievementIds]);
      }

      return { justCompleted, unlockedWorldItem };
    },
    [commitState]
  );

  const updatePixelProgress = useCallback(
    (
      artworkId: string,
      nextMask: Uint8Array,
      options?: {
        consumeHint?: boolean;
        consumeWand?: boolean;
        historyStep?: ColoringHistoryStep;
        replaceHistory?: ColoringHistoryStep[];
        lastSelectedColor?: number;
      }
    ): { justCompleted: boolean; unlockedWorldItem: boolean } => {
      const artwork = ARTWORKS.find((a) => a.id === artworkId);
      if (!artwork || artwork.canvasType !== 'pixel') {
        return { justCompleted: false, unlockedWorldItem: false };
      }

      const template = PIXEL_TEMPLATES[artwork.templateId];
      if (!template) return { justCompleted: false, unlockedWorldItem: false };

      const { totalDone } = countPaintedPixels(nextMask, template);
      const totalRegions = template.totalPaintable;
      const isNowCompleted = totalDone >= totalRegions;
      const percent = isNowCompleted
        ? 100
        : totalDone === 0
          ? 0
          : Math.min(99, Math.max(1, Math.round((totalDone / totalRegions) * 100)));

      const encodedMask = encodePixelMask(nextMask);

      const currentState = stateRef.current;
      const existingNow = currentState.progressByArtwork[artworkId];
      const wasCompleted = existingNow?.completed ?? false;
      const justCompleted = isNowCompleted && !wasCompleted;

      const matchingWorldObjects = getWorldObjectsByArtworkId(artworkId);
      const alreadyUnlockedSet = new Set(currentState.worldState.unlockedObjectIds);
      const newlyUnlockedCount = isNowCompleted
        ? matchingWorldObjects.filter((obj) => !alreadyUnlockedSet.has(obj.id)).length
        : 0;
      const unlockedWorldItem = newlyUnlockedCount > 0;

      const now = Date.now();
      const dateKey = getLocalDateKey(new Date(now));
      let earnedAchievementIds: string[] = [];

      commitState((prev) => {
        const existing = prev.progressByArtwork[artworkId];
        const prevCompleted = existing?.completed ?? false;
        let prevDone = 0;
        if (existing && (existing.pixelMask || Object.keys(existing.filled ?? {}).length > 0)) {
          const prevMask = decodePixelMask(
            existing.pixelMask,
            template.pixels.length,
            existing.filled,
            template.size
          );
          prevDone = countPaintedPixels(prevMask, template).totalDone;
        }
        const pixelsDelta = Math.max(0, totalDone - prevDone);

        let nextWorldItems = prev.worldItems;
        if (isNowCompleted && !prevCompleted) {
          const lockedIndex = prev.worldItems.findIndex((item) => !item.unlocked);
          if (lockedIndex !== -1) {
            nextWorldItems = prev.worldItems.map((item, idx) =>
              idx === lockedIndex ? { ...item, unlocked: true, placed: true } : item
            );
          }
        }

        let nextWorldState = prev.worldState;
        if (isNowCompleted && matchingWorldObjects.length > 0) {
          const prevUnlocked = new Set(prev.worldState.unlockedObjectIds);
          const prevUnseen = new Set(prev.worldState.unseenUnlockedObjectIds);
          let changed = false;
          for (const obj of matchingWorldObjects) {
            if (!prevUnlocked.has(obj.id)) {
              prevUnlocked.add(obj.id);
              prevUnseen.add(obj.id);
              changed = true;
            }
          }
          if (changed) {
            const nextUnlockedIds = Array.from(prevUnlocked);
            nextWorldState = {
              ...prev.worldState,
              unlockedObjectIds: nextUnlockedIds,
              unseenUnlockedObjectIds: Array.from(prevUnseen),
              completedWorldIds: computeCompletedWorldIds(nextUnlockedIds),
            };
          }
        }

        let nextHistory: ColoringHistoryStep[] = existing?.historySteps ?? [];
        if (options?.replaceHistory !== undefined) {
          nextHistory = options.replaceHistory;
        } else if (totalDone === 0) {
          nextHistory = [];
        } else if (options?.historyStep) {
          nextHistory = [...nextHistory.slice(-(MAX_HISTORY_STEPS - 1)), options.historyStep];
        }

        const updatedProgress: ArtworkProgress = {
          artworkId,
          filled: {},
          pixelMask: encodedMask,
          historySteps: nextHistory,
          lastSelectedColor: options?.lastSelectedColor ?? existing?.lastSelectedColor,
          totalRegions,
          percent,
          completed: isNowCompleted,
          completedAt: isNowCompleted ? existing?.completedAt ?? now : undefined,
          savedToCollection: existing?.savedToCollection || isNowCompleted || totalDone > 0,
          favorite: existing?.favorite ?? false,
          lastUpdated: now,
        };

        const nextProgressByArtwork = {
          ...prev.progressByArtwork,
          [artworkId]: updatedProgress,
        };

        const loggedActivity = recordActivityEvent(prev.activityState, {
          dateKey,
          pixelsDelta,
          mode: artwork.mode,
          completedArtworkId: isNowCompleted && !prevCompleted ? artworkId : undefined,
        });
        const achResult = applyAutoAchievements(
          nextProgressByArtwork,
          nextWorldState,
          loggedActivity,
          dateKey,
          now
        );
        earnedAchievementIds = achResult.newlyUnlockedIds;

        const hintResult = applyHintDelta(prev.monetizationState, dateKey, {
          consumeOne: options?.consumeHint,
          addBonus: achResult.hintsBonus,
        });
        const nextMonetization: PersistedMonetizationState =
          isNowCompleted && !prevCompleted
            ? {
                ...hintResult.monetization,
                completedArtworksSinceLastInterstitial:
                  hintResult.monetization.completedArtworksSinceLastInterstitial + 1,
              }
            : hintResult.monetization;

        return {
          ...prev,
          updatedAt: now,
          progressByArtwork: nextProgressByArtwork,
          worldItems: nextWorldItems,
          worldState: nextWorldState,
          activityState: achResult.activityState,
          hintsRemaining: hintResult.totalHints,
          monetizationState: nextMonetization,
          wandsRemaining: options?.consumeWand
            ? Math.max(0, prev.wandsRemaining - 1)
            : prev.wandsRemaining,
        };
      });

      if (earnedAchievementIds.length > 0) {
        setCelebrationQueueIds((q) => [...q, ...earnedAchievementIds]);
      }

      return { justCompleted, unlockedWorldItem };
    },
    [commitState]
  );

  const toggleFavorite = useCallback(
    (artworkId: string) => {
      const artwork = ARTWORKS.find((a) => a.id === artworkId);
      if (!artwork) return;

      const now = Date.now();
      commitState((prev) => {
        const existing = prev.progressByArtwork[artworkId];
        const totalRegions = getTotalRegionsForArtwork(artwork);
        const next: ArtworkProgress = existing
          ? { ...existing, favorite: !existing.favorite, lastUpdated: now }
          : {
              artworkId,
              filled: {},
              totalRegions,
              percent: 0,
              completed: false,
              savedToCollection: true,
              favorite: true,
              lastUpdated: now,
            };
        return {
          ...prev,
          updatedAt: now,
          progressByArtwork: {
            ...prev.progressByArtwork,
            [artworkId]: next,
          },
        };
      });
    },
    [commitState]
  );

  const saveToCollection = useCallback(
    (artworkId: string) => {
      const now = Date.now();
      commitState((prev) => {
        const existing = prev.progressByArtwork[artworkId];
        if (!existing) return prev;
        return {
          ...prev,
          updatedAt: now,
          progressByArtwork: {
            ...prev.progressByArtwork,
            [artworkId]: {
              ...existing,
              savedToCollection: true,
              favorite: true,
              lastUpdated: now,
            },
          },
        };
      });
    },
    [commitState]
  );

  const downloadOfflinePackage = useCallback(
    async (packageId: string): Promise<{ ok: boolean; sizeBytes: number; count: number }> => {
      const pkg = OFFLINE_PACKAGES.find((p) => p.id === packageId);
      if (!pkg) return { ok: false, sizeBytes: 0, count: 0 };

      const artworksInPkg = pkg.artworkIds
        .map((id) => ARTWORKS.find((a) => a.id === id))
        .filter((a): a is Artwork => Boolean(a));

      const lazyArtworks = artworksInPkg.filter((a) => isLazySvgArtwork(a));
      const localArtworks = artworksInPkg.filter((a) => !isLazySvgArtwork(a));

      let totalBytes = 0;

      if (lazyArtworks.length > 0) {
        const results = await Promise.all(lazyArtworks.map((art) => cacheArtArtworkOffline(art)));
        if (results.some((r) => !r.ok)) {
          return { ok: false, sizeBytes: 0, count: 0 };
        }
        totalBytes += results.reduce((sum, r) => sum + r.sizeBytes, 0);
      }

      if (localArtworks.length > 0) {
        const bundleItems = localArtworks.map((art) => ({
          id: art.id,
          payload: serializeArtworkPayload(art),
        }));

        const serialized = JSON.stringify({
          schemaVersion: 1,
          packageId: pkg.id,
          downloadedAt: Date.now(),
          items: bundleItems,
        });

        const localBytes = new Blob([serialized]).size;
        try {
          localStorage.setItem(`${OFFLINE_PKG_PREFIX}${pkg.id}`, serialized);
        } catch {
          return { ok: false, sizeBytes: 0, count: 0 };
        }
        totalBytes += localBytes;
      }

      const now = Date.now();
      commitState((prev) => ({
        ...prev,
        updatedAt: now,
        offlinePackages: {
          ...prev.offlinePackages,
          [pkg.id]: {
            packageId: pkg.id,
            artworkIds: pkg.artworkIds,
            downloadedAt: now,
            sizeBytes: totalBytes,
            version: 1,
          },
        },
      }));

      return { ok: true, sizeBytes: totalBytes, count: pkg.artworkIds.length };
    },
    [commitState]
  );

  const recordOfflinePackageDownloaded = useCallback(
    (packageId: string, sizeBytes: number) => {
      const pkg = OFFLINE_PACKAGES.find((p) => p.id === packageId);
      if (!pkg) return;

      const artworksInPkg = pkg.artworkIds
        .map((id) => ARTWORKS.find((a) => a.id === id))
        .filter((a): a is Artwork => Boolean(a));
      const localArtworks = artworksInPkg.filter((a) => !isLazySvgArtwork(a));
      let finalSizeBytes = sizeBytes;

      if (localArtworks.length > 0) {
        const bundleItems = localArtworks.map((art) => ({
          id: art.id,
          payload: serializeArtworkPayload(art),
        }));
        const serialized = JSON.stringify({
          schemaVersion: 1,
          packageId: pkg.id,
          downloadedAt: Date.now(),
          items: bundleItems,
        });
        try {
          localStorage.setItem(`${OFFLINE_PKG_PREFIX}${pkg.id}`, serialized);
          finalSizeBytes = Math.max(finalSizeBytes, new Blob([serialized]).size);
        } catch {
          // Ignore storage pressure
        }
      }

      const now = Date.now();
      commitState((prev) => ({
        ...prev,
        updatedAt: now,
        offlinePackages: {
          ...prev.offlinePackages,
          [pkg.id]: {
            packageId: pkg.id,
            artworkIds: pkg.artworkIds,
            downloadedAt: now,
            sizeBytes: finalSizeBytes,
            version: 1,
          },
        },
      }));
    },
    [commitState]
  );

  const removeOfflinePackage = useCallback(
    (packageId: string) => {
      void removeArtworkPackageAssets(packageId);
      try {
        localStorage.removeItem(`${OFFLINE_PKG_PREFIX}${packageId}`);
      } catch {
        // Ignore storage errors
      }
      const now = Date.now();
      commitState((prev) => {
        const nextPackages = { ...prev.offlinePackages };
        delete nextPackages[packageId];
        return {
          ...prev,
          updatedAt: now,
          offlinePackages: nextPackages,
        };
      });
    },
    [commitState]
  );

  const toggleOfflineArtwork = useCallback(
    async (artworkId: string): Promise<{ downloaded: boolean; sizeBytes: number }> => {
      const artwork = ARTWORKS.find((a) => a.id === artworkId);
      if (!artwork) return { downloaded: false, sizeBytes: 0 };

      const existingSingle = stateRef.current.offlineSingleArtworks[artworkId];
      if (existingSingle) {
        if (isLazySvgArtwork(artwork)) {
          void removeArtArtworkOffline(artwork);
        }
        try {
          localStorage.removeItem(`${OFFLINE_ART_PREFIX}${artworkId}`);
        } catch {
          // Ignore
        }
        const now = Date.now();
        commitState((prev) => {
          const nextSingles = { ...prev.offlineSingleArtworks };
          delete nextSingles[artworkId];
          return {
            ...prev,
            updatedAt: now,
            offlineSingleArtworks: nextSingles,
          };
        });
        return { downloaded: false, sizeBytes: 0 };
      }

      let sizeBytes = 0;
      if (isLazySvgArtwork(artwork)) {
        const res = await cacheArtArtworkOffline(artwork);
        if (!res.ok) return { downloaded: false, sizeBytes: 0 };
        sizeBytes = res.sizeBytes;
      } else {
        const serialized = serializeArtworkPayload(artwork);
        sizeBytes = new Blob([serialized]).size;
        try {
          localStorage.setItem(`${OFFLINE_ART_PREFIX}${artworkId}`, serialized);
        } catch {
          return { downloaded: false, sizeBytes: 0 };
        }
      }

      const now = Date.now();
      commitState((prev) => ({
        ...prev,
        updatedAt: now,
        offlineSingleArtworks: {
          ...prev.offlineSingleArtworks,
          [artworkId]: {
            artworkId,
            downloadedAt: now,
            sizeBytes,
          },
        },
      }));
      return { downloaded: true, sizeBytes };
    },
    [commitState]
  );

  const setActiveWorldId = useCallback(
    (worldId: WorldId) => {
      commitState((prev) => ({
        ...prev,
        updatedAt: Date.now(),
        worldState: {
          ...prev.worldState,
          activeWorldId: worldId,
        },
      }));
    },
    [commitState]
  );

  const setWorldTimeOfDay = useCallback(
    (timeOfDay: WorldTimeOfDay) => {
      commitState((prev) => ({
        ...prev,
        updatedAt: Date.now(),
        worldState: {
          ...prev.worldState,
          timeOfDay,
        },
      }));
    },
    [commitState]
  );

  const setWorldAmbientSound = useCallback(
    (enabled: boolean) => {
      commitState((prev) => ({
        ...prev,
        updatedAt: Date.now(),
        worldState: {
          ...prev.worldState,
          ambientSoundEnabled: enabled,
        },
      }));
    },
    [commitState]
  );

  const setWorldAmbientVolume = useCallback(
    (volume: number) => {
      const clamped = Math.max(0, Math.min(1, volume));
      commitState((prev) => ({
        ...prev,
        updatedAt: Date.now(),
        worldState: {
          ...prev.worldState,
          ambientSoundVolume: clamped,
        },
      }));
    },
    [commitState]
  );

  const setWorldAnimationsEnabled = useCallback(
    (enabled: boolean) => {
      commitState((prev) => ({
        ...prev,
        updatedAt: Date.now(),
        worldState: {
          ...prev.worldState,
          animationsEnabled: enabled,
        },
      }));
    },
    [commitState]
  );

  const setWorldObjectDifficulty = useCallback(
    (objectId: string, difficulty: ArtworkDifficulty) => {
      commitState((prev) => ({
        ...prev,
        updatedAt: Date.now(),
        worldState: {
          ...prev.worldState,
          lastDifficultyByObject: {
            ...prev.worldState.lastDifficultyByObject,
            [objectId]: difficulty,
          },
        },
      }));
    },
    [commitState]
  );

  const markWorldCelebrationSeen = useCallback(
    (worldId: WorldId) => {
      commitState((prev) => {
        if (prev.worldState.celebratedWorldIds.includes(worldId)) return prev;
        return {
          ...prev,
          updatedAt: Date.now(),
          worldState: {
            ...prev.worldState,
            celebratedWorldIds: [...prev.worldState.celebratedWorldIds, worldId],
          },
        };
      });
    },
    [commitState]
  );

  /**
   * Resets a specific (object, difficulty) coloring canvas for replay while
   * strictly preserving the object's unlocked colored appearance in My World.
   */
  const resetWorldObjectForReplay = useCallback(
    (artworkId: string) => {
      if (!artworkId.startsWith('world:')) return;
      commitState((prev) => {
        const nextProg = { ...prev.worldState.worldObjectProgress };
        delete nextProg[artworkId];
        return {
          ...prev,
          updatedAt: Date.now(),
          worldState: {
            ...prev.worldState,
            worldObjectProgress: nextProg,
          },
        };
      });
    },
    [commitState]
  );

  const toggleWorldObjectVisibility = useCallback(
    (objectId: string) => {
      commitState((prev) => {
        if (!prev.worldState.unlockedObjectIds.includes(objectId)) return prev;
        const hiddenSet = new Set(prev.worldState.hiddenObjectIds);
        if (hiddenSet.has(objectId)) {
          hiddenSet.delete(objectId);
        } else {
          hiddenSet.add(objectId);
        }
        return {
          ...prev,
          updatedAt: Date.now(),
          worldState: {
            ...prev.worldState,
            hiddenObjectIds: Array.from(hiddenSet),
          },
        };
      });
    },
    [commitState]
  );

  const markWorldObjectUnlockSeen = useCallback(
    (objectId: string) => {
      commitState((prev) => {
        if (!prev.worldState.unseenUnlockedObjectIds.includes(objectId)) return prev;
        return {
          ...prev,
          updatedAt: Date.now(),
          worldState: {
            ...prev.worldState,
            unseenUnlockedObjectIds: prev.worldState.unseenUnlockedObjectIds.filter(
              (id) => id !== objectId
            ),
          },
        };
      });
    },
    [commitState]
  );

  const toggleWorldItemPlaced = useCallback(
    (itemId: string) => {
      commitState((prev) => ({
        ...prev,
        updatedAt: Date.now(),
        worldItems: prev.worldItems.map((item) =>
          item.id === itemId && item.unlocked ? { ...item, placed: !item.placed } : item
        ),
      }));
    },
    [commitState]
  );

  const consumeHint = useCallback(() => {
    const todayKey = getLocalDateKey();
    commitState((prev) => {
      const { monetization, totalHints } = applyHintDelta(prev.monetizationState, todayKey, {
        consumeOne: true,
      });
      return {
        ...prev,
        updatedAt: Date.now(),
        hintsRemaining: totalHints,
        monetizationState: monetization,
      };
    });
  }, [commitState]);

  const applyVerifiedEntitlement = useCallback(
    (entitlement: ColorluneEntitlement) => {
      commitState((prev) => ({
        ...prev,
        updatedAt: Date.now(),
        monetizationState: {
          ...prev.monetizationState,
          entitlement,
        },
      }));
    },
    [commitState]
  );

  const grantVerifiedRewardedHints = useCallback(
    (amount = REWARDED_AD_HINTS_BONUS) => {
      const clean = Math.max(1, Math.floor(amount));
      const todayKey = getLocalDateKey();
      commitState((prev) => {
        const { monetization, totalHints } = applyHintDelta(prev.monetizationState, todayKey, {
          addBonus: clean,
        });
        return {
          ...prev,
          updatedAt: Date.now(),
          hintsRemaining: totalHints,
          monetizationState: monetization,
        };
      });
    },
    [commitState]
  );

  const grantVerifiedBonusArtworkAccess = useCallback(
    (baseArtworkId: string) => {
      if (!baseArtworkId) return;
      commitState((prev) => {
        if (prev.monetizationState.rewardedBonusArtworkIds.includes(baseArtworkId)) {
          return prev;
        }
        return {
          ...prev,
          updatedAt: Date.now(),
          monetizationState: {
            ...prev.monetizationState,
            rewardedBonusArtworkIds: [
              ...prev.monetizationState.rewardedBonusArtworkIds,
              baseArtworkId,
            ],
          },
        };
      });
    },
    [commitState]
  );

  const grantVerifiedRewardedDailyBonus = useCallback(
    (dateKey: string): { granted: boolean; hintsAdded: number } => {
      if (stateRef.current.monetizationState.lastRewardedDailyBonusDateKey === dateKey) {
        return { granted: false, hintsAdded: 0 };
      }
      commitState((prev) => {
        if (prev.monetizationState.lastRewardedDailyBonusDateKey === dateKey) {
          return prev;
        }
        const { monetization, totalHints } = applyHintDelta(prev.monetizationState, dateKey, {
          addBonus: REWARDED_AD_HINTS_BONUS,
        });
        return {
          ...prev,
          updatedAt: Date.now(),
          hintsRemaining: totalHints,
          monetizationState: {
            ...monetization,
            lastRewardedDailyBonusDateKey: dateKey,
          },
        };
      });
      return { granted: true, hintsAdded: REWARDED_AD_HINTS_BONUS };
    },
    [commitState]
  );

  const recordInterstitialShown = useCallback(
    (nowMs = Date.now()) => {
      commitState((prev) => ({
        ...prev,
        updatedAt: nowMs,
        monetizationState: {
          ...prev.monetizationState,
          completedArtworksSinceLastInterstitial: 0,
          lastInterstitialShownAt: nowMs,
        },
      }));
    },
    [commitState]
  );

  const updatePrivacyConsent = useCallback(
    (patch: Partial<PrivacyConsentState>) => {
      commitState((prev) => ({
        ...prev,
        updatedAt: Date.now(),
        monetizationState: {
          ...prev.monetizationState,
          privacyConsent: {
            ...prev.monetizationState.privacyConsent,
            ...patch,
            consentUpdatedAt: Date.now(),
          },
        },
      }));
    },
    [commitState]
  );

  const setArtisticTexture = useCallback(
    (texture: ArtisticPaperTexture): boolean => {
      const activePlus = isEntitlementActive(stateRef.current.monetizationState.entitlement);
      if (isArtisticTexturePremium(texture) && !activePlus) {
        return false;
      }
      commitState((prev) => ({
        ...prev,
        updatedAt: Date.now(),
        monetizationState: {
          ...prev.monetizationState,
          artisticTexture: texture,
        },
      }));
      return true;
    },
    [commitState]
  );

  const recordActiveColoringSeconds = useCallback(
    (seconds: number) => {
      const clean = Math.floor(seconds);
      if (clean <= 0) return;
      const now = Date.now();
      const dateKey = getLocalDateKey(new Date(now));
      commitState((prev) => {
        const prevLog = prev.activityState.dailyLogs[dateKey] ?? createEmptyDailyRecord(dateKey);
        return {
          ...prev,
          updatedAt: now,
          activityState: {
            ...prev.activityState,
            totalActiveSeconds: prev.activityState.totalActiveSeconds + clean,
            dailyLogs: {
              ...prev.activityState.dailyLogs,
              [dateKey]: {
                ...prevLog,
                activeSeconds: prevLog.activeSeconds + clean,
              },
            },
          },
        };
      });
    },
    [commitState]
  );

  const claimDailyChallengeReward = useCallback(
    (
      dateKey: string,
      challengeId: DailyChallengeId | 'all-complete'
    ): { claimed: boolean; hintsAdded: number } => {
      const current = stateRef.current;
      const claimKey = getDailyChallengeClaimKey(dateKey, challengeId);
      if (current.activityState.claimedDailyChallengeIds.includes(claimKey)) {
        return { claimed: false, hintsAdded: 0 };
      }

      const summary = getDailyChallengesForDate(dateKey, current.activityState);
      let hintsAdded = 0;

      if (challengeId === 'all-complete') {
        if (!summary.allCompleted || summary.allCompleteBonusClaimed) {
          return { claimed: false, hintsAdded: 0 };
        }
        hintsAdded = DAILY_ALL_COMPLETE_BONUS_HINTS;
      } else {
        const target = summary.challenges.find((c) => c.id === challengeId);
        if (!target || !target.completed || target.claimed) {
          return { claimed: false, hintsAdded: 0 };
        }
        hintsAdded = target.hintReward;
      }

      const now = Date.now();
      commitState((prev) => {
        if (prev.activityState.claimedDailyChallengeIds.includes(claimKey)) {
          return prev;
        }
        const hintResult = applyHintDelta(prev.monetizationState, dateKey, {
          addBonus: hintsAdded,
        });
        return {
          ...prev,
          updatedAt: now,
          hintsRemaining: hintResult.totalHints,
          monetizationState: hintResult.monetization,
          activityState: {
            ...prev.activityState,
            claimedDailyChallengeIds: [...prev.activityState.claimedDailyChallengeIds, claimKey],
          },
        };
      });

      return { claimed: true, hintsAdded };
    },
    [commitState]
  );

  const claimDailyMilestoneReward = useCallback(
    (
      milestoneId: DailyMilestoneRewardId
    ): { claimed: boolean; hintsAdded: number; artworkBaseId?: string } => {
      const current = stateRef.current;
      if (current.activityState.claimedMilestoneRewardIds.includes(milestoneId)) {
        return { claimed: false, hintsAdded: 0 };
      }

      const def = DAILY_MILESTONE_DEFINITIONS.find((m) => m.id === milestoneId);
      if (!def) return { claimed: false, hintsAdded: 0 };

      const todayKey = getLocalDateKey();
      const milestones = getDailyMilestoneRewards(todayKey, current.activityState);
      const status = milestones.find((m) => m.id === milestoneId);
      if (!status || !status.reached || status.claimed) {
        return { claimed: false, hintsAdded: 0 };
      }

      const now = Date.now();
      commitState((prev) => {
        if (prev.activityState.claimedMilestoneRewardIds.includes(milestoneId)) {
          return prev;
        }
        const nextUnlockedArtworks = prev.activityState.unlockedRewardArtworkIds.includes(
          def.rewardArtworkBaseId
        )
          ? prev.activityState.unlockedRewardArtworkIds
          : [...prev.activityState.unlockedRewardArtworkIds, def.rewardArtworkBaseId];
        const hintResult = applyHintDelta(prev.monetizationState, todayKey, {
          addBonus: def.hintReward,
        });
        return {
          ...prev,
          updatedAt: now,
          hintsRemaining: hintResult.totalHints,
          monetizationState: hintResult.monetization,
          activityState: {
            ...prev.activityState,
            claimedMilestoneRewardIds: [
              ...prev.activityState.claimedMilestoneRewardIds,
              milestoneId,
            ],
            unlockedRewardArtworkIds: nextUnlockedArtworks,
          },
        };
      });

      return {
        claimed: true,
        hintsAdded: def.hintReward,
        artworkBaseId: def.rewardArtworkBaseId,
      };
    },
    [commitState]
  );

  const updateDailyReminder = useCallback(
    (patch: Partial<DailyReminderSettings>) => {
      commitState((prev) => ({
        ...prev,
        updatedAt: Date.now(),
        activityState: {
          ...prev.activityState,
          dailyReminder: {
            ...prev.activityState.dailyReminder,
            ...patch,
          },
        },
      }));
    },
    [commitState]
  );

  const dismissAchievementCelebration = useCallback(() => {
    setCelebrationQueueIds((prev) => prev.slice(1));
  }, []);

  const offlineArtworkIdSet = useMemo(() => {
    const ids = new Set<string>([
      ...STARTER_OFFLINE_ARTWORK_IDS,
      ...Object.keys(state.offlineSingleArtworks),
    ]);
    Object.values(state.offlinePackages).forEach((pkg) => {
      pkg.artworkIds.forEach((id) => ids.add(id));
    });
    return ids;
  }, [state.offlinePackages, state.offlineSingleArtworks]);

  const totalOfflineBytes = useMemo(() => {
    let total = 0;
    Object.values(state.offlinePackages).forEach((pkg) => {
      total += pkg.sizeBytes;
    });
    Object.values(state.offlineSingleArtworks).forEach((entry) => {
      total += entry.sizeBytes;
    });
    return total;
  }, [state.offlinePackages, state.offlineSingleArtworks]);

  const worldCompletionByWorld: WorldCompletionMap = useMemo(() => {
    const unlockedSet = new Set(state.worldState.unlockedObjectIds);
    const map = {} as WorldCompletionMap;
    for (const world of WORLDS) {
      const total = world.objects.length;
      const unlocked = world.objects.filter((o) => unlockedSet.has(o.id)).length;
      const percent = total > 0 ? Math.round((unlocked / total) * 100) : 0;
      map[world.id] = {
        unlocked,
        total,
        percent,
        completed: total > 0 && unlocked >= total,
      };
    }
    return map;
  }, [state.worldState.unlockedObjectIds]);

  const isPremium = useMemo(
    () => COLORLUNE_PLUS_ENABLED && isEntitlementActive(state.monetizationState.entitlement),
    [state.monetizationState.entitlement]
  );

  const unlockedWorldIds = useMemo(() => {
    return WORLDS.filter((w) => isWorldUnlocked(w, worldCompletionByWorld, isPremium)).map(
      (w) => w.id
    );
  }, [worldCompletionByWorld, isPremium]);

  const hasBonusArtworkAccess = useCallback(
    (baseArtworkId: string): boolean => {
      if (isPremium) return true;
      return (
        stateRef.current.monetizationState.rewardedBonusArtworkIds.includes(baseArtworkId) ||
        state.monetizationState.rewardedBonusArtworkIds.includes(baseArtworkId)
      );
    },
    [isPremium, state.monetizationState.rewardedBonusArtworkIds]
  );

  const worldCompletionPercent =
    worldCompletionByWorld[state.worldState.activeWorldId]?.percent ?? 0;

  const publishCustomArtwork = useCallback(
    (payload: PublishFactoryPayload): CustomArtworkPackage | null => {
      const now = Date.now();
      const suffix = now.toString(36);
      const isPixel = payload.mode === 'pixel' && Boolean(payload.pixelJson);
      const id = `custom-${isPixel ? 'px' : 'svg'}-${suffix}`;

      const cleanTitle = payload.title.trim() || 'Custom Artwork';
      const cleanSubtitle =
        payload.subtitle.trim() ||
        (isPixel
          ? `${payload.pixelJson?.size ?? 32}×${payload.pixelJson?.size ?? 32} Pixel Grid`
          : `${payload.svgTemplate?.regions.length ?? 0} Regions • ${payload.svgTemplate?.palette.length ?? 0} Colors`);

      let svgTemplate = payload.svgTemplate;
      let pixelJson = payload.pixelJson;

      if (isPixel && pixelJson) {
        pixelJson = { ...pixelJson, id };
      } else if (svgTemplate) {
        svgTemplate = { ...svgTemplate, id };
      } else {
        return null;
      }

      const regionCount = isPixel
        ? (pixelJson?.size ?? 32) * (pixelJson?.size ?? 32)
        : svgTemplate?.regions.length ?? 20;

      const difficulty: Artwork['difficulty'] = isPixel
        ? (pixelJson?.size ?? 32) <= 16
          ? 'calm'
          : (pixelJson?.size ?? 32) <= 32
            ? 'medium'
            : 'detailed'
        : regionCount <= 45
          ? 'calm'
          : regionCount <= 120
            ? 'medium'
            : 'detailed';

      const artwork: Artwork & { customTitle: string; customSubtitle: string } = {
        id,
        titleKey: cleanTitle,
        subtitleKey: cleanSubtitle,
        customTitle: cleanTitle,
        customSubtitle: cleanSubtitle,
        categoryId: payload.categoryId,
        mode: payload.mode,
        canvasType: isPixel ? 'pixel' : 'svg',
        templateId: id,
        gridSize: isPixel ? pixelJson?.size : undefined,
        accentTint: '#EFEAF7',
        isNew: true,
        estimatedMinutes: Math.max(4, Math.min(25, Math.round(regionCount / 14))),
        difficulty,
      };

      const pkg: CustomArtworkPackage = {
        schemaVersion: 1,
        exportedAt: now,
        generator: 'Colorlune Artwork Factory',
        artwork,
        svgTemplate,
        pixelJson,
      };

      registerPackageIntoEngines(pkg);

      setCustomPackages((prev) => {
        const next = [pkg, ...prev.filter((p) => p.artwork.id !== id)];
        persistCustomPackages(next);
        return next;
      });

      const totalRegions = getTotalRegionsForArtwork(artwork);
      commitState((prev) => ({
        ...prev,
        updatedAt: now,
        progressByArtwork: {
          ...prev.progressByArtwork,
          [id]: {
            artworkId: id,
            filled: {},
            totalRegions,
            percent: 0,
            completed: false,
            savedToCollection: true,
            favorite: false,
            lastUpdated: now,
          },
        },
      }));

      return pkg;
    },
    [commitState]
  );

  const deleteCustomArtwork = useCallback(
    (artworkId: string) => {
      const target = customPackages.find((p) => p.artwork.id === artworkId);
      if (target) {
        if (target.svgTemplate) unregisterSvgTemplate(target.svgTemplate.id);
        if (target.pixelJson) unregisterPixelTemplate(target.pixelJson.id);
      }
      unregisterCustomArtwork(artworkId);

      setCustomPackages((prev) => {
        const next = prev.filter((p) => p.artwork.id !== artworkId);
        persistCustomPackages(next);
        return next;
      });

      try {
        localStorage.removeItem(`${OFFLINE_ART_PREFIX}${artworkId}`);
      } catch {
        // Ignore storage errors
      }

      commitState((prev) => {
        const nextProg = { ...prev.progressByArtwork };
        delete nextProg[artworkId];
        const nextSingles = { ...prev.offlineSingleArtworks };
        delete nextSingles[artworkId];
        return {
          ...prev,
          updatedAt: Date.now(),
          progressByArtwork: nextProg,
          offlineSingleArtworks: nextSingles,
        };
      });
    },
    [commitState, customPackages]
  );

  const dailyChallenges = useMemo(
    () => getDailyChallengesForDate(todayDateKey, state.activityState),
    [state.activityState, todayDateKey]
  );

  const streakSummary = useMemo(
    () => getStreakSummary(todayDateKey, state.activityState.dailyLogs),
    [state.activityState.dailyLogs, todayDateKey]
  );

  const weeklySummary = useMemo(
    () => getWeeklyActivitySummary(todayDateKey, state.activityState.dailyLogs),
    [state.activityState.dailyLogs, todayDateKey]
  );

  const dailyMilestones = useMemo(
    () => getDailyMilestoneRewards(todayDateKey, state.activityState),
    [state.activityState, todayDateKey]
  );

  const personalStats = useMemo(
    () =>
      computePersonalColoringStats({
        todayKey: todayDateKey,
        progressByArtwork: state.progressByArtwork,
        worldState: state.worldState,
        activityState: state.activityState,
        totalWorldsCount: Math.max(1, WORLDS.filter((w) => w.assetStatus === 'ready').length),
      }),
    [state.activityState, state.progressByArtwork, state.worldState, todayDateKey]
  );

  const achievements: AchievementStatus[] = useMemo(
    () => evaluateAchievements(personalStats, state.activityState.unlockedAchievements),
    [personalStats, state.activityState.unlockedAchievements]
  );

  const pendingAchievement: AchievementStatus | null = useMemo(() => {
    if (celebrationQueueIds.length === 0) return null;
    const targetId = celebrationQueueIds[0];
    return (
      achievements.find((a) => a.id === targetId) ??
      (ACHIEVEMENT_DEFINITIONS.find((d) => d.id === targetId)
        ? achievements.find((a) => a.id === targetId) ?? null
        : null)
    );
  }, [achievements, celebrationQueueIds]);

  return {
    schemaVersion: state.schemaVersion,
    customPackages,
    progressByArtwork: state.progressByArtwork,
    offlinePackages: state.offlinePackages,
    offlineSingleArtworks: state.offlineSingleArtworks,
    offlineArtworkIds: offlineArtworkIdSet,
    totalOfflineBytes,
    worldItems: state.worldItems,
    worldState: state.worldState,
    worldCompletionByWorld,
    unlockedWorldIds,
    hintsRemaining:
      state.monetizationState.freeDailyHintsRemaining +
      state.monetizationState.bonusHintsRemaining,
    freeDailyHintsRemaining: state.monetizationState.freeDailyHintsRemaining,
    bonusHintsRemaining: state.monetizationState.bonusHintsRemaining,
    isPremium,
    monetizationState: state.monetizationState,
    rewardedDailyBonusClaimedToday:
      state.monetizationState.lastRewardedDailyBonusDateKey === todayDateKey,
    hasBonusArtworkAccess,
    wandsRemaining: state.wandsRemaining,
    studioSettings: state.studioSettings ?? DEFAULT_STUDIO_SETTINGS,
    relaxationAudio: state.relaxationAudio ?? createDefaultRelaxationAudioPreferences(),
    worldCompletionPercent,
    todayDateKey,
    activityState: state.activityState,
    dailyChallenges,
    streakSummary,
    weeklySummary,
    dailyMilestones,
    personalStats,
    achievements,
    pendingAchievement,
    updateStudioSettings,
    updateRelaxationAudio,
    toggleRelaxationSound,
    setRelaxationSoundVolume,
    updateResumeState,
    updateArtworkFill,
    updatePixelProgress,
    toggleFavorite,
    saveToCollection,
    downloadOfflinePackage,
    recordOfflinePackageDownloaded,
    removeOfflinePackage,
    toggleOfflineArtwork,
    setActiveWorldId,
    setWorldTimeOfDay,
    setWorldAmbientSound,
    setWorldAmbientVolume,
    setWorldAnimationsEnabled,
    setWorldObjectDifficulty,
    markWorldCelebrationSeen,
    resetWorldObjectForReplay,
    toggleWorldObjectVisibility,
    markWorldObjectUnlockSeen,
    toggleWorldItemPlaced,
    consumeHint,
    applyVerifiedEntitlement,
    grantVerifiedRewardedHints,
    grantVerifiedBonusArtworkAccess,
    grantVerifiedRewardedDailyBonus,
    recordInterstitialShown,
    updatePrivacyConsent,
    setArtisticTexture,
    recordActiveColoringSeconds,
    claimDailyChallengeReward,
    claimDailyMilestoneReward,
    updateDailyReminder,
    dismissAchievementCelebration,
    publishCustomArtwork,
    deleteCustomArtwork,
  };
}


