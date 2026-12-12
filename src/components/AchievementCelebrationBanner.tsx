import React, { useEffect } from 'react';
import { Sparkles, X } from 'lucide-react';
import { useTranslation } from '../i18n/I18nContext';
import { AchievementStatus } from '../types';
import { AchievementBadgeIcon } from './AchievementBadgeIcon';

interface AchievementCelebrationBannerProps {
  achievement: AchievementStatus | null;
  onDismiss: () => void;
  onViewAll?: () => void;
}

/**
 * Calm, non-blocking floating celebration banner when a user unlocks a milestone badge.
 */
export const AchievementCelebrationBanner: React.FC<AchievementCelebrationBannerProps> = ({
  achievement,
  onDismiss,
  onViewAll,
}) => {
  const { t } = useTranslation();

  useEffect(() => {
    if (!achievement) return;
    const timer = window.setTimeout(() => {
      onDismiss();
    }, 5500);
    return () => window.clearTimeout(timer);
  }, [achievement, onDismiss]);

  if (!achievement) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed top-4 inset-x-3 sm:inset-x-auto sm:end-5 sm:top-5 z-50 sm:max-w-sm pointer-events-auto"
    >
      <div className="rounded-[26px] bg-[#FFFDF9]/96 backdrop-blur-md border border-[#DFD2EC] shadow-cozy-lg p-3.5 flex items-center gap-3.5 transition-all">
        <AchievementBadgeIcon
          variant={achievement.badgeVariant}
          unlocked
          accentBg={achievement.accentBg}
          accentPrimary={achievement.accentPrimary}
          accentSecondary={achievement.accentSecondary}
          size={52}
        />

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#8C65B5]">
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{t('ach.celebration.kicker')}</span>
          </div>
          <p className="font-display font-bold text-sm text-[#363B38] truncate mt-0.5">
            {t(achievement.titleKey)}
          </p>
          <p className="text-xs text-[#6C736F] mt-0.5 tabular-nums truncate">
            {t('ach.celebration.reward', { count: achievement.hintReward })}
          </p>
          {onViewAll && (
            <button
              type="button"
              onClick={() => {
                onDismiss();
                onViewAll();
              }}
              className="mt-1 text-[11px] font-semibold text-[#8C65B5] hover:text-[#744E9D] transition-colors"
            >
              {t('ach.celebration.viewBadges')}
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={onDismiss}
          aria-label={t('action.close')}
          className="min-h-[40px] min-w-[40px] rounded-full flex items-center justify-center text-[#7A817D] hover:bg-[#F3ECE1] transition-colors shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
