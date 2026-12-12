import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownUp,
  Award,
  Check,
  CloudDownload,
  Download,
  Film,
  HardDriveDownload,
  Heart,
  Share2,
  Sparkles,
} from 'lucide-react';
import { AchievementsSection } from '../components/AchievementsSection';
import { ArtworkPreview } from '../components/ArtworkPreview';
import { OfflineManagerPanel } from '../components/OfflineManagerPanel';
import { TimelapseReplayModal } from '../components/TimelapseReplayModal';
import { ARTWORKS } from '../data/artworks';
import { PIXEL_TEMPLATES } from '../data/pixelTemplates';
import { getWorldById } from '../data/worldsData';
import { ensureArtArtworkLoaded, isLazySvgArtwork } from '../engine/artPackageLoader';
import { exportArtworkAsPng, shareCompletedArtwork } from '../engine/exportArtworkPng';
import { decodePixelMask } from '../engine/pixelBitset';
import { useTranslation } from '../i18n/I18nContext';
import {
  AchievementStatus,
  Artwork,
  ArtworkProgress,
  ColoringMode,
  DownloadedOfflinePackage,
  PersonalColoringStats,
  WorldId,
} from '../types';

export type CollectionFilter =
  | 'all'
  | 'inProgress'
  | 'completed'
  | 'favorites'
  | 'living'
  | 'offline'
  | 'achievements';
type CollectionSort = 'recent' | 'progress' | 'title' | 'completed';

interface CollectionScreenProps {
  progressByArtwork: Record<string, ArtworkProgress>;
  catalogVersion?: number;
  offlinePackages: Record<string, DownloadedOfflinePackage>;
  offlineArtworkIds: Set<string>;
  totalOfflineBytes: number;
  personalStats: PersonalColoringStats;
  achievements: AchievementStatus[];
  unlockedRewardArtworkIds: string[];
  initialFilter?: CollectionFilter;
  onInitialFilterHandled?: () => void;
  onOpenArtwork: (artwork: Artwork) => void;
  onSelectCatalogArtwork?: (artwork: Artwork, modeOverride?: ColoringMode) => void;
  onReplayCelebration: (artwork: Artwork) => void;
  onToggleFavorite: (artworkId: string) => void;
  onDownloadPackage: (packageId: string) => Promise<{ ok: boolean; sizeBytes: number; count: number }>;
  onRecordPackageDownloaded?: (packageId: string, sizeBytes: number) => void;
  onRemovePackage: (packageId: string) => void;
  onToggleOfflineArtwork: (artworkId: string) => Promise<{ downloaded: boolean; sizeBytes: number }>;
  onGoDiscover: () => void;
  onGoLivingArt: () => void;
  onNotify: (msg: string) => void;
  completedWorldIds?: WorldId[];
  onOpenCompletedWorld?: (worldId: WorldId) => void;
}

export const CollectionScreen: React.FC<CollectionScreenProps> = ({
  progressByArtwork,
  catalogVersion = 0,
  offlinePackages,
  offlineArtworkIds,
  totalOfflineBytes: _totalOfflineBytes,
  personalStats,
  achievements,
  unlockedRewardArtworkIds,
  initialFilter,
  onInitialFilterHandled,
  onOpenArtwork,
  onSelectCatalogArtwork,
  onReplayCelebration,
  onToggleFavorite,
  onDownloadPackage: _onDownloadPackage,
  onRecordPackageDownloaded,
  onRemovePackage,
  onToggleOfflineArtwork,
  onGoDiscover,
  onGoLivingArt,
  onNotify,
  completedWorldIds = [],
  onOpenCompletedWorld,
}) => {
  const { t, language, getArtworkTitle } = useTranslation();
  const [filter, setFilter] = useState<CollectionFilter>(initialFilter ?? 'all');
  const [modeFilter, setModeFilter] = useState<ColoringMode | 'all'>('all');
  const [sortBy, setSortBy] = useState<CollectionSort>('recent');
  const [timelapseArtwork, setTimelapseArtwork] = useState<Artwork | null>(null);

  useEffect(() => {
    if (initialFilter) {
      setFilter(initialFilter);
      onInitialFilterHandled?.();
    }
  }, [initialFilter, onInitialFilterHandled]);

  const unlockedRewardSet = useMemo(
    () => new Set(unlockedRewardArtworkIds),
    [unlockedRewardArtworkIds]
  );

  const stats = useMemo(() => {
    let totalSaved = 0;
    let completed = 0;
    let animated = 0;
    for (const art of ARTWORKS) {
      const p = progressByArtwork[art.id];
      const isUnlockedPrimaryReward =
        Boolean(art.isExclusiveReward) &&
        art.difficulty === 'calm' &&
        Boolean(art.baseArtworkId && unlockedRewardSet.has(art.baseArtworkId));
      const inGallery = Boolean(
        (p && (p.savedToCollection || p.percent > 0 || p.favorite)) || isUnlockedPrimaryReward
      );
      if (inGallery || offlineArtworkIds.has(art.id)) totalSaved++;
      if (p?.completed) {
        completed++;
        if (art.mode === 'living') animated++;
      }
    }
    return {
      total: totalSaved,
      completed,
      animated,
      offline: offlineArtworkIds.size,
    };
  }, [catalogVersion, offlineArtworkIds, progressByArtwork, unlockedRewardSet]);

  const items = useMemo(() => {
    if (filter === 'achievements') return [];
    const filtered = ARTWORKS.filter((art) => {
      const p = progressByArtwork[art.id];
      const isOffline = offlineArtworkIds.has(art.id);
      const isUnlockedPrimaryReward =
        Boolean(art.isExclusiveReward) &&
        art.difficulty === 'calm' &&
        Boolean(art.baseArtworkId && unlockedRewardSet.has(art.baseArtworkId));
      const inGallery = Boolean(
        (p && (p.savedToCollection || p.percent > 0 || p.favorite)) || isUnlockedPrimaryReward
      );

      if (modeFilter !== 'all' && art.mode !== modeFilter) return false;

      if (filter === 'offline') return isOffline;
      if (filter === 'living') return art.mode === 'living' && Boolean(p?.completed);
      if (filter === 'completed') return Boolean(p?.completed);
      if (filter === 'inProgress') return Boolean(p && !p.completed && p.percent > 0);
      if (filter === 'favorites') return Boolean(p?.favorite);

      return inGallery || isOffline;
    });

    return filtered.sort((a, b) => {
      const pa = progressByArtwork[a.id];
      const pb = progressByArtwork[b.id];

      if (sortBy === 'progress') {
        const diff = (pb?.percent ?? 0) - (pa?.percent ?? 0);
        if (diff !== 0) return diff;
      } else if (sortBy === 'title') {
        return getArtworkTitle(a).localeCompare(getArtworkTitle(b), language);
      } else if (sortBy === 'completed') {
        const diff = (pb?.completedAt ?? 0) - (pa?.completedAt ?? 0);
        if (diff !== 0) return diff;
      }

      return (pb?.lastUpdated ?? 0) - (pa?.lastUpdated ?? 0);
    });
  }, [
    catalogVersion,
    filter,
    modeFilter,
    offlineArtworkIds,
    progressByArtwork,
    sortBy,
    getArtworkTitle,
    language,
    unlockedRewardSet,
  ]);

  const unlockedAchCount = useMemo(
    () => achievements.filter((a) => a.unlocked).length,
    [achievements]
  );

  const tabs: { id: CollectionFilter; label: string }[] = [
    { id: 'all', label: t('collection.tab.all') },
    { id: 'inProgress', label: t('collection.tab.inProgress') },
    { id: 'completed', label: t('collection.tab.completed') },
    { id: 'favorites', label: t('collection.tab.favorites') },
    { id: 'living', label: t('collection.tab.living') },
    { id: 'offline', label: t('collection.tab.offline') },
    {
      id: 'achievements',
      label: `${t('collection.tab.achievements')} (${unlockedAchCount}/${achievements.length})`,
    },
  ];

  const modeChoices: { id: ColoringMode | 'all'; label: string }[] = [
    { id: 'all', label: t('mode.all') },
    { id: 'classic', label: t('mode.classic.short') },
    { id: 'pixel', label: t('mode.pixel.short') },
    { id: 'art', label: t('mode.art.short') },
    { id: 'living', label: t('mode.living.short') },
  ];

  const handleExportPng = async (art: Artwork) => {
    if (isLazySvgArtwork(art)) {
      const loaded = await ensureArtArtworkLoaded(art);
      if (!loaded) {
        onNotify(t('art.loadPackError'));
        return;
      }
    }
    const prog = progressByArtwork[art.id];
    const isPixel = art.canvasType === 'pixel';
    const pixelTmpl = isPixel ? PIXEL_TEMPLATES[art.templateId] : undefined;
    const mask =
      isPixel && pixelTmpl
        ? decodePixelMask(prog?.pixelMask, pixelTmpl.pixels.length, prog?.filled, pixelTmpl.size)
        : undefined;

    const ok = await exportArtworkAsPng(
      art,
      prog?.filled ?? {},
      `colorlune-${art.id}`,
      mask,
      prog?.regionStyles
    );
    if (ok) {
      onNotify(t('celebration.savedToast'));
    }
  };

  const handleShare = async (art: Artwork) => {
    if (isLazySvgArtwork(art)) {
      const loaded = await ensureArtArtworkLoaded(art);
      if (!loaded) {
        onNotify(t('art.loadPackError'));
        return;
      }
    }
    const prog = progressByArtwork[art.id];
    const isPixel = art.canvasType === 'pixel';
    const pixelTmpl = isPixel ? PIXEL_TEMPLATES[art.templateId] : undefined;
    const mask =
      isPixel && pixelTmpl
        ? decodePixelMask(prog?.pixelMask, pixelTmpl.pixels.length, prog?.filled, pixelTmpl.size)
        : undefined;

    const artTitle = getArtworkTitle(art);
    const outcome = await shareCompletedArtwork(
      art,
      artTitle,
      prog?.filled ?? {},
      mask,
      prog?.regionStyles,
      t('celebration.shareText', { title: artTitle })
    );
    if (outcome === 'copied') {
      onNotify(t('celebration.sharedToast'));
    }
  };

  const handleOpenTimelapse = async (art: Artwork) => {
    if (isLazySvgArtwork(art)) {
      const loaded = await ensureArtArtworkLoaded(art);
      if (!loaded) {
        onNotify(t('art.loadPackError'));
        return;
      }
    }
    setTimelapseArtwork(art);
  };

  const handleToggleSingleOffline = async (art: Artwork) => {
    const res = await onToggleOfflineArtwork(art.id);
    onNotify(res.downloaded ? t('offline.singleSavedToast') : t('offline.singleRemovedToast'));
  };

  return (
    <div className="pt-2 md:pt-8 space-y-6">
      {/* Header & Clean Unboxed Progress Summary */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div className="text-center sm:text-start">
          <h1 className="font-display font-bold text-2xl sm:text-3xl text-[#363B38]">
            {t('collection.title')}
          </h1>
          <p className="mt-1 text-sm text-[#6C736F]">{t('collection.subtitle')}</p>
          <p className="mt-2 text-xs font-medium text-[#6C736F] tabular-nums">
            {t('collection.summary', {
              total: stats.total,
              completed: stats.completed,
              animated: stats.animated,
              offline: stats.offline,
            })}
          </p>
        </div>
      </div>

      {/* Primary Collection Section Tabs */}
      <div
        className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1"
        role="tablist"
        aria-label={t('collection.title')}
      >
        {tabs.map((tab) => {
          const active = filter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setFilter(tab.id)}
              className={`min-h-[42px] px-4 rounded-2xl text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-all ${
                active
                  ? 'bg-[#8C65B5] text-white shadow-cozy-sm'
                  : 'bg-[#FFFDF9] text-[#5A615D] border border-[#EAE2D6] hover:border-[#C7BCD9]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Achievements & Personal Statistics Section (inside Collection, no extra nav tab) */}
      {filter === 'achievements' ? (
        <AchievementsSection stats={personalStats} achievements={achievements} />
      ) : (
        <>
          {/* Secondary Mode Filter + Sort Selector */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div
              className="flex items-center gap-1.5 overflow-x-auto no-scrollbar"
              role="group"
              aria-label={t('collection.filterModeAria')}
            >
              {modeChoices.map((choice) => {
                const active = modeFilter === choice.id;
                return (
                  <button
                    key={choice.id}
                    type="button"
                    onClick={() => setModeFilter(choice.id)}
                    className={`min-h-[36px] px-3 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                      active
                        ? 'bg-[#EFEAF7] text-[#8C65B5]'
                        : 'text-[#6C736F] hover:text-[#363B38] hover:bg-[#F3ECE1]/80'
                    }`}
                  >
                    {choice.label}
                  </button>
                );
              })}
            </div>

            <label className="inline-flex items-center gap-2 self-end sm:self-auto shrink-0">
              <ArrowDownUp className="w-3.5 h-3.5 text-[#8C65B5]" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as CollectionSort)}
                aria-label={t('collection.sortAria')}
                className="min-h-[38px] rounded-xl bg-[#FFFDF9] border border-[#EAE2D6] px-3 text-xs font-semibold text-[#363B38] focus:outline-none focus:ring-2 focus:ring-[#8C65B5] cursor-pointer"
              >
                <option value="recent">{t('collection.sort.recent')}</option>
                <option value="progress">{t('collection.sort.progress')}</option>
                <option value="title">{t('collection.sort.title')}</option>
                <option value="completed">{t('collection.sort.completed')}</option>
              </select>
            </label>
          </div>

          {/* Offline Manager: Starter Sanctuary, Storage Breakdown, Worlds, Audio & Artwork Packs */}
          {filter === 'offline' && (
            <OfflineManagerPanel
              offlinePackages={offlinePackages}
              onRecordArtworkPackDownloaded={(packageId, sizeBytes) =>
                onRecordPackageDownloaded?.(packageId, sizeBytes)
              }
              onRemoveArtworkPack={onRemovePackage}
              onNotify={onNotify}
            />
          )}

      {/* Completed Miniature Worlds Showcase */}
      {completedWorldIds.length > 0 && (filter === 'all' || filter === 'completed') && (
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display font-bold text-base sm:text-lg text-[#363B38] inline-flex items-center gap-2">
              <Award className="w-4 h-4 text-[#8C65B5]" />
              <span>{t('world.completedCollectionTitle')}</span>
            </h2>
            <span className="text-xs font-semibold text-[#8C65B5] tabular-nums">
              {completedWorldIds.length}
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {completedWorldIds.map((worldId) => {
              const world = getWorldById(worldId);
              return (
                <button
                  key={worldId}
                  type="button"
                  onClick={() => onOpenCompletedWorld?.(worldId)}
                  className="text-start rounded-[22px] bg-[#FFFDF9] border border-[#EAE2D6] p-3 shadow-cozy-sm hover:shadow-cozy hover:border-[#C7BCD9] transition-all flex items-center gap-3.5 group"
                >
                  <div className="w-20 h-16 rounded-2xl overflow-hidden bg-[#F3ECE1] shrink-0">
                    <img
                      src={world.dioramaImage}
                      alt={t(world.nameKey)}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-display font-bold text-sm text-[#363B38] truncate">
                      {t(world.nameKey)}
                    </p>
                    <p className="mt-0.5 text-[11px] font-semibold text-[#8C65B5] truncate">
                      {t(world.completionBadgeKey)}
                    </p>
                    <p className="mt-1 text-[11px] text-[#6C736F] truncate">
                      {t('world.exploreWorld')}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Artwork Gallery Grid */}
      {items.length === 0 ? (
        <div className="rounded-[28px] bg-[#FFFDF9] border border-[#EAE2D6] p-10 text-center shadow-cozy-sm max-w-md mx-auto">
          <div className="w-14 h-14 rounded-2xl bg-[#EFEAF7] text-[#8C65B5] flex items-center justify-center mx-auto">
            {filter === 'offline' ? (
              <HardDriveDownload className="w-6 h-6" />
            ) : (
              <Sparkles className="w-6 h-6" />
            )}
          </div>
          <h2 className="mt-4 font-display font-bold text-lg text-[#363B38]">
            {t('collection.empty.title')}
          </h2>
          <p className="mt-1.5 text-sm text-[#6C736F]">
            {filter === 'living'
              ? t('collection.empty.livingDesc')
              : filter === 'offline'
                ? t('collection.empty.offlineDesc')
                : t('collection.empty.desc')}
          </p>
          {filter !== 'offline' && (
            <button
              type="button"
              onClick={filter === 'living' ? onGoLivingArt : onGoDiscover}
              className="mt-5 min-h-[46px] px-6 rounded-2xl bg-[#8C65B5] hover:bg-[#744E9D] text-white text-sm font-semibold shadow-cozy-sm transition-colors"
            >
              {filter === 'living' ? t('mode.living') : t('collection.empty.cta')}
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 md:gap-5">
          {items.map((art) => {
            const prog = progressByArtwork[art.id];
            const isCompleted = Boolean(prog?.completed);
            const hasProgress = Boolean(prog && prog.percent > 0);
            const isOffline = offlineArtworkIds.has(art.id);
            const inOfflinePack = Object.values(offlinePackages).some((pkg) =>
              pkg.artworkIds.includes(art.id)
            );

            return (
              <article
                key={art.id}
                className="relative bg-[#FFFDF9] rounded-[24px] p-2.5 shadow-cozy-sm hover:shadow-cozy border border-[#EAE2D6]/75 flex flex-col justify-between"
              >
                  <button
                    type="button"
                    onClick={() =>
                      isCompleted
                        ? onReplayCelebration(art)
                        : art.isExclusiveReward && !hasProgress && onSelectCatalogArtwork
                          ? onSelectCatalogArtwork(art, art.mode)
                          : onOpenArtwork(art)
                    }
                    className="text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8C65B5] rounded-[18px]"
                  >
                    <div className="aspect-[4/4.3] rounded-[18px] overflow-hidden bg-[#F3ECE1]">
                      <ArtworkPreview
                        artwork={art}
                        progress={prog}
                        liveProgressOnly={hasProgress}
                        alt={getArtworkTitle(art)}
                      />
                    </div>
                    <div className="pt-2.5 px-1">
                      <h2 className="font-display font-semibold text-[15px] text-[#363B38] truncate">
                        {getArtworkTitle(art)}
                      </h2>
                      <p className="mt-0.5 text-[11px] font-medium text-[#7B827E] tabular-nums truncate">
                        {art.isExclusiveReward ? `${t('daily.rewardBadge')} · ` : ''}
                        {t(`mode.${art.mode}`)} · {t(`difficulty.${art.difficulty}`)}
                        {art.canvasType === 'pixel' && art.gridSize
                          ? ` · ${art.gridSize}×${art.gridSize}`
                          : ''}
                      </p>
                      <p className="mt-0.5 text-xs text-[#6C736F] tabular-nums truncate">
                        {isCompleted
                          ? art.mode === 'living'
                            ? t('collection.livingCompletedLabel')
                            : t('collection.completedLabel')
                          : hasProgress
                            ? t('collection.inProgressLabel', { percent: prog?.percent ?? 0 })
                            : t(`mode.${art.mode}`)}
                        {isOffline ? ` · ${t('collection.offlineReady')}` : ''}
                      </p>
                    </div>
                  </button>

                  {/* Card Footer Actions */}
                  <div className="mt-2.5 px-1 pb-0.5 space-y-1.5">
                    {isCompleted ? (
                      <>
                        <div className="flex items-center gap-1.5 min-w-0">
                          <button
                            type="button"
                            onClick={() => onReplayCelebration(art)}
                            className="flex-1 min-w-0 min-h-[38px] px-2 rounded-xl bg-[#EFEAF7] hover:bg-[#8C65B5] text-[#8C65B5] hover:text-white text-xs font-semibold transition-colors truncate"
                          >
                            {t('collection.replay')}
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleOpenTimelapse(art)}
                            aria-label={t('collection.timelapse')}
                            title={t('collection.timelapse')}
                            className="min-h-[38px] px-2.5 rounded-xl bg-[#FAF6EF] hover:bg-[#EFE8DD] border border-[#EAE2D6] text-[#545B57] text-xs font-semibold inline-flex items-center justify-center gap-1 transition-colors shrink-0 max-w-[55%]"
                          >
                            <Film className="w-3.5 h-3.5 text-[#8C65B5] shrink-0" />
                            <span className="hidden sm:inline truncate">{t('collection.timelapse')}</span>
                          </button>
                        </div>

                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleExportPng(art)}
                            className="min-w-0 min-h-[36px] px-1.5 rounded-xl bg-[#FAF6EF] hover:bg-[#EFE8DD] border border-[#EAE2D6]/90 text-[#545B57] text-[11px] font-semibold inline-flex items-center justify-center gap-1 transition-colors"
                          >
                            <Download className="w-3.5 h-3.5 text-[#8C65B5] shrink-0" />
                            <span className="truncate">{t('collection.exportPng')}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleShare(art)}
                            className="min-w-0 min-h-[36px] px-1.5 rounded-xl bg-[#FAF6EF] hover:bg-[#EFE8DD] border border-[#EAE2D6]/90 text-[#545B57] text-[11px] font-semibold inline-flex items-center justify-center gap-1 transition-colors"
                          >
                            <Share2 className="w-3.5 h-3.5 text-[#8C65B5] shrink-0" />
                            <span className="truncate">{t('collection.share')}</span>
                          </button>
                        </div>
                      </>
                    ) : (
                      <div className="flex items-center gap-1.5 min-w-0">
                        <button
                          type="button"
                          onClick={() =>
                            art.isExclusiveReward && !hasProgress && onSelectCatalogArtwork
                              ? onSelectCatalogArtwork(art, art.mode)
                              : onOpenArtwork(art)
                          }
                          className="flex-1 min-w-0 min-h-[40px] px-2 rounded-xl bg-[#EFEAF7] hover:bg-[#8C65B5] text-[#8C65B5] hover:text-white text-xs font-semibold transition-colors truncate"
                        >
                          {hasProgress ? t('collection.continue') : t('collection.open')}
                        </button>

                      {!inOfflinePack && (
                        <button
                          type="button"
                          onClick={() => handleToggleSingleOffline(art)}
                          aria-label={
                            isOffline ? t('offline.removeSingle') : t('offline.saveSingle')
                          }
                          title={
                            isOffline ? t('offline.removeSingle') : t('offline.saveSingle')
                          }
                          className={`min-h-[40px] min-w-[40px] rounded-xl border flex items-center justify-center shrink-0 transition-colors ${
                            isOffline
                              ? 'bg-[#E5EFE3] border-[#B5C9B2] text-[#4E754B]'
                              : 'bg-[#FAF6EF] border-[#EAE2D6] text-[#6C736F] hover:text-[#8C65B5]'
                          }`}
                        >
                          {isOffline ? (
                            <Check className="w-4 h-4" />
                          ) : (
                            <CloudDownload className="w-4 h-4" />
                          )}
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Top-End Favorite Toggle */}
                <button
                  type="button"
                  onClick={() => onToggleFavorite(art.id)}
                  aria-label={t('collection.toggleFavoriteAria')}
                  className="absolute top-4 end-4 w-9 h-9 rounded-full bg-[#FFFDF9]/92 backdrop-blur-sm flex items-center justify-center text-[#6C736F] shadow-sm active:scale-90 transition-transform"
                >
                  <Heart
                    className={`w-4 h-4 ${
                      prog?.favorite ? 'fill-[#E07A74] text-[#E07A74]' : ''
                    }`}
                  />
                </button>
              </article>
            );
          })}
        </div>
      )}
        </>
      )}

      {/* Timelapse Replay Modal */}
      {timelapseArtwork && (
        <TimelapseReplayModal
          open
          artwork={timelapseArtwork}
          progress={progressByArtwork[timelapseArtwork.id]}
          onClose={() => setTimelapseArtwork(null)}
        />
      )}
    </div>
  );
};
