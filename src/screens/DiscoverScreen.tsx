import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  ChevronRight,
  Gift,
  Grid2x2,
  Palette,
  Play,
  Sparkles,
  Trophy,
  Wand2,
} from 'lucide-react';
import { ArtworkCard } from '../components/ArtworkCard';
import { ArtworkPreview } from '../components/ArtworkPreview';
import { CategoryIllustration } from '../components/CategoryIllustration';
import { DailyRhythmModal } from '../components/DailyRhythmModal';
import {
  ARTWORKS,
  getModeCatalogProgress,
  getPrimaryCatalog,
  RECOMMENDED_COLLECTIONS,
} from '../data/artworks';
import { CATEGORIES } from '../data/categories';
import { getDailyFeaturedArtwork } from '../engine/dailyActivityEngine';
import { useTranslation } from '../i18n/I18nContext';
import {
  Artwork,
  ArtworkProgress,
  ColoringMode,
  DailyChallengeId,
  DailyChallengeStatus,
  DailyMilestoneRewardId,
  DailyMilestoneStatus,
  DailyReminderSettings,
  RecommendedCollection,
  StreakSummary,
  WeeklyActivitySummary,
} from '../types';

interface DiscoverScreenProps {
  progressByArtwork: Record<string, ArtworkProgress>;
  catalogVersion?: number;
  todayDateKey: string;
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
  onSelectArtwork: (artwork: Artwork, modeOverride?: ColoringMode) => void;
  onResumeArtwork: (artwork: Artwork) => void;
  onToggleFavorite: (artworkId: string) => void;
  onJumpToMode: (mode: ColoringMode) => void;
  onJumpToCategories: () => void;
  onJumpToWorld: () => void;
  onNotify: (msg: string) => void;
}

export const DiscoverScreen: React.FC<DiscoverScreenProps> = ({
  progressByArtwork,
  catalogVersion = 0,
  todayDateKey,
  dailyChallenges,
  streakSummary,
  weeklySummary,
  dailyMilestones,
  dailyReminder,
  unlockedRewardArtworkIds,
  onClaimDailyChallenge,
  onClaimDailyMilestone,
  onUpdateDailyReminder,
  onSelectArtwork,
  onResumeArtwork,
  onToggleFavorite,
  onJumpToMode,
  onJumpToCategories,
  onJumpToWorld,
  onNotify,
}) => {
  const { t, getArtworkTitle, getArtworkSubtitle } = useTranslation();
  const [showAllNew, setShowAllNew] = useState(false);
  const [showAllPopular, setShowAllPopular] = useState(false);
  const [activeCollection, setActiveCollection] = useState<RecommendedCollection | null>(null);
  const [rhythmModalOpen, setRhythmModalOpen] = useState(false);

  const primaryCatalog = useMemo(() => getPrimaryCatalog(), [catalogVersion]);

  const dailyFeatured = useMemo(
    () =>
      getDailyFeaturedArtwork(todayDateKey, primaryCatalog) ??
      primaryCatalog.find((a) => a.isDailyFeatured) ??
      primaryCatalog[0] ??
      ARTWORKS[0],
    [primaryCatalog, todayDateKey]
  );

  const claimableMilestonesCount = useMemo(
    () => dailyMilestones.filter((m) => m.reached && !m.claimed).length,
    [dailyMilestones]
  );
  const totalClaimableRewards = dailyChallenges.claimableCount + claimableMilestonesCount;

  // Continue Coloring scans EVERY playable (mode, difficulty) variant so each saved session resumes exact mode & difficulty
  const inProgressArtworks = useMemo(() => {
    return ARTWORKS.filter((art) => {
      const p = progressByArtwork[art.id];
      return p && p.percent > 0 && !p.completed;
    }).sort(
      (a, b) =>
        (progressByArtwork[b.id]?.lastUpdated ?? 0) -
        (progressByArtwork[a.id]?.lastUpdated ?? 0)
    );
  }, [catalogVersion, progressByArtwork]);

  const newArrivals = useMemo(
    () => primaryCatalog.filter((a) => a.isNew),
    [primaryCatalog]
  );
  const popularArtworks = useMemo(
    () => primaryCatalog.filter((a) => a.isPopular),
    [primaryCatalog]
  );

  const featuredProgress = getModeCatalogProgress(dailyFeatured, progressByArtwork);

  // Collection detail view when user taps a Recommended Collection card
  if (activeCollection) {
    const packArtworks = ARTWORKS.filter((a) =>
      activeCollection.artworkIds.includes(a.id)
    );
    return (
      <div className="pt-2 md:pt-8 space-y-6">
        <button
          type="button"
          onClick={() => setActiveCollection(null)}
          className="inline-flex items-center gap-2 min-h-[44px] text-sm font-semibold text-[#5E457A] hover:text-[#8C65B5] transition-colors"
        >
          <ArrowLeft className="w-4 h-4 rtl-flip" />
          <span>{t('discover.collectionBack')}</span>
        </button>

        <div
          className="rounded-[28px] p-6 md:p-8 shadow-cozy-sm border border-[#EAE2D6]/70"
          style={{ backgroundColor: activeCollection.tintBg }}
        >
          <p className="text-xs font-semibold text-[#6C736F]">
            {t('discover.piecesCount', { count: packArtworks.length })}
          </p>
          <h1 className="mt-1 font-display font-bold text-2xl md:text-3xl text-[#363B38] text-balance">
            {t(activeCollection.titleKey)}
          </h1>
          <p className="mt-1.5 text-sm text-[#545B57] max-w-xl">
            {t(activeCollection.subtitleKey)}
          </p>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 md:gap-5">
          {packArtworks.map((art) => (
            <ArtworkCard
              key={art.id}
              artwork={art}
              progress={getModeCatalogProgress(art, progressByArtwork)}
              onOpen={(item) => onSelectArtwork(item, item.mode)}
              onToggleFavorite={onToggleFavorite}
            />
          ))}
        </div>
      </div>
    );
  }

  const modeShortcuts: {
    mode: ColoringMode;
    label: string;
    desc: string;
    bg: string;
    iconColor: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    {
      mode: 'classic',
      label: t('mode.classic'),
      desc: t('mode.classic.desc'),
      bg: '#FBE9E2',
      iconColor: '#C8785D',
      icon: Palette,
    },
    {
      mode: 'pixel',
      label: t('mode.pixel'),
      desc: t('mode.pixel.desc'),
      bg: '#E5EFE3',
      iconColor: '#5B8457',
      icon: Grid2x2,
    },
    {
      mode: 'art',
      label: t('mode.art'),
      desc: t('mode.art.desc'),
      bg: '#EFEAF7',
      iconColor: '#8C65B5',
      icon: Wand2,
    },
    {
      mode: 'living',
      label: t('mode.living'),
      desc: t('mode.living.desc'),
      bg: '#F6E6EC',
      iconColor: '#BD6882',
      icon: Play,
    },
  ];

  const visibleNew = showAllNew ? newArrivals : newArrivals.slice(0, 4);
  const visiblePopular = showAllPopular ? popularArtworks : popularArtworks.slice(0, 4);

  return (
    <div className="pt-1 md:pt-7 space-y-7 md:space-y-10">
      {/* Subtle tagline matching reference mobile top */}
      <p className="md:hidden text-center text-[13px] font-medium text-[#6C736F] -mt-1">
        {t('app.tagline')}
      </p>

      {/* Hero Row: Daily Featured Artwork + Mode Shortcuts */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-stretch">
        {/* Daily Featured Artwork Hero Card */}
        <div className="lg:col-span-7">
          <button
            type="button"
            onClick={() => onSelectArtwork(dailyFeatured, dailyFeatured.mode)}
            className="group relative w-full h-full min-h-[230px] sm:min-h-[280px] lg:min-h-[320px] rounded-[28px] overflow-hidden shadow-cozy text-start block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8C65B5]"
          >
            <div className="absolute inset-0 bg-[#F6ECE4] transition-transform duration-500 group-hover:scale-[1.03]">
              <ArtworkPreview
                artwork={dailyFeatured}
                alt={getArtworkTitle(dailyFeatured)}
                className="w-full h-full object-cover"
              />
            </div>

            <div className="absolute inset-0 bg-gradient-to-t from-[#26232D]/82 via-[#26232D]/25 to-transparent" />

            <div className="relative z-10 h-full flex flex-col justify-end p-5 sm:p-6">
              <span className="text-xs font-semibold text-[#F6E4C8] tracking-wide">
                {t('discover.featured.kicker')} · {t(`mode.${dailyFeatured.mode}`)}
              </span>
              <h1 className="mt-1 font-display font-bold text-2xl sm:text-3xl text-white text-balance leading-tight">
                {getArtworkTitle(dailyFeatured)}
              </h1>
              <p className="mt-1 text-xs sm:text-sm text-[#EAE4F0] max-w-md line-clamp-2">
                {getArtworkSubtitle(dailyFeatured)}
              </p>

              <div className="mt-4 flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-[#8C65B5] group-hover:bg-[#744E9D] text-white text-xs sm:text-sm font-semibold shadow-cozy-sm transition-colors max-w-[75%]">
                  <span className="truncate">
                    {featuredProgress && featuredProgress.percent > 0 && !featuredProgress.completed
                      ? `${t('discover.continue.resume')} (${featuredProgress.percent}%)`
                      : t('discover.featured.cta')}
                  </span>
                  <ArrowRight className="w-4 h-4 shrink-0 rtl-flip" />
                </span>
                <span className="text-xs font-medium text-[#F5EFE6]/90 tabular-nums shrink-0">
                  {t('discover.minutes', { count: dailyFeatured.estimatedMinutes })}
                </span>
              </div>
            </div>
          </button>
        </div>

        {/* Coloring Mode Shortcuts (4 tiles matching reference design, responsive 4-col mobile / 2x2 desktop) */}
        <div className="lg:col-span-5 flex flex-col justify-between gap-4">
          <div className="hidden lg:block">
            <h2 className="font-display font-bold text-lg text-[#363B38]">
              {t('discover.modes.title')}
            </h2>
            <p className="text-xs text-[#6C736F] mt-0.5">{t('app.tagline')}</p>
          </div>

          <div className="grid grid-cols-4 lg:grid-cols-2 gap-2.5 sm:gap-3.5 flex-1">
            {modeShortcuts.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.mode}
                  type="button"
                  onClick={() => onJumpToMode(item.mode)}
                  className="group min-w-0 bg-[#FFFDF9] rounded-[22px] p-2.5 sm:p-4 shadow-cozy-sm hover:shadow-cozy border border-[#EAE2D6]/75 flex flex-col items-center lg:items-start justify-center lg:justify-between text-center lg:text-start transition-all duration-200 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8C65B5]"
                >
                  <span
                    className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105"
                    style={{ backgroundColor: item.bg, color: item.iconColor }}
                  >
                    <Icon className="w-5 h-5 sm:w-6 sm:h-6" />
                  </span>
                  <div className="mt-2 lg:mt-3 w-full min-w-0">
                    <span className="block font-display font-semibold text-[11px] sm:text-sm text-[#363B38] leading-tight line-clamp-2 break-words">
                      {item.label}
                    </span>
                    <span className="hidden lg:block mt-1 text-xs text-[#6C736F] leading-snug line-clamp-2">
                      {item.desc}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Continue Coloring Section */}
      {inProgressArtworks.length > 0 && (
        <section aria-labelledby="continue-heading" className="space-y-3.5">
          <div className="flex items-center justify-between gap-4">
            <h2
              id="continue-heading"
              className="font-display font-bold text-lg sm:text-xl text-[#363B38]"
            >
              {t('discover.continue.title')}
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {inProgressArtworks.map((art) => {
              const prog = progressByArtwork[art.id];
              return (
                <button
                  key={art.id}
                  type="button"
                  onClick={() => onResumeArtwork(art)}
                  className="group bg-[#FFFDF9] rounded-[24px] p-3 shadow-cozy-sm hover:shadow-cozy border border-[#EAE2D6]/75 flex items-center gap-3.5 text-start transition-all active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8C65B5]"
                >
                  <div className="w-20 h-20 rounded-[18px] overflow-hidden shrink-0 bg-[#F3ECE1] border border-[#EAE2D6]/60">
                    <ArtworkPreview
                      artwork={art}
                      progress={prog}
                      liveProgressOnly
                      alt={getArtworkTitle(art)}
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[11px] font-medium text-[#6C736F] truncate tabular-nums">
                      {t(`mode.${art.mode}`)} · {t(`difficulty.${art.difficulty}`)}
                      {art.canvasType === 'pixel' && art.gridSize
                        ? ` · ${art.gridSize}×${art.gridSize}`
                        : ''}
                    </p>
                    <h3 className="font-display font-semibold text-[15px] text-[#363B38] truncate">
                      {getArtworkTitle(art)}
                    </h3>
                    <div className="mt-2 flex items-center gap-2.5">
                      <div className="flex-1 h-2 rounded-full bg-[#EFE9DF] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#8C65B5] transition-all duration-300"
                          style={{ width: `${prog?.percent ?? 0}%` }}
                        />
                      </div>
                      <span className="text-xs font-bold tabular-nums text-[#8C65B5]">
                        {prog?.percent ?? 0}%
                      </span>
                    </div>
                  </div>
                  <span className="px-3 py-2 rounded-xl bg-[#EFEAF7] text-[#8C65B5] text-xs font-semibold shrink-0 group-hover:bg-[#8C65B5] group-hover:text-white transition-colors whitespace-nowrap max-w-[110px] truncate">
                    {t('discover.continue.resume')}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Daily Rhythm & Challenges Card (calm, compact single-slot entry) */}
      <section aria-labelledby="challenge-heading">
        <div className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-[#EFEAF7] via-[#F7F1EB] to-[#FBE9E2] p-5 sm:p-6 shadow-cozy-sm border border-[#E5DCEC]/80">
          <div className="flex flex-col sm:flex-row sm:items-center gap-5">
            {/* Compact 7-day calm rhythm visual */}
            <div className="flex sm:flex-col items-center justify-between sm:justify-center gap-3 sm:w-32 shrink-0 rounded-[22px] bg-[#FFFDF9]/85 border border-[#FFFDF9] px-4 py-3.5 shadow-cozy-sm">
              <div className="text-start sm:text-center">
                <p className="font-display font-bold text-2xl text-[#8C65B5] tabular-nums leading-none">
                  {streakSummary.currentStreak}
                </p>
                <p className="text-[11px] font-semibold text-[#6C736F] mt-1">
                  {t('daily.card.activeStreak')}
                </p>
              </div>
              <div
                className="flex items-end gap-1.5 h-8"
                aria-label={t('daily.weekly.chartTitle')}
              >
                {weeklySummary.days.map((day) => (
                  <span
                    key={day.dateKey}
                    className={`w-2 rounded-full transition-all ${
                      day.isActive
                        ? day.isToday
                          ? 'h-8 bg-[#8C65B5]'
                          : 'h-6 bg-[#BAA0D6]'
                        : day.isToday
                          ? 'h-3 bg-[#D7C9E6]'
                          : 'h-2.5 bg-[#E6DDD0]'
                    }`}
                  />
                ))}
              </div>
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-semibold text-[#8C65B5]">
                <Trophy className="w-4 h-4 shrink-0" />
                <span>{t('discover.challenge.kicker')}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums text-[#5E6561]">
                  {t('daily.card.tasksProgress', {
                    done: dailyChallenges.completedCount,
                    total: dailyChallenges.challenges.length,
                  })}
                </span>
                {weeklySummary.activeDays > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums text-[#6C736F]">
                      {t('daily.card.weekDays', { count: weeklySummary.activeDays })}
                    </span>
                  </>
                )}
              </div>

              <h2
                id="challenge-heading"
                className="mt-1 font-display font-bold text-xl sm:text-2xl text-[#363B38]"
              >
                {t('daily.card.title')}
              </h2>
              <p className="mt-1 text-sm text-[#5A615D] max-w-xl">
                {totalClaimableRewards > 0
                  ? t('daily.card.rewardsReadyDesc', { count: totalClaimableRewards })
                  : t('daily.card.desc')}
              </p>

              <div className="mt-3 max-w-sm h-2 rounded-full bg-[#FFFDF9]/90 overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#8C65B5] transition-all duration-300"
                  style={{
                    width: `${Math.round(
                      (dailyChallenges.completedCount /
                        Math.max(1, dailyChallenges.challenges.length)) *
                        100
                    )}%`,
                  }}
                />
              </div>
            </div>

            <div className="sm:self-center shrink-0 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => setRhythmModalOpen(true)}
                className="w-full sm:w-auto min-h-[46px] px-5 rounded-2xl bg-[#8C65B5] hover:bg-[#744E9D] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-cozy-sm transition-all active:scale-[0.98] whitespace-nowrap"
              >
                {totalClaimableRewards > 0 ? (
                  <Gift className="w-4 h-4 shrink-0" />
                ) : (
                  <Calendar className="w-4 h-4 shrink-0" />
                )}
                <span>
                  {totalClaimableRewards > 0
                    ? t('daily.card.claimCta', { count: totalClaimableRewards })
                    : t('daily.card.openCta')}
                </span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* New Arrivals */}
      <section aria-labelledby="new-arrivals-heading" className="space-y-3.5">
        <div className="flex items-center justify-between gap-4">
          <h2
            id="new-arrivals-heading"
            className="font-display font-bold text-lg sm:text-xl text-[#363B38]"
          >
            {t('discover.new.title')}
          </h2>
          <button
            type="button"
            onClick={() => setShowAllNew((v) => !v)}
            className="min-h-[40px] inline-flex items-center gap-1 text-xs sm:text-sm font-semibold text-[#8C65B5] hover:text-[#744E9D] transition-colors whitespace-nowrap"
          >
            <span>{showAllNew ? t('discover.showLess') : t('discover.seeAll')}</span>
            <ChevronRight className="w-4 h-4 rtl-flip" />
          </button>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 md:gap-5">
          {visibleNew.map((art) => (
            <ArtworkCard
              key={art.id}
              artwork={art}
              progress={getModeCatalogProgress(art, progressByArtwork)}
              onOpen={(item) => onSelectArtwork(item, item.mode)}
              onToggleFavorite={onToggleFavorite}
            />
          ))}
        </div>
      </section>

      {/* Popular Artworks */}
      <section aria-labelledby="popular-heading" className="space-y-3.5">
        <div className="flex items-center justify-between gap-4">
          <h2
            id="popular-heading"
            className="font-display font-bold text-lg sm:text-xl text-[#363B38]"
          >
            {t('discover.popular.title')}
          </h2>
          <button
            type="button"
            onClick={() => setShowAllPopular((v) => !v)}
            className="min-h-[40px] inline-flex items-center gap-1 text-xs sm:text-sm font-semibold text-[#8C65B5] hover:text-[#744E9D] transition-colors whitespace-nowrap"
          >
            <span>{showAllPopular ? t('discover.showLess') : t('discover.seeAll')}</span>
            <ChevronRight className="w-4 h-4 rtl-flip" />
          </button>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 md:gap-5">
          {visiblePopular.map((art) => (
            <ArtworkCard
              key={art.id}
              artwork={art}
              progress={getModeCatalogProgress(art, progressByArtwork)}
              onOpen={(item) => onSelectArtwork(item, item.mode)}
              onToggleFavorite={onToggleFavorite}
            />
          ))}
        </div>
      </section>

      {/* Recommended Collections */}
      <section aria-labelledby="collections-heading" className="space-y-3.5">
        <div className="flex items-center justify-between gap-4">
          <h2
            id="collections-heading"
            className="font-display font-bold text-lg sm:text-xl text-[#363B38]"
          >
            {t('discover.collections.title')}
          </h2>
          <button
            type="button"
            onClick={onJumpToCategories}
            className="min-h-[40px] inline-flex items-center gap-1 text-xs sm:text-sm font-semibold text-[#8C65B5] hover:text-[#744E9D] transition-colors whitespace-nowrap"
          >
            <span>{t('nav.categories')}</span>
            <ChevronRight className="w-4 h-4 rtl-flip" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {RECOMMENDED_COLLECTIONS.map((pack) => {
            const fallbackCat =
              CATEGORIES.find((c) => c.id === pack.categoryFallback) ?? CATEGORIES[0];
            const firstPackArtwork = ARTWORKS.find((a) => pack.artworkIds.includes(a.id));
            return (
              <button
                key={pack.id}
                type="button"
                onClick={() => setActiveCollection(pack)}
                className="group bg-[#FFFDF9] rounded-[26px] p-3.5 shadow-cozy-sm hover:shadow-cozy border border-[#EAE2D6]/75 flex items-center gap-4 text-start transition-all active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8C65B5]"
              >
                <div className="w-20 h-20 rounded-[18px] overflow-hidden shrink-0 bg-[#F3ECE1]">
                  {firstPackArtwork ? (
                    <ArtworkPreview
                      artwork={firstPackArtwork}
                      alt={t(pack.titleKey)}
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <CategoryIllustration
                      category={fallbackCat}
                      alt={t(pack.titleKey)}
                    />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[11px] font-semibold" style={{ color: pack.accentColor }}>
                    {t('discover.piecesCount', { count: pack.artworkIds.length })}
                  </p>
                  <h3 className="font-display font-bold text-base text-[#363B38] truncate">
                    {t(pack.titleKey)}
                  </h3>
                  <p className="mt-0.5 text-xs text-[#6C736F] line-clamp-2 leading-snug">
                    {t(pack.subtitleKey)}
                  </p>
                </div>
                <ChevronRight className="w-4 h-4 text-[#969D99] group-hover:text-[#8C65B5] shrink-0 transition-colors rtl-flip" />
              </button>
            );
          })}
        </div>
      </section>

      <DailyRhythmModal
        open={rhythmModalOpen}
        onClose={() => setRhythmModalOpen(false)}
        todayDateKey={todayDateKey}
        featuredArtwork={dailyFeatured}
        dailyChallenges={dailyChallenges}
        streakSummary={streakSummary}
        weeklySummary={weeklySummary}
        dailyMilestones={dailyMilestones}
        dailyReminder={dailyReminder}
        unlockedRewardArtworkIds={unlockedRewardArtworkIds}
        onClaimDailyChallenge={onClaimDailyChallenge}
        onClaimDailyMilestone={onClaimDailyMilestone}
        onUpdateDailyReminder={onUpdateDailyReminder}
        onOpenArtwork={onSelectArtwork}
        onOpenMyWorld={onJumpToWorld}
        onOpenCategories={onJumpToCategories}
        onNotify={onNotify}
      />
    </div>
  );
};
