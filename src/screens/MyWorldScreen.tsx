import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Award,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Crown,
  Download,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Maximize2,
  Moon,
  Paintbrush,
  Pause,
  Play,
  RotateCcw,
  Share2,
  Sparkles,
  Sun,
  Volume2,
  VolumeX,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { WorldCompletionModal } from '../components/WorldCompletionModal';
import { WorldFullscreenModal } from '../components/WorldFullscreenModal';
import {
  buildWorldObjectArtworkId,
  getWorldById,
  isWorldUnlocked,
  WorldCompletionMap,
  WORLDS,
} from '../data/worldsData';
import { exportWorldAsPng, shareWorldSnapshot } from '../engine/exportWorldPng';
import { IsometricWorldCanvas } from '../engine/IsometricWorldCanvas';
import { useCanvasViewport } from '../engine/useCanvasViewport';
import { worldAmbientAudio } from '../engine/worldAmbientAudio';
import { WorldObjectThumbnail } from '../engine/worldAssets';
import { useTranslation } from '../i18n/I18nContext';
import {
  ArtworkDifficulty,
  PersistedWorldState,
  WorldConfig,
  WorldId,
  WorldObjectConfig,
  WorldTimeOfDay,
} from '../types';

interface MyWorldScreenProps {
  worldState: PersistedWorldState;
  worldCompletionByWorld: WorldCompletionMap;
  isPremium?: boolean;
  onOpenPremium?: () => void;
  subView?: 'hub' | 'stage';
  onSubViewChange?: (next: 'hub' | 'stage') => void;
  onSelectWorld: (worldId: WorldId) => void;
  onSetTimeOfDay: (timeOfDay: WorldTimeOfDay) => void;
  onSetAmbientSound: (enabled: boolean) => void;
  onSetAmbientVolume: (volume: number) => void;
  onSetAnimationsEnabled: (enabled: boolean) => void;
  onSetObjectDifficulty: (objectId: string, difficulty: ArtworkDifficulty) => void;
  onMarkWorldCelebrationSeen: (worldId: WorldId) => void;
  onToggleObjectVisibility: (objectId: string) => void;
  onMarkUnlockSeen: (objectId: string) => void;
  onStartWorldObjectColoring: (
    worldId: WorldId,
    objectId: string,
    difficulty: ArtworkDifficulty,
    replay?: boolean
  ) => Promise<void>;
  onNotify: (msg: string) => void;
}

const DIFFICULTIES: { id: ArtworkDifficulty; labelKey: string }[] = [
  { id: 'calm', labelKey: 'difficulty.calm' },
  { id: 'medium', labelKey: 'difficulty.medium' },
  { id: 'detailed', labelKey: 'difficulty.detailed' },
];

export const MyWorldScreen: React.FC<MyWorldScreenProps> = ({
  worldState,
  worldCompletionByWorld,
  isPremium = false,
  onOpenPremium,
  subView: controlledSubView,
  onSubViewChange,
  onSelectWorld,
  onSetTimeOfDay,
  onSetAmbientSound,
  onSetAmbientVolume,
  onSetAnimationsEnabled,
  onSetObjectDifficulty,
  onMarkWorldCelebrationSeen,
  onToggleObjectVisibility,
  onMarkUnlockSeen,
  onStartWorldObjectColoring,
  onNotify,
}) => {
  const { t } = useTranslation();

  const [internalSubView, setInternalSubView] = useState<'hub' | 'stage'>(
    controlledSubView ?? 'hub'
  );
  const subView = controlledSubView ?? internalSubView;
  const setSubView = useCallback(
    (next: 'hub' | 'stage') => {
      setInternalSubView(next);
      onSubViewChange?.(next);
    },
    [onSubViewChange]
  );
  const [selectedObjectId, setSelectedObjectId] = useState<string>('');
  const [animatingUnlockId, setAnimatingUnlockId] = useState<string | null>(null);
  const [unlockReplayNonce, setUnlockReplayNonce] = useState(0);
  const [fullscreenOpen, setFullscreenOpen] = useState(false);
  const [completionModalOpen, setCompletionModalOpen] = useState(false);
  const [volumeOpen, setVolumeOpen] = useState(false);
  const [objectListExpanded, setObjectListExpanded] = useState(true);
  const [loadingObjectId, setLoadingObjectId] = useState<string | null>(null);
  // Ambient sound NEVER autoplays on initial visit — requires explicit user click per session
  const [audioSessionActivated, setAudioSessionActivated] = useState(false);

  const stageSvgRef = useRef<SVGSVGElement | null>(null);
  const viewportContainerRef = useRef<HTMLDivElement | null>(null);
  const animTimerRef = useRef<number | null>(null);
  const viewport = useCanvasViewport(viewportContainerRef, {
    minScale: 1,
    maxScale: 4,
    strictBounds: true,
    active: subView === 'stage',
  });

  const activeWorld = useMemo(
    () => getWorldById(worldState.activeWorldId),
    [worldState.activeWorldId]
  );

  const unlockedSet = useMemo(
    () => new Set(worldState.unlockedObjectIds),
    [worldState.unlockedObjectIds]
  );
  const hiddenSet = useMemo(
    () => new Set(worldState.hiddenObjectIds),
    [worldState.hiddenObjectIds]
  );
  const unseenSet = useMemo(
    () => new Set(worldState.unseenUnlockedObjectIds),
    [worldState.unseenUnlockedObjectIds]
  );

  // Keep internal state synced when parent changes controlled subView (e.g. Android Back or "Add to My World")
  useEffect(() => {
    if (controlledSubView) {
      setInternalSubView(controlledSubView);
    }
  }, [controlledSubView]);

  // Manage ambient audio cleanly: never autoplay without user gesture, switch themes smoothly, stop on unmount
  useEffect(() => {
    if (subView === 'stage' && worldState.ambientSoundEnabled && audioSessionActivated) {
      worldAmbientAudio.start(activeWorld.ambientSoundTheme, worldState.ambientSoundVolume);
    } else {
      worldAmbientAudio.stop();
    }
  }, [
    activeWorld.ambientSoundTheme,
    audioSessionActivated,
    subView,
    worldState.ambientSoundEnabled,
    worldState.ambientSoundVolume,
  ]);

  useEffect(() => {
    worldAmbientAudio.setVolume(worldState.ambientSoundVolume);
  }, [worldState.ambientSoundVolume]);

  useEffect(() => {
    return () => {
      worldAmbientAudio.stop();
      if (animTimerRef.current) window.clearTimeout(animTimerRef.current);
    };
  }, []);

  // Trigger smooth grayscale -> full-color bloom when returning from coloring a newly completed object
  useEffect(() => {
    const firstUnseen = activeWorld.objects.find((o) => unseenSet.has(o.id));
    if (firstUnseen) {
      setSubView('stage');
      setSelectedObjectId(firstUnseen.id);
      setAnimatingUnlockId(firstUnseen.id);
      setUnlockReplayNonce((n) => n + 1);
      onMarkUnlockSeen(firstUnseen.id);
      if (animTimerRef.current) window.clearTimeout(animTimerRef.current);
      animTimerRef.current = window.setTimeout(() => {
        setAnimatingUnlockId(null);
      }, 1550);
      return;
    }

    const existsInWorld = activeWorld.objects.some((o) => o.id === selectedObjectId);
    if (!existsInWorld) {
      const nextUncolored = activeWorld.objects.find((o) => !unlockedSet.has(o.id));
      setSelectedObjectId(nextUncolored?.id ?? activeWorld.objects[0]?.id ?? '');
    }
  }, [activeWorld, onMarkUnlockSeen, selectedObjectId, setSubView, unlockedSet, unseenSet]);

  // Trigger World Completion Celebration modal once a world hits 100% (15/15)
  const activeStats = worldCompletionByWorld[activeWorld.id] ?? {
    unlocked: 0,
    total: activeWorld.objects.length,
    percent: 0,
    completed: false,
  };

  useEffect(() => {
    if (
      subView === 'stage' &&
      activeStats.completed &&
      !worldState.celebratedWorldIds.includes(activeWorld.id)
    ) {
      const timer = window.setTimeout(() => {
        setCompletionModalOpen(true);
        onMarkWorldCelebrationSeen(activeWorld.id);
      }, 1200);
      return () => window.clearTimeout(timer);
    }
  }, [
    activeStats.completed,
    activeWorld.id,
    onMarkWorldCelebrationSeen,
    subView,
    worldState.celebratedWorldIds,
  ]);

  // Highest in-progress percentage (across Easy/Medium/Detailed) for each uncolored object
  const inProgressByObjectId = useMemo(() => {
    const result: Record<string, number> = {};
    for (const obj of activeWorld.objects) {
      let best = 0;
      for (const d of DIFFICULTIES) {
        const key = buildWorldObjectArtworkId(activeWorld.id, obj.id, d.id);
        const pct = worldState.worldObjectProgress[key]?.percent ?? 0;
        if (pct > best && pct < 100) best = pct;
      }
      if (best > 0) result[obj.id] = best;
    }
    return result;
  }, [activeWorld.id, activeWorld.objects, worldState.worldObjectProgress]);

  const selectedObject =
    activeWorld.objects.find((o) => o.id === selectedObjectId) ?? activeWorld.objects[0];
  const selectedIsUnlocked = selectedObject ? unlockedSet.has(selectedObject.id) : false;
  const selectedIsHidden = selectedObject ? hiddenSet.has(selectedObject.id) : false;

  const selectedDifficulty: ArtworkDifficulty = selectedObject
    ? worldState.lastDifficultyByObject[selectedObject.id] ?? 'calm'
    : 'calm';

  const selectedDiffKey = selectedObject
    ? buildWorldObjectArtworkId(activeWorld.id, selectedObject.id, selectedDifficulty)
    : '';
  const selectedDiffProgress = selectedDiffKey
    ? worldState.worldObjectProgress[selectedDiffKey]
    : undefined;
  const selectedDiffMeta = selectedObject?.difficultyMeta?.[selectedDifficulty];

  const overallStats = useMemo(() => {
    let unlocked = 0;
    let total = 0;
    let completedWorlds = 0;
    for (const w of WORLDS) {
      const s = worldCompletionByWorld[w.id];
      if (s) {
        unlocked += s.unlocked;
        total += s.total;
        if (s.completed) completedWorlds++;
      }
    }
    return { unlocked, total, completedWorlds };
  }, [worldCompletionByWorld]);

  const getUnlockRequirementLabel = (world: WorldConfig): string => {
    const rule = world.unlockRule;
    if (rule.type === 'free') return t('world.statusAvailable');
    if (rule.type === 'world-percent') {
      const refWorld = getWorldById(rule.worldId);
      return t('world.unlockRulePercent', {
        percent: rule.minPercent,
        world: t(refWorld.nameKey),
      });
    }
    return t('world.unlockRuleCompleted', { count: rule.count });
  };

  const handleEnterWorld = (world: WorldConfig) => {
    const unlocked = isWorldUnlocked(world, worldCompletionByWorld, isPremium);
    if (!unlocked) {
      onNotify(getUnlockRequirementLabel(world));
      return;
    }
    onSelectWorld(world.id);
    viewport.resetView();
    setSubView('stage');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleToggleSound = () => {
    if (worldState.ambientSoundEnabled && audioSessionActivated) {
      onSetAmbientSound(false);
      worldAmbientAudio.stop();
      setVolumeOpen(false);
    } else {
      setAudioSessionActivated(true);
      onSetAmbientSound(true);
      worldAmbientAudio.start(activeWorld.ambientSoundTheme, worldState.ambientSoundVolume);
    }
  };

  const handleToggleTimeOfDay = () => {
    onSetTimeOfDay(worldState.timeOfDay === 'day' ? 'night' : 'day');
  };

  const handleStartColoring = async (replay = false) => {
    if (!selectedObject) return;
    if (activeWorld.assetStatus !== 'ready') {
      onNotify(t('world.packInProductionToast'));
      return;
    }
    setLoadingObjectId(selectedObject.id);
    try {
      await onStartWorldObjectColoring(
        activeWorld.id,
        selectedObject.id,
        selectedDifficulty,
        replay
      );
    } finally {
      setLoadingObjectId(null);
    }
  };

  const handleReplayUnlock = (objectId: string) => {
    setAnimatingUnlockId(objectId);
    setUnlockReplayNonce((n) => n + 1);
    if (animTimerRef.current) window.clearTimeout(animTimerRef.current);
    animTimerRef.current = window.setTimeout(() => {
      setAnimatingUnlockId(null);
    }, 1450);
  };

  const handleSavePng = async () => {
    const ok = await exportWorldAsPng(
      activeWorld,
      unlockedSet,
      hiddenSet,
      t(activeWorld.nameKey),
      activeStats.percent,
      `colorlune-${activeWorld.id}-${worldState.timeOfDay}`,
      worldState.timeOfDay
    );
    if (ok) onNotify(t('world.savedToast'));
  };

  const handleShareWorld = async () => {
    const worldTitle = t(activeWorld.nameKey);
    const outcome = await shareWorldSnapshot(
      activeWorld,
      unlockedSet,
      hiddenSet,
      worldTitle,
      activeStats.percent,
      t('world.shareText', { world: worldTitle, percent: activeStats.percent }),
      worldState.timeOfDay
    );
    if (outcome === 'copied') onNotify(t('world.sharedToast'));
  };

  // =========================================================================
  // VIEW 1: WORLD SELECTION HUB (6 Scalable Worlds + Active World Hero)
  // =========================================================================
  if (subView === 'hub') {
    const activeWorldUnlocked = isWorldUnlocked(activeWorld, worldCompletionByWorld, isPremium);

    return (
      <div className="pt-2 md:pt-8 space-y-6">
        {/* Header & Relaxing Intro */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 text-center sm:text-start">
          <div>
            <h1 className="font-display font-bold text-2xl sm:text-3xl text-[#363B38]">
              {t('world.title')}
            </h1>
            <p className="mt-1 text-sm text-[#6C736F]">{t('world.subtitle')}</p>
          </div>
          <p className="text-xs font-medium text-[#6C736F] tabular-nums">
            {t('world.overallSummary', {
              unlocked: overallStats.unlocked,
              total: overallStats.total,
              worlds: WORLDS.length,
            })}
          </p>
        </div>

        {/* Active World Featured Hero Card */}
        <section className="rounded-[28px] bg-[#FFFDF9] border border-[#EAE2D6] shadow-cozy overflow-hidden">
          <div className="grid grid-cols-1 md:grid-cols-12 items-center">
            <div className="md:col-span-5 relative aspect-square overflow-hidden bg-[#F6F0E4]">
              <IsometricWorldCanvas
                world={activeWorld}
                unlockedIds={unlockedSet}
                hiddenIds={hiddenSet}
                selectedObjectId={null}
                animatingUnlockId={null}
                timeOfDay={worldState.timeOfDay}
                ambientPaused={!worldState.animationsEnabled}
                interactive={false}
                ariaLabel={t('world.canvasAria', { name: t(activeWorld.nameKey) })}
              />
            </div>

            <div className="md:col-span-7 p-5 sm:p-7 space-y-4">
              <div className="space-y-1">
                <p className="text-xs font-semibold text-[#8C65B5]">
                  {t('world.activeWorldLabel')}
                </p>
                <h2 className="font-display font-bold text-2xl sm:text-[28px] text-[#363B38] leading-tight">
                  {t(activeWorld.nameKey)}
                </h2>
                <p className="text-sm text-[#6C736F] leading-relaxed">
                  {t(activeWorld.subtitleKey)}
                </p>
              </div>

              {/* Clean Progress Bar + Unboxed Metadata */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-semibold tabular-nums">
                  <span className="text-[#545B57]">
                    {t('world.objectsProgress', {
                      completed: activeStats.unlocked,
                      total: activeStats.total,
                    })}
                  </span>
                  <span className="text-[#8C65B5]">{activeStats.percent}%</span>
                </div>
                <div className="h-2.5 rounded-full bg-[#EFE9DF] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#8C65B5] to-[#B594D8] transition-all duration-500"
                    style={{ width: `${activeStats.percent}%` }}
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => handleEnterWorld(activeWorld)}
                  disabled={!activeWorldUnlocked}
                  className="min-h-[48px] px-6 rounded-2xl bg-[#8C65B5] hover:bg-[#744E9D] text-white font-display font-semibold text-sm shadow-cozy-sm inline-flex items-center justify-center gap-2 transition-colors active:scale-[0.99]"
                >
                  <Paintbrush className="w-4 h-4 shrink-0" />
                  <span>
                    {activeStats.unlocked > 0
                      ? t('world.continueWorld')
                      : t('world.startWorld')}
                  </span>
                </button>

                {activeStats.completed && (
                  <button
                    type="button"
                    onClick={() => setCompletionModalOpen(true)}
                    className="min-h-[48px] px-4 rounded-2xl bg-[#FAF6EF] hover:bg-[#F1E9DD] border border-[#EAE2D6] text-[#363B38] font-semibold text-xs inline-flex items-center justify-center gap-1.5"
                  >
                    <Award className="w-4 h-4 text-[#8C65B5]" />
                    <span>{t('world.viewReward')}</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* All 6 Miniature Worlds Collection */}
        <section className="space-y-3.5">
          <div className="flex items-end justify-between gap-3">
            <h2 className="font-display font-bold text-lg text-[#363B38]">
              {t('world.allWorldsTitle')}
            </h2>
            <p className="text-xs font-medium text-[#6C736F] tabular-nums">
              {t('world.completedWorldsCount', {
                completed: overallStats.completedWorlds,
                total: WORLDS.length,
              })}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {WORLDS.map((world) => {
              const stats = worldCompletionByWorld[world.id] ?? {
                unlocked: 0,
                total: world.objects.length,
                percent: 0,
                completed: false,
              };
              const unlocked = isWorldUnlocked(world, worldCompletionByWorld, isPremium);
              const isActive = world.id === activeWorld.id;
              const isReady = world.assetStatus === 'ready';

              return (
                <article
                  key={world.id}
                  className={`rounded-[24px] bg-[#FFFDF9] border overflow-hidden shadow-cozy-sm flex flex-col transition-all ${
                    isActive ? 'border-[#8C65B5] ring-1 ring-[#8C65B5]/40' : 'border-[#EAE2D6]'
                  }`}
                >
                  {/* Large Illustrated World Diorama Preview */}
                  <button
                    type="button"
                    onClick={() => handleEnterWorld(world)}
                    className="relative aspect-[4/3] w-full overflow-hidden bg-[#F4EFE6] text-start group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8C65B5]"
                  >
                    {world.dioramaImage && (
                      <img
                        src={world.dioramaImage}
                        alt={t(world.nameKey)}
                        loading="lazy"
                        className={`w-full h-full object-cover transition-transform duration-500 ${
                          unlocked
                            ? 'group-hover:scale-[1.03]'
                            : 'grayscale opacity-75'
                        }`}
                      />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-[#24212C]/65 via-transparent to-transparent" />

                    {/* Top status indicator (clean icon + text, no clutter) */}
                    {!unlocked && (
                      <div className="absolute inset-0 flex items-center justify-center bg-[#23202A]/25 backdrop-blur-[1px]">
                        <div className="w-11 h-11 rounded-full bg-[#FFFDF9]/92 shadow-cozy-sm flex items-center justify-center text-[#545B57]">
                          <Lock className="w-5 h-5" />
                        </div>
                      </div>
                    )}

                    <div className="absolute bottom-3 start-3.5 end-3.5 flex items-end justify-between gap-2 text-white">
                      <div className="min-w-0">
                        <h3 className="font-display font-bold text-base leading-tight truncate drop-shadow-xs">
                          {t(world.nameKey)}
                        </h3>
                        <p className="text-[11px] text-white/85 truncate mt-0.5">
                          {unlocked
                            ? isReady
                              ? t('world.objectsProgress', {
                                  completed: stats.unlocked,
                                  total: stats.total,
                                })
                              : t('world.packInProductionShort')
                            : getUnlockRequirementLabel(world)}
                        </p>
                      </div>
                      <span className="font-display font-bold text-sm tabular-nums shrink-0 drop-shadow-xs">
                        {stats.percent}%
                      </span>
                    </div>
                  </button>

                  {/* Card Footer */}
                  <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                    <div className="space-y-2">
                      <p className="text-xs text-[#6C736F] line-clamp-2 leading-relaxed">
                        {t(world.subtitleKey)}
                      </p>
                      <div className="h-1.5 rounded-full bg-[#EFE9DF] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#8C65B5] transition-all duration-500"
                          style={{ width: `${stats.percent}%` }}
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-0.5">
                      <span className="text-[11px] font-medium text-[#6C736F] truncate">
                        {stats.completed
                          ? t('world.statusCompleted')
                          : !unlocked
                            ? t('world.statusLocked')
                            : isReady
                              ? t('world.statusAvailable')
                              : t('world.statusPreviewOnly')}
                      </span>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {!unlocked && onOpenPremium && (
                          <button
                            type="button"
                            onClick={onOpenPremium}
                            aria-label={t('plus.crownLabel')}
                            title={t('plus.unlockAllWorldsHint')}
                            className="min-h-[38px] px-2.5 rounded-xl bg-[#FBE8C2] hover:bg-[#F5DCA6] border border-[#EED39C] text-[#9A6612] text-[11px] font-semibold inline-flex items-center gap-1 transition-colors"
                          >
                            <Crown className="w-3.5 h-3.5 fill-[#F4C44E]" />
                            <span>Plus</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleEnterWorld(world)}
                          className={`min-h-[38px] px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                            unlocked
                              ? isActive
                                ? 'bg-[#8C65B5] hover:bg-[#744E9D] text-white'
                                : 'bg-[#EFEAF7] hover:bg-[#E4DCF2] text-[#8C65B5]'
                              : 'bg-[#F2EDE5] text-[#7D8480]'
                          }`}
                        >
                          {!unlocked
                            ? t('world.locked')
                            : stats.completed
                              ? t('world.exploreWorld')
                              : stats.unlocked > 0
                                ? t('world.continueWorld')
                                : isReady
                                  ? t('world.enterWorld')
                                  : t('world.previewWorld')}
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        <WorldCompletionModal
          open={completionModalOpen}
          world={activeWorld}
          unlockedIds={unlockedSet}
          hiddenIds={hiddenSet}
          timeOfDay={worldState.timeOfDay}
          onToggleTimeOfDay={handleToggleTimeOfDay}
          onOpenFullscreen={() => {
            setCompletionModalOpen(false);
            setFullscreenOpen(true);
          }}
          onClose={() => setCompletionModalOpen(false)}
          onNotify={onNotify}
        />

        <WorldFullscreenModal
          open={fullscreenOpen}
          world={activeWorld}
          unlockedIds={unlockedSet}
          hiddenIds={hiddenSet}
          unlockedCount={activeStats.unlocked}
          completionPercent={activeStats.percent}
          timeOfDay={worldState.timeOfDay}
          ambientPaused={!worldState.animationsEnabled}
          soundEnabled={worldState.ambientSoundEnabled && audioSessionActivated}
          onToggleTimeOfDay={handleToggleTimeOfDay}
          onToggleAmbient={() => onSetAnimationsEnabled(!worldState.animationsEnabled)}
          onToggleSound={handleToggleSound}
          onClose={() => setFullscreenOpen(false)}
          onNotify={onNotify}
        />
      </div>
    );
  }

  // =========================================================================
  // VIEW 2: INTERACTIVE MINIATURE WORLD CANVAS & OBJECT PANEL
  // =========================================================================
  const soundActive = worldState.ambientSoundEnabled && audioSessionActivated;
  const isReadyWorld = activeWorld.assetStatus === 'ready';

  return (
    <div className="pt-2 md:pt-6 space-y-4">
      {/* Compact Top Navigation & World Progress Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => {
              worldAmbientAudio.stop();
              setSubView('hub');
            }}
            aria-label={t('world.backToWorlds')}
            className="min-h-[44px] min-w-[44px] rounded-2xl bg-[#FFFDF9] hover:bg-[#F3ECE1] border border-[#EAE2D6] shadow-cozy-sm flex items-center justify-center text-[#363B38] shrink-0 active:scale-95 transition-transform"
          >
            <ArrowLeft className="w-5 h-5 rtl-flip" />
          </button>

          <div className="min-w-0">
            <h1 className="font-display font-bold text-lg sm:text-xl text-[#363B38] truncate">
              {t(activeWorld.nameKey)}
            </h1>
            <p className="text-xs font-medium text-[#6C736F] tabular-nums">
              {t('world.objectsProgress', {
                completed: activeStats.unlocked,
                total: activeStats.total,
              })}{' '}
              · {activeStats.percent}%
            </p>
          </div>
        </div>

        {/* World Atmosphere & Camera Toolbar */}
        <div className="flex items-center gap-1.5 relative">
          {/* Day / Night Toggle */}
          <button
            type="button"
            onClick={handleToggleTimeOfDay}
            aria-label={
              worldState.timeOfDay === 'night' ? t('world.dayMode') : t('world.nightMode')
            }
            title={worldState.timeOfDay === 'night' ? t('world.dayMode') : t('world.nightMode')}
            className={`min-h-[44px] px-3 rounded-2xl border shadow-cozy-sm inline-flex items-center gap-1.5 text-xs font-semibold active:scale-95 transition-all ${
              worldState.timeOfDay === 'night'
                ? 'bg-[#253257] border-[#334474] text-[#FFF4D1]'
                : 'bg-[#FFFDF9] hover:bg-[#F3ECE1] border-[#EAE2D6] text-[#363B38]'
            }`}
          >
            {worldState.timeOfDay === 'night' ? (
              <Moon className="w-4 h-4 text-[#FFE28C]" />
            ) : (
              <Sun className="w-4 h-4 text-[#D99B38]" />
            )}
            <span className="hidden sm:inline">
              {worldState.timeOfDay === 'night' ? t('world.nightMode') : t('world.dayMode')}
            </span>
          </button>

          {/* Ambient Sound Toggle + Volume Slider */}
          <div className="relative">
            <button
              type="button"
              onClick={handleToggleSound}
              onContextMenu={(e) => {
                e.preventDefault();
                setVolumeOpen((v) => !v);
              }}
              aria-label={t('world.ambientSound')}
              title={t('world.ambientSound')}
              className={`min-h-[44px] min-w-[44px] px-3 rounded-2xl border shadow-cozy-sm inline-flex items-center justify-center gap-1.5 text-xs font-semibold active:scale-95 transition-all ${
                soundActive
                  ? 'bg-[#EFEAF7] border-[#C7BCD9] text-[#8C65B5]'
                  : 'bg-[#FFFDF9] hover:bg-[#F3ECE1] border-[#EAE2D6] text-[#545B57]'
              }`}
            >
              {soundActive ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>

            {soundActive && (
              <button
                type="button"
                onClick={() => setVolumeOpen((v) => !v)}
                aria-label={t('world.volume')}
                className="absolute -bottom-1 -end-1 w-5 h-5 rounded-full bg-[#8C65B5] text-white flex items-center justify-center shadow-xs"
              >
                <ChevronDown className="w-3 h-3" />
              </button>
            )}

            {volumeOpen && soundActive && (
              <div className="absolute end-0 top-12 z-30 w-44 rounded-2xl bg-[#FFFDF9] border border-[#EAE2D6] shadow-cozy p-3 space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-semibold text-[#545B57] tabular-nums">
                  <span>{t('world.volume')}</span>
                  <span>{Math.round(worldState.ambientSoundVolume * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0.05}
                  max={1}
                  step={0.05}
                  value={worldState.ambientSoundVolume}
                  onChange={(e) => onSetAmbientVolume(parseFloat(e.target.value))}
                  aria-label={t('world.volume')}
                  className="w-full accent-[#8C65B5] cursor-pointer"
                />
              </div>
            )}
          </div>

          {/* Animation Toggle */}
          <button
            type="button"
            onClick={() => onSetAnimationsEnabled(!worldState.animationsEnabled)}
            aria-label={
              worldState.animationsEnabled ? t('celebration.pause') : t('celebration.animate')
            }
            title={
              worldState.animationsEnabled ? t('celebration.pause') : t('celebration.animate')
            }
            className="min-h-[44px] min-w-[44px] rounded-2xl bg-[#FFFDF9] hover:bg-[#F3ECE1] border border-[#EAE2D6] shadow-cozy-sm flex items-center justify-center text-[#545B57] active:scale-95 transition-transform"
          >
            {worldState.animationsEnabled ? (
              <Pause className="w-4 h-4 text-[#8C65B5]" />
            ) : (
              <Play className="w-4 h-4 text-[#8C65B5]" />
            )}
          </button>

          {/* Fullscreen Preview */}
          <button
            type="button"
            onClick={() => setFullscreenOpen(true)}
            aria-label={t('world.fullscreen')}
            title={t('world.fullscreen')}
            className="min-h-[44px] min-w-[44px] rounded-2xl bg-[#FFFDF9] hover:bg-[#F3ECE1] border border-[#EAE2D6] shadow-cozy-sm flex items-center justify-center text-[#545B57] active:scale-95 transition-transform"
          >
            <Maximize2 className="w-4 h-4 text-[#8C65B5]" />
          </button>
        </div>
      </div>

      {/* Main Split: Zoomable Miniature World + Compact Object Info Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Interactive Zoomable & Pannable Miniature Diorama */}
        <div className="lg:col-span-7 bg-[#FFFDF9] rounded-[28px] p-3 sm:p-4 shadow-cozy border border-[#EAE2D6]/85">
          <div
            ref={viewportContainerRef}
            {...viewport.bind}
            className={`relative rounded-[22px] overflow-hidden aspect-square select-none ${
              viewport.transform.scale > 1.01
                ? 'touch-none cursor-grab active:cursor-grabbing'
                : 'touch-pan-y cursor-default'
            }`}
            style={{
              backgroundColor:
                worldState.timeOfDay === 'night' ? '#182340' : activeWorld.theme.skyTop,
            }}
          >
            <div
              dir="ltr"
              className={`w-full h-full ${
                viewport.isTransitioning ? 'transition-transform duration-200 ease-out' : ''
              }`}
              style={{
                transformOrigin: 'center center',
                transform: `translate3d(${viewport.transform.x}px, ${viewport.transform.y}px, 0) scale(${viewport.transform.scale})`,
              }}
            >
              <IsometricWorldCanvas
                world={activeWorld}
                unlockedIds={unlockedSet}
                hiddenIds={hiddenSet}
                selectedObjectId={selectedObject?.id ?? null}
                animatingUnlockId={animatingUnlockId}
                unlockReplayNonce={unlockReplayNonce}
                timeOfDay={worldState.timeOfDay}
                ambientPaused={!worldState.animationsEnabled}
                interactive
                inProgressByObjectId={inProgressByObjectId}
                didDragRecently={viewport.didDragRecently}
                onSelectObject={(obj) => setSelectedObjectId(obj.id)}
                getObjectLabel={(obj) =>
                  `${t(obj.nameKey)} — ${unlockedSet.has(obj.id) ? t('world.unlocked') : t('world.uncolored')}`
                }
                ariaLabel={t('world.canvasAria', { name: t(activeWorld.nameKey) })}
                svgRef={stageSvgRef}
              />
            </div>

            {/* Subtle Floating Camera Zoom / Reset Controls */}
            <div
              className="absolute bottom-3 end-3 flex items-center gap-1.5"
              onPointerDown={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={viewport.zoomIn}
                aria-label={t('world.zoomIn')}
                className="min-h-[40px] min-w-[40px] rounded-full bg-[#FFFDF9]/92 hover:bg-[#FFFDF9] border border-[#EAE2D6] shadow-cozy-sm flex items-center justify-center text-[#545B57] active:scale-95"
              >
                <ZoomIn className="w-4 h-4 text-[#8C65B5]" />
              </button>
              <button
                type="button"
                onClick={viewport.zoomOut}
                aria-label={t('world.zoomOut')}
                className="min-h-[40px] min-w-[40px] rounded-full bg-[#FFFDF9]/92 hover:bg-[#FFFDF9] border border-[#EAE2D6] shadow-cozy-sm flex items-center justify-center text-[#545B57] active:scale-95"
              >
                <ZoomOut className="w-4 h-4 text-[#8C65B5]" />
              </button>
              {(viewport.transform.scale > 1.05 ||
                Math.abs(viewport.transform.x) > 8 ||
                Math.abs(viewport.transform.y) > 8) && (
                <button
                  type="button"
                  onClick={viewport.resetView}
                  aria-label={t('world.resetCamera')}
                  title={t('world.resetCamera')}
                  className="min-h-[40px] px-3 rounded-full bg-[#FFFDF9]/92 hover:bg-[#FFFDF9] border border-[#EAE2D6] shadow-cozy-sm inline-flex items-center gap-1 text-xs font-semibold text-[#363B38] active:scale-95"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-[#8C65B5]" />
                  <span>{t('world.resetCamera')}</span>
                </button>
              )}
            </div>
          </div>

          <div className="mt-3 px-1 flex items-center justify-between gap-3 text-xs text-[#6C736F]">
            <span className="truncate">{t('world.pinchZoomHint')}</span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleSavePng}
                className="text-xs font-semibold text-[#545B57] hover:text-[#8C65B5] inline-flex items-center gap-1"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{t('world.savePng')}</span>
              </button>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={handleShareWorld}
                className="text-xs font-semibold text-[#8C65B5] hover:text-[#744E9D] inline-flex items-center gap-1"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>{t('world.share')}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Right Column: Compact Selected Object Panel + World Progress */}
        <div className="lg:col-span-5 space-y-4">
          {selectedObject && (
            <div className="bg-[#FFFDF9] rounded-[26px] p-5 shadow-cozy-sm border border-[#EAE2D6]/85 space-y-4">
              {/* Object Illustration + Title + Status */}
              <div className="flex items-start gap-3.5">
                <WorldObjectThumbnail
                  assetKey={selectedObject.assetKey}
                  object={selectedObject}
                  unlocked={selectedIsUnlocked}
                  className="w-20 h-20 rounded-2xl border border-[#EAE2D6] shadow-xs"
                />

                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-display font-bold text-lg text-[#363B38] truncate">
                      {t(selectedObject.nameKey)}
                    </h2>
                    <span
                      className={`text-xs font-semibold whitespace-nowrap shrink-0 inline-flex items-center gap-1 ${
                        selectedIsUnlocked ? 'text-[#4D8A65]' : 'text-[#8C65B5]'
                      }`}
                    >
                      {selectedIsUnlocked ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>{t('world.unlocked')}</span>
                        </>
                      ) : (
                        <span>
                          {selectedDiffProgress && selectedDiffProgress.percent > 0
                            ? `${selectedDiffProgress.percent}%`
                            : t('world.uncolored')}
                        </span>
                      )}
                    </span>
                  </div>

                  <p className="text-xs text-[#6C736F] leading-relaxed">
                    {t(selectedObject.descriptionKey)}
                  </p>

                  {selectedDiffMeta && (
                    <p className="text-[11px] font-medium text-[#6C736F] tabular-nums inline-flex items-center gap-1.5 pt-0.5">
                      <Clock className="w-3.5 h-3.5 text-[#8C65B5]" />
                      <span>
                        ~{selectedDiffMeta.estimatedMinutes} {t('unit.min')} ·{' '}
                        {selectedDiffMeta.regions} {t('world.regionsUnit')} ·{' '}
                        {selectedDiffMeta.colors} {t('world.colorsUnit')}
                      </span>
                    </p>
                  )}
                </div>
              </div>

              {/* Difficulty Selector — STRICTLY Easy / Medium / Detailed ONLY (NO Pixel Color) */}
              {isReadyWorld ? (
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-[#545B57]">
                    {t('difficulty.selectLabel')}
                  </p>
                  <div
                    className="grid grid-cols-3 gap-2"
                    role="radiogroup"
                    aria-label={t('difficulty.selectLabel')}
                  >
                    {DIFFICULTIES.map((diff) => {
                      const active = selectedDifficulty === diff.id;
                      const key = buildWorldObjectArtworkId(
                        activeWorld.id,
                        selectedObject.id,
                        diff.id
                      );
                      const prog = worldState.worldObjectProgress[key];
                      const meta = selectedObject.difficultyMeta?.[diff.id];
                      return (
                        <button
                          key={diff.id}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => onSetObjectDifficulty(selectedObject.id, diff.id)}
                          className={`min-h-[58px] px-2.5 py-2 rounded-2xl border text-center transition-all flex flex-col items-center justify-center gap-0.5 ${
                            active
                              ? 'bg-[#EFEAF7] border-[#8C65B5] text-[#363B38] shadow-xs'
                              : 'bg-[#FAF6EF] hover:bg-[#F2EAE0] border-[#EAE2D6] text-[#545B57]'
                          }`}
                        >
                          <span className="font-display font-semibold text-xs truncate max-w-full">
                            {t(diff.labelKey)}
                          </span>
                          <span className="text-[10px] text-[#6C736F] tabular-nums">
                            {prog?.completed
                              ? t('world.doneShort')
                              : prog && prog.percent > 0
                                ? `${prog.percent}%`
                                : meta
                                  ? `${meta.regions} · ${meta.colors}c`
                                  : ''}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl bg-[#FAF6EF] border border-[#EAE2D6] p-3.5 text-xs text-[#6C736F] leading-relaxed">
                  {t('world.packInProductionNotice')}
                </div>
              )}

              {/* Primary Object Action CTA */}
              {isReadyWorld && (
                <div className="space-y-2.5">
                  <button
                    type="button"
                    disabled={loadingObjectId === selectedObject.id}
                    onClick={() =>
                      handleStartColoring(Boolean(selectedDiffProgress?.completed))
                    }
                    className="w-full min-h-[48px] px-4 rounded-2xl bg-[#8C65B5] hover:bg-[#744E9D] disabled:opacity-70 text-white font-display font-semibold text-sm shadow-cozy-sm inline-flex items-center justify-center gap-2 transition-colors active:scale-[0.99]"
                  >
                    {loadingObjectId === selectedObject.id ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Paintbrush className="w-4 h-4 shrink-0" />
                    )}
                    <span className="truncate">
                      {selectedDiffProgress?.completed
                        ? t('world.replayColoring')
                        : selectedDiffProgress && selectedDiffProgress.percent > 0
                          ? t('world.continueColoring', {
                              percent: selectedDiffProgress.percent,
                            })
                          : t('world.startColoring')}
                    </span>
                  </button>

                  {selectedIsUnlocked && (
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => onToggleObjectVisibility(selectedObject.id)}
                        className="min-h-[42px] px-3 rounded-xl bg-[#FAF6EF] hover:bg-[#F1E9DD] border border-[#EAE2D6] text-xs font-semibold text-[#363B38] inline-flex items-center justify-center gap-1.5"
                      >
                        {selectedIsHidden ? (
                          <Eye className="w-3.5 h-3.5 text-[#8C65B5]" />
                        ) : (
                          <EyeOff className="w-3.5 h-3.5 text-[#8C65B5]" />
                        )}
                        <span className="truncate">
                          {selectedIsHidden ? t('world.show') : t('world.hide')}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleReplayUnlock(selectedObject.id)}
                        className="min-h-[42px] px-3 rounded-xl bg-[#EFEAF7] hover:bg-[#E4DCF2] text-xs font-semibold text-[#8C65B5] inline-flex items-center justify-center gap-1.5"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span className="truncate">{t('world.sparkle')}</span>
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* World Progress & Completion Reward Summary */}
          <div className="bg-[#FFFDF9] rounded-[24px] p-4 shadow-cozy-sm border border-[#EAE2D6]/85 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="font-display font-semibold text-sm text-[#363B38]">
                {t('world.completion')}
              </span>
              <span className="font-display font-bold text-base tabular-nums text-[#8C65B5]">
                {activeStats.unlocked}/{activeStats.total} · {activeStats.percent}%
              </span>
            </div>
            <div className="h-2.5 rounded-full bg-[#EFE9DF] overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#8C65B5] to-[#B594D8] transition-all duration-500"
                style={{ width: `${activeStats.percent}%` }}
              />
            </div>

            {activeStats.completed && (
              <button
                type="button"
                onClick={() => setCompletionModalOpen(true)}
                className="w-full min-h-[44px] px-4 rounded-2xl bg-[#EFEAF7] hover:bg-[#E4DCF2] text-[#8C65B5] font-semibold text-xs inline-flex items-center justify-center gap-1.5"
              >
                <Award className="w-4 h-4" />
                <span>{t('world.viewReward')}</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Optional Collapsible 15-Object Interactive List */}
      <section className="bg-[#FFFDF9] rounded-[26px] p-4 sm:p-5 shadow-cozy-sm border border-[#EAE2D6]/85 space-y-3.5">
        <button
          type="button"
          onClick={() => setObjectListExpanded((v) => !v)}
          className="w-full flex items-center justify-between gap-2 text-start"
        >
          <div>
            <h2 className="font-display font-bold text-base text-[#363B38]">
              {t('world.itemsTitle')}
            </h2>
            <p className="text-xs text-[#6C736F]">
              {t('world.objectsProgress', {
                completed: activeStats.unlocked,
                total: activeStats.total,
              })}
            </p>
          </div>
          <span className="min-h-[36px] min-w-[36px] rounded-full bg-[#FAF6EF] border border-[#EAE2D6] flex items-center justify-center text-[#545B57]">
            {objectListExpanded ? (
              <ChevronUp className="w-4 h-4" />
            ) : (
              <ChevronDown className="w-4 h-4" />
            )}
          </span>
        </button>

        {objectListExpanded && (
          <div className="grid grid-cols-3 sm:grid-cols-5 gap-2.5">
            {activeWorld.objects.map((obj) => {
              const isUnlocked = unlockedSet.has(obj.id);
              const isHidden = isUnlocked && hiddenSet.has(obj.id);
              const isSelected = selectedObject?.id === obj.id;
              const pct = inProgressByObjectId[obj.id] ?? 0;

              return (
                <button
                  key={obj.id}
                  type="button"
                  onClick={() => setSelectedObjectId(obj.id)}
                  className={`relative rounded-[18px] p-2.5 flex flex-col items-center justify-center gap-1.5 min-h-[96px] transition-all active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8C65B5] ${
                    isSelected
                      ? 'bg-[#EFEAF7] ring-2 ring-[#8C65B5] text-[#363B38]'
                      : isUnlocked
                        ? 'bg-[#FAF6EF] hover:bg-[#F3ECE1] text-[#363B38]'
                        : 'bg-[#F5F1E9] hover:bg-[#EDE6DB] text-[#6C736F]'
                  }`}
                >
                  <WorldObjectThumbnail
                    assetKey={obj.assetKey}
                    object={obj}
                    unlocked={isUnlocked}
                    className="w-13 h-13 shadow-xs border border-[#EAE2D6]/80"
                  />
                  <span className="text-[11px] font-semibold leading-tight text-center line-clamp-1 max-w-full">
                    {t(obj.nameKey)}
                  </span>

                  {/* Subtle Completion / Progress Corner Badge */}
                  {isUnlocked ? (
                    <span
                      className={`absolute top-1.5 end-1.5 w-5 h-5 rounded-full flex items-center justify-center shadow-xs ${
                        isHidden ? 'bg-[#B9B2A8] text-white' : 'bg-[#4AA870] text-white'
                      }`}
                    >
                      {isHidden ? (
                        <EyeOff className="w-3 h-3" />
                      ) : (
                        <Check className="w-3 h-3" strokeWidth={3} />
                      )}
                    </span>
                  ) : pct > 0 ? (
                    <span className="text-[10px] font-bold text-[#8C65B5] tabular-nums">
                      {pct}%
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Modals */}
      <WorldCompletionModal
        open={completionModalOpen}
        world={activeWorld}
        unlockedIds={unlockedSet}
        hiddenIds={hiddenSet}
        timeOfDay={worldState.timeOfDay}
        onToggleTimeOfDay={handleToggleTimeOfDay}
        onOpenFullscreen={() => {
          setCompletionModalOpen(false);
          setFullscreenOpen(true);
        }}
        onClose={() => setCompletionModalOpen(false)}
        onNotify={onNotify}
      />

      <WorldFullscreenModal
        open={fullscreenOpen}
        world={activeWorld}
        unlockedIds={unlockedSet}
        hiddenIds={hiddenSet}
        unlockedCount={activeStats.unlocked}
        completionPercent={activeStats.percent}
        timeOfDay={worldState.timeOfDay}
        ambientPaused={!worldState.animationsEnabled}
        soundEnabled={soundActive}
        onToggleTimeOfDay={handleToggleTimeOfDay}
        onToggleAmbient={() => onSetAnimationsEnabled(!worldState.animationsEnabled)}
        onToggleSound={handleToggleSound}
        onClose={() => setFullscreenOpen(false)}
        onNotify={onNotify}
      />
    </div>
  );
};
