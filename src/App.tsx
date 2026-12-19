import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AdFreePassCard } from './components/AdFreePassCard';
import { useAdFreePass } from './monetization/useAdFreePass';
import { AchievementCelebrationBanner } from './components/AchievementCelebrationBanner';
import { ColorluneWelcome, markColorluneWelcomeSeen, needsColorluneWelcome } from './components/ColorluneWelcome';
import { DifficultySelectorModal } from './components/DifficultySelectorModal';
import { LegalDocumentModal, LegalDocumentType } from './components/LegalDocumentModal';
import { NavigationShell } from './components/NavigationShell';
import { OfflineStatusBanner } from './components/OfflineStatusBanner';
import { PremiumPreviewModal } from './components/PremiumPreviewModal';
import { RelaxationAudioPanel } from './components/RelaxationAudioPanel';
import { SettingsModal } from './components/SettingsModal';
import { Toast } from './components/Toast';
import { getBaseArtworkId, getDifficultyVariantsForArtwork } from './data/artworks';
import {
  buildWorldObjectArtworkId,
  getWorldById,
  getWorldObjectsByArtworkId,
} from './data/worldsData';
import { ensureArtArtworkLoaded, isLazySvgArtwork } from './engine/artPackageLoader';
import { shouldTriggerDailyReminderNow } from './engine/dailyActivityEngine';
import { livingAmbientAudio } from './engine/livingAmbientAudio';
import { relaxationAudioEngine } from './engine/relaxationAudioEngine';
import { useOnlineStatus, usePwaLifecycle } from './engine/usePwaOffline';
import { worldAmbientAudio } from './engine/worldAmbientAudio';
import { prepareWorldObjectArtwork } from './engine/worldPackageLoader';
import { I18nProvider, useTranslation } from './i18n/I18nContext';
import { registerNativeLifecycleHandlers } from './native/nativeLifecycle';
import { syncNativeDailyReminderNotification } from './native/nativeNotifications';
import { flushCriticalStorageToNative } from './native/nativeStorage';
import { listenForNativeEntitlement, refreshNativeEntitlement } from './monetization/nativeBillingBridge';
import { COLORLUNE_PLUS_ENABLED, isArtworkPremium } from './monetization/subscriptionConfig';
import { CategoriesScreen } from './screens/CategoriesScreen';
import { CelebrationScreen, CelebrationWorldReward } from './screens/CelebrationScreen';
import { CollectionFilter, CollectionScreen } from './screens/CollectionScreen';
import { ColoringStudioScreen } from './screens/ColoringStudioScreen';
import { DiscoverScreen } from './screens/DiscoverScreen';
import { MyWorldScreen } from './screens/MyWorldScreen';
import { useColorluneStore } from './store/useColorluneStore';
import { Artwork, ArtworkDifficulty, ColoringMode, TabId, WorldId } from './types';

const LazyDevArtworkFactoryScreen = import.meta.env.DEV
  ? React.lazy(() =>
      import('./screens/ArtworkFactoryScreen').then((m) => ({
        default: m.ArtworkFactoryScreen,
      }))
    )
  : null;

function isDevFactoryUrlActive(): boolean {
  if (!import.meta.env.DEV || typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  return params.get('dev') === 'factory' || window.location.hash === '#dev=factory';
}

function ColorluneAppShell() {
  const { t } = useTranslation();
  const store = useColorluneStore();

  const [devFactoryOpen, setDevFactoryOpen] = useState<boolean>(() => isDevFactoryUrlActive());
  const [welcomeOpen, setWelcomeOpen] = useState(() => !isDevFactoryUrlActive() && needsColorluneWelcome());
  const closeWelcome = useCallback((openWorld?: boolean) => {
    markColorluneWelcomeSeen();
    setWelcomeOpen(false);
    if (openWorld) setActiveTab('world');
  }, []);
  const [activeTab, setActiveTab] = useState<TabId>('discover');
  const [collectionInitialFilter, setCollectionInitialFilter] = useState<
    CollectionFilter | undefined
  >(undefined);
  const [worldSubViewHint, setWorldSubViewHint] = useState<'hub' | 'stage'>('hub');
  const [categoryModeFilter, setCategoryModeFilter] = useState<ColoringMode | 'all'>('all');
  const [difficultyTarget, setDifficultyTarget] = useState<{
    artwork: Artwork;
    mode: ColoringMode;
  } | null>(null);
  const [activeStudioArtwork, setActiveStudioArtwork] = useState<Artwork | null>(null);
  const [celebratingArtwork, setCelebratingArtwork] = useState<Artwork | null>(null);
  const [premiumOpen, setPremiumOpen] = useState(false);
  const [lockedPaywallArtwork, setLockedPaywallArtwork] = useState<Artwork | null>(null);
  const closePremium = useCallback(() => {
    setPremiumOpen(false);
    setLockedPaywallArtwork(null);
  }, []);
  const [legalDocument, setLegalDocument] = useState<LegalDocumentType | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [relaxationPanelOpen, setRelaxationPanelOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const isOnline = useOnlineStatus();
  const adPass = useAdFreePass(store.isPremium, isOnline);
  const { afterGalleryReturn } = adPass;
  const galleryAdCandidate = useRef(0);
  const galleryTransition = useRef(0);
  const studioTime = useRef({ started: null as number | null, elapsed: 0, painted: false });
  const galleryAdCallback = useRef(afterGalleryReturn);
  galleryAdCallback.current = afterGalleryReturn;
  const studioId = activeStudioArtwork?.id;
  useEffect(() => {
    if (!studioId) return;
    galleryTransition.current += 1;
    studioTime.current = { started: document.visibilityState === 'visible' ? performance.now() : null, elapsed: 0, painted: false };
    const syncVisibility = () => {
      const clock = studioTime.current;
      const time = performance.now();
      if (document.visibilityState !== 'visible') {
        if (clock.started !== null) clock.elapsed += Math.max(0, time - clock.started);
        clock.started = null;
      } else if (clock.started === null) clock.started = time;
    };
    document.addEventListener('visibilitychange', syncVisibility);
    return () => document.removeEventListener('visibilitychange', syncVisibility);
  }, [studioId]);
  const coloringTime = () => {
    const clock = studioTime.current;
    return clock.painted ? clock.elapsed + (clock.started === null ? 0 : Math.max(0, performance.now() - clock.started)) : 0;
  };
  const requestGalleryAd = useCallback((elapsed: number) => {
    // Wait until React has removed the studio/celebration, never show on a stale return.
    window.setTimeout(() => {
      const token = ++galleryTransition.current;
      const stillAtGallery = () => {
        const snap = backStateRef.current;
        return token === galleryTransition.current && snap.activeTab !== 'world' &&
          !snap.activeStudioArtwork && !snap.celebratingArtwork && !snap.welcomeOpen &&
          !snap.settingsOpen && !snap.legalDocument && !snap.relaxationPanelOpen &&
          !snap.difficultyTarget && !snap.premiumOpen;
      };
      if (stillAtGallery()) void galleryAdCallback.current(elapsed, stillAtGallery);
    }, 0);
  }, []);
  const pwa = usePwaLifecycle(Boolean(activeStudioArtwork));

  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  // Sync verified native StoreKit / Google Play entitlement on startup
  useEffect(() => {
    if (!COLORLUNE_PLUS_ENABLED) return;
    let cancelled = false;
    void refreshNativeEntitlement().then((entitlement) => {
      if (!cancelled && entitlement) {
        store.applyVerifiedEntitlement(entitlement);
      }
    });
    const listener = listenForNativeEntitlement((entitlement) => {
      if (!cancelled) store.applyVerifiedEntitlement({ ...entitlement, lastVerifiedAt: Date.now() });
    });
    void listener?.catch(() => undefined);
    return () => {
      cancelled = true;
      void listener?.then((handle) => handle.remove()).catch(() => undefined);
    };
    // Run once on initial mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Stop ambient world sound cleanly whenever user leaves the My World tab or opens Studio
  useEffect(() => {
    if (activeTab !== 'world' || activeStudioArtwork) {
      worldAmbientAudio.stop();
    }
  }, [activeTab, activeStudioArtwork]);

  // Stop Living Art ambient audio cleanly whenever neither Studio nor Celebration is open
  useEffect(() => {
    if (!activeStudioArtwork && !celebratingArtwork) {
      livingAmbientAudio.stop();
    }
  }, [activeStudioArtwork, celebratingArtwork]);

  const notify = useCallback((message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      toastTimerRef.current = null;
      setToastMessage(null);
    }, 2600);
  }, []);

  // Sync relaxation timer completion cleanly with persisted preferences & gentle toast
  useEffect(() => {
    return relaxationAudioEngine.onTimerFinished(() => {
      store.updateRelaxationAudio({ ambientEnabled: false, timerMinutes: 0 });
      notify(t('relax.timerFinishedToast'));
    });
  }, [notify, store, t]);

  // Native Capacitor lifecycle: audio interruption pause, progress flush on background,
  // foreground entitlement sync, and deterministic Android hardware back button handling
  const backStateRef = useRef({
    welcomeOpen,
    legalDocument,
    relaxationPanelOpen,
    settingsOpen,
    premiumOpen,
    difficultyTarget,
    celebratingArtwork,
    activeStudioArtwork,
    activeTab,
    worldSubViewHint,
  });
  backStateRef.current = {
    welcomeOpen,
    legalDocument,
    relaxationPanelOpen,
    settingsOpen,
    premiumOpen,
    difficultyTarget,
    celebratingArtwork,
    activeStudioArtwork,
    activeTab,
    worldSubViewHint,
  };

  useEffect(() => {
    return registerNativeLifecycleHandlers({
      onBackgroundOrAudioInterrupt: () => {
        relaxationAudioEngine.handleExternalAudioInterruption();
        livingAmbientAudio.stop();
        worldAmbientAudio.stop();
        void flushCriticalStorageToNative();
      },
      onForegroundResume: () => {
        relaxationAudioEngine.handleExternalAudioResume();
        if (!COLORLUNE_PLUS_ENABLED) return;
        void refreshNativeEntitlement().then((entitlement) => {
          if (entitlement) {
            store.applyVerifiedEntitlement(entitlement);
          }
        });
      },
      onAndroidBackButton: () => {
        const snap = backStateRef.current;
        if (snap.welcomeOpen) { closeWelcome(); return true; }
        if (snap.legalDocument) {
          setLegalDocument(null);
          return true;
        }
        if (snap.relaxationPanelOpen) {
          setRelaxationPanelOpen(false);
          return true;
        }
        if (snap.settingsOpen) {
          setSettingsOpen(false);
          return true;
        }
        if (snap.premiumOpen) {
          setPremiumOpen(false);
          setLockedPaywallArtwork(null);
          return true;
        }
        if (snap.difficultyTarget) {
          setDifficultyTarget(null);
          return true;
        }
        if (snap.celebratingArtwork) {
          const elapsed = galleryAdCandidate.current;
          galleryAdCandidate.current = 0;
          setCelebratingArtwork(null);
          requestGalleryAd(elapsed);
          return true;
        }
        if (snap.activeStudioArtwork) {
          const elapsed = snap.activeStudioArtwork.isWorldObject ? 0 : coloringTime();
          setActiveStudioArtwork(null);
          requestGalleryAd(elapsed);
          return true;
        }
        if (snap.activeTab === 'world' && snap.worldSubViewHint === 'stage') {
          setWorldSubViewHint('hub');
          return true;
        }
        if (snap.activeTab !== 'discover') {
          setActiveTab('discover');
          return true;
        }
        return false;
      },
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Optional opt-in Daily Coloring Reminder: uses native @capacitor/local-notifications
  // on iOS/Android and calm web watcher fallback in browsers
  useEffect(() => {
    const reminder = store.activityState.dailyReminder;
    const title = t('daily.reminder.notifTitle');
    const body = t('daily.reminder.notifBody');

    let timer: number | null = null;
    let cancelled = false;

    void syncNativeDailyReminderNotification(reminder, title, body).then((res) => {
      if (cancelled || res.nativeHandled || !reminder.enabled) return;

      const checkReminder = () => {
        const now = new Date();
        if (
          shouldTriggerDailyReminderNow(
            reminder,
            now,
            store.streakSummary.activeToday
          )
        ) {
          store.updateDailyReminder({ lastNotifiedDate: store.todayDateKey });
          if (
            typeof window !== 'undefined' &&
            'Notification' in window &&
            Notification.permission === 'granted'
          ) {
            try {
              new Notification(title, { body });
              return;
            } catch {
              // Fall back to calm in-app toast
            }
          }
          notify(body);
        }
      };

      timer = window.setInterval(checkReminder, 60_000);
    });

    return () => {
      cancelled = true;
      if (timer !== null) {
        window.clearInterval(timer);
      }
    };
  }, [
    notify,
    store,
    store.activityState.dailyReminder,
    store.streakSummary.activeToday,
    store.todayDateKey,
    t,
  ]);

  const loadingArtRef = useRef(false);

  const openPaywallSafely = useCallback(
    (lockedArtwork: Artwork | null = null) => {
      // Never interrupt an active coloring session with a subscription paywall
      if (!COLORLUNE_PLUS_ENABLED || activeStudioArtwork) return;
      setLockedPaywallArtwork(lockedArtwork);
      setPremiumOpen(true);
    },
    [activeStudioArtwork]
  );

  const isArtworkLockedForUser = useCallback(
    (artwork: Artwork): boolean => {
      if (!isArtworkPremium(artwork)) return false;
      return !store.hasBonusArtworkAccess(getBaseArtworkId(artwork));
    },
    [store]
  );

  /**
   * Immediately enters gameplay with an exact (mode, difficulty) artwork variant,
   * lazily loading its SVG package first when required.
   */
  const handleResumeExactArtwork = useCallback(
    async (artwork: Artwork, bypassLockCheck = false) => {
      if (!bypassLockCheck && isArtworkLockedForUser(artwork)) {
        openPaywallSafely(artwork);
        return;
      }
      if (isLazySvgArtwork(artwork)) {
        if (loadingArtRef.current) return;
        loadingArtRef.current = true;
        try {
          const ok = await ensureArtArtworkLoaded(artwork);
          if (!ok) {
            notify(t('art.loadPackError'));
            return;
          }
        } finally {
          loadingArtRef.current = false;
        }
      }
      setDifficultyTarget(null);
      setCelebratingArtwork(null);
      setActiveStudioArtwork(artwork);
    },
    [isArtworkLockedForUser, notify, openPaywallSafely, t]
  );

  const handleOpenCelebration = useCallback(
    async (artwork: Artwork) => {
      if (isLazySvgArtwork(artwork)) {
        const ok = await ensureArtArtworkLoaded(artwork);
        if (!ok) {
          notify(t('art.loadPackError'));
          return;
        }
      }
      galleryAdCandidate.current = 0;
      setCelebratingArtwork(artwork);
    },
    [notify, t]
  );

  /**
   * Selects a catalog artwork while preserving the active coloring mode.
   */
  const handleSelectCatalogArtwork = useCallback(
    (artwork: Artwork, modeOverride?: ColoringMode) => {
      if (isArtworkLockedForUser(artwork)) {
        openPaywallSafely(artwork);
        return;
      }
      const preservedMode = modeOverride ?? artwork.mode;
      const variants = getDifficultyVariantsForArtwork(artwork, preservedMode);
      setCelebratingArtwork(null);
      if (variants.length > 1) {
        setDifficultyTarget({ artwork: variants[0], mode: preservedMode });
      } else {
        setDifficultyTarget(null);
        void handleResumeExactArtwork(variants[0] ?? artwork);
      }
    },
    [handleResumeExactArtwork, isArtworkLockedForUser, openPaywallSafely]
  );

  /**
   * Lazily loads a My World miniature object's SVG paint-by-number package and
   * opens it inside the shared ColoringStudioScreen without polluting Discover/Mode catalogs.
   */
  const handleStartWorldObjectColoring = useCallback(
    async (
      worldId: WorldId,
      objectId: string,
      difficulty: ArtworkDifficulty,
      replay = false
    ) => {
      const artworkId = buildWorldObjectArtworkId(worldId, objectId, difficulty);
      if (replay) {
        store.resetWorldObjectForReplay(artworkId);
      }
      const artwork = await prepareWorldObjectArtwork(worldId, objectId, difficulty);
      if (!artwork) {
        notify(t('world.loadObjectError'));
        return;
      }
      store.setWorldObjectDifficulty(objectId, difficulty);
      setDifficultyTarget(null);
      setCelebratingArtwork(null);
      setActiveStudioArtwork(artwork);
    },
    [notify, store, t]
  );

  const handleStudioComplete = useCallback(
    (artwork: Artwork, unlockedWorldItem: boolean) => {
      galleryAdCandidate.current = artwork.isWorldObject ? 0 : coloringTime();
      setActiveStudioArtwork(null);
      setCelebratingArtwork(artwork);
      if (unlockedWorldItem) {
        notify(t('celebration.worldUnlockToast'));
      }
    },
    [notify, t]
  );

  const handleJumpToMode = useCallback((mode: ColoringMode) => {
    setCategoryModeFilter(mode);
    setActiveTab('categories');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleSelectTab = useCallback((tab: TabId) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleOpenWorldFromCelebration = useCallback(
    (worldId: WorldId) => {
      galleryAdCandidate.current = 0;
      setCelebratingArtwork(null);
      store.setActiveWorldId(worldId);
      setWorldSubViewHint('stage');
      setActiveTab('world');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [store]
  );

  const handleCloseCelebration = useCallback(() => {
    const elapsed = celebratingArtwork ? galleryAdCandidate.current : 0;
    galleryAdCandidate.current = 0;
    setCelebratingArtwork(null);
    requestGalleryAd(elapsed);
  }, [requestGalleryAd, celebratingArtwork]);

  const celebrationWorldReward: CelebrationWorldReward | null = useMemo(() => {
    if (!celebratingArtwork) return null;
    const matches = getWorldObjectsByArtworkId(celebratingArtwork.id);
    if (matches.length === 0) return null;
    const preferred =
      matches.find((m) => m.worldId === store.worldState.activeWorldId) ?? matches[0];
    const world = getWorldById(preferred.worldId);
    return {
      worldId: preferred.worldId,
      worldNameKey: world.nameKey,
      objectNameKey: preferred.nameKey,
      assetKey: preferred.assetKey,
    };
  }, [celebratingArtwork, store.worldState.activeWorldId]);

  const activeStudioProgress = activeStudioArtwork
    ? activeStudioArtwork.isWorldObject
      ? store.worldState.worldObjectProgress[activeStudioArtwork.id]
      : store.progressByArtwork[activeStudioArtwork.id]
    : undefined;

  const celebratingProgress = celebratingArtwork
    ? celebratingArtwork.isWorldObject
      ? store.worldState.worldObjectProgress[celebratingArtwork.id]
      : store.progressByArtwork[celebratingArtwork.id]
    : undefined;

  return (
    <>
      <NavigationShell
        activeTab={activeTab}
        isPremium={store.isPremium}
        onSelectTab={handleSelectTab}
        onOpenPremium={COLORLUNE_PLUS_ENABLED ? () => openPaywallSafely(null) : undefined}
        onOpenSettings={() => setSettingsOpen(true)}
      >
        <OfflineStatusBanner
          isOnline={isOnline}
          showUpdatePrompt={pwa.showUpdatePrompt}
          isUpdating={pwa.isUpdating}
          onApplyUpdate={() => void pwa.applySafeUpdate()}
          onDismissUpdate={pwa.dismissUpdate}
          inActiveSession={Boolean(activeStudioArtwork)}
        />

        {activeTab === 'discover' && !store.isPremium && adPass.providerAvailable && !welcomeOpen &&
          !activeStudioArtwork && !celebratingArtwork && !difficultyTarget && !settingsOpen &&
          !premiumOpen && !legalDocument && !relaxationPanelOpen && (
            <AdFreePassCard {...adPass} online={isOnline} onWatch={() => void adPass.watch()} />
          )}

        {activeTab === 'discover' && (
          <DiscoverScreen
            progressByArtwork={store.progressByArtwork}
            catalogVersion={store.customPackages.length}
            todayDateKey={store.todayDateKey}
            dailyChallenges={store.dailyChallenges}
            streakSummary={store.streakSummary}
            weeklySummary={store.weeklySummary}
            dailyMilestones={store.dailyMilestones}
            dailyReminder={store.activityState.dailyReminder}
            unlockedRewardArtworkIds={store.activityState.unlockedRewardArtworkIds}
            onClaimDailyChallenge={store.claimDailyChallengeReward}
            onClaimDailyMilestone={store.claimDailyMilestoneReward}
            onUpdateDailyReminder={store.updateDailyReminder}
            onSelectArtwork={handleSelectCatalogArtwork}
            onResumeArtwork={handleResumeExactArtwork}
            onToggleFavorite={store.toggleFavorite}
            onJumpToMode={handleJumpToMode}
            onJumpToCategories={() => handleSelectTab('categories')}
            onJumpToWorld={() => handleSelectTab('world')}
            onNotify={notify}
          />
        )}

        {activeTab === 'categories' && (
          <CategoriesScreen
            initialModeFilter={categoryModeFilter}
            onModeFilterChange={setCategoryModeFilter}
            progressByArtwork={store.progressByArtwork}
            catalogVersion={store.customPackages.length}
            onSelectArtwork={handleSelectCatalogArtwork}
            onToggleFavorite={store.toggleFavorite}
          />
        )}

        {activeTab === 'world' && (
          <MyWorldScreen
            worldState={store.worldState}
            worldCompletionByWorld={store.worldCompletionByWorld}
            isPremium={store.isPremium}
            onOpenPremium={COLORLUNE_PLUS_ENABLED ? () => openPaywallSafely(null) : undefined}
            subView={worldSubViewHint}
            onSubViewChange={setWorldSubViewHint}
            onSelectWorld={store.setActiveWorldId}
            onSetTimeOfDay={store.setWorldTimeOfDay}
            onSetAmbientSound={store.setWorldAmbientSound}
            onSetAmbientVolume={store.setWorldAmbientVolume}
            onSetAnimationsEnabled={store.setWorldAnimationsEnabled}
            onSetObjectDifficulty={store.setWorldObjectDifficulty}
            onMarkWorldCelebrationSeen={store.markWorldCelebrationSeen}
            onToggleObjectVisibility={store.toggleWorldObjectVisibility}
            onMarkUnlockSeen={store.markWorldObjectUnlockSeen}
            onStartWorldObjectColoring={handleStartWorldObjectColoring}
            onNotify={notify}
          />
        )}

        {activeTab === 'collection' && (
          <CollectionScreen
            progressByArtwork={store.progressByArtwork}
            catalogVersion={store.customPackages.length}
            offlinePackages={store.offlinePackages}
            offlineArtworkIds={store.offlineArtworkIds}
            totalOfflineBytes={store.totalOfflineBytes}
            personalStats={store.personalStats}
            achievements={store.achievements}
            unlockedRewardArtworkIds={store.activityState.unlockedRewardArtworkIds}
            initialFilter={collectionInitialFilter}
            onInitialFilterHandled={() => setCollectionInitialFilter(undefined)}
            onOpenArtwork={(art) => void handleResumeExactArtwork(art)}
            onSelectCatalogArtwork={handleSelectCatalogArtwork}
            onReplayCelebration={(art) => void handleOpenCelebration(art)}
            onToggleFavorite={store.toggleFavorite}
            onDownloadPackage={store.downloadOfflinePackage}
            onRecordPackageDownloaded={store.recordOfflinePackageDownloaded}
            onRemovePackage={store.removeOfflinePackage}
            onToggleOfflineArtwork={store.toggleOfflineArtwork}
            onGoDiscover={() => handleSelectTab('discover')}
            onGoLivingArt={() => handleJumpToMode('living')}
            onNotify={notify}
            completedWorldIds={store.worldState.completedWorldIds}
            onOpenCompletedWorld={handleOpenWorldFromCelebration}
          />
        )}
      </NavigationShell>

      {import.meta.env.DEV && devFactoryOpen && LazyDevArtworkFactoryScreen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-[#FAF6EF] text-[#363B38]">
          <div className="sticky top-0 z-10 bg-[#FAF6EF]/95 backdrop-blur-md border-b border-[#EAE2D6] px-4 md:px-6 h-14 flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#6C736F]">
              Developer Tool · Artwork Factory
            </span>
            <button
              type="button"
              onClick={() => {
                setDevFactoryOpen(false);
                if (typeof window !== 'undefined') {
                  const url = new URL(window.location.href);
                  url.searchParams.delete('dev');
                  if (url.hash === '#dev=factory') url.hash = '';
                  window.history.replaceState({}, '', url.toString());
                }
              }}
              className="min-h-[36px] px-3.5 rounded-xl bg-[#EFEAF7] text-[#5F3F86] text-xs font-semibold hover:bg-[#E4DAF3] transition-colors"
            >
              Exit Dev Tool
            </button>
          </div>
          <div className="max-w-6xl mx-auto px-4 md:px-6 pb-12">
            <React.Suspense
              fallback={
                <div className="py-16 text-center text-sm text-[#6C736F]">
                  Loading Artwork Factory…
                </div>
              }
            >
              <LazyDevArtworkFactoryScreen
                customPackages={store.customPackages}
                onPublishArtwork={store.publishCustomArtwork}
                onDeleteCustomArtwork={store.deleteCustomArtwork}
                onOpenArtwork={handleResumeExactArtwork}
                onNotify={notify}
              />
            </React.Suspense>
          </div>
        </div>
      )}

      <DifficultySelectorModal
        artwork={difficultyTarget?.artwork ?? null}
        mode={difficultyTarget?.mode ?? 'classic'}
        progressByArtwork={store.progressByArtwork}
        onSelectVariant={handleResumeExactArtwork}
        onClose={() => setDifficultyTarget(null)}
      />

      {activeStudioArtwork && (
        <ColoringStudioScreen
          artwork={activeStudioArtwork}
          progress={activeStudioProgress}
          hintsRemaining={store.hintsRemaining}
          wandsRemaining={store.wandsRemaining}
          isPremium={store.isPremium}
          artisticTexture={store.monetizationState.artisticTexture}
          onSetArtisticTexture={store.setArtisticTexture}
          studioSettings={store.studioSettings}
          relaxationAudio={store.relaxationAudio}
          onUpdateStudioSettings={store.updateStudioSettings}
          onUpdateRelaxationAudio={store.updateRelaxationAudio}
          onToggleRelaxationSound={store.toggleRelaxationSound}
          onSetRelaxationSoundVolume={store.setRelaxationSoundVolume}
          onUpdateResumeState={store.updateResumeState}
          onUpdateFill={(...args) => {
            studioTime.current.painted = true;
            return store.updateArtworkFill(...args);
          }}
          onUpdatePixelProgress={(...args) => {
            studioTime.current.painted = true;
            return store.updatePixelProgress(...args);
          }}
          onConsumeHint={store.consumeHint}
          onRecordActiveSeconds={store.recordActiveColoringSeconds}
          onBack={() => {
            const elapsed = activeStudioArtwork.isWorldObject ? 0 : coloringTime();
            setActiveStudioArtwork(null);
            requestGalleryAd(elapsed);
          }}
          onComplete={handleStudioComplete}
          onNotify={notify}
        />
      )}

      {celebratingArtwork && (
        <CelebrationScreen
          artwork={celebratingArtwork}
          progress={celebratingProgress}
          worldReward={celebrationWorldReward}
          onViewWorld={handleOpenWorldFromCelebration}
          onClose={handleCloseCelebration}
          onSaveToCollection={store.saveToCollection}
          onNotify={notify}
        />
      )}

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        studioSettings={store.studioSettings}
        onUpdateStudioSettings={store.updateStudioSettings}
        relaxationAudio={store.relaxationAudio}
        onOpenRelaxationAudio={() => setRelaxationPanelOpen(true)}
        dailyReminder={store.activityState.dailyReminder}
        onUpdateDailyReminder={store.updateDailyReminder}
        isPremium={store.isPremium}
        onEntitlementVerified={store.applyVerifiedEntitlement}
        onOpenPremium={COLORLUNE_PLUS_ENABLED ? () => openPaywallSafely(null) : undefined}
        onOpenOfflineManager={() => {
          setCollectionInitialFilter('offline');
          setActiveTab('collection');
        }}
        onOpenLegal={(doc) => setLegalDocument(doc)}
        onNotify={notify}
      />

      <RelaxationAudioPanel
        open={relaxationPanelOpen}
        onClose={() => setRelaxationPanelOpen(false)}
        preferences={store.relaxationAudio}
        isPremium={store.isPremium}
        inActiveColoringSession={Boolean(activeStudioArtwork)}
        onOpenPremium={COLORLUNE_PLUS_ENABLED ? () => openPaywallSafely(null) : undefined}
        onUpdatePreferences={store.updateRelaxationAudio}
        onToggleSound={store.toggleRelaxationSound}
        onSetSoundVolume={store.setRelaxationSoundVolume}
        onNotify={notify}
      />

      <PremiumPreviewModal
        open={COLORLUNE_PLUS_ENABLED && premiumOpen && !activeStudioArtwork}
        onClose={closePremium}
        isPremium={store.isPremium}
        entitlement={store.monetizationState.entitlement}
        lockedArtwork={lockedPaywallArtwork}
        onEntitlementVerified={store.applyVerifiedEntitlement}
        onOpenLegal={(doc) => setLegalDocument(doc)}
        onNotify={notify}
      />

      <LegalDocumentModal
        documentType={legalDocument}
        onClose={() => setLegalDocument(null)}
      />

      <AchievementCelebrationBanner
        achievement={store.pendingAchievement}
        onDismiss={store.dismissAchievementCelebration}
        onViewAll={() => {
          setActiveStudioArtwork(null);
          setCelebratingArtwork(null);
          setCollectionInitialFilter('achievements');
          setActiveTab('collection');
        }}
      />

      <Toast message={toastMessage} />
      {welcomeOpen && <ColorluneWelcome onClose={closeWelcome} />}
    </>
  );
}

export default function App() {
  return (
    <I18nProvider>
      <ColorluneAppShell />
    </I18nProvider>
  );
}
