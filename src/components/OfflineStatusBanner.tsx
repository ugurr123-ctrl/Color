import React from 'react';
import { RefreshCw, WifiOff, X } from 'lucide-react';
import { useTranslation } from '../i18n/I18nContext';

interface OfflineStatusBannerProps {
  isOnline: boolean;
  showUpdatePrompt: boolean;
  isUpdating: boolean;
  onApplyUpdate: () => void;
  onDismissUpdate: () => void;
  /** Suppress banners inside full-screen active coloring sessions to preserve calm focus */
  inActiveSession?: boolean;
}

export const OfflineStatusBanner: React.FC<OfflineStatusBannerProps> = ({
  isOnline,
  showUpdatePrompt,
  isUpdating,
  onApplyUpdate,
  onDismissUpdate,
  inActiveSession = false,
}) => {
  const { t } = useTranslation();

  if (inActiveSession) return null;
  if (isOnline && !showUpdatePrompt) return null;

  return (
    <div className="max-w-6xl mx-auto px-4 md:px-8 pt-3 space-y-2">
      {!isOnline && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-2xl bg-[#F3ECE1] border border-[#E2D6C3] px-4 py-2.5 flex items-center gap-3 shadow-cozy-sm"
        >
          <div className="w-8 h-8 rounded-xl bg-[#FFFDF9] text-[#8C65B5] flex items-center justify-center shrink-0">
            <WifiOff className="w-4 h-4" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold text-[#363B38]">{t('pwa.offlineBannerTitle')}</p>
            <p className="text-[11px] text-[#646B67] truncate">{t('pwa.offlineBannerDesc')}</p>
          </div>
        </div>
      )}

      {showUpdatePrompt && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-2xl bg-[#EFEAF7] border border-[#D4C7E8] px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-cozy-sm"
        >
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <div className="w-8 h-8 rounded-xl bg-[#FFFDF9] text-[#8C65B5] flex items-center justify-center shrink-0">
              <RefreshCw className={`w-4 h-4 ${isUpdating ? 'animate-spin' : ''}`} />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-[#363B38]">{t('pwa.updateTitle')}</p>
              <p className="text-[11px] text-[#5D5370]">{t('pwa.updateDesc')}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={isUpdating}
              onClick={onApplyUpdate}
              className="min-h-[36px] px-3.5 rounded-xl bg-[#8C65B5] hover:bg-[#744E9D] disabled:opacity-60 text-white text-xs font-semibold transition-colors"
            >
              {isUpdating ? t('pwa.updating') : t('pwa.updateNow')}
            </button>
            <button
              type="button"
              disabled={isUpdating}
              onClick={onDismissUpdate}
              aria-label={t('pwa.updateLater')}
              className="min-h-[36px] min-w-[36px] rounded-xl text-[#6C736F] hover:bg-[#E2D8F1] flex items-center justify-center transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
