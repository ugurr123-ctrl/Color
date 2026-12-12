import React, { useEffect } from 'react';
import { FileText, ShieldCheck, X } from 'lucide-react';
import { useTranslation } from '../i18n/I18nContext';

export type LegalDocumentType = 'privacy' | 'terms';

interface LegalDocumentModalProps {
  documentType: LegalDocumentType | null;
  onClose: () => void;
}

export const LegalDocumentModal: React.FC<LegalDocumentModalProps> = ({
  documentType,
  onClose,
}) => {
  const { t } = useTranslation();

  useEffect(() => {
    if (!documentType) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [documentType, onClose]);

  if (!documentType) return null;

  const isPrivacy = documentType === 'privacy';
  const sections = isPrivacy
    ? [
        {
          title: t('legal.privacy.section1Title'),
          body: t('legal.privacy.section1Body'),
        },
        {
          title: t('legal.privacy.section2Title'),
          body: t('legal.privacy.section2Body'),
        },
        {
          title: t('legal.privacy.section3Title'),
          body: t('legal.privacy.section3Body'),
        },
        {
          title: t('legal.privacy.section4Title'),
          body: t('legal.privacy.section4Body'),
        },
      ]
    : [
        {
          title: t('legal.terms.section1Title'),
          body: t('legal.terms.section1Body'),
        },
        {
          title: t('legal.terms.section2Title'),
          body: t('legal.terms.section2Body'),
        },
        {
          title: t('legal.terms.section3Title'),
          body: t('legal.terms.section3Body'),
        },
        {
          title: t('legal.terms.section4Title'),
          body: t('legal.terms.section4Body'),
        },
      ];

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-[#363B38]/40 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="legal-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg max-h-[88dvh] flex flex-col bg-[#FAF6EF] rounded-t-[32px] sm:rounded-[32px] shadow-cozy-lg border border-[#EAE2D6] overflow-hidden pb-safe"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 pt-4 sm:pt-6 pb-4 border-b border-[#EAE2D6]/80 shrink-0">
          <div className="w-10 h-1.5 rounded-full bg-[#D8CFC2] mx-auto mb-3 sm:hidden" />
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-2xl bg-[#EFEAF7] flex items-center justify-center text-[#8C65B5] shrink-0">
                {isPrivacy ? (
                  <ShieldCheck className="w-5 h-5" />
                ) : (
                  <FileText className="w-5 h-5" />
                )}
              </div>
              <div className="min-w-0">
                <h2
                  id="legal-modal-title"
                  className="font-display font-bold text-lg text-[#363B38] truncate"
                >
                  {isPrivacy ? t('legal.privacyTitle') : t('legal.termsTitle')}
                </h2>
                <p className="text-xs text-[#6C736F] mt-0.5">
                  {t('legal.lastUpdated')}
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
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          {sections.map((section) => (
            <section
              key={section.title}
              className="rounded-2xl bg-[#FFFDF9] border border-[#EAE2D6] p-4"
            >
              <h3 className="font-display font-semibold text-sm text-[#363B38]">
                {section.title}
              </h3>
              <p className="mt-1.5 text-xs text-[#545B57] leading-relaxed">
                {section.body}
              </p>
            </section>
          ))}
        </div>

        <div className="px-6 py-4 border-t border-[#EAE2D6]/80 bg-[#FAF6EF] shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="w-full min-h-[46px] rounded-2xl bg-[#8C65B5] hover:bg-[#744E9D] text-white font-semibold text-sm shadow-cozy-sm transition-all active:scale-[0.99]"
          >
            {t('action.close')}
          </button>
        </div>
      </div>
    </div>
  );
};
