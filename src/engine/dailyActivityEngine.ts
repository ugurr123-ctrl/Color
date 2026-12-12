import {
  Artwork,
  ColoringMode,
  DailyActivityRecord,
  DailyChallengeId,
  DailyChallengeStatus,
  DailyMilestoneRewardId,
  DailyMilestoneStatus,
  PersistedActivityState,
  StreakCalendarDay,
  StreakSummary,
  WeeklyActivityDay,
  WeeklyActivitySummary,
} from '../types';

export const DAILY_COLOR_UNITS_TARGET = 25;
export const DAILY_DISCOVER_MODES_TARGET = 2;
export const DAILY_ALL_COMPLETE_BONUS_HINTS = 2;

export const DAILY_MILESTONE_DEFINITIONS: {
  id: DailyMilestoneRewardId;
  requiredActiveDays: number;
  hintReward: number;
  rewardArtworkBaseId: string;
  titleKey: string;
  descKey: string;
}[] = [
  {
    id: 'milestone-1d',
    requiredActiveDays: 1,
    hintReward: 2,
    rewardArtworkBaseId: 'reward-starlit-conservatory',
    titleKey: 'daily.milestone.1d.title',
    descKey: 'daily.milestone.1d.desc',
  },
  {
    id: 'milestone-3d',
    requiredActiveDays: 3,
    hintReward: 3,
    rewardArtworkBaseId: 'reward-aurora-teahouse',
    titleKey: 'daily.milestone.3d.title',
    descKey: 'daily.milestone.3d.desc',
  },
  {
    id: 'milestone-7d',
    requiredActiveDays: 7,
    hintReward: 5,
    rewardArtworkBaseId: 'reward-moonflower-courtyard',
    titleKey: 'daily.milestone.7d.title',
    descKey: 'daily.milestone.7d.desc',
  },
];

/**
 * Formats a Date strictly using the user's LOCAL calendar date (YYYY-MM-DD),
 * never UTC, so daily challenges and streaks reset accurately at local midnight.
 */
export function getLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseLocalDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y || 2026, (m || 1) - 1, d || 1, 12, 0, 0, 0);
}

export function shiftLocalDateKey(dateKey: string, deltaDays: number): string {
  const dt = parseLocalDateKey(dateKey);
  dt.setDate(dt.getDate() + deltaDays);
  return getLocalDateKey(dt);
}

export function createEmptyDailyRecord(dateKey: string): DailyActivityRecord {
  return {
    dateKey,
    regionsColored: 0,
    pixelsColored: 0,
    artworksCompleted: 0,
    completedArtworkIds: [],
    worldObjectsCompleted: 0,
    completedWorldObjectIds: [],
    modesUsed: [],
    activeSeconds: 0,
  };
}

export function createInitialActivityState(): PersistedActivityState {
  return {
    dailyLogs: {},
    claimedDailyChallengeIds: [],
    claimedMilestoneRewardIds: [],
    unlockedRewardArtworkIds: [],
    unlockedAchievements: {},
    dailyReminder: {
      enabled: false,
      time: '19:30',
    },
    totalActiveSeconds: 0,
    totalRegionsColored: 0,
    totalPixelsColored: 0,
    modeUnitsColored: {
      classic: 0,
      pixel: 0,
      art: 0,
      living: 0,
    },
  };
}

export function isDayActive(record: DailyActivityRecord | undefined): boolean {
  if (!record) return false;
  return (
    record.regionsColored > 0 ||
    record.pixelsColored > 0 ||
    record.artworksCompleted > 0 ||
    record.worldObjectsCompleted > 0
  );
}

/**
 * Deterministically picks today's featured coloring artwork from the catalog
 * based on the user's local calendar date (YYYY-MM-DD).
 */
export function getDailyFeaturedArtwork(
  dateKey: string,
  catalog: Artwork[]
): Artwork | undefined {
  if (catalog.length === 0) return undefined;
  let hash = 2166136261;
  for (let i = 0; i < dateKey.length; i++) {
    hash ^= dateKey.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const index = Math.abs(hash) % catalog.length;
  return catalog[index];
}

export function getDailyChallengeClaimKey(
  dateKey: string,
  challengeId: DailyChallengeId | 'all-complete'
): string {
  return `${dateKey}:${challengeId}`;
}

/**
 * Computes today's 4 relaxing daily challenges strictly from real coloring events
 * logged on `dateKey`. Automatically resets whenever `dateKey` advances locally.
 */
export function getDailyChallengesForDate(
  dateKey: string,
  activityState: PersistedActivityState
): {
  challenges: DailyChallengeStatus[];
  completedCount: number;
  allCompleted: boolean;
  allCompleteBonusKey: string;
  allCompleteBonusClaimed: boolean;
  claimableCount: number;
} {
  const record = activityState.dailyLogs[dateKey] ?? createEmptyDailyRecord(dateKey);
  const claimedSet = new Set(activityState.claimedDailyChallengeIds);

  const unitsToday = record.regionsColored + record.pixelsColored;
  const totalCompletionsToday = record.artworksCompleted + record.worldObjectsCompleted;
  const modesToday = record.modesUsed.length;
  const worldObjectsToday = record.worldObjectsCompleted;

  const rawDefs: {
    id: DailyChallengeId;
    titleKey: string;
    descKey: string;
    current: number;
    target: number;
    hintReward: number;
  }[] = [
    {
      id: 'color-units',
      titleKey: 'daily.task.colorUnits.title',
      descKey: 'daily.task.colorUnits.desc',
      current: unitsToday,
      target: DAILY_COLOR_UNITS_TARGET,
      hintReward: 1,
    },
    {
      id: 'complete-artwork',
      titleKey: 'daily.task.completeArtwork.title',
      descKey: 'daily.task.completeArtwork.desc',
      current: totalCompletionsToday,
      target: 1,
      hintReward: 1,
    },
    {
      id: 'discover-modes',
      titleKey: 'daily.task.discoverModes.title',
      descKey: 'daily.task.discoverModes.desc',
      current: modesToday,
      target: DAILY_DISCOVER_MODES_TARGET,
      hintReward: 1,
    },
    {
      id: 'world-object',
      titleKey: 'daily.task.worldObject.title',
      descKey: 'daily.task.worldObject.desc',
      current: worldObjectsToday,
      target: 1,
      hintReward: 1,
    },
  ];

  const challenges: DailyChallengeStatus[] = rawDefs.map((def) => {
    const clamped = Math.min(def.current, def.target);
    const completed = def.current >= def.target;
    const claimKey = getDailyChallengeClaimKey(dateKey, def.id);
    const claimed = claimedSet.has(claimKey);
    return {
      id: def.id,
      claimKey,
      titleKey: def.titleKey,
      descKey: def.descKey,
      current: clamped,
      target: def.target,
      percent: Math.round((clamped / def.target) * 100),
      completed,
      claimed,
      hintReward: def.hintReward,
    };
  });

  const completedCount = challenges.filter((c) => c.completed).length;
  const allCompleted = completedCount === challenges.length;
  const allCompleteBonusKey = getDailyChallengeClaimKey(dateKey, 'all-complete');
  const allCompleteBonusClaimed = claimedSet.has(allCompleteBonusKey);

  const claimableChallenges = challenges.filter((c) => c.completed && !c.claimed).length;
  const claimableBonus = allCompleted && !allCompleteBonusClaimed ? 1 : 0;

  return {
    challenges,
    completedCount,
    allCompleted,
    allCompleteBonusKey,
    allCompleteBonusClaimed,
    claimableCount: claimableChallenges + claimableBonus,
  };
}

/**
 * Calculates a gentle, non-punitive streak & 28-day local calendar summary.
 * Missed days never penalize the user or erase total active days or longest streak.
 */
export function getStreakSummary(
  todayKey: string,
  dailyLogs: Record<string, DailyActivityRecord>
): StreakSummary {
  const activeDateKeys = Object.keys(dailyLogs)
    .filter((key) => isDayActive(dailyLogs[key]))
    .sort();
  const activeSet = new Set(activeDateKeys);
  const activeToday = activeSet.has(todayKey);

  // Current gentle streak: counts consecutive active days ending today,
  // or ending yesterday if today hasn't had activity yet (calm morning grace).
  let currentStreak = 0;
  let cursor = activeToday ? todayKey : shiftLocalDateKey(todayKey, -1);
  while (activeSet.has(cursor)) {
    currentStreak++;
    cursor = shiftLocalDateKey(cursor, -1);
  }

  // Longest streak ever achieved
  let longestStreak = 0;
  let run = 0;
  let prevKey: string | null = null;
  for (const key of activeDateKeys) {
    if (prevKey && shiftLocalDateKey(prevKey, 1) === key) {
      run++;
    } else {
      run = 1;
    }
    if (run > longestStreak) longestStreak = run;
    prevKey = key;
  }

  const todayMonthPrefix = todayKey.slice(0, 7);
  const activeDaysThisMonth = activeDateKeys.filter((k) => k.startsWith(todayMonthPrefix)).length;

  let activeDaysThisWeek = 0;
  for (let offset = 6; offset >= 0; offset--) {
    if (activeSet.has(shiftLocalDateKey(todayKey, -offset))) {
      activeDaysThisWeek++;
    }
  }

  // Last 28 local calendar days (4 calm weeks) ending today
  const calendarDays: StreakCalendarDay[] = [];
  for (let offset = 27; offset >= 0; offset--) {
    const key = shiftLocalDateKey(todayKey, -offset);
    const dt = parseLocalDateKey(key);
    const rec = dailyLogs[key];
    calendarDays.push({
      dateKey: key,
      dayOfMonth: dt.getDate(),
      weekday: dt.getDay(),
      isToday: key === todayKey,
      isActive: activeSet.has(key),
      isFuture: false,
      unitsColored: rec ? rec.regionsColored + rec.pixelsColored : 0,
      artworksCompleted: rec ? rec.artworksCompleted + rec.worldObjectsCompleted : 0,
    });
  }

  return {
    currentStreak,
    longestStreak,
    totalActiveDays: activeDateKeys.length,
    activeToday,
    activeDaysThisWeek,
    activeDaysThisMonth,
    calendarDays,
  };
}

/**
 * Computes a calm 7-day rolling weekly summary using real logged activity.
 */
export function getWeeklyActivitySummary(
  todayKey: string,
  dailyLogs: Record<string, DailyActivityRecord>
): WeeklyActivitySummary {
  const days: WeeklyActivityDay[] = [];
  let activeDays = 0;
  let totalUnits = 0;
  let artworksCompleted = 0;
  let worldObjectsCompleted = 0;
  let totalSeconds = 0;
  const modeSet = new Set<ColoringMode>();

  for (let offset = 6; offset >= 0; offset--) {
    const key = shiftLocalDateKey(todayKey, -offset);
    const dt = parseLocalDateKey(key);
    const rec = dailyLogs[key];
    const units = rec ? rec.regionsColored + rec.pixelsColored : 0;
    const completed = rec ? rec.artworksCompleted + rec.worldObjectsCompleted : 0;
    const active = isDayActive(rec);
    if (active) activeDays++;
    totalUnits += units;
    artworksCompleted += rec?.artworksCompleted ?? 0;
    worldObjectsCompleted += rec?.worldObjectsCompleted ?? 0;
    totalSeconds += rec?.activeSeconds ?? 0;
    if (rec?.modesUsed) {
      for (const m of rec.modesUsed) modeSet.add(m);
    }

    days.push({
      dateKey: key,
      weekday: dt.getDay(),
      dayOfMonth: dt.getDate(),
      units,
      artworksCompleted: completed,
      activeMinutes: Math.round((rec?.activeSeconds ?? 0) / 60),
      isActive: active,
      isToday: key === todayKey,
    });
  }

  return {
    activeDays,
    totalUnits,
    artworksCompleted,
    worldObjectsCompleted,
    activeMinutes: Math.round(totalSeconds / 60),
    modesExplored: Array.from(modeSet),
    days,
  };
}

/**
 * Returns status for all 3 calm milestone rewards (based on total active days,
 * so missed days NEVER punish or reset milestone progress!).
 */
export function getDailyMilestoneRewards(
  todayKey: string,
  activityState: PersistedActivityState
): DailyMilestoneStatus[] {
  const streak = getStreakSummary(todayKey, activityState.dailyLogs);
  const claimedSet = new Set(activityState.claimedMilestoneRewardIds);

  return DAILY_MILESTONE_DEFINITIONS.map((def) => {
    const reached = streak.totalActiveDays >= def.requiredActiveDays;
    return {
      ...def,
      currentActiveDays: Math.min(streak.totalActiveDays, def.requiredActiveDays),
      reached,
      claimed: claimedSet.has(def.id),
    };
  });
}

/**
 * Checks whether an optional daily reminder should fire now for the given local date/time.
 */
export function shouldTriggerDailyReminderNow(
  settings: PersistedActivityState['dailyReminder'],
  now: Date = new Date(),
  activeToday: boolean = false
): boolean {
  if (!settings.enabled || activeToday) return false;
  const todayKey = getLocalDateKey(now);
  if (settings.lastNotifiedDate === todayKey) return false;

  const [hh, mm] = settings.time.split(':').map(Number);
  if (!Number.isFinite(hh) || !Number.isFinite(mm)) return false;

  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const targetMinutes = hh * 60 + mm;
  return nowMinutes >= targetMinutes;
}
