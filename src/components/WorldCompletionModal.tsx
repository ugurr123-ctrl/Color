import React, { useEffect } from 'react';
import { Award, Download, Maximize2, Moon, Share2, Sparkles, Sun, X } from 'lucide-react';
import { exportWorldAsPng, shareWorldSnapshot } from '../engine/exportWorldPng';
import { IsometricWorldCanvas } from '../engine/IsometricWorldCanvas';
import { useTranslation } from '../i18n/I18nContext';
import { WorldConfig, WorldTimeOfDay } from '../types';

interface WorldCompletionModalProps {
  open: boolean;
  world: WorldConfig;
  unlockedIds: Set<string>;
  hiddenIds: Set<string>;
  timeOfDay: WorldTimeOfDay;
  onToggleTimeOfDay: () => void;
  onOpenFullscreen: () => void;
  onClose: () => void;
  onNotify: (msg: string) => void;
}

export const WorldCompletionModal: React.FC<WorldCompletionModalProps> = ({
  open,
  world,
  unlockedIds,
  hiddenIds,
  timeOfDay,
  onToggleTimeOfDay,
  onOpenFullscreen,
  onClose,
  onNotify,
}) => {
  const { t } = useTranslation();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const worldTitle = t(world.nameKey);

  const handleSave = async () => {
    const ok = await exportWorldAsPng(
      world,
      unlockedIds,
      hiddenIds,
      worldTitle,
      100,
      `colorlune-${world.id}-completed`,
      timeOfDay
    );
    if (ok) onNotify(t('world.savedToast'));
  };

  const handleShare = async () => {
    const outcome = await shareWorldSnapshot(
      world,
      unlockedIds,
      hiddenIds,
      worldTitle,
      100,
      t('world.shareText', { world: worldTitle, percent: 100 }),
      timeOfDay
    );
    if (outcome === 'copied') onNotify(t('world.sharedToast'));
  };

  return (
    <div
      className="fixed inset-0 z-[65] bg-[#2D2936]/55 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={t('world.completeCelebrationTitle')}
    >
      <div className="relative w-full max-w-md rounded-[30px] bg-[#FFFDF9] border border-[#EAE2D6] shadow-cozy-lg p-5 sm:p-6 space-y-4 text-center">
        <button
          type="button"
          onClick={onClose}
          aria-label={t('action.close')}
          className="absolute top-4 end-4 min-h-[40px] min-w-[40px] rounded-full bg-[#FAF6EF] hover:bg-[#F1E9DD] border border-[#EAE2D6] flex items-center justify-center text-[#545B57]"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="pt-1 space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#8C65B5]">
            <Award className="w-4 h-4" />
            <span>{t(world.completionBadgeKey)}</span>
          </div>
          <h2 className="font-display font-bold text-2xl text-[#363B38]">
            {t('world.completeCelebrationTitle')}
          </h2>
          <p className="text-xs text-[#6C736F] leading-relaxed">
            {t('world.completeCelebrationSubtitle', { name: worldTitle })}
          </p>
        </div>

        {/* Animated Complete Miniature Diorama Showcase */}
        <div
          dir="ltr"
          className="relative aspect-square w-full max-w-[300px] mx-auto rounded-[24px] overflow-hidden border border-[#EAE2D6] shadow-cozy-sm"
        >
          <IsometricWorldCanvas
            world={world}
            unlockedIds={unlockedIds}
            hiddenIds={hiddenIds}
            selectedObjectId={null}
            animatingUnlockId={null}
            timeOfDay={timeOfDay}
            ambientPaused={false}
            interactive={false}
            ariaLabel={t('world.canvasAria', { name: worldTitle })}
          />
          <button
            type="button"
            onClick={onToggleTimeOfDay}
            aria-label={timeOfDay === 'night' ? t('world.dayMode') : t('world.nightMode')}
            className="absolute bottom-2.5 end-2.5 min-h-[38px] min-w-[38px] rounded-full bg-[#FFFDF9]/92 hover:bg-[#FFFDF9] border border-[#EAE2D6] shadow-cozy-sm flex items-center justify-center text-[#363B38]"
          >
            {timeOfDay === 'night' ? (
              <Sun className="w-4 h-4 text-[#D99B38]" />
            ) : (
              <Moon className="w-4 h-4 text-[#8C65B5]" />
            )}
          </button>
        </div>

        <p className="text-xs font-medium text-[#4D8A65] inline-flex items-center justify-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5" />
          <span>{t('world.addedToCompletedWorlds')}</span>
        </p>

        {/* Reward Actions */}
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={onOpenFullscreen}
            className="min-h-[46px] px-2 rounded-2xl bg-[#FAF6EF] hover:bg-[#F1E9DD] border border-[#EAE2D6] text-xs font-semibold text-[#363B38] inline-flex flex-col items-center justify-center gap-0.5"
          >
            <Maximize2 className="w-4 h-4 text-[#8C65B5]" />
            <span className="truncate max-w-full">{t('world.fullscreen')}</span>
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="min-h-[46px] px-2 rounded-2xl bg-[#FAF6EF] hover:bg-[#F1E9DD] border border-[#EAE2D6] text-xs font-semibold text-[#363B38] inline-flex flex-col items-center justify-center gap-0.5"
          >
            <Download className="w-4 h-4 text-[#8C65B5]" />
            <span className="truncate max-w-full">{t('world.savePng')}</span>
          </button>
          <button
            type="button"
            onClick={handleShare}
            className="min-h-[46px] px-2 rounded-2xl bg-[#FAF6EF] hover:bg-[#F1E9DD] border border-[#EAE2D6] text-xs font-semibold text-[#363B38] inline-flex flex-col items-center justify-center gap-0.5"
          >
            <Share2 className="w-4 h-4 text-[#8C65B5]" />
            <span className="truncate max-w-full">{t('world.share')}</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full min-h-[48px] rounded-2xl bg-[#8C65B5] hover:bg-[#744E9D] text-white font-display font-semibold text-sm shadow-cozy-sm transition-colors"
        >
          {t('world.continueExploring')}
        </button>
      </div>
    </div>
  );
};
