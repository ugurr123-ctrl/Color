import React, { useState } from 'react';
import { Check, Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../engine/usePwaOffline';
import { useTranslation } from '../i18n/I18nContext';

interface PWAInstallButtonProps {
  variant?: 'compact' | 'card';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = 'compact' }) => {
  const { isInstallable, isInstalled, isIOS, isNativeCapacitor, promptInstall } = usePWAInstall();
  const { t } = useTranslation();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  // Never show browser install UI inside Capacitor native iOS/Android builds
  if (isNativeCapacitor) return null;

  if (isInstalled) {
    if (variant === 'compact') return null;
    return (
      <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#5E8264]">
        <Check className="w-4 h-4 shrink-0" />
        <span>{t('pwa.installedLabel')}</span>
      </div>
    );
  }

  if (!isInstallable && !isIOS) return null;

  const handleClick = () => {
    if (isInstallable) {
      void promptInstall();
    } else if (isIOS) {
      setShowIOSGuide(true);
    }
  };

  return (
    <>
      {variant === 'compact' ? (
        <button
          type="button"
          onClick={handleClick}
          aria-label={t('pwa.installButton')}
          className="min-h-[38px] px-3 rounded-xl bg-[#EFEAF7] hover:bg-[#E4DCF2] border border-[#D7CBE9] text-[#5B3E82] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
        >
          <Download className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden sm:inline">{t('pwa.installButton')}</span>
        </button>
      ) : (
        <div className="rounded-2xl bg-[#FFFDF9] border border-[#EAE2D6] p-3.5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs font-bold text-[#363B38]">{t('pwa.installTitle')}</div>
            <p className="text-[11px] text-[#6C736F] mt-0.5">{t('pwa.installDesc')}</p>
          </div>
          <button
            type="button"
            onClick={handleClick}
            className="min-h-[38px] px-3.5 rounded-xl bg-[#8C65B5] hover:bg-[#744E9D] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 shadow-cozy-sm transition-colors"
          >
            <Download className="w-3.5 h-3.5 shrink-0" />
            <span>{t('pwa.installButton')}</span>
          </button>
        </div>
      )}

      {showIOSGuide && (
        <div
          className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-[#363B38]/40 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ios-install-guide-title"
          onClick={() => setShowIOSGuide(false)}
        >
          <div
            className="w-full max-w-sm rounded-[28px] bg-[#FAF6EF] border border-[#EAE2D6] p-6 shadow-cozy-lg space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-[#EFEAF7] text-[#8C65B5] flex items-center justify-center shrink-0">
                  <Share className="w-5 h-5" />
                </div>
                <div>
                  <h3
                    id="ios-install-guide-title"
                    className="font-display font-bold text-base text-[#363B38]"
                  >
                    {t('pwa.iosGuideTitle')}
                  </h3>
                  <p className="text-xs text-[#6C736F] mt-0.5">{t('pwa.iosGuideSubtitle')}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                aria-label={t('action.close')}
                className="min-h-[40px] min-w-[40px] -me-1 -mt-1 flex items-center justify-center rounded-full text-[#6C736F] hover:bg-[#EFE8DD]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <ol className="space-y-2.5 text-xs text-[#4C534F] list-decimal ps-5">
              <li>{t('pwa.iosStep1')}</li>
              <li>{t('pwa.iosStep2')}</li>
              <li>{t('pwa.iosStep3')}</li>
            </ol>

            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="w-full min-h-[44px] rounded-2xl bg-[#8C65B5] hover:bg-[#744E9D] text-white text-sm font-semibold transition-colors"
            >
              {t('action.close')}
            </button>
          </div>
        </div>
      )}
    </>
  );
};
