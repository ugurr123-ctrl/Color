import React, { useEffect, useRef, useState } from 'react';
import {
  Download,
  Minimize2,
  Moon,
  Pause,
  Play,
  RotateCcw,
  Share2,
  Sun,
  Volume2,
  VolumeX,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { exportWorldAsPng, shareWorldSnapshot } from '../engine/exportWorldPng';
import { IsometricWorldCanvas } from '../engine/IsometricWorldCanvas';
import { useCanvasViewport } from '../engine/useCanvasViewport';
import { useTranslation } from '../i18n/I18nContext';
import { WorldConfig, WorldTimeOfDay } from '../types';

interface WorldFullscreenModalProps {
  open: boolean;
  world: WorldConfig;
  unlockedIds: Set<string>;
  hiddenIds: Set<string>;
  unlockedCount: number;
  completionPercent: number;
  timeOfDay: WorldTimeOfDay;
  ambientPaused: boolean;
  soundEnabled: boolean;
  onToggleTimeOfDay: () => void;
  onToggleAmbient: () => void;
  onToggleSound: () => void;
  onClose: () => void;
  onNotify: (msg: string) => void;
}

export const WorldFullscreenModal: React.FC<WorldFullscreenModalProps> = ({
  open,
  world,
  unlockedIds,
  hiddenIds,
  unlockedCount,
  completionPercent,
  timeOfDay,
  ambientPaused,
  soundEnabled,
  onToggleTimeOfDay,
  onToggleAmbient,
  onToggleSound,
  onClose,
  onNotify,
}) => {
  const { t } = useTranslation();
  const [controlsVisible, setControlsVisible] = useState(true);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const viewport = useCanvasViewport(viewportRef, {
    minScale: 1,
    maxScale: 4,
    strictBounds: true,
    active: open,
  });

  useEffect(() => {
    if (!open) return;
    viewport.resetView();
    setControlsVisible(true);

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === ' ') {
        e.preventDefault();
        onToggleAmbient();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, onClose, onToggleAmbient]);

  if (!open) return null;

  const worldTitle = t(world.nameKey);
  const isDarkSky = Boolean(world.theme.isNight) || timeOfDay === 'night';

  const handleSave = async () => {
    const ok = await exportWorldAsPng(
      world,
      unlockedIds,
      hiddenIds,
      worldTitle,
      completionPercent,
      `colorlune-${world.id}-${timeOfDay}`,
      timeOfDay
    );
    if (ok) {
      onNotify(t('world.savedToast'));
    }
  };

  const handleShare = async () => {
    const outcome = await shareWorldSnapshot(
      world,
      unlockedIds,
      hiddenIds,
      worldTitle,
      completionPercent,
      t('world.shareText', { world: worldTitle, percent: completionPercent }),
      timeOfDay
    );
    if (outcome === 'copied') {
      onNotify(t('world.sharedToast'));
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex flex-col pt-safe pb-safe transition-colors duration-500"
      style={{
        background: isDarkSky
          ? 'linear-gradient(180deg, #15203B 0%, #1F2D52 100%)'
          : `linear-gradient(180deg, ${world.theme.skyTop} 0%, ${world.theme.skyBottom} 100%)`,
      }}
      role="dialog"
      aria-modal="true"
      aria-label={worldTitle}
    >
      {/* Top Bar */}
      <div
        className={`flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 transition-opacity duration-200 ${
          controlsVisible ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      >
        <div className="min-w-0">
          <h2
            className={`font-display font-bold text-lg sm:text-xl truncate ${
              isDarkSky ? 'text-[#FFFDF9]' : 'text-[#363B38]'
            }`}
          >
            {worldTitle}
          </h2>
          <p
            className={`text-xs tabular-nums ${
              isDarkSky ? 'text-[#C9D6E8]' : 'text-[#6C736F]'
            }`}
          >
            {t('world.progressSummary', {
              unlocked: unlockedCount,
              total: world.objects.length,
              percent: completionPercent,
            })}
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label={t('celebration.exitFullscreen')}
          className="min-h-[44px] min-w-[44px] rounded-full bg-[#FFFDF9]/92 hover:bg-[#FFFDF9] border border-[#EAE2D6] shadow-cozy-sm flex items-center justify-center text-[#363B38] active:scale-95 transition-transform"
        >
          <Minimize2 className="w-5 h-5" />
        </button>
      </div>

      {/* Interactive Zoomable & Pannable Fullscreen Diorama */}
      <div
        className="flex-1 flex items-center justify-center overflow-hidden px-3 sm:px-8"
        onClick={() => {
          if (!viewport.didDragRecently()) {
            setControlsVisible((v) => !v);
          }
        }}
      >
        <div
          ref={viewportRef}
          {...viewport.bind}
          className={`w-full max-w-[700px] aspect-square rounded-[28px] overflow-hidden shadow-cozy-lg select-none touch-none ${
            viewport.transform.scale > 1.01
              ? 'cursor-grab active:cursor-grabbing'
              : 'cursor-default'
          }`}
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
              world={world}
              unlockedIds={unlockedIds}
              hiddenIds={hiddenIds}
              selectedObjectId={null}
              animatingUnlockId={null}
              timeOfDay={timeOfDay}
              ambientPaused={ambientPaused}
              interactive={false}
              ariaLabel={t('world.canvasAria', { name: worldTitle })}
              svgRef={svgRef}
            />
          </div>
        </div>
      </div>

      {/* Floating Bottom Controls */}
      <div
        className={`px-4 pb-5 pt-2 flex flex-col items-center gap-2 transition-opacity duration-200 ${
          controlsVisible ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      >
        <div className="inline-flex max-w-full overflow-x-auto no-scrollbar items-center gap-1.5 rounded-full bg-[#FFFDF9]/94 backdrop-blur-md border border-[#EAE2D6] shadow-cozy px-2.5 py-2">
          <button
            type="button"
            onClick={onToggleTimeOfDay}
            className="min-h-[40px] px-3 rounded-full bg-[#FAF6EF] hover:bg-[#F1E9DD] text-[#363B38] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap active:scale-95 transition-transform"
          >
            {timeOfDay === 'night' ? (
              <Sun className="w-4 h-4 text-[#D99B38]" />
            ) : (
              <Moon className="w-4 h-4 text-[#8C65B5]" />
            )}
            <span>{timeOfDay === 'night' ? t('world.dayMode') : t('world.nightMode')}</span>
          </button>

          <button
            type="button"
            onClick={onToggleSound}
            aria-label={t('world.ambientSound')}
            className={`min-h-[40px] min-w-[40px] px-2.5 rounded-full text-xs font-semibold inline-flex items-center justify-center gap-1 whitespace-nowrap active:scale-95 transition-transform ${
              soundEnabled
                ? 'bg-[#EFEAF7] text-[#8C65B5]'
                : 'bg-[#FAF6EF] text-[#545B57] hover:bg-[#F1E9DD]'
            }`}
          >
            {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={onToggleAmbient}
            aria-label={ambientPaused ? t('celebration.animate') : t('celebration.pause')}
            className="min-h-[40px] min-w-[40px] px-2.5 rounded-full bg-[#EFEAF7] hover:bg-[#E4DCF2] text-[#8C65B5] text-xs font-semibold inline-flex items-center justify-center active:scale-95 transition-transform"
          >
            {ambientPaused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={viewport.zoomIn}
            aria-label={t('world.zoomIn')}
            className="min-h-[40px] min-w-[40px] rounded-full bg-[#FAF6EF] hover:bg-[#F1E9DD] text-[#363B38] inline-flex items-center justify-center active:scale-95 transition-transform"
          >
            <ZoomIn className="w-4 h-4 text-[#8C65B5]" />
          </button>

          <button
            type="button"
            onClick={viewport.zoomOut}
            aria-label={t('world.zoomOut')}
            className="min-h-[40px] min-w-[40px] rounded-full bg-[#FAF6EF] hover:bg-[#F1E9DD] text-[#363B38] inline-flex items-center justify-center active:scale-95 transition-transform"
          >
            <ZoomOut className="w-4 h-4 text-[#8C65B5]" />
          </button>

          {viewport.transform.scale > 1.05 && (
            <button
              type="button"
              onClick={viewport.resetView}
              aria-label={t('world.resetCamera')}
              className="min-h-[40px] min-w-[40px] rounded-full bg-[#FAF6EF] hover:bg-[#F1E9DD] text-[#363B38] inline-flex items-center justify-center active:scale-95 transition-transform"
            >
              <RotateCcw className="w-4 h-4 text-[#8C65B5]" />
            </button>
          )}

          <button
            type="button"
            onClick={handleSave}
            className="min-h-[40px] px-3 rounded-full bg-[#FAF6EF] hover:bg-[#F1E9DD] text-[#363B38] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap active:scale-95 transition-transform"
          >
            <Download className="w-4 h-4 text-[#8C65B5]" />
            <span>{t('celebration.save')}</span>
          </button>

          <button
            type="button"
            onClick={handleShare}
            className="min-h-[40px] px-3.5 rounded-full bg-[#8C65B5] hover:bg-[#744E9D] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap active:scale-95 transition-transform"
          >
            <Share2 className="w-4 h-4" />
            <span>{t('celebration.share')}</span>
          </button>
        </div>

        <p className={`text-[11px] ${isDarkSky ? 'text-[#C9D6E8]/85' : 'text-[#6C736F]'}`}>
          {t('living.tapToToggleControls')}
        </p>
      </div>
    </div>
  );
};
