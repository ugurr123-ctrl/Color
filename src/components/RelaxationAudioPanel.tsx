import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bird,
  Check,
  CloudRain,
  Coffee,
  Crown,
  Download,
  Flame,
  Headphones,
  Loader2,
  Music,
  Pause,
  Play,
  Sparkles,
  Timer,
  Trees,
  Vibrate,
  Volume2,
  VolumeX,
  Waves,
  Wind,
  X,
} from 'lucide-react';
import {
  playCompletionChime,
  playPaintSound,
  triggerHapticPreview,
} from '../engine/artAudioHaptics';
import { livingAmbientAudio } from '../engine/livingAmbientAudio';
import {
  AMBIENT_SOUND_TRACKS,
  formatRemainingTimer,
  MAX_ACTIVE_AMBIENT_SOUNDS,
  RELAXATION_TIMER_OPTIONS,
  relaxationAudioEngine,
  RelaxationEngineSnapshot,
} from '../engine/relaxationAudioEngine';
import { worldAmbientAudio } from '../engine/worldAmbientAudio';
import { useTranslation } from '../i18n/I18nContext';
import { isRelaxationSoundPremium } from '../monetization/subscriptionConfig';
import {
  AmbientSoundId,
  HapticStrength,
  RelaxationAudioPreferences,
  RelaxationTimerOption,
} from '../types';

interface RelaxationAudioPanelProps {
  open: boolean;
  onClose: () => void;
  preferences: RelaxationAudioPreferences;
  isPremium?: boolean;
  inActiveColoringSession?: boolean;
  onOpenPremium?: () => void;
  onUpdatePreferences: (patch: Partial<RelaxationAudioPreferences>) => void;
  onToggleSound: (soundId: AmbientSoundId) => {
    action: 'added' | 'removed' | 'limit-reached';
    activeSounds: AmbientSoundId[];
  };
  onSetSoundVolume: (soundId: AmbientSoundId, volume: number) => void;
  onNotify?: (message: string) => void;
}

const SOUND_ICONS: Record<AmbientSoundId, React.ComponentType<{ className?: string }>> = {
  rain: CloudRain,
  fireplace: Flame,
  forest: Trees,
  ocean: Waves,
  birds: Bird,
  wind: Wind,
  cafe: Coffee,
  piano: Music,
};

const HAPTIC_LEVELS: HapticStrength[] = ['off', 'gentle', 'medium', 'strong'];

const QUICK_MIXES: {
  id: string;
  labelKey: string;
  sounds: AmbientSoundId[];
  volumes: Partial<Record<AmbientSoundId, number>>;
}[] = [
  {
    id: 'cozy-hearth',
    labelKey: 'relax.preset.cozyHearth',
    sounds: ['rain', 'fireplace'],
    volumes: { rain: 0.68, fireplace: 0.72 },
  },
  {
    id: 'morning-woodland',
    labelKey: 'relax.preset.morningWoodland',
    sounds: ['forest', 'birds', 'wind'],
    volumes: { forest: 0.65, birds: 0.58, wind: 0.45 },
  },
  {
    id: 'evening-piano',
    labelKey: 'relax.preset.eveningPiano',
    sounds: ['piano', 'rain', 'cafe'],
    volumes: { piano: 0.74, rain: 0.5, cafe: 0.42 },
  },
];

export const RelaxationAudioPanel: React.FC<RelaxationAudioPanelProps> = ({
  open,
  onClose,
  preferences,
  isPremium = false,
  inActiveColoringSession = false,
  onOpenPremium,
  onUpdatePreferences,
  onToggleSound,
  onSetSoundVolume,
  onNotify,
}) => {
  const { t } = useTranslation();
  const [snapshot, setSnapshot] = useState<RelaxationEngineSnapshot>(() =>
    relaxationAudioEngine.getSnapshot()
  );
  const [cachingAll, setCachingAll] = useState(false);

  useEffect(() => {
    return relaxationAudioEngine.subscribe(setSnapshot);
  }, []);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const activeCount = preferences.activeSounds.length;
  const cachedCount = snapshot.offlineCachedIds.length;
  const allOfflineReady = cachedCount >= AMBIENT_SOUND_TRACKS.length;

  const startOrSyncMix = async (
    enabled: boolean,
    activeSounds: AmbientSoundId[],
    soundVolumes = preferences.soundVolumes,
    masterVolume = preferences.masterVolume
  ) => {
    if (enabled && activeSounds.length > 0) {
      // Prevent overlap with standalone scene/world ambient controllers
      livingAmbientAudio.stop();
      worldAmbientAudio.stop();
    }
    const { failedIds } = await relaxationAudioEngine.syncMix({
      enabled,
      activeSounds,
      soundVolumes,
      masterVolume,
    });
    if (failedIds.length > 0) {
      const cleaned = activeSounds.filter((id) => !failedIds.includes(id));
      onUpdatePreferences({
        activeSounds: cleaned,
        ambientEnabled: cleaned.length > 0 && enabled,
      });
      onNotify?.(
        t('relax.missingAssetToast', {
          count: failedIds.length,
        })
      );
    }
  };

  const handleToggleMasterPlay = async () => {
    if (snapshot.isPlaying) {
      onUpdatePreferences({ ambientEnabled: false });
      relaxationAudioEngine.stopAll(0.7);
      return;
    }

    const soundsToPlay: AmbientSoundId[] =
      preferences.activeSounds.length > 0 ? preferences.activeSounds : ['rain'];
    onUpdatePreferences({
      ambientEnabled: true,
      activeSounds: soundsToPlay,
    });
    await startOrSyncMix(true, soundsToPlay);
  };

  const handleLockedSoundAttempt = () => {
    if (inActiveColoringSession || !onOpenPremium) {
      // Never interrupt an active coloring session with a subscription paywall
      onNotify?.(t('plus.soundLockedStudioToast'));
      return;
    }
    onClose();
    onOpenPremium();
  };

  const handleToggleSoundTile = async (soundId: AmbientSoundId) => {
    if (isRelaxationSoundPremium(soundId) && !isPremium) {
      handleLockedSoundAttempt();
      return;
    }
    const res = onToggleSound(soundId);
    if (res.action === 'limit-reached') {
      onNotify?.(t('relax.maxSoundsToast', { max: MAX_ACTIVE_AMBIENT_SOUNDS }));
      return;
    }
    const shouldPlay = res.activeSounds.length > 0;
    await startOrSyncMix(shouldPlay, res.activeSounds);
  };

  const handleApplyPreset = async (preset: (typeof QUICK_MIXES)[number]) => {
    if (!isPremium && preset.sounds.some((s) => isRelaxationSoundPremium(s))) {
      handleLockedSoundAttempt();
      return;
    }
    const nextVolumes = {
      ...preferences.soundVolumes,
      ...preset.volumes,
    };
    onUpdatePreferences({
      ambientEnabled: true,
      activeSounds: preset.sounds,
      soundVolumes: nextVolumes,
    });
    await startOrSyncMix(true, preset.sounds, nextVolumes, preferences.masterVolume);
  };

  const handleMasterVolumeChange = (nextVol: number) => {
    onUpdatePreferences({ masterVolume: nextVol });
    relaxationAudioEngine.setMasterVolume(nextVol);
  };

  const handleSoundVolumeChange = (id: AmbientSoundId, nextVol: number) => {
    onSetSoundVolume(id, nextVol);
    relaxationAudioEngine.setSoundVolume(id, nextVol);
  };

  const handleSelectTimer = (minutes: RelaxationTimerOption) => {
    onUpdatePreferences({ timerMinutes: minutes });
    relaxationAudioEngine.setRelaxationTimer(minutes);
    if (minutes === 0) {
      onNotify?.(t('relax.timerClearedToast'));
    } else {
      onNotify?.(t('relax.timerStartedToast', { min: minutes }));
    }
  };

  const handleCacheAllOffline = async () => {
    if (cachingAll) return;
    setCachingAll(true);
    try {
      const result = await relaxationAudioEngine.cacheAllTracksOffline();
      if (result.missingIds.length > 0) {
        onNotify?.(t('relax.missingAssetToast', { count: result.missingIds.length }));
      } else {
        onNotify?.(t('relax.offlineSavedToast', { count: result.cachedCount }));
      }
    } finally {
      setCachingAll(false);
    }
  };

  const handleHapticSelect = (strength: HapticStrength) => {
    onUpdatePreferences({ hapticStrength: strength });
    if (strength !== 'off') {
      triggerHapticPreview(strength);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#363B38]/38 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="relaxation-audio-title"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-xl max-h-[90dvh] flex flex-col bg-[#FAF6EF] rounded-t-[32px] sm:rounded-[32px] shadow-cozy-lg border border-[#EAE2D6] overflow-hidden pb-safe"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 sm:px-6 pt-3.5 sm:pt-5 pb-4 border-b border-[#EAE2D6]/85 shrink-0">
          <div className="w-10 h-1.5 rounded-full bg-[#D8CFC2] mx-auto mb-3 sm:hidden" />
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-2xl bg-[#EFEAF7] flex items-center justify-center text-[#8C65B5] shadow-cozy-sm shrink-0">
                <Headphones className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h2
                  id="relaxation-audio-title"
                  className="font-display font-bold text-lg sm:text-xl text-[#363B38] truncate"
                >
                  {t('relax.title')}
                </h2>
                <p className="text-xs text-[#6C736F] mt-0.5 truncate tabular-nums">
                  {t('relax.activeCount', {
                    count: activeCount,
                    max: MAX_ACTIVE_AMBIENT_SOUNDS,
                  })}
                  {snapshot.timerRemainingSec !== null && (
                    <>
                      {' · '}
                      {t('relax.timerRemainingShort', {
                        time: formatRemainingTimer(snapshot.timerRemainingSec),
                      })}
                    </>
                  )}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => void handleToggleMasterPlay()}
                aria-label={snapshot.isPlaying ? t('relax.pauseAll') : t('relax.playAll')}
                className={`min-h-[44px] px-4 rounded-2xl text-xs font-semibold inline-flex items-center gap-1.5 transition-all whitespace-nowrap shrink-0 active:scale-[0.98] ${
                  snapshot.isPlaying
                    ? 'bg-[#8C65B5] text-white shadow-cozy-sm hover:bg-[#744E9D]'
                    : 'bg-[#FFFDF9] text-[#5B3E82] border border-[#C7BCD9] hover:bg-[#EFEAF7]'
                }`}
              >
                {snapshot.isPlaying ? (
                  <Pause className="w-4 h-4 shrink-0" />
                ) : (
                  <Play className="w-4 h-4 shrink-0" />
                )}
                <span>{snapshot.isPlaying ? t('relax.pauseAll') : t('relax.playAll')}</span>
              </button>

              <button
                type="button"
                onClick={onClose}
                aria-label={t('action.close')}
                className="min-h-[44px] min-w-[44px] -me-1 flex items-center justify-center rounded-full text-[#6C736F] hover:bg-[#EFE8DD] transition-colors shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-6">
          {/* Missing Audio Asset Warning (only displayed if a real asset failed to load) */}
          {snapshot.missingAssets.length > 0 && (
            <div
              role="alert"
              className="rounded-2xl bg-[#FDF0EC] border border-[#EABEB2] p-3.5 text-xs text-[#8D3B32] space-y-1.5"
            >
              <div className="flex items-center gap-2 font-semibold">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{t('relax.missingAssetHeading')}</span>
              </div>
              <ul className="space-y-0.5 text-[11px] ps-6 list-disc">
                {snapshot.missingAssets.map((item) => (
                  <li key={item.id} className="break-all">
                    {t(`relax.sound.${item.id}`)} — {item.assetUrl}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Master Volume Control */}
          <section aria-labelledby="relax-master-heading" className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <label
                id="relax-master-heading"
                htmlFor="relax-master-volume"
                className="font-display font-semibold text-sm text-[#363B38] inline-flex items-center gap-2"
              >
                {preferences.masterVolume <= 0.01 ? (
                  <VolumeX className="w-4 h-4 text-[#8E9591]" />
                ) : (
                  <Volume2 className="w-4 h-4 text-[#8C65B5]" />
                )}
                <span>{t('relax.masterVolume')}</span>
              </label>
              <span className="text-xs font-semibold text-[#6C736F] tabular-nums">
                {Math.round(preferences.masterVolume * 100)}%
              </span>
            </div>

            <div className="rounded-2xl bg-[#FFFDF9] border border-[#EAE2D6] px-4 py-3.5">
              <input
                id="relax-master-volume"
                type="range"
                min={0}
                max={100}
                step={1}
                value={Math.round(preferences.masterVolume * 100)}
                onChange={(e) => handleMasterVolumeChange(Number(e.target.value) / 100)}
                aria-label={t('relax.masterVolume')}
                className="w-full h-2 accent-[#8C65B5] cursor-pointer"
              />
            </div>
          </section>

          {/* Ambient Soundscape Grid (Combine up to 3) */}
          <section aria-labelledby="relax-ambient-heading" className="space-y-3">
            <div className="flex items-baseline justify-between gap-2">
              <h3
                id="relax-ambient-heading"
                className="font-display font-semibold text-sm text-[#363B38]"
              >
                {t('relax.ambientSection')}
              </h3>
              <span className="text-[11px] text-[#6C736F] tabular-nums">
                {t('relax.combineHint', { max: MAX_ACTIVE_AMBIENT_SOUNDS })}
              </span>
            </div>

            {/* Curated Quick Mixes */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {QUICK_MIXES.map((preset) => {
                const presetRequiresPlus =
                  !isPremium && preset.sounds.some((s) => isRelaxationSoundPremium(s));
                const isPresetActive =
                  snapshot.isPlaying &&
                  preset.sounds.length === preferences.activeSounds.length &&
                  preset.sounds.every((s) => preferences.activeSounds.includes(s));
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => void handleApplyPreset(preset)}
                    className={`min-h-[36px] px-3 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors border inline-flex items-center gap-1.5 ${
                      isPresetActive
                        ? 'bg-[#EFEAF7] border-[#8C65B5] text-[#5B3E82]'
                        : 'bg-[#FFFDF9] border-[#EAE2D6] text-[#545B57] hover:border-[#C7BCD9]'
                    }`}
                  >
                    {presetRequiresPlus && (
                      <Crown className="w-3 h-3 text-[#C48B2B] fill-[#F8D97C] shrink-0" />
                    )}
                    <span>{t(preset.labelKey)}</span>
                  </button>
                );
              })}
            </div>

            {/* 8 Ambient Sound Cards with Independent Volume Sliders */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {AMBIENT_SOUND_TRACKS.map((track) => {
                const Icon = SOUND_ICONS[track.id];
                const isSelected = preferences.activeSounds.includes(track.id);
                const status = snapshot.trackStatus[track.id];
                const isMissing = status === 'missing';
                const isLoading = status === 'loading';
                const isCached = snapshot.offlineCachedIds.includes(track.id);
                const volume = preferences.soundVolumes[track.id] ?? track.defaultVolume;
                const isLockedPlus = isRelaxationSoundPremium(track.id) && !isPremium;
                const atLimitAndInactive =
                  !isSelected && !isLockedPlus && activeCount >= MAX_ACTIVE_AMBIENT_SOUNDS;

                return (
                  <div
                    key={track.id}
                    className={`rounded-2xl border transition-all p-3 ${
                      isMissing
                        ? 'bg-[#FDF0EC] border-[#EABEB2]'
                        : isSelected
                          ? 'bg-[#EFEAF7]/80 border-[#8C65B5]'
                          : 'bg-[#FFFDF9] border-[#EAE2D6] hover:border-[#C7BCD9]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => void handleToggleSoundTile(track.id)}
                      aria-pressed={isSelected}
                      className={`w-full min-h-[44px] flex items-center justify-between gap-2.5 text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8C65B5] rounded-xl ${
                        atLimitAndInactive ? 'opacity-65' : ''
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                            isMissing
                              ? 'bg-[#F8D8CE] text-[#A24035]'
                              : isSelected
                                ? 'bg-[#8C65B5] text-white'
                                : isLockedPlus
                                  ? 'bg-[#FBF3E2] text-[#B87E1E] border border-[#EED39C]'
                                  : 'bg-[#FAF6EF] text-[#7A5E99] border border-[#EAE2D6]'
                          }`}
                        >
                          {isLoading ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : isMissing ? (
                            <AlertTriangle className="w-4 h-4" />
                          ) : (
                            <Icon className="w-4 h-4" />
                          )}
                        </span>
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[#363B38] truncate flex items-center gap-1.5">
                            <span className="truncate">{t(track.labelKey)}</span>
                          </div>
                          <div className="text-[11px] text-[#6C736F] truncate">
                            {isMissing
                              ? t('relax.assetMissingShort')
                              : isLoading
                                ? t('relax.loadingAudio')
                                : isLockedPlus
                                  ? t('plus.crownLabel')
                                  : isCached
                                    ? `${t(track.descKey)} · ${t('relax.offlineShort')}`
                                    : t(track.descKey)}
                          </div>
                        </div>
                      </div>

                      {isLockedPlus ? (
                        <span
                          className="w-6 h-6 rounded-full bg-[#FBE8C2] border border-[#EED39C] text-[#B87E1E] flex items-center justify-center shrink-0"
                          title={t('plus.crownLabel')}
                        >
                          <Crown className="w-3.5 h-3.5 fill-[#F4C44E]" />
                        </span>
                      ) : (
                        <span
                          className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                            isSelected
                              ? 'bg-[#8C65B5] text-white'
                              : 'border border-[#D8CFC2] bg-[#FAF6EF] text-transparent'
                          }`}
                        >
                          <Check className="w-3.5 h-3.5" strokeWidth={2.8} />
                        </span>
                      )}
                    </button>

                    {/* Independent Per-Sound Volume Slider */}
                    {isSelected && !isMissing && (
                      <div className="mt-2.5 pt-2.5 border-t border-[#D8CCE8]/80 flex items-center gap-2.5">
                        <Volume2 className="w-3.5 h-3.5 text-[#8C65B5] shrink-0" />
                        <input
                          type="range"
                          min={0}
                          max={100}
                          step={1}
                          value={Math.round(volume * 100)}
                          onChange={(e) =>
                            handleSoundVolumeChange(track.id, Number(e.target.value) / 100)
                          }
                          aria-label={`${t(track.labelKey)} ${t('relax.volume')}`}
                          className="flex-1 h-1.5 accent-[#8C65B5] cursor-pointer"
                        />
                        <span className="text-[11px] font-semibold text-[#5B3E82] tabular-nums min-w-[34px] text-end">
                          {Math.round(volume * 100)}%
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {/* Optional 15, 30, 60-Minute Relaxation Timer */}
          <section aria-labelledby="relax-timer-heading" className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Timer className="w-4 h-4 text-[#8C65B5] shrink-0" />
                <h3
                  id="relax-timer-heading"
                  className="font-display font-semibold text-sm text-[#363B38]"
                >
                  {t('relax.timerSection')}
                </h3>
              </div>
              {snapshot.timerRemainingSec !== null && (
                <span className="text-xs font-semibold text-[#8C65B5] tabular-nums">
                  {formatRemainingTimer(snapshot.timerRemainingSec)}
                </span>
              )}
            </div>

            <div className="rounded-2xl bg-[#FFFDF9] border border-[#EAE2D6] p-3.5 space-y-2.5">
              <div className="grid grid-cols-4 gap-1.5">
                {RELAXATION_TIMER_OPTIONS.map((minutes) => {
                  const isActive =
                    minutes === 0
                      ? snapshot.timerRemainingSec === null
                      : snapshot.timerRemainingSec !== null &&
                        preferences.timerMinutes === minutes;
                  return (
                    <button
                      key={minutes}
                      type="button"
                      onClick={() => handleSelectTimer(minutes)}
                      className={`min-h-[40px] px-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
                        isActive
                          ? 'bg-[#8C65B5] text-white shadow-xs'
                          : 'bg-[#FAF6EF] text-[#545B57] hover:bg-[#EFEAF7]'
                      }`}
                    >
                      {minutes === 0
                        ? t('relax.timerOff')
                        : t('relax.timerMinutes', { min: minutes })}
                    </button>
                  );
                })}
              </div>
              <p className="text-[11px] text-[#6C736F]">
                {snapshot.timerRemainingSec !== null
                  ? t('relax.timerActiveNote', {
                      time: formatRemainingTimer(snapshot.timerRemainingSec),
                    })
                  : t('relax.timerHint')}
              </p>
            </div>
          </section>

          {/* ASMR Coloring SFX, Completion Sounds & Adjustable Haptics */}
          <section aria-labelledby="relax-effects-heading" className="space-y-2.5">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#8C65B5] shrink-0" />
              <h3
                id="relax-effects-heading"
                className="font-display font-semibold text-sm text-[#363B38]"
              >
                {t('relax.effectsSection')}
              </h3>
            </div>

            <div className="rounded-2xl bg-[#FFFDF9] border border-[#EAE2D6] p-4 space-y-3.5">
              {/* Coloring Sound Effects */}
              <div className="flex items-center justify-between gap-3">
                <label className="flex items-center gap-2.5 cursor-pointer flex-1 min-w-0">
                  <input
                    type="checkbox"
                    checked={preferences.coloringSfxEnabled}
                    onChange={(e) =>
                      onUpdatePreferences({ coloringSfxEnabled: e.target.checked })
                    }
                    className="w-4 h-4 accent-[#8C65B5] rounded shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[#363B38] truncate">
                      {t('relax.coloringSfx')}
                    </div>
                    <div className="text-[11px] text-[#6C736F] truncate">
                      {t('relax.coloringSfxDesc')}
                    </div>
                  </div>
                </label>
                <button
                  type="button"
                  onClick={() => playPaintSound('watercolor', preferences.masterVolume)}
                  className="min-h-[36px] px-3 rounded-xl bg-[#FAF6EF] border border-[#EAE2D6] text-[11px] font-semibold text-[#545B57] hover:bg-[#EFEAF7] hover:text-[#5B3E82] whitespace-nowrap shrink-0 transition-colors"
                >
                  {t('relax.testSound')}
                </button>
              </div>

              {/* Completion Sounds */}
              <div className="pt-3 border-t border-[#EFE8DD] flex items-center justify-between gap-3">
                <label className="flex items-center gap-2.5 cursor-pointer flex-1 min-w-0">
                  <input
                    type="checkbox"
                    checked={preferences.completionSoundEnabled}
                    onChange={(e) =>
                      onUpdatePreferences({ completionSoundEnabled: e.target.checked })
                    }
                    className="w-4 h-4 accent-[#8C65B5] rounded shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[#363B38] truncate">
                      {t('relax.completionSound')}
                    </div>
                    <div className="text-[11px] text-[#6C736F] truncate">
                      {t('relax.completionSoundDesc')}
                    </div>
                  </div>
                </label>
                <button
                  type="button"
                  onClick={() => playCompletionChime(preferences.masterVolume)}
                  className="min-h-[36px] px-3 rounded-xl bg-[#FAF6EF] border border-[#EAE2D6] text-[11px] font-semibold text-[#545B57] hover:bg-[#EFEAF7] hover:text-[#5B3E82] whitespace-nowrap shrink-0 transition-colors"
                >
                  {t('relax.testSound')}
                </button>
              </div>

              {/* Adjustable Haptic Feedback */}
              <div className="pt-3 border-t border-[#EFE8DD] space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#363B38] inline-flex items-center gap-1.5">
                    <Vibrate className="w-3.5 h-3.5 text-[#8C65B5]" />
                    <span>{t('relax.hapticStrength')}</span>
                  </span>
                  <span className="text-[11px] text-[#6C736F]">
                    {t(`relax.haptic.${preferences.hapticStrength}`)}
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {HAPTIC_LEVELS.map((level) => {
                    const active = preferences.hapticStrength === level;
                    return (
                      <button
                        key={level}
                        type="button"
                        onClick={() => handleHapticSelect(level)}
                        className={`min-h-[38px] px-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
                          active
                            ? 'bg-[#8C65B5] text-white shadow-xs'
                            : 'bg-[#FAF6EF] text-[#545B57] hover:bg-[#EFEAF7]'
                        }`}
                      >
                        {t(`relax.haptic.${level}`)}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>

          {/* Offline Audio Playback Readiness */}
          <section className="rounded-2xl bg-[#FFFDF9] border border-[#EAE2D6] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[#363B38]">
                {t('relax.offlineTitle')}
              </div>
              <div className="text-[11px] text-[#6C736F] mt-0.5 tabular-nums">
                {t('relax.offlineStatus', {
                  cached: cachedCount,
                  total: AMBIENT_SOUND_TRACKS.length,
                })}
                {' · '}
                {t('relax.backgroundPauseNote')}
              </div>
            </div>
            <button
              type="button"
              disabled={cachingAll}
              onClick={() => void handleCacheAllOffline()}
              className={`min-h-[40px] px-3.5 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                allOfflineReady
                  ? 'bg-[#E9F4EC] text-[#356F49] border border-[#C6E1CE]'
                  : 'bg-[#EFEAF7] text-[#5B3E82] hover:bg-[#E4DCF2]'
              }`}
            >
              {cachingAll ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : allOfflineReady ? (
                <Check className="w-3.5 h-3.5" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              <span>
                {allOfflineReady ? t('relax.offlineReadyBtn') : t('relax.saveOfflineBtn')}
              </span>
            </button>
          </section>
        </div>
      </div>
    </div>
  );
};
