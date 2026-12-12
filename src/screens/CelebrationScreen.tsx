import React, { useEffect, useMemo, useState } from 'react';
import {
  Download,
  Film,
  Heart,
  Loader2,
  Maximize2,
  Pause,
  Play,
  RotateCcw,
  Share2,
  Sparkles,
  Video,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { LivingArtFullscreenModal } from '../components/LivingArtFullscreenModal';
import { TimelapseReplayModal } from '../components/TimelapseReplayModal';
import { PIXEL_TEMPLATES } from '../data/pixelTemplates';
import { SVG_TEMPLATES } from '../data/svgTemplates';
import { exportArtworkAsPng, shareCompletedArtwork } from '../engine/exportArtworkPng';
import {
  exportLivingArtworkVideo,
  getLivingVideoExportCapability,
} from '../engine/exportLivingVideo';
import { livingAmbientAudio } from '../engine/livingAmbientAudio';
import { decodePixelMask } from '../engine/pixelBitset';
import { PixelColorCanvas } from '../engine/PixelColorCanvas';
import { SvgColorCanvas } from '../engine/SvgColorCanvas';
import { WorldObjectThumbnail } from '../engine/worldAssets';
import { useTranslation } from '../i18n/I18nContext';
import { Artwork, ArtworkProgress, LivingAmbientSoundId, WorldId } from '../types';

export interface CelebrationWorldReward {
  worldId: WorldId;
  worldNameKey: string;
  objectNameKey: string;
  assetKey: string;
}

interface CelebrationScreenProps {
  artwork: Artwork;
  progress?: ArtworkProgress;
  worldReward?: CelebrationWorldReward | null;
  onViewWorld?: (worldId: WorldId) => void;
  onClose: () => void;
  onSaveToCollection: (artworkId: string) => void;
  onNotify: (msg: string) => void;
}

export const CelebrationScreen: React.FC<CelebrationScreenProps> = ({
  artwork,
  progress,
  worldReward,
  onViewWorld,
  onClose,
  onSaveToCollection,
  onNotify,
}) => {
  const { t, getArtworkTitle } = useTranslation();
  const artworkTitle = getArtworkTitle(artwork);

  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  const [isPlaying, setIsPlaying] = useState(!prefersReducedMotion);
  const [replayKey, setReplayKey] = useState(0);
  const [fullscreenOpen, setFullscreenOpen] = useState(false);
  const [timelapseOpen, setTimelapseOpen] = useState(false);
  const [savedNotice, setSavedNotice] = useState(progress?.savedToCollection ?? false);
  const [ambientEnabled, setAmbientEnabled] = useState(false);
  const [ambientVolume, setAmbientVolume] = useState(0.55);
  const [isExportingVideo, setIsExportingVideo] = useState(false);

  const filled = progress?.filled ?? {};
  const isPixel = artwork.canvasType === 'pixel';
  const isLivingArtwork = artwork.mode === 'living';
  const svgTemplate = !isPixel ? SVG_TEMPLATES[artwork.templateId] : undefined;
  const pixelTemplate = isPixel ? PIXEL_TEMPLATES[artwork.templateId] : undefined;

  const ambientSoundId: LivingAmbientSoundId | undefined = isLivingArtwork
    ? artwork.livingAmbientSound ?? svgTemplate?.livingAnimations?.ambientSound ?? 'fireplace'
    : undefined;

  const videoCapability = useMemo(
    () => (isLivingArtwork && !isPixel ? getLivingVideoExportCapability() : null),
    [isLivingArtwork, isPixel]
  );

  // Cleanly stop scene ambient audio on unmount or artwork switch
  useEffect(() => {
    return () => {
      livingAmbientAudio.stop();
    };
  }, [artwork.id]);

  // Keep scene ambient sound synchronized with play/pause state & volume
  useEffect(() => {
    if (!ambientSoundId || !ambientEnabled) {
      livingAmbientAudio.stop();
      return;
    }
    if (!isPlaying) {
      livingAmbientAudio.pause();
    } else {
      livingAmbientAudio.start(ambientSoundId, ambientVolume);
    }
  }, [ambientEnabled, ambientSoundId, ambientVolume, isPlaying]);

  const pixelMask = useMemo(() => {
    if (!isPixel || !pixelTemplate) return new Uint8Array(0);
    return decodePixelMask(
      progress?.pixelMask,
      pixelTemplate.pixels.length,
      progress?.filled,
      pixelTemplate.size
    );
  }, [isPixel, pixelTemplate, progress?.filled, progress?.pixelMask]);

  const handleToggleAmbientSound = () => {
    if (!ambientSoundId) return;
    setAmbientEnabled((prev) => {
      const next = !prev;
      if (next) {
        livingAmbientAudio.start(ambientSoundId, ambientVolume);
      } else {
        livingAmbientAudio.stop();
      }
      return next;
    });
  };

  const handleAmbientVolumeChange = (nextVol: number) => {
    setAmbientVolume(nextVol);
    livingAmbientAudio.setVolume(nextVol);
  };

  const handleReplay = () => {
    setIsPlaying(true);
    setReplayKey((k) => k + 1);
  };

  const handleSavePng = async () => {
    const ok = await exportArtworkAsPng(
      artwork,
      filled,
      `colorlune-${artwork.id}`,
      isPixel ? pixelMask : undefined,
      progress?.regionStyles
    );
    if (ok) {
      onNotify(t('celebration.savedToast'));
    }
  };

  const handleExportVideo = async () => {
    if (isExportingVideo) return;
    if (!videoCapability?.supported) {
      onNotify(t('living.videoUnsupportedToast'));
      return;
    }
    setIsExportingVideo(true);
    onNotify(t('living.videoRecordingToast'));
    try {
      const res = await exportLivingArtworkVideo(
        artwork,
        filled,
        `colorlune-living-${artwork.baseArtworkId ?? artwork.id}`
      );
      if (res.ok && res.formatLabel) {
        onNotify(t('living.videoSavedToast', { format: res.formatLabel }));
      } else if (res.reason === 'unsupported') {
        onNotify(t('living.videoUnsupportedToast'));
      } else {
        onNotify(t('living.videoFailedToast'));
      }
    } finally {
      setIsExportingVideo(false);
    }
  };

  const handleShare = async () => {
    const outcome = await shareCompletedArtwork(
      artwork,
      artworkTitle,
      filled,
      isPixel ? pixelMask : undefined,
      progress?.regionStyles,
      t('celebration.shareText', { title: artworkTitle })
    );
    if (outcome === 'copied') {
      onNotify(t('celebration.sharedToast'));
    }
  };

  const handleAddCollection = () => {
    onSaveToCollection(artwork.id);
    setSavedNotice(true);
    onNotify(t('celebration.addedToast'));
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-gradient-to-b from-[#FAF6EF] via-[#F7EFEA] to-[#F3E9F5] text-[#363B38] pt-safe pb-safe">
      <div className="min-h-dvh max-w-lg mx-auto px-5 py-6 flex flex-col justify-between">
        {/* Top Close & Congratulations Header */}
        <div className="relative text-center pt-2">
          <button
            type="button"
            onClick={() => {
              livingAmbientAudio.stop();
              onClose();
            }}
            aria-label={t('action.close')}
            className="absolute end-0 top-0 min-h-[44px] min-w-[44px] rounded-full bg-[#FFFDF9] border border-[#EAE2D6] shadow-cozy-sm flex items-center justify-center text-[#545B57] hover:bg-[#F3ECE1] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#8C65B5] max-w-[75%]">
            <Sparkles className="w-4 h-4 shrink-0" />
            <span className="truncate">{artworkTitle}</span>
          </div>
          <h1 className="mt-1 font-display font-bold text-3xl text-[#363B38]">
            {t('celebration.title')}
          </h1>
          <p className="mt-1 text-sm text-[#6C736F]">
            {isLivingArtwork ? t('celebration.livingSubtitle') : t('celebration.subtitle')}
          </p>
        </div>

        {/* Radiant Completed Artwork Showcase + Living Art Playback & Ambient Sound Bar */}
        <div className="my-4 flex-1 flex flex-col items-center justify-center gap-3">
          <div
            dir="ltr"
            className="w-full max-w-[360px] rounded-[32px] bg-[#FFFDF9] p-3.5 shadow-cozy-lg border border-[#EAE2D6]/90"
          >
            <div className="aspect-[5/6] w-full flex items-center justify-center">
              {isPixel && pixelTemplate ? (
                <div className="w-full aspect-square p-2 rounded-[22px] overflow-hidden bg-[#FAF6EF]">
                  <PixelColorCanvas
                    artwork={pixelTemplate}
                    mask={pixelMask}
                    selectedColorNumber={1}
                    showNumbers={false}
                    isCompleted
                    readOnly
                    hintPixelIndex={null}
                    onCommitStroke={() => {}}
                    ariaLabel={t('studio.pixelCanvasAria', { title: artworkTitle })}
                  />
                </div>
              ) : svgTemplate ? (
                <SvgColorCanvas
                  template={svgTemplate}
                  mode={artwork.mode}
                  filled={filled}
                  regionStyles={progress?.regionStyles}
                  selectedColorNumber={1}
                  selectedColorHex="#8C65B5"
                  showNumbers={false}
                  livingMotion
                  livingPaused={!isPlaying}
                  livingReplayKey={replayKey}
                  animationsEnabled={false}
                  hintRegionId={null}
                  didDragRecently={() => true}
                  onFillRegion={() => {}}
                  ariaLabel={t('studio.canvasAria', { title: artworkTitle })}
                />
              ) : null}
            </div>
          </div>

          {/* Dedicated Play / Pause / Replay / Fullscreen Controls for SVG Living Art */}
          {!isPixel && svgTemplate && (
            <div
              className="w-full max-w-[360px] flex items-center justify-center gap-2"
              role="group"
              aria-label={t('studio.livingControlsAria')}
            >
              <button
                type="button"
                onClick={() => setIsPlaying((v) => !v)}
                className={`flex-1 min-w-0 min-h-[44px] px-2.5 rounded-2xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 border shadow-cozy-sm active:scale-95 transition-all ${
                  isPlaying
                    ? 'bg-[#EFEAF7] border-[#C7BCD9] text-[#8C65B5]'
                    : 'bg-[#8C65B5] border-[#8C65B5] text-white'
                }`}
              >
                {isPlaying ? (
                  <Pause className="w-4 h-4 shrink-0" />
                ) : (
                  <Play className="w-4 h-4 shrink-0" />
                )}
                <span className="truncate">
                  {isPlaying ? t('celebration.pause') : t('celebration.animate')}
                </span>
              </button>

              <button
                type="button"
                onClick={handleReplay}
                className="flex-1 min-w-0 min-h-[44px] px-2.5 rounded-2xl bg-[#FFFDF9] hover:bg-[#F3ECE1] border border-[#EAE2D6] shadow-cozy-sm text-xs font-semibold text-[#545B57] inline-flex items-center justify-center gap-1.5 active:scale-95 transition-all"
              >
                <RotateCcw className="w-4 h-4 text-[#8C65B5] shrink-0" />
                <span className="truncate">{t('celebration.replay')}</span>
              </button>

              <button
                type="button"
                onClick={() => setFullscreenOpen(true)}
                className="flex-1 min-w-0 min-h-[44px] px-2.5 rounded-2xl bg-[#FFFDF9] hover:bg-[#F3ECE1] border border-[#EAE2D6] shadow-cozy-sm text-xs font-semibold text-[#545B57] inline-flex items-center justify-center gap-1.5 active:scale-95 transition-all"
              >
                <Maximize2 className="w-4 h-4 text-[#8C65B5] shrink-0" />
                <span className="truncate">{t('celebration.fullscreen')}</span>
              </button>
            </div>
          )}

          {/* Optional Scene-Specific Relaxing Ambient Audio Strip */}
          {ambientSoundId && (
            <div className="w-full max-w-[360px] rounded-2xl bg-[#FFFDF9] border border-[#EAE2D6] shadow-cozy-sm px-3 py-2 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={handleToggleAmbientSound}
                className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                  ambientEnabled
                    ? 'bg-[#8C65B5] text-white'
                    : 'bg-[#FAF6EF] text-[#545B57] hover:bg-[#EFE8DD]'
                }`}
              >
                {ambientEnabled ? (
                  <Volume2 className="w-4 h-4 shrink-0" />
                ) : (
                  <VolumeX className="w-4 h-4 shrink-0" />
                )}
                <span>{t(`living.sound.${ambientSoundId}`)}</span>
              </button>

              <div className="flex-1 flex items-center gap-2 min-w-0">
                <input
                  type="range"
                  min={0.05}
                  max={1}
                  step={0.05}
                  value={ambientVolume}
                  disabled={!ambientEnabled}
                  onChange={(e) => handleAmbientVolumeChange(Number(e.target.value))}
                  aria-label={t('living.soundVolume')}
                  className="w-full accent-[#8C65B5] disabled:opacity-35 cursor-pointer"
                />
                <span className="text-[11px] font-semibold text-[#6C736F] tabular-nums w-8 text-end shrink-0">
                  {Math.round(ambientVolume * 100)}%
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Timelapse, Save PNG, Animated Video (honest format), Share + Primary World / Collection CTA */}
        <div className="space-y-3 pb-2">
          {worldReward && onViewWorld && !artwork.isWorldObject && (
            <div className="rounded-[22px] bg-[#FFFDF9] border border-[#EAE2D6] shadow-cozy-sm p-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-12 h-12 rounded-2xl bg-[#EFEAF7] flex items-center justify-center shrink-0">
                  <WorldObjectThumbnail
                    assetKey={worldReward.assetKey}
                    unlocked
                    className="w-10 h-10"
                  />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold text-[#8C65B5] truncate">
                    {t('world.celebrationUnlockTitle', { world: t(worldReward.worldNameKey) })}
                  </p>
                  <p className="font-display font-bold text-sm text-[#363B38] truncate">
                    {t(worldReward.objectNameKey)}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  livingAmbientAudio.stop();
                  onViewWorld(worldReward.worldId);
                }}
                className="min-h-[40px] px-3.5 rounded-xl bg-[#EFEAF7] hover:bg-[#E4DCF2] text-[#8C65B5] text-xs font-semibold whitespace-nowrap shrink-0 active:scale-95 transition-transform"
              >
                {t('world.celebrationViewWorld')}
              </button>
            </div>
          )}

          <div className={`grid gap-2.5 ${isLivingArtwork && !isPixel ? 'grid-cols-4' : 'grid-cols-3'}`}>
            <button
              type="button"
              onClick={() => setTimelapseOpen(true)}
              className="min-w-0 min-h-[68px] rounded-[20px] p-2 bg-[#FFFDF9] hover:bg-[#FAF6EF] border border-[#EAE2D6] shadow-cozy-sm flex flex-col items-center justify-center gap-1 text-[#545B57] text-[11px] sm:text-xs font-semibold transition-all active:scale-95"
            >
              <Film className="w-4 h-4 text-[#8C65B5] shrink-0" />
              <span className="truncate max-w-full">{t('collection.timelapse')}</span>
            </button>

            <button
              type="button"
              onClick={handleSavePng}
              className="min-w-0 min-h-[68px] rounded-[20px] p-2 bg-[#FFFDF9] hover:bg-[#FAF6EF] border border-[#EAE2D6] shadow-cozy-sm flex flex-col items-center justify-center gap-1 text-[#545B57] text-[11px] sm:text-xs font-semibold transition-all active:scale-95"
            >
              <Download className="w-4 h-4 text-[#8C65B5] shrink-0" />
              <span className="truncate max-w-full">{t('celebration.save')}</span>
            </button>

            {isLivingArtwork && !isPixel && (
              <button
                type="button"
                onClick={() => void handleExportVideo()}
                disabled={isExportingVideo}
                title={
                  videoCapability?.supported && videoCapability.formatLabel
                    ? t('living.exportVideoFormat', { format: videoCapability.formatLabel })
                    : t('living.videoUnsupportedToast')
                }
                className={`min-w-0 min-h-[68px] rounded-[20px] p-2 border shadow-cozy-sm flex flex-col items-center justify-center gap-1 text-[11px] sm:text-xs font-semibold transition-all active:scale-95 ${
                  videoCapability?.supported
                    ? 'bg-[#FFFDF9] hover:bg-[#FAF6EF] border-[#EAE2D6] text-[#545B57]'
                    : 'bg-[#F4EFE7] border-[#EAE2D6] text-[#8E9591]'
                }`}
              >
                {isExportingVideo ? (
                  <Loader2 className="w-4 h-4 text-[#8C65B5] animate-spin shrink-0" />
                ) : (
                  <Video className="w-4 h-4 text-[#8C65B5] shrink-0" />
                )}
                <span className="truncate max-w-full">
                  {videoCapability?.formatLabel
                    ? videoCapability.formatLabel
                    : t('living.videoUnavailableShort')}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={handleShare}
              className="min-w-0 min-h-[68px] rounded-[20px] p-2 bg-[#FFFDF9] hover:bg-[#FAF6EF] border border-[#EAE2D6] shadow-cozy-sm flex flex-col items-center justify-center gap-1 text-[#545B57] text-[11px] sm:text-xs font-semibold transition-all active:scale-95"
            >
              <Share2 className="w-4 h-4 text-[#8C65B5] shrink-0" />
              <span className="truncate max-w-full">{t('celebration.share')}</span>
            </button>
          </div>

          {artwork.isWorldObject && worldReward && onViewWorld ? (
            <button
              type="button"
              onClick={() => onViewWorld(worldReward.worldId)}
              className="w-full min-h-[54px] rounded-[22px] bg-[#8C65B5] hover:bg-[#744E9D] text-white font-display font-semibold text-base shadow-cozy flex items-center justify-center gap-2 transition-all active:scale-[0.99]"
            >
              <Sparkles className="w-4 h-4" />
              <span>{t('world.addToMyWorld')}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleAddCollection}
              className="w-full min-h-[54px] rounded-[22px] bg-[#8C65B5] hover:bg-[#744E9D] text-white font-display font-semibold text-base shadow-cozy flex items-center justify-center gap-2 transition-all active:scale-[0.99]"
            >
              <span>
                {savedNotice
                  ? t('celebration.inCollection')
                  : t('celebration.addToCollection')}
              </span>
              <Heart className={`w-4 h-4 ${savedNotice ? 'fill-white' : ''}`} />
            </button>
          )}
        </div>
      </div>

      {svgTemplate && (
        <LivingArtFullscreenModal
          open={fullscreenOpen}
          artwork={artwork}
          template={svgTemplate}
          filled={filled}
          regionStyles={progress?.regionStyles}
          isPlaying={isPlaying}
          replayKey={replayKey}
          ambientSoundId={ambientSoundId}
          ambientSoundEnabled={ambientEnabled}
          ambientSoundVolume={ambientVolume}
          onToggleAmbientSound={handleToggleAmbientSound}
          onChangeAmbientVolume={handleAmbientVolumeChange}
          onTogglePlay={() => setIsPlaying((v) => !v)}
          onReplay={handleReplay}
          onClose={() => setFullscreenOpen(false)}
        />
      )}

      <TimelapseReplayModal
        open={timelapseOpen}
        artwork={artwork}
        progress={progress}
        onClose={() => setTimelapseOpen(false)}
      />
    </div>
  );
};
