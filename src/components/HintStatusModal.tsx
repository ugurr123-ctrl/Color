import React, { useEffect } from 'react';
import { Lightbulb, X } from 'lucide-react';
import { useTranslation } from '../i18n/I18nContext';
import { DAILY_FREE_HINTS_COUNT } from '../monetization/subscriptionConfig';

interface HintStatusModalProps {
  open: boolean;
  onClose: () => void;
}

/**
 * Calm in-studio hint helper shown ONLY when the user explicitly taps Hint
 * with 0 hints left. Never displays a subscription paywall during active coloring.
 */
export const HintStatusModal: React.FC<HintStatusModalProps> = ({ open, onClose }) => {
  const { t } = useTranslation();

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[65] flex items-end sm:items-center justify-center bg-[#363B38]/35 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="hint-status-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md bg-[#FAF6EF] rounded-t-[32px] sm:rounded-[32px] p-6 pb-8 sm:pb-6 shadow-cozy-lg border border-[#EAE2D6] pb-safe"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1.5 rounded-full bg-[#D8CFC2] mx-auto mb-4 sm:hidden" />

        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#FBE8C2] flex items-center justify-center text-[#C48B2B] shrink-0">
              <Lightbulb className="w-5 h-5" />
            </div>
            <div>
              <h2
                id="hint-status-modal-title"
                className="font-display font-bold text-lg text-[#363B38]"
              >
                {t('ads.hintsModalTitle')}
              </h2>
              <p className="text-xs text-[#6C736F] mt-0.5">
                {t('ads.hintsDailyResetNote', { count: DAILY_FREE_HINTS_COUNT })}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t('action.close')}
            className="min-h-[44px] min-w-[44px] -me-2 -mt-2 flex items-center justify-center rounded-full text-[#6C736F] hover:bg-[#EFE8DD] transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="mt-4 text-sm text-[#545B57] leading-relaxed">
          {t('ads.hintsDailyResetNote', { count: DAILY_FREE_HINTS_COUNT })}
        </p>

        <button
          type="button"
          onClick={onClose}
          className="mt-5 w-full min-h-[44px] rounded-2xl bg-[#FFFDF9] hover:bg-[#F3ECE2] border border-[#EAE2D6] text-[#545B57] font-semibold text-xs transition-colors"
        >
          {t('ads.continueWithoutHint')}
        </button>
      </div>
    </div>
  );
};
