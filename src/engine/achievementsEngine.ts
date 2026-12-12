import { ARTWORKS, getArtworkById } from '../data/artworks';
import { PIXEL_TEMPLATES } from '../data/pixelTemplates';
import {
  AchievementBadgeVariant,
  AchievementCategory,
  AchievementStatus,
  ArtworkProgress,
  ColoringMode,
  PersistedActivityState,
  PersistedWorldState,
  PersonalColoringStats,
} from '../types';
import { getStreakSummary } from './dailyActivityEngine';
import { countPaintedPixels, decodePixelMask } from './pixelBitset';

export interface AchievementDefinition {
  id: string;
  category: AchievementCategory;
  badgeVariant: AchievementBadgeVariant;
  accentBg: string;
  accentPrimary: string;
  accentSecondary: string;
  titleKey: string;
  descKey: string;
  target: number;
  hintReward: number;
  getCurrent: (stats: PersonalColoringStats) => number;
}

export const ACHIEVEMENT_DEFINITIONS: AchievementDefinition[] = [
  // 1. Completion Milestones (1, 10, 25, 50, 100, 250, 500)
  {
    id: 'art-1',
    category: 'milestones',
    badgeVariant: 'first-bloom',
    accentBg: '#F6EBF4',
    accentPrimary: '#8C65B5',
    accentSecondary: '#D8A6B8',
    titleKey: 'ach.art1.title',
    descKey: 'ach.art1.desc',
    target: 1,
    hintReward: 2,
    getCurrent: (s) => s.totalCompletedArtworks,
  },
  {
    id: 'art-10',
    category: 'milestones',
    badgeVariant: 'milestone-laurel',
    accentBg: '#EEF4EC',
    accentPrimary: '#5D8759',
    accentSecondary: '#A8C7A4',
    titleKey: 'ach.art10.title',
    descKey: 'ach.art10.desc',
    target: 10,
    hintReward: 2,
    getCurrent: (s) => s.totalCompletedArtworks,
  },
  {
    id: 'art-25',
    category: 'milestones',
    badgeVariant: 'milestone-laurel',
    accentBg: '#FBECE4',
    accentPrimary: '#C67B5A',
    accentSecondary: '#E9B99F',
    titleKey: 'ach.art25.title',
    descKey: 'ach.art25.desc',
    target: 25,
    hintReward: 3,
    getCurrent: (s) => s.totalCompletedArtworks,
  },
  {
    id: 'art-50',
    category: 'milestones',
    badgeVariant: 'milestone-laurel',
    accentBg: '#ECEEF8',
    accentPrimary: '#5C77B0',
    accentSecondary: '#A7B8DC',
    titleKey: 'ach.art50.title',
    descKey: 'ach.art50.desc',
    target: 50,
    hintReward: 3,
    getCurrent: (s) => s.totalCompletedArtworks,
  },
  {
    id: 'art-100',
    category: 'milestones',
    badgeVariant: 'milestone-crown',
    accentBg: '#F6EFE0',
    accentPrimary: '#B38844',
    accentSecondary: '#E3C88E',
    titleKey: 'ach.art100.title',
    descKey: 'ach.art100.desc',
    target: 100,
    hintReward: 4,
    getCurrent: (s) => s.totalCompletedArtworks,
  },
  {
    id: 'art-250',
    category: 'milestones',
    badgeVariant: 'milestone-crown',
    accentBg: '#F2EAF8',
    accentPrimary: '#7B54AA',
    accentSecondary: '#C8B0E2',
    titleKey: 'ach.art250.title',
    descKey: 'ach.art250.desc',
    target: 250,
    hintReward: 5,
    getCurrent: (s) => s.totalCompletedArtworks,
  },
  {
    id: 'art-500',
    category: 'milestones',
    badgeVariant: 'milestone-crown',
    accentBg: '#F9ECEE',
    accentPrimary: '#B55E77',
    accentSecondary: '#E4B1C0',
    titleKey: 'ach.art500.title',
    descKey: 'ach.art500.desc',
    target: 500,
    hintReward: 5,
    getCurrent: (s) => s.totalCompletedArtworks,
  },

  // 2. Active Coloring Day Streak Milestones (3, 7, 14, 30, 100)
  {
    id: 'streak-3',
    category: 'streak',
    badgeVariant: 'streak-petal',
    accentBg: '#EDF4EB',
    accentPrimary: '#5F8B5A',
    accentSecondary: '#B3CFAF',
    titleKey: 'ach.streak3.title',
    descKey: 'ach.streak3.desc',
    target: 3,
    hintReward: 1,
    getCurrent: (s) => Math.max(s.currentStreak, s.longestStreak),
  },
  {
    id: 'streak-7',
    category: 'streak',
    badgeVariant: 'streak-petal',
    accentBg: '#F7EFE5',
    accentPrimary: '#C07F52',
    accentSecondary: '#E6BE9E',
    titleKey: 'ach.streak7.title',
    descKey: 'ach.streak7.desc',
    target: 7,
    hintReward: 2,
    getCurrent: (s) => Math.max(s.currentStreak, s.longestStreak),
  },
  {
    id: 'streak-14',
    category: 'streak',
    badgeVariant: 'streak-moon',
    accentBg: '#EFEAF7',
    accentPrimary: '#825DB0',
    accentSecondary: '#C7B4DF',
    titleKey: 'ach.streak14.title',
    descKey: 'ach.streak14.desc',
    target: 14,
    hintReward: 3,
    getCurrent: (s) => Math.max(s.currentStreak, s.longestStreak),
  },
  {
    id: 'streak-30',
    category: 'streak',
    badgeVariant: 'streak-moon',
    accentBg: '#EAF1F8',
    accentPrimary: '#4F7AA6',
    accentSecondary: '#A8C4DF',
    titleKey: 'ach.streak30.title',
    descKey: 'ach.streak30.desc',
    target: 30,
    hintReward: 4,
    getCurrent: (s) => Math.max(s.currentStreak, s.longestStreak),
  },
  {
    id: 'streak-100',
    category: 'streak',
    badgeVariant: 'streak-moon',
    accentBg: '#F8F0DF',
    accentPrimary: '#A97E39',
    accentSecondary: '#E4CA93',
    titleKey: 'ach.streak100.title',
    descKey: 'ach.streak100.desc',
    target: 100,
    hintReward: 5,
    getCurrent: (s) => Math.max(s.currentStreak, s.longestStreak),
  },

  // 3. Coloring Mode Milestones (Classic, Pixel, Art, Living)
  {
    id: 'classic-1',
    category: 'modes',
    badgeVariant: 'mode-classic',
    accentBg: '#FBECE5',
    accentPrimary: '#C5765A',
    accentSecondary: '#E9B9A5',
    titleKey: 'ach.classic1.title',
    descKey: 'ach.classic1.desc',
    target: 1,
    hintReward: 1,
    getCurrent: (s) => s.completedByMode.classic,
  },
  {
    id: 'classic-5',
    category: 'modes',
    badgeVariant: 'mode-classic',
    accentBg: '#F9E5DC',
    accentPrimary: '#B36347',
    accentSecondary: '#E2AC95',
    titleKey: 'ach.classic5.title',
    descKey: 'ach.classic5.desc',
    target: 5,
    hintReward: 2,
    getCurrent: (s) => s.completedByMode.classic,
  },
  {
    id: 'pixel-1',
    category: 'modes',
    badgeVariant: 'mode-pixel',
    accentBg: '#EAF3E8',
    accentPrimary: '#5B8657',
    accentSecondary: '#A9C9A5',
    titleKey: 'ach.pixel1.title',
    descKey: 'ach.pixel1.desc',
    target: 1,
    hintReward: 1,
    getCurrent: (s) => s.completedByMode.pixel,
  },
  {
    id: 'pixel-5',
    category: 'modes',
    badgeVariant: 'mode-pixel',
    accentBg: '#E2EFE0',
    accentPrimary: '#4B7547',
    accentSecondary: '#98BE94',
    titleKey: 'ach.pixel5.title',
    descKey: 'ach.pixel5.desc',
    target: 5,
    hintReward: 2,
    getCurrent: (s) => s.completedByMode.pixel,
  },
  {
    id: 'art-mode-1',
    category: 'modes',
    badgeVariant: 'mode-art',
    accentBg: '#EFEAF7',
    accentPrimary: '#865EB3',
    accentSecondary: '#C8B2E2',
    titleKey: 'ach.artMode1.title',
    descKey: 'ach.artMode1.desc',
    target: 1,
    hintReward: 1,
    getCurrent: (s) => s.completedByMode.art,
  },
  {
    id: 'art-mode-5',
    category: 'modes',
    badgeVariant: 'mode-art',
    accentBg: '#E8DFF4',
    accentPrimary: '#714A9D',
    accentSecondary: '#BBA0DA',
    titleKey: 'ach.artMode5.title',
    descKey: 'ach.artMode5.desc',
    target: 5,
    hintReward: 2,
    getCurrent: (s) => s.completedByMode.art,
  },
  {
    id: 'living-1',
    category: 'modes',
    badgeVariant: 'mode-living',
    accentBg: '#F8EBF0',
    accentPrimary: '#B96480',
    accentSecondary: '#E4B1C2',
    titleKey: 'ach.living1.title',
    descKey: 'ach.living1.desc',
    target: 1,
    hintReward: 1,
    getCurrent: (s) => s.completedByMode.living,
  },
  {
    id: 'living-5',
    category: 'modes',
    badgeVariant: 'mode-living',
    accentBg: '#F4E1E8',
    accentPrimary: '#A4506D',
    accentSecondary: '#DC9FB3',
    titleKey: 'ach.living5.title',
    descKey: 'ach.living5.desc',
    target: 5,
    hintReward: 2,
    getCurrent: (s) => s.completedByMode.living,
  },

  // 4. My World Milestones
  {
    id: 'world-obj-1',
    category: 'world',
    badgeVariant: 'world-cottage',
    accentBg: '#EDF4EE',
    accentPrimary: '#528268',
    accentSecondary: '#A5C9B6',
    titleKey: 'ach.worldObj1.title',
    descKey: 'ach.worldObj1.desc',
    target: 1,
    hintReward: 1,
    getCurrent: (s) => s.completedWorldObjects,
  },
  {
    id: 'world-obj-10',
    category: 'world',
    badgeVariant: 'world-cottage',
    accentBg: '#E7F1EC',
    accentPrimary: '#45745C',
    accentSecondary: '#94BEA8',
    titleKey: 'ach.worldObj10.title',
    descKey: 'ach.worldObj10.desc',
    target: 10,
    hintReward: 3,
    getCurrent: (s) => s.completedWorldObjects,
  },
  {
    id: 'world-first',
    category: 'world',
    badgeVariant: 'world-sanctuary',
    accentBg: '#F4ECF8',
    accentPrimary: '#7F59AC',
    accentSecondary: '#C5B0DF',
    titleKey: 'ach.worldFirst.title',
    descKey: 'ach.worldFirst.desc',
    target: 1,
    hintReward: 4,
    getCurrent: (s) => s.completedWorlds,
  },
  {
    id: 'world-all',
    category: 'world',
    badgeVariant: 'world-sanctuary',
    accentBg: '#F8EFE0',
    accentPrimary: '#AF833E',
    accentSecondary: '#E3C892',
    titleKey: 'ach.worldAll.title',
    descKey: 'ach.worldAll.desc',
    target: 6,
    hintReward: 5,
    getCurrent: (s) => s.completedWorlds,
  },
];

/**
 * Computes strictly real personal coloring statistics from persisted user progress,
 * My World completions, and logged coloring events. Never fabricates data.
 */
export function computePersonalColoringStats(params: {
  todayKey: string;
  progressByArtwork: Record<string, ArtworkProgress>;
  worldState: PersistedWorldState;
  activityState: PersistedActivityState;
  totalWorldsCount: number;
}): PersonalColoringStats {
  const { todayKey, progressByArtwork, worldState, activityState, totalWorldsCount } = params;

  const completedByMode: Record<ColoringMode, number> = {
    classic: 0,
    pixel: 0,
    art: 0,
    living: 0,
  };

  let completedCatalogCount = 0;
  let snapshotRegions = 0;
  let snapshotPixels = 0;
  const snapshotModeUnits: Record<ColoringMode, number> = {
    classic: 0,
    pixel: 0,
    art: 0,
    living: 0,
  };

  for (const [id, prog] of Object.entries(progressByArtwork)) {
    if (!prog) continue;
    const art = getArtworkById(id) ?? ARTWORKS.find((a) => a.id === id);
    const mode: ColoringMode | undefined = art?.mode;

    if (prog.completed) {
      completedCatalogCount++;
      if (mode) completedByMode[mode]++;
    }

    if (art?.canvasType === 'pixel') {
      const tmpl = PIXEL_TEMPLATES[art.templateId];
      if (tmpl && (prog.pixelMask || Object.keys(prog.filled ?? {}).length > 0)) {
        const mask = decodePixelMask(prog.pixelMask, tmpl.pixels.length, prog.filled, tmpl.size);
        const { totalDone } = countPaintedPixels(mask, tmpl);
        snapshotPixels += totalDone;
        if (mode) snapshotModeUnits[mode] += totalDone;
      }
    } else {
      const filledCount = Object.keys(prog.filled ?? {}).length;
      snapshotRegions += filledCount;
      if (mode) snapshotModeUnits[mode] += filledCount;
    }
  }

  // Real My World object progress & completions
  let completedWorldSessions = 0;
  for (const prog of Object.values(worldState.worldObjectProgress ?? {})) {
    if (!prog) continue;
    if (prog.completed) completedWorldSessions++;
    snapshotRegions += Object.keys(prog.filled ?? {}).length;
  }

  const completedWorldObjects = worldState.unlockedObjectIds?.length ?? 0;
  const completedWorlds = worldState.completedWorldIds?.length ?? 0;

  // Total completed artworks reflects real finished catalog artworks + real finished My World objects
  const totalCompletedArtworks =
    completedCatalogCount + Math.max(completedWorldSessions, completedWorldObjects);

  const totalRegionsColored = Math.max(activityState.totalRegionsColored, snapshotRegions);
  const totalPixelsColored = Math.max(activityState.totalPixelsColored, snapshotPixels);

  // Favorite mode determined purely from real activity (null when no activity exists)
  const modes: ColoringMode[] = ['classic', 'pixel', 'art', 'living'];
  let favoriteMode: ColoringMode | null = null;
  let bestScore = 0;
  for (const m of modes) {
    const loggedUnits = activityState.modeUnitsColored?.[m] ?? 0;
    const units = Math.max(loggedUnits, snapshotModeUnits[m]);
    const score = completedByMode[m] * 100 + units;
    if (score > bestScore) {
      bestScore = score;
      favoriteMode = m;
    }
  }

  const streak = getStreakSummary(todayKey, activityState.dailyLogs);

  return {
    totalCompletedArtworks,
    totalRegionsColored,
    totalPixelsColored,
    totalUnitsColored: totalRegionsColored + totalPixelsColored,
    activeColoringSeconds: Math.max(0, Math.round(activityState.totalActiveSeconds ?? 0)),
    favoriteMode,
    completedWorlds,
    totalWorlds: Math.max(1, totalWorldsCount),
    completedByMode,
    completedWorldObjects,
    currentStreak: streak.currentStreak,
    longestStreak: streak.longestStreak,
    totalActiveDays: streak.totalActiveDays,
  };
}

/**
 * Evaluates all achievements against real user stats and previously unlocked records.
 */
export function evaluateAchievements(
  stats: PersonalColoringStats,
  unlockedRecords: Record<string, { unlockedAt: number; rewardClaimed: boolean }>
): AchievementStatus[] {
  return ACHIEVEMENT_DEFINITIONS.map((def) => {
    const target = def.id === 'world-all' ? stats.totalWorlds : def.target;
    const rawCurrent = def.getCurrent(stats);
    const existing = unlockedRecords[def.id];
    const unlocked = Boolean(existing) || rawCurrent >= target;
    const current = unlocked ? target : Math.min(rawCurrent, target);
    const percent = target > 0 ? Math.round((current / target) * 100) : 0;

    return {
      id: def.id,
      category: def.category,
      badgeVariant: def.badgeVariant,
      accentBg: def.accentBg,
      accentPrimary: def.accentPrimary,
      accentSecondary: def.accentSecondary,
      titleKey: def.titleKey,
      descKey: def.descKey,
      current,
      target,
      percent,
      unlocked,
      unlockedAt: existing?.unlockedAt,
      hintReward: def.hintReward,
    };
  });
}

/**
 * Finds newly unlocked achievements whose one-time reward has not yet been granted.
 * Strictly guarantees duplicate achievement rewards can never be awarded.
 */
export function findNewlyUnlockableAchievements(
  stats: PersonalColoringStats,
  unlockedRecords: Record<string, { unlockedAt: number; rewardClaimed: boolean }>
): AchievementDefinition[] {
  const newlyUnlocked: AchievementDefinition[] = [];
  for (const def of ACHIEVEMENT_DEFINITIONS) {
    if (unlockedRecords[def.id]?.rewardClaimed) continue;
    const target = def.id === 'world-all' ? stats.totalWorlds : def.target;
    if (def.getCurrent(stats) >= target) {
      newlyUnlocked.push(def);
    }
  }
  return newlyUnlocked;
}
