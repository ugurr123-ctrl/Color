import React, { useEffect, useState } from 'react';
import {
  Eye,
  EyeOff,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { SvgColorCanvas } from '../engine/SvgColorCanvas';
import { useTranslation } from '../i18n/I18nContext';
import {
  ArtPaintStyle,
  Artwork,
  LivingAmbientSoundId,
  SvgCanvasTemplate,
} from '../types';

interface LivingArtFullscreenModalProps {
  open: boolean;
  artwork: Artwork;
  template: SvgCanvasTemplate;
  filled: Record<string, string>;
  regionStyles?: Record<string, ArtPaintStyle>;
  isPlaying: boolean;
  replayKey: number;
  ambientSoundId?: LivingAmbientSoundId;
  ambientSoundEnabled?: boolean;
  ambientSoundVolume?: number;
  onToggleAmbientSound?: () => void;
  onChangeAmbientVolume?: (volume: number) => void;
  onTogglePlay: () => void;
  onReplay: () => void;
  onClose: () => void;
}

/**
 * Immersive edge-to-edge Living Art fullscreen theater with Play, Pause, Replay,
 * Hide/Show UI Controls, Scene Ambient Audio Toggle + Volume, and Exit Fullscreen.
 */
export const LivingArtFullscreenModal: React.FC<LivingArtFullscreenModalProps> = ({
  open,
  artwork,
  template,
  filled,
  regionStyles,
  isPlaying,
  replayKey,
  ambientSoundId,
  ambientSoundEnabled = false,
  ambientSoundVolume = 0.55,
  onToggleAmbientSound,
  onChangeAmbientVolume,
  onTogglePlay,
  onReplay,
  onClose,
}) => {
  const { t, getArtworkTitle } = useTranslation();
  const artworkTitle = getArtworkTitle(artwork);
  const [controlsVisible, setControlsVisible] = useState(true);

  useEffect(() => {
    if (!open) return;
    setControlsVisible(true);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === ' ') {
        e.preventDefault();
        onTogglePlay();
      } else if (e.key.toLowerCase() === 'r') {
        e.preventDefault();
        onReplay();
      } else if (e.key.toLowerCase() === 'h') {
        e.preventDefault();
        setControlsVisible((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose, onReplay, onTogglePlay]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[70] bg-[#1F1C29] text-[#FAF6EF] flex flex-col pt-safe pb-safe select-none"
      role="dialog"
      aria-modal="true"
      aria-label={`${artworkTitle} — ${t('celebration.fullscreen')}`}
    >
      {/* Top Overlay Header */}
      <div
        className={`shrink-0 px-4 sm:px-6 py-3 flex items-center justify-between gap-3 transition-opacity duration-200 ${
          controlsVisible ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      >
        <div className="min-w-0">
          <h2 className="font-display font-bold text-base sm:text-lg text-[#FAF6EF] truncate">
            {artworkTitle}
          </h2>
          <p className="text-xs text-[#C7BCD9] truncate">
            {t(`mode.${artwork.mode}`)}
            {ambientSoundId ? ` · ${t(`living.sound.${ambientSoundId}`)}` : ''}
            {' · '}
            {t('living.tapToToggleControls')}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setControlsVisible(false)}
            aria-label={t('living.hideControls')}
            title={t('living.hideControls')}
            className="min-h-[44px] min-w-[44px] px-3 rounded-full bg-white/12 hover:bg-white/20 text-[#FAF6EF] text-xs font-semibold inline-flex items-center justify-center gap-1.5 backdrop-blur-md active:scale-95 transition-all"
          >
            <EyeOff className="w-4 h-4" />
            <span className="hidden sm:inline">{t('living.hideControls')}</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label={t('celebration.exitFullscreen')}
            className="min-h-[44px] min-w-[44px] px-3.5 rounded-full bg-white/12 hover:bg-white/20 text-[#FAF6EF] text-xs font-semibold inline-flex items-center justify-center gap-1.5 backdrop-blur-md active:scale-95 transition-all shrink-0"
          >
            <Minimize2 className="w-4 h-4" />
            <span className="hidden sm:inline">{t('celebration.exitFullscreen')}</span>
          </button>
        </div>
      </div>

      {/* Main Fullscreen Animated Artwork Canvas */}
      <div
        onClick={() => setControlsVisible((v) => !v)}
        className="relative flex-1 min-h-0 flex items-center justify-center px-3 sm:px-8 py-2 cursor-pointer"
      >
        <div
          dir="ltr"
          className="w-full h-full max-w-[min(88vw,640px)] max-h-[min(78dvh,760px)] aspect-[5/6] rounded-[32px] bg-[#FAF6EF] p-2.5 sm:p-4 shadow-[0_24px_80px_-20px_rgba(0,0,0,0.65)] flex items-center justify-center"
        >
          <SvgColorCanvas
            template={template}
            mode={artwork.mode}
            filled={filled}
            regionStyles={regionStyles}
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
        </div>

        {/* Quiet Corner Restore Button When UI Controls Are Hidden */}
        {!controlsVisible && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setControlsVisible(true);
            }}
            aria-label={t('living.showControls')}
            className="fixed bottom-5 end-5 min-h-[44px] px-3.5 rounded-full bg-black/45 hover:bg-black/65 text-[#FAF6EF]/90 text-xs font-semibold inline-flex items-center gap-1.5 backdrop-blur-md border border-white/15 transition-all"
          >
            <Eye className="w-4 h-4" />
            <span>{t('living.showControls')}</span>
          </button>
        )}
      </div>

      {/* Bottom Floating Playback + Ambient Sound Controls */}
      <div
        className={`shrink-0 px-4 pb-5 pt-2 flex flex-col items-center gap-2.5 transition-opacity duration-200 ${
          controlsVisible ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      >
        {ambientSoundId && onToggleAmbientSound && (
          <div className="inline-flex items-center gap-2.5 px-3.5 py-1.5 rounded-full bg-white/10 backdrop-blur-md border border-white/15 max-w-full">
            <button
              type="button"
              onClick={onToggleAmbientSound}
              aria-label={
                ambientSoundEnabled
                  ? t('living.soundMute')
                  : t('living.soundPlay', { sound: t(`living.sound.${ambientSoundId}`) })
              }
              className={`min-h-[36px] px-3 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                ambientSoundEnabled
                  ? 'bg-[#8C65B5] text-white'
                  : 'bg-white/10 text-[#FAF6EF] hover:bg-white/20'
              }`}
            >
              {ambientSoundEnabled ? (
                <Volume2 className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <VolumeX className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>{t(`living.sound.${ambientSoundId}`)}</span>
            </button>

            {ambientSoundEnabled && onChangeAmbientVolume && (
              <input
                type="range"
                min={0.05}
                max={1}
                step={0.05}
                value={ambientSoundVolume}
                onChange={(e) => onChangeAmbientVolume(Number(e.target.value))}
                aria-label={t('living.soundVolume')}
                className="w-24 sm:w-28 accent-[#C7BCD9] cursor-pointer"
              />
            )}
          </div>
        )}

        <div className="inline-flex items-center gap-2 p-1.5 rounded-full bg-white/10 backdrop-blur-md border border-white/15">
          <button
            type="button"
            onClick={onTogglePlay}
            className="min-h-[44px] px-5 rounded-full bg-[#8C65B5] hover:bg-[#9D76C6] text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 active:scale-95 transition-all whitespace-nowrap"
          >
            {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            <span>{isPlaying ? t('celebration.pause') : t('celebration.animate')}</span>
          </button>

          <button
            type="button"
            onClick={onReplay}
            aria-label={t('celebration.replay')}
            className="min-h-[44px] px-4 rounded-full bg-white/10 hover:bg-white/18 text-[#FAF6EF] text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 active:scale-95 transition-all whitespace-nowrap"
          >
            <RotateCcw className="w-4 h-4" />
            <span>{t('celebration.replay')}</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label={t('celebration.exitFullscreen')}
            className="min-h-[44px] min-w-[44px] rounded-full bg-white/10 hover:bg-white/18 text-[#FAF6EF] inline-flex items-center justify-center active:scale-95 transition-all"
          >
            <Minimize2 className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
