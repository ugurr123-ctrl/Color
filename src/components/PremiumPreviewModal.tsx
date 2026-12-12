import React, { useEffect, useState } from 'react';
import {
  Check,
  Crown,
  ExternalLink,
  Info,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import { useTranslation } from '../i18n/I18nContext';
import {
  BillingProductsResult,
  fetchLocalizedSubscriptionProducts,
  openNativeSubscriptionManagement,
  purchaseColorlunePlus,
  restoreColorlunePlusPurchases,
} from '../monetization/nativeBillingBridge';
import { COLORLUNE_PLUS_BRAND_NAME } from '../monetization/subscriptionConfig';
import {
  Artwork,
  ColorluneEntitlement,
  SubscriptionProductId,
} from '../types';
import { LegalDocumentType } from './LegalDocumentModal';

interface PremiumPreviewModalProps {
  open: boolean;
  onClose: () => void;
  isPremium: boolean;
  entitlement?: ColorluneEntitlement;
  lockedArtwork?: Artwork | null;
  onEntitlementVerified: (entitlement: ColorluneEntitlement) => void;
  onOpenLegal?: (doc: LegalDocumentType) => void;
  onNotify?: (message: string) => void;
}

export const PremiumPreviewModal: React.FC<PremiumPreviewModalProps> = ({
  open,
  onClose,
  isPremium,
  entitlement,
  lockedArtwork,
  onEntitlementVerified,
  onOpenLegal,
  onNotify,
}) => {
  const { t, getArtworkTitle } = useTranslation();
  const [selectedPlan, setSelectedPlan] = useState<SubscriptionProductId>(
    'com.colorlune.plus.yearly'
  );
  const [catalogResult, setCatalogResult] = useState<BillingProductsResult | null>(null);
  const [busyAction, setBusyAction] = useState<'purchase' | 'restore' | 'manage' | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setStatusMessage(null);
      setBusyAction(null);
      return;
    }
    let cancelled = false;
    void fetchLocalizedSubscriptionProducts().then((result) => {
      if (!cancelled) {
        setCatalogResult(result);
        const firstLive = result.products.find((plan) => plan.isLiveStorePrice);
        if (firstLive) {
          setSelectedPlan((current) =>
            result.products.some((plan) => plan.productId === current && plan.isLiveStorePrice) ? current : firstLive.productId
          );
        }
      }
    });

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      cancelled = true;
      window.removeEventListener('keydown', handleKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  const benefits = [
    t('plus.benefit.adFree'),
    t('plus.benefit.unlimitedHints'),
    t('plus.benefit.premiumArtworks'),
    t('plus.benefit.allWorlds'),
    t('plus.benefit.textures'),
    t('plus.benefit.livingScenes'),
    t('plus.benefit.allSounds'),
    t('plus.benefit.bonusContent'),
  ];

  const products = catalogResult?.products ?? [
    {
      productId: 'com.colorlune.plus.yearly' as SubscriptionProductId,
      period: 'yearly' as const,
      displayPrice: '$24.99',
      currencyCode: 'USD',
      monthlyEquivalentDisplay: '$2.08',
      savingsPercent: 58,
      isLiveStorePrice: false,
    },
    {
      productId: 'com.colorlune.plus.monthly' as SubscriptionProductId,
      period: 'monthly' as const,
      displayPrice: '$4.99',
      currencyCode: 'USD',
      isLiveStorePrice: false,
    },
  ];

  const selectedPlanIsAvailable = products.some((plan) => plan.productId === selectedPlan && plan.isLiveStorePrice);

  const handlePurchase = async () => {
    if (!selectedPlanIsAvailable) return;
    setBusyAction('purchase');
    setStatusMessage(null);
    const res = await purchaseColorlunePlus(selectedPlan);
    setBusyAction(null);

    if (res.status === 'purchased' && res.entitlement?.isPremium) {
      onEntitlementVerified(res.entitlement);
      onNotify?.(t('plus.purchaseSuccess'));
      onClose();
      return;
    }

    if (res.status === 'offline') {
      setStatusMessage(t('plus.offlineNotice'));
    } else if (res.status === 'unavailable') {
      setStatusMessage(t('plus.pendingNativePurchase'));
    } else if (res.status === 'cancelled') {
      setStatusMessage(t('plus.purchaseCancelled'));
    } else if (res.status === 'pending') {
      setStatusMessage(t('plus.purchasePending'));
    } else {
      setStatusMessage(res.message || t('plus.purchaseError'));
    }
  };

  const handleRestore = async () => {
    setBusyAction('restore');
    setStatusMessage(null);
    const res = await restoreColorlunePlusPurchases();
    setBusyAction(null);

    if (res.status === 'restored' && res.entitlement?.isPremium) {
      onEntitlementVerified(res.entitlement);
      onNotify?.(t('plus.restoreSuccess'));
      onClose();
      return;
    }

    if (res.status === 'none_found') {
      setStatusMessage(t('plus.restoreNoneFound'));
    } else if (res.status === 'offline') {
      setStatusMessage(t('plus.offlineNotice'));
    } else if (res.status === 'unavailable') {
      setStatusMessage(t('plus.pendingNativeRestore'));
    } else {
      setStatusMessage(res.message || t('plus.restoreError'));
    }
  };

  const handleManage = async () => {
    setBusyAction('manage');
    setStatusMessage(null);
    const res = await openNativeSubscriptionManagement();
    setBusyAction(null);
    if (!res.opened) {
      setStatusMessage(t('plus.manageInstructions'));
    }
  };

  const lockedTitle = lockedArtwork ? getArtworkTitle(lockedArtwork) : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#363B38]/40 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="premium-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg max-h-[92dvh] flex flex-col bg-[#FAF6EF] rounded-t-[32px] sm:rounded-[32px] shadow-cozy-lg border border-[#EAE2D6] overflow-hidden pb-safe"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Warm pastel header */}
        <div className="px-6 pt-4 sm:pt-6 pb-4 bg-gradient-to-b from-[#F9F0DF] via-[#FAF6EF] to-[#FAF6EF] border-b border-[#EAE2D6]/70 shrink-0">
          <div className="w-10 h-1.5 rounded-full bg-[#D8CFC2] mx-auto mb-3 sm:hidden" />

          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-12 h-12 rounded-2xl bg-[#FBE8C2] border border-[#EED39C] flex items-center justify-center text-[#B87E1E] shadow-cozy-sm shrink-0">
                <Crown className="w-6 h-6" />
              </div>
              <div className="min-w-0">
                <h2
                  id="premium-modal-title"
                  className="font-display font-bold text-xl text-[#363B38] truncate"
                >
                  {COLORLUNE_PLUS_BRAND_NAME}
                </h2>
                <p className="text-xs text-[#6C736F] mt-0.5 line-clamp-2">
                  {t('plus.tagline')}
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

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {lockedArtwork && !isPremium && (
            <div className="rounded-2xl bg-[#FFFDF9] border border-[#EAE2D6] p-4 flex flex-col gap-3">
              <div className="flex items-start gap-2.5">
                <span className="w-7 h-7 rounded-full bg-[#FBE8C2] text-[#B87E1E] flex items-center justify-center shrink-0 mt-0.5">
                  <Crown className="w-3.5 h-3.5" />
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[#363B38]">
                    {t('plus.lockedArtworkBanner', { title: lockedTitle ?? '' })}
                  </div>
                  <p className="text-[11px] text-[#6C736F] mt-0.5 leading-relaxed">
                    {t('plus.lockedArtworkDesc')}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Active Plus Status OR Plan Selection */}
          {isPremium ? (
            <div className="rounded-2xl bg-[#E8F2E6] border border-[#CBE0C8] p-4 space-y-3">
              <div className="flex items-center gap-2.5 text-[#3F6A3B]">
                <Check className="w-5 h-5 shrink-0" strokeWidth={2.6} />
                <span className="font-display font-bold text-sm">
                  {t('plus.activeTitle')}
                </span>
              </div>
              <p className="text-xs text-[#4F6A4C] leading-relaxed">
                {t('plus.activeDesc')}
              </p>
              {entitlement?.productId && (
                <div className="text-[11px] font-medium text-[#4F6A4C]">
                  {entitlement.productId === 'com.colorlune.plus.yearly'
                    ? t('plus.planYearly')
                    : t('plus.planMonthly')}
                </div>
              )}
              <button
                type="button"
                onClick={handleManage}
                disabled={busyAction !== null}
                className="w-full min-h-[44px] px-4 rounded-xl bg-[#FFFDF9] hover:bg-[#F5F0E7] border border-[#D4DFD2] text-[#363B38] font-semibold text-xs flex items-center justify-center gap-2 transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5 text-[#5B8257]" />
                <span>{t('plus.manageSubscription')}</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label={COLORLUNE_PLUS_BRAND_NAME}>
              {products.map((plan) => {
                const isSelected = selectedPlan === plan.productId;
                const isYearly = plan.period === 'yearly';
                return (
                  <button
                    key={plan.productId}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    disabled={!plan.isLiveStorePrice}
                    onClick={() => setSelectedPlan(plan.productId)}
                    className={`relative text-start rounded-2xl p-4 border-2 transition-all ${
                      isSelected
                        ? 'bg-[#FFFDF9] border-[#8C65B5] shadow-cozy-sm'
                        : 'bg-[#FFFDF9]/80 border-[#EAE2D6] hover:border-[#C7BCD9]'
                    }`}
                  >
                    {plan.isLiveStorePrice && isYearly && plan.savingsPercent && (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-[#FBE8C2] text-[#9A6612] font-bold text-[10px] mb-2">
                        {t('plus.savePercent', { percent: plan.savingsPercent })}
                      </span>
                    )}
                    {!isYearly && (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-[#EFEAF7] text-[#6C4E94] font-semibold text-[10px] mb-2">
                        {t('plus.flexibleBadge')}
                      </span>
                    )}
                    <div className="font-display font-bold text-sm text-[#363B38]">
                      {isYearly ? t('plus.planYearly') : t('plus.planMonthly')}
                    </div>
                    <div className="mt-1.5 flex items-baseline gap-1">
                      <span className="font-display font-bold text-xl text-[#363B38] tabular-nums">
                        {plan.isLiveStorePrice ? plan.displayPrice : '—'}
                      </span>
                      {plan.isLiveStorePrice && <span className="text-[11px] text-[#6C736F]">
                        /{isYearly ? t('plus.perYear') : t('plus.perMonth')}
                      </span>}
                    </div>
                    <div className="mt-1 text-[11px] text-[#7D8581] min-h-[16px]">
                      {!plan.isLiveStorePrice ? '' : isYearly
                        ? plan.monthlyEquivalentDisplay ? t('plus.monthlyEquivalent', { price: plan.monthlyEquivalentDisplay }) : ''
                        : t('plus.billedMonthly')}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* 8 Premium Benefits */}
          <div>
            <h3 className="font-display font-semibold text-xs uppercase tracking-wider text-[#7D8581] mb-3">
              {t('plus.benefitsHeading')}
            </h3>
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {benefits.map((benefit) => (
                <li
                  key={benefit}
                  className="flex items-start gap-2.5 rounded-xl bg-[#FFFDF9] border border-[#EAE2D6]/80 px-3 py-2.5 text-xs text-[#363B38]"
                >
                  <span className="mt-0.5 w-4.5 h-4.5 rounded-full bg-[#E5EFE3] text-[#5B8257] flex items-center justify-center shrink-0">
                    <Check className="w-3 h-3" strokeWidth={2.7} />
                  </span>
                  <span className="leading-snug">{benefit}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Honest store pricing & native integration note */}
          {!isPremium && (
            <div className="rounded-2xl bg-[#EFEAF7]/80 border border-[#DFD5EC] px-3.5 py-3 flex items-start gap-2.5 text-xs text-[#5E457A]">
              <Sparkles className="w-4 h-4 shrink-0 mt-0.5 text-[#8C65B5]" />
              <div className="space-y-1">
                <p className="leading-relaxed">
                  {catalogResult?.nativeAvailable
                    ? t('plus.localizedPricesActive')
                    : t('plus.webPreviewStoreNotice')}
                </p>
                <p className="text-[11px] text-[#6E568C]">
                  {t('plus.freeTierPromise')}
                </p>
              </div>
            </div>
          )}

          {statusMessage && (
            <div
              role="status"
              className="rounded-2xl bg-[#FFFDF9] border border-[#DFC9A4] px-4 py-3 flex items-start gap-2.5 text-xs text-[#545B57]"
            >
              <Info className="w-4 h-4 shrink-0 mt-0.5 text-[#C48B2B]" />
              <span className="leading-relaxed">{statusMessage}</span>
            </div>
          )}
        </div>

        {/* Sticky footer CTA & store compliance actions */}
        <div className="px-6 py-4 border-t border-[#EAE2D6]/80 bg-[#FAF6EF] shrink-0 space-y-3">
          {!isPremium && (
            <button
              type="button"
              onClick={handlePurchase}
              disabled={busyAction !== null || !selectedPlanIsAvailable}
              className="w-full min-h-[48px] rounded-2xl bg-[#8C65B5] hover:bg-[#744E9D] disabled:opacity-60 text-white font-semibold text-sm shadow-cozy-sm transition-all active:scale-[0.99]"
            >
              {busyAction === 'purchase'
                ? t('plus.connectingStore')
                : t('plus.subscribeCta')}
            </button>
          )}

          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-[11px] font-medium text-[#6C736F]">
            <button
              type="button"
              onClick={handleRestore}
              disabled={busyAction !== null}
              className="inline-flex items-center gap-1 hover:text-[#363B38] transition-colors py-1"
            >
              <RotateCcw className="w-3 h-3" />
              <span>{t('plus.restorePurchases')}</span>
            </button>
            <button
              type="button"
              onClick={handleManage}
              disabled={busyAction !== null}
              className="hover:text-[#363B38] transition-colors py-1"
            >
              {t('plus.manageSubscription')}
            </button>
            {onOpenLegal && (
              <>
                <button
                  type="button"
                  onClick={() => onOpenLegal('privacy')}
                  className="hover:text-[#363B38] transition-colors py-1"
                >
                  {t('legal.privacyTitle')}
                </button>
                <button
                  type="button"
                  onClick={() => onOpenLegal('terms')}
                  className="hover:text-[#363B38] transition-colors py-1"
                >
                  {t('legal.termsTitle')}
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
