import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  Calendar,
  Check,
  Gift,
  Lightbulb,
  Sparkles,
  Sun,
  TrendingUp,
  X,
} from 'lucide-react';
import { getExclusiveRewardArtworkByBaseId } from '../data/artworks';
import { DAILY_ALL_COMPLETE_BONUS_HINTS } from '../engine/dailyActivityEngine';
import { useTranslation } from '../i18n/I18nContext';
import {
  Artwork,
  ColoringMode,
  DailyChallengeId,
  DailyChallengeStatus,
  DailyMilestoneRewardId,
  DailyMilestoneStatus,
  DailyReminderSettings,
  StreakSummary,
  WeeklyActivitySummary,
} from '../types';
import { ArtworkPreview } from './ArtworkPreview';

type RhythmTab = 'today' | 'calendar' | 'weekly' | 'rewards';

interface DailyRhythmModalProps {
  open: boolean;
  onClose: () => void;
  todayDateKey: string;
  featuredArtwork?: Artwork;
  dailyChallenges: {
    challenges: DailyChallengeStatus[];
    completedCount: number;
    allCompleted: boolean;
    allCompleteBonusKey: string;
    allCompleteBonusClaimed: boolean;
    claimableCount: number;
  };
  streakSummary: StreakSummary;
  weeklySummary: WeeklyActivitySummary;
  dailyMilestones: DailyMilestoneStatus[];
  dailyReminder: DailyReminderSettings;
  unlockedRewardArtworkIds: string[];
  onClaimDailyChallenge: (
    dateKey: string,
    challengeId: DailyChallengeId | 'all-complete'
  ) => { claimed: boolean; hintsAdded: number };
  onClaimDailyMilestone: (
    milestoneId: DailyMilestoneRewardId
  ) => { claimed: boolean; hintsAdded: number; artworkBaseId?: string };
  onUpdateDailyReminder: (patch: Partial<DailyReminderSettings>) => void;
  onOpenArtwork: (artwork: Artwork, modeOverride?: ColoringMode) => void;
  onOpenMyWorld: () => void;
  onOpenCategories: () => void;
  onNotify: (msg: string) => void;
}

function formatMinutesLabel(minutes: number, t: (k: string, p?: Record<string, string | number>) => string): string {
  if (minutes <= 0) return t('stats.time.zero');
  const hours = Math.floor(minutes / 60);
  const rem = minutes % 60;
  if (hours > 0) {
    return t('stats.time.hoursMinutes', { hours, minutes: rem });
  }
  return t('stats.time.minutes', { minutes: rem });
}

export const DailyRhythmModal: React.FC<DailyRhythmModalProps> = ({
  open,
  onClose,
  todayDateKey,
  featuredArtwork,
  dailyChallenges,
  streakSummary,
  weeklySummary,
  dailyMilestones,
  dailyReminder,
  unlockedRewardArtworkIds,
  onClaimDailyChallenge,
  onClaimDailyMilestone,
  onUpdateDailyReminder,
  onOpenArtwork,
  onOpenMyWorld,
  onOpenCategories,
  onNotify,
}) => {
  const { t, language, getArtworkTitle } = useTranslation();
  const [tab, setTab] = useState<RhythmTab>('today');
  const [notifPermission, setNotifPermission] = useState<string>(() =>
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported'
  );

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  const weekdayFormatter = useMemo(() => {
    try {
      return new Intl.DateTimeFormat(language, { weekday: 'short' });
    } catch {
      return new Intl.DateTimeFormat('en', { weekday: 'short' });
    }
  }, [language]);

  const formatWeekday = (weekdayIndex: number) => {
    // 2026-03-01 is a Sunday (weekdayIndex = 0)
    const refDate = new Date(2026, 2, 1 + weekdayIndex, 12, 0, 0);
    return weekdayFormatter.format(refDate);
  };

  if (!open) return null;

  const claimableMilestones = dailyMilestones.filter((m) => m.reached && !m.claimed).length;

  const handleToggleReminder = async (enabled: boolean) => {
    if (enabled && typeof window !== 'undefined' && 'Notification' in window) {
      if (Notification.permission === 'default') {
        try {
          const perm = await Notification.requestPermission();
          setNotifPermission(perm);
        } catch {
          // Gracefully fall back to calm in-app reminder
        }
      } else {
        setNotifPermission(Notification.permission);
      }
    }
    onUpdateDailyReminder({ enabled });
    onNotify(enabled ? t('daily.reminder.enabledToast', { time: dailyReminder.time }) : t('daily.reminder.disabledToast'));
  };

  const handleClaimChallenge = (id: DailyChallengeId | 'all-complete') => {
    const res = onClaimDailyChallenge(todayDateKey, id);
    if (res.claimed) {
      onNotify(t('daily.reward.hintsClaimedToast', { count: res.hintsAdded }));
    }
  };

  const handleClaimMilestone = (milestoneId: DailyMilestoneRewardId) => {
    const res = onClaimDailyMilestone(milestoneId);
    if (res.claimed) {
      onNotify(t('daily.milestone.claimedToast', { count: res.hintsAdded }));
    }
  };

  const maxWeeklyUnits = Math.max(
    1,
    ...weeklySummary.days.map((d) => d.units)
  );

  const tabs: { id: RhythmTab; label: string; icon: React.ComponentType<{ className?: string }>; hasDot?: boolean }[] = [
    { id: 'today', label: t('daily.tab.today'), icon: Sun, hasDot: dailyChallenges.claimableCount > 0 },
    { id: 'calendar', label: t('daily.tab.calendar'), icon: Calendar },
    { id: 'weekly', label: t('daily.tab.weekly'), icon: TrendingUp },
    { id: 'rewards', label: t('daily.tab.rewards'), icon: Gift, hasDot: claimableMilestones > 0 },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#363B38]/35 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="daily-rhythm-title"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-xl max-h-[92dvh] flex flex-col bg-[#FAF6EF] rounded-t-[32px] sm:rounded-[32px] shadow-cozy-lg border border-[#EAE2D6] overflow-hidden pb-safe"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 sm:px-6 pt-4 sm:pt-5 pb-3.5 border-b border-[#EAE2D6]/80 shrink-0">
          <div className="w-10 h-1.5 rounded-full bg-[#D8CFC2] mx-auto mb-3 sm:hidden" />
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#8C65B5]">
                {t('daily.modal.kicker')}
              </p>
              <h2
                id="daily-rhythm-title"
                className="font-display font-bold text-xl text-[#363B38] truncate mt-0.5"
              >
                {t('daily.modal.title')}
              </h2>
              <p className="text-xs text-[#6C736F] mt-0.5">
                {t('daily.modal.subtitle')}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={t('action.close')}
              className="min-h-[44px] min-w-[44px] -me-2 -mt-1 flex items-center justify-center rounded-full text-[#6C736F] hover:bg-[#EFE8DD] transition-colors shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Modal Section Tabs */}
          <div className="mt-4 grid grid-cols-4 gap-1.5" role="tablist">
            {tabs.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setTab(item.id)}
                  className={`relative min-h-[44px] px-2 rounded-2xl text-[11px] sm:text-xs font-semibold flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 transition-all ${
                    active
                      ? 'bg-[#8C65B5] text-white shadow-cozy-sm'
                      : 'bg-[#FFFDF9] text-[#5A615D] border border-[#EAE2D6] hover:border-[#C7BCD9]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{item.label}</span>
                  {item.hasDot && (
                    <span
                      aria-hidden="true"
                      className={`w-2 h-2 rounded-full absolute top-1.5 end-1.5 ${
                        active ? 'bg-[#FBE4B5]' : 'bg-[#8C65B5]'
                      }`}
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-5">
          {/* TODAY TAB */}
          {tab === 'today' && (
            <>
              {featuredArtwork && (
                <div className="rounded-[24px] bg-[#FFFDF9] border border-[#EAE2D6] p-3.5 flex items-center gap-3.5 shadow-cozy-sm">
                  <div className="w-18 h-18 rounded-[16px] overflow-hidden bg-[#F3ECE1] shrink-0">
                    <ArtworkPreview
                      artwork={featuredArtwork}
                      alt={getArtworkTitle(featuredArtwork)}
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[11px] font-semibold text-[#8C65B5]">
                      {t('daily.featuredToday')}
                    </p>
                    <p className="font-display font-bold text-sm text-[#363B38] truncate">
                      {getArtworkTitle(featuredArtwork)}
                    </p>
                    <p className="text-xs text-[#6C736F] truncate mt-0.5">
                      {t(`mode.${featuredArtwork.mode}`)} ·{' '}
                      {t('discover.minutes', { count: featuredArtwork.estimatedMinutes })}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenArtwork(featuredArtwork, featuredArtwork.mode);
                    }}
                    className="min-h-[42px] px-3.5 rounded-xl bg-[#8C65B5] hover:bg-[#744E9D] text-white text-xs font-semibold shrink-0 transition-colors"
                  >
                    {t('daily.colorNow')}
                  </button>
                </div>
              )}

              <div className="space-y-2.5">
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="font-display font-bold text-sm text-[#363B38]">
                    {t('daily.challengesHeading')}
                  </h3>
                  <span className="text-xs font-semibold text-[#8C65B5] tabular-nums">
                    {dailyChallenges.completedCount} / {dailyChallenges.challenges.length}
                  </span>
                </div>

                {dailyChallenges.challenges.map((ch) => (
                  <div
                    key={ch.id}
                    className="rounded-[22px] bg-[#FFFDF9] border border-[#EAE2D6] p-3.5 flex flex-col sm:flex-row sm:items-center gap-3"
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-display font-semibold text-sm text-[#363B38] truncate">
                          {t(ch.titleKey, { target: ch.target })}
                        </p>
                        <span className="text-xs font-bold text-[#6C736F] tabular-nums shrink-0">
                          {ch.current} / {ch.target}
                        </span>
                      </div>
                      <p className="text-xs text-[#6C736F] mt-0.5">
                        {t(ch.descKey, { target: ch.target })}
                      </p>
                      <div className="mt-2 h-2 rounded-full bg-[#EFE9DF] overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            ch.completed ? 'bg-[#669463]' : 'bg-[#8C65B5]'
                          }`}
                          style={{ width: `${ch.percent}%` }}
                        />
                      </div>
                    </div>

                    <div className="shrink-0">
                      {ch.claimed ? (
                        <span className="min-h-[40px] px-3 rounded-xl bg-[#EAF3E8] text-[#4E754B] text-xs font-semibold inline-flex items-center gap-1.5">
                          <Check className="w-3.5 h-3.5" />
                          <span>{t('daily.claimed')}</span>
                        </span>
                      ) : ch.completed ? (
                        <button
                          type="button"
                          onClick={() => handleClaimChallenge(ch.id)}
                          className="w-full sm:w-auto min-h-[42px] px-3.5 rounded-xl bg-[#8C65B5] hover:bg-[#744E9D] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 shadow-cozy-sm transition-colors"
                        >
                          <Lightbulb className="w-3.5 h-3.5" />
                          <span>{t('daily.claimHints', { count: ch.hintReward })}</span>
                        </button>
                      ) : ch.id === 'world-object' ? (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onOpenMyWorld();
                          }}
                          className="w-full sm:w-auto min-h-[40px] px-3 rounded-xl bg-[#EFEAF7] hover:bg-[#E4DAF3] text-[#6B4B91] text-xs font-semibold transition-colors"
                        >
                          {t('nav.world')}
                        </button>
                      ) : ch.id === 'discover-modes' ? (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onOpenCategories();
                          }}
                          className="w-full sm:w-auto min-h-[40px] px-3 rounded-xl bg-[#EFEAF7] hover:bg-[#E4DAF3] text-[#6B4B91] text-xs font-semibold transition-colors"
                        >
                          {t('daily.exploreModes')}
                        </button>
                      ) : (
                        <span className="text-xs font-medium text-[#8C65B5] inline-flex items-center gap-1 tabular-nums">
                          <Lightbulb className="w-3.5 h-3.5" />
                          <span>+{ch.hintReward}</span>
                        </span>
                      )}
                    </div>
                  </div>
                ))}

                {/* All-Complete Daily Bonus */}
                <div className="rounded-[22px] bg-gradient-to-r from-[#EFEAF7] to-[#F9EFE8] border border-[#DDD0EC] p-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-display font-bold text-sm text-[#363B38]">
                      {t('daily.allComplete.title')}
                    </p>
                    <p className="text-xs text-[#615C68] mt-0.5">
                      {t('daily.allComplete.desc', { count: DAILY_ALL_COMPLETE_BONUS_HINTS })}
                    </p>
                  </div>
                  {dailyChallenges.allCompleteBonusClaimed ? (
                    <span className="min-h-[40px] px-3 rounded-xl bg-[#FFFDF9] text-[#4E754B] text-xs font-semibold inline-flex items-center gap-1.5 shrink-0">
                      <Check className="w-3.5 h-3.5" />
                      <span>{t('daily.claimed')}</span>
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={!dailyChallenges.allCompleted}
                      onClick={() => handleClaimChallenge('all-complete')}
                      className={`min-h-[42px] px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 transition-colors ${
                        dailyChallenges.allCompleted
                          ? 'bg-[#8C65B5] hover:bg-[#744E9D] text-white shadow-cozy-sm'
                          : 'bg-[#FFFDF9]/70 text-[#8D8894] cursor-not-allowed'
                      }`}
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>
                        {t('daily.claimHints', { count: DAILY_ALL_COMPLETE_BONUS_HINTS })}
                      </span>
                    </button>
                  )}
                </div>
              </div>
            </>
          )}

          {/* CALENDAR TAB (Non-punitive 28-day calm rhythm) */}
          {tab === 'calendar' && (
            <div className="space-y-4">
              {/* Unboxed calm streak metrics */}
              <div className="grid grid-cols-3 gap-3 text-center py-2 border-b border-[#EAE2D6]">
                <div>
                  <p className="font-display font-bold text-2xl text-[#8C65B5] tabular-nums">
                    {streakSummary.currentStreak}
                  </p>
                  <p className="text-[11px] font-medium text-[#6C736F] mt-0.5">
                    {t('daily.streak.current')}
                  </p>
                </div>
                <div>
                  <p className="font-display font-bold text-2xl text-[#363B38] tabular-nums">
                    {streakSummary.longestStreak}
                  </p>
                  <p className="text-[11px] font-medium text-[#6C736F] mt-0.5">
                    {t('daily.streak.best')}
                  </p>
                </div>
                <div>
                  <p className="font-display font-bold text-2xl text-[#5D8759] tabular-nums">
                    {streakSummary.totalActiveDays}
                  </p>
                  <p className="text-[11px] font-medium text-[#6C736F] mt-0.5">
                    {t('daily.streak.totalDays')}
                  </p>
                </div>
              </div>

              <div className="rounded-[24px] bg-[#FFFDF9] border border-[#EAE2D6] p-4">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-display font-bold text-sm text-[#363B38]">
                    {t('daily.calendar.last28')}
                  </h3>
                  <span className="text-xs font-medium text-[#6C736F] tabular-nums">
                    {t('daily.calendar.activeCount', {
                      count: streakSummary.calendarDays.filter((d) => d.isActive).length,
                    })}
                  </span>
                </div>

                {/* Weekday header row aligned to first calendar day's weekday */}
                <div className="grid grid-cols-7 gap-1.5 mb-2 text-center">
                  {streakSummary.calendarDays.slice(0, 7).map((d) => (
                    <span
                      key={`wk-${d.dateKey}`}
                      className="text-[10px] font-semibold text-[#8A918D] uppercase"
                    >
                      {formatWeekday(d.weekday)}
                    </span>
                  ))}
                </div>

                <div className="grid grid-cols-7 gap-1.5">
                  {streakSummary.calendarDays.map((day) => (
                    <div
                      key={day.dateKey}
                      title={`${day.dateKey} · ${day.unitsColored}`}
                      className={`aspect-square rounded-xl flex flex-col items-center justify-center text-xs font-semibold tabular-nums transition-colors ${
                        day.isActive
                          ? 'bg-[#EFEAF7] text-[#6B4894] border border-[#C9B6E2]'
                          : 'bg-[#FAF6EF] text-[#8F9692] border border-[#EFE8DD]'
                      } ${day.isToday ? 'ring-2 ring-[#8C65B5] ring-offset-1 ring-offset-[#FFFDF9]' : ''}`}
                    >
                      <span>{day.dayOfMonth}</span>
                      {day.isActive && (
                        <span className="w-1.5 h-1.5 rounded-full bg-[#8C65B5] mt-0.5" />
                      )}
                    </div>
                  ))}
                </div>

                <p className="mt-3.5 text-xs text-[#6C736F] leading-relaxed">
                  {t('daily.calendar.calmNote')}
                </p>
              </div>
            </div>
          )}

          {/* WEEKLY TAB */}
          {tab === 'weekly' && (
            <div className="space-y-4">
              <div className="rounded-[24px] bg-[#FFFDF9] border border-[#EAE2D6] p-4">
                <h3 className="font-display font-bold text-sm text-[#363B38]">
                  {t('daily.weekly.chartTitle')}
                </h3>
                <p className="text-xs text-[#6C736F] mt-0.5">
                  {t('daily.weekly.chartSubtitle')}
                </p>

                <div className="mt-5 grid grid-cols-7 gap-2 items-end h-32">
                  {weeklySummary.days.map((d) => {
                    const heightPct = d.units > 0 ? Math.max(16, Math.round((d.units / maxWeeklyUnits) * 100)) : 8;
                    return (
                      <div key={d.dateKey} className="flex flex-col items-center gap-1.5 h-full justify-end">
                        <span className="text-[10px] font-semibold text-[#7A817D] tabular-nums">
                          {d.units > 0 ? d.units : ''}
                        </span>
                        <div className="w-full max-w-[28px] flex-1 flex items-end">
                          <div
                            className={`w-full rounded-t-xl transition-all duration-300 ${
                              d.isActive
                                ? d.isToday
                                  ? 'bg-[#8C65B5]'
                                  : 'bg-[#BBA3D6]'
                                : 'bg-[#EFE8DD]'
                            }`}
                            style={{ height: `${heightPct}%` }}
                          />
                        </div>
                        <span
                          className={`text-[10px] font-semibold ${
                            d.isToday ? 'text-[#8C65B5]' : 'text-[#6C736F]'
                          }`}
                        >
                          {formatWeekday(d.weekday)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Unboxed Real Weekly Summary Metrics */}
              <div className="rounded-[24px] bg-[#FFFDF9] border border-[#EAE2D6] p-4 grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-[#6C736F]">{t('daily.weekly.activeDays')}</p>
                  <p className="font-display font-bold text-xl text-[#363B38] tabular-nums mt-0.5">
                    {weeklySummary.activeDays} / 7
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#6C736F]">{t('daily.weekly.unitsColored')}</p>
                  <p className="font-display font-bold text-xl text-[#8C65B5] tabular-nums mt-0.5">
                    {weeklySummary.totalUnits.toLocaleString(language)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#6C736F]">{t('daily.weekly.completed')}</p>
                  <p className="font-display font-bold text-xl text-[#5D8759] tabular-nums mt-0.5">
                    {weeklySummary.artworksCompleted + weeklySummary.worldObjectsCompleted}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#6C736F]">{t('daily.weekly.activeTime')}</p>
                  <p className="font-display font-bold text-xl text-[#363B38] tabular-nums mt-0.5">
                    {formatMinutesLabel(weeklySummary.activeMinutes, t)}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* REWARDS & REMINDER TAB */}
          {tab === 'rewards' && (
            <div className="space-y-5">
              <div className="space-y-3">
                <div>
                  <h3 className="font-display font-bold text-sm text-[#363B38]">
                    {t('daily.milestones.heading')}
                  </h3>
                  <p className="text-xs text-[#6C736F] mt-0.5">
                    {t('daily.milestones.subtitle')}
                  </p>
                </div>

                {dailyMilestones.map((m) => {
                  const rewardArt = getExclusiveRewardArtworkByBaseId(m.rewardArtworkBaseId);
                  const isUnlockedArt = unlockedRewardArtworkIds.includes(m.rewardArtworkBaseId);
                  const pct = Math.round((m.currentActiveDays / m.requiredActiveDays) * 100);

                  return (
                    <div
                      key={m.id}
                      className="rounded-[24px] bg-[#FFFDF9] border border-[#EAE2D6] p-3.5 flex items-center gap-3.5"
                    >
                      <div className="w-18 h-20 rounded-[16px] overflow-hidden bg-[#F3ECE1] shrink-0 relative">
                        {rewardArt && (
                          <ArtworkPreview
                            artwork={rewardArt}
                            alt={getArtworkTitle(rewardArt)}
                            className={!isUnlockedArt ? 'opacity-70 saturate-50' : ''}
                          />
                        )}
                      </div>

                      <div className="flex-1 min-w-0">
                        <p className="font-display font-bold text-sm text-[#363B38] truncate">
                          {t(m.titleKey)}
                        </p>
                        <p className="text-xs text-[#6C736F] mt-0.5 line-clamp-2">
                          {rewardArt ? getArtworkTitle(rewardArt) : t(m.descKey)} ·{' '}
                          {t('daily.reward.hintsLabel', { count: m.hintReward })}
                        </p>
                        <div className="mt-2 flex items-center gap-2">
                          <div className="flex-1 h-1.5 rounded-full bg-[#EFE9DF] overflow-hidden">
                            <div
                              className="h-full rounded-full bg-[#8C65B5]"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <span className="text-[11px] font-semibold text-[#6C736F] tabular-nums shrink-0">
                            {m.currentActiveDays}/{m.requiredActiveDays}
                          </span>
                        </div>
                      </div>

                      <div className="shrink-0">
                        {m.claimed && rewardArt ? (
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onOpenArtwork(rewardArt, rewardArt.mode);
                            }}
                            className="min-h-[42px] px-3.5 rounded-xl bg-[#EFEAF7] hover:bg-[#8C65B5] text-[#7A53A5] hover:text-white text-xs font-semibold transition-colors"
                          >
                            {t('daily.colorNow')}
                          </button>
                        ) : m.reached ? (
                          <button
                            type="button"
                            onClick={() => handleClaimMilestone(m.id)}
                            className="min-h-[42px] px-3.5 rounded-xl bg-[#8C65B5] hover:bg-[#744E9D] text-white text-xs font-semibold shadow-cozy-sm transition-colors"
                          >
                            {t('daily.claimUnlock')}
                          </button>
                        ) : (
                          <span className="text-[11px] font-semibold text-[#8E9591]">
                            {t('daily.daysLeft', {
                              count: m.requiredActiveDays - m.currentActiveDays,
                            })}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Optional Daily Reminder */}
              <div className="rounded-[24px] bg-[#FFFDF9] border border-[#EAE2D6] p-4 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <span className="w-9 h-9 rounded-xl bg-[#EFEAF7] text-[#8C65B5] flex items-center justify-center shrink-0">
                      <Bell className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="font-display font-bold text-sm text-[#363B38]">
                        {t('daily.reminder.title')}
                      </p>
                      <p className="text-xs text-[#6C736F] mt-0.5">
                        {t('daily.reminder.desc')}
                      </p>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    aria-label={t('daily.reminder.title')}
                    checked={dailyReminder.enabled}
                    onChange={(e) => void handleToggleReminder(e.target.checked)}
                    className="w-5 h-5 accent-[#8C65B5] rounded shrink-0 mt-1 cursor-pointer"
                  />
                </div>

                {dailyReminder.enabled && (
                  <div className="pt-2 border-t border-[#EFE8DD] flex items-center justify-between gap-3">
                    <label
                      htmlFor="daily-reminder-time"
                      className="text-xs font-semibold text-[#545B57]"
                    >
                      {t('daily.reminder.timeLabel')}
                    </label>
                    <input
                      id="daily-reminder-time"
                      type="time"
                      value={dailyReminder.time}
                      onChange={(e) =>
                        onUpdateDailyReminder({
                          time: e.target.value || '19:30',
                          lastNotifiedDate: undefined,
                        })
                      }
                      className="min-h-[40px] px-3 rounded-xl bg-[#FAF6EF] border border-[#EAE2D6] text-xs font-semibold text-[#363B38] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#8C65B5]"
                    />
                  </div>
                )}

                {dailyReminder.enabled && notifPermission === 'denied' && (
                  <p className="text-[11px] text-[#7D8480]">
                    {t('daily.reminder.inAppFallback')}
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
