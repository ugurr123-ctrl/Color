import React, { useEffect, useState } from 'react';
import {
  Bell,
  Check,
  Crown,
  ExternalLink,
  FileText,
  Globe,
  HardDriveDownload,
  Headphones,
  Paintbrush,
  RotateCcw,
  Settings,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Vibrate,
  Volume2,
  X,
} from 'lucide-react';
import { triggerHapticPreview } from '../engine/artAudioHaptics';
import { getLanguageOption, useTranslation } from '../i18n/I18nContext';
import { SUPPORTED_LANGUAGES } from '../i18n/types';
import {
  openNativeSubscriptionManagement,
  restoreColorlunePlusPurchases,
} from '../monetization/nativeBillingBridge';
import { COLORLUNE_PLUS_BRAND_NAME } from '../monetization/subscriptionConfig';
import {
  ArtPaintStyle,
  ColorluneEntitlement,
  DailyReminderSettings,
  HapticStrength,
  RelaxationAudioPreferences,
  StudioSettings,
} from '../types';
import { LegalDocumentType } from './LegalDocumentModal';
import { getColorluneAdsProvider } from '../monetization/nativeAdsBridge';
import { PWAInstallButton } from './PWAInstallButton';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  studioSettings: StudioSettings;
  onUpdateStudioSettings: (patch: Partial<StudioSettings>) => void;
  relaxationAudio?: RelaxationAudioPreferences;
  onOpenRelaxationAudio?: () => void;
  dailyReminder?: DailyReminderSettings;
  onUpdateDailyReminder?: (patch: Partial<DailyReminderSettings>) => void;
  isPremium?: boolean;
  onEntitlementVerified?: (entitlement: ColorluneEntitlement) => void;
  onOpenPremium?: () => void;
  onOpenOfflineManager?: () => void;
  onOpenLegal?: (doc: LegalDocumentType) => void;
  onNotify?: (message: string) => void;
}

const BRUSH_STYLES: ArtPaintStyle[] = ['watercolor', 'pastel', 'pencil', 'oil'];
const HAPTIC_LEVELS: HapticStrength[] = ['off', 'gentle', 'medium', 'strong'];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  onClose,
  studioSettings,
  onUpdateStudioSettings,
  relaxationAudio,
  onOpenRelaxationAudio,
  dailyReminder,
  onUpdateDailyReminder,
  isPremium = false,
  onEntitlementVerified,
  onOpenPremium,
  onOpenOfflineManager,
  onOpenLegal,
  onNotify,
}) => {
  const { language, preference, detectedDeviceLanguage, setPreference, t } = useTranslation();
  const [monetizationBusy, setMonetizationBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  const [adPrivacyRequired, setAdPrivacyRequired] = useState(false);
  useEffect(() => {
    if (!open) return;
    let current = true;
    const provider = getColorluneAdsProvider();
    setAdPrivacyRequired(false);
    void provider?.privacyStatus?.().then(({required}) => { if (current) setAdPrivacyRequired(required); }).catch(() => {});
    return () => { current = false; };
  }, [open]);

  if (!open) return null;

  const detectedOpt = getLanguageOption(detectedDeviceLanguage);
  const activeHapticStrength: HapticStrength =
    relaxationAudio?.hapticStrength ??
    studioSettings.hapticStrength ??
    (studioSettings.hapticsEnabled ? 'gentle' : 'off');
  const completionSoundEnabled =
    relaxationAudio?.completionSoundEnabled ?? studioSettings.completionSoundEnabled ?? true;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#363B38]/35 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg max-h-[90dvh] flex flex-col bg-[#FAF6EF] rounded-t-[32px] sm:rounded-[32px] shadow-cozy-lg border border-[#EAE2D6] overflow-hidden pb-safe"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 pt-4 sm:pt-6 pb-4 border-b border-[#EAE2D6]/80 shrink-0">
          <div className="w-10 h-1.5 rounded-full bg-[#D8CFC2] mx-auto mb-3 sm:hidden" />
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-2xl bg-[#EFEAF7] flex items-center justify-center text-[#8C65B5] shadow-cozy-sm shrink-0">
                <Settings className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h2
                  id="settings-modal-title"
                  className="font-display font-bold text-xl text-[#363B38] truncate"
                >
                  {t('settings.title')}
                </h2>
                <p className="text-xs text-[#6C736F] mt-0.5 line-clamp-2">
                  {t('settings.subtitle')}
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

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {/* Colorlune Plus Membership Section */}
          {onOpenPremium && (
            <section aria-labelledby="settings-plus-heading">
              <div className="flex items-center gap-2 mb-3">
                <Crown className="w-4 h-4 text-[#C48B2B] shrink-0" />
                <h3
                  id="settings-plus-heading"
                  className="font-display font-semibold text-sm text-[#363B38]"
                >
                  {COLORLUNE_PLUS_BRAND_NAME}
                </h3>
              </div>

              <div className="rounded-2xl bg-gradient-to-br from-[#FFFDF9] to-[#F9F1E2] border border-[#E8DBC5] p-4 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#363B38]">
                      {isPremium ? t('plus.activeTitle') : t('plus.settingsFreeLabel')}
                    </div>
                    <p className="text-[11px] text-[#6C736F] mt-0.5">
                      {isPremium ? t('plus.activeDesc') : t('plus.settingsUpsellDesc')}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenPremium();
                    }}
                    className="min-h-[38px] px-3.5 rounded-xl bg-[#8C65B5] hover:bg-[#744E9D] text-white font-semibold text-xs whitespace-nowrap shrink-0 transition-colors"
                  >
                    {isPremium ? t('plus.viewBenefits') : t('plus.exploreCta')}
                  </button>
                </div>

                <div className="pt-2.5 border-t border-[#EAE2D6] flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={monetizationBusy}
                    onClick={async () => {
                      setMonetizationBusy(true);
                      const res = await restoreColorlunePlusPurchases();
                      setMonetizationBusy(false);
                      if (res.status === 'restored' && res.entitlement?.isPremium) {
                        onEntitlementVerified?.(res.entitlement);
                        onNotify?.(t('plus.restoreSuccess'));
                      } else if (res.status === 'none_found') {
                        onNotify?.(t('plus.restoreNoneFound'));
                      } else if (res.status === 'offline') {
                        onNotify?.(t('plus.offlineNotice'));
                      } else if (res.status === 'unavailable') {
                        onNotify?.(t('plus.pendingNativeRestore'));
                      } else {
                        onNotify?.(res.message || t('plus.restoreError'));
                      }
                    }}
                    className="min-h-[36px] px-3 rounded-xl bg-[#FFFDF9] hover:bg-[#EFE8DD] border border-[#EAE2D6] text-[11px] font-semibold text-[#545B57] inline-flex items-center gap-1.5 transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5 text-[#8C65B5]" />
                    <span>{t('plus.restorePurchases')}</span>
                  </button>

                  <button
                    type="button"
                    disabled={monetizationBusy}
                    onClick={async () => {
                      setMonetizationBusy(true);
                      const res = await openNativeSubscriptionManagement();
                      setMonetizationBusy(false);
                      if (!res.opened) {
                        onNotify?.(t('plus.manageInstructions'));
                      }
                    }}
                    className="min-h-[36px] px-3 rounded-xl bg-[#FFFDF9] hover:bg-[#EFE8DD] border border-[#EAE2D6] text-[11px] font-semibold text-[#545B57] inline-flex items-center gap-1.5 transition-colors"
                  >
                    <ExternalLink className="w-3.5 h-3.5 text-[#8C65B5]" />
                    <span>{t('plus.manageSubscription')}</span>
                  </button>
                </div>
              </div>
            </section>
          )}

          {/* Language Selection Section */}
          <section aria-labelledby="settings-language-heading">
            <div className="flex items-center gap-2 mb-3">
              <Globe className="w-4 h-4 text-[#8C65B5] shrink-0" />
              <h3
                id="settings-language-heading"
                className="font-display font-semibold text-sm text-[#363B38]"
              >
                {t('settings.languageSection')}
              </h3>
            </div>

            {/* Automatic device language option */}
            <button
              type="button"
              onClick={() => {
                setPreference('auto');
                onNotify?.(
                  t('settings.languageChangedToast', { lang: detectedOpt.nativeName })
                );
              }}
              className={`w-full mb-2.5 px-3.5 py-3 rounded-2xl border text-start transition-colors flex items-center justify-between gap-3 ${
                preference === 'auto'
                  ? 'bg-[#EFEAF7] border-[#C7BCD9] text-[#5B3E82]'
                  : 'bg-[#FFFDF9] border-[#EAE2D6] text-[#363B38] hover:border-[#C7BCD9]'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-8 h-8 rounded-xl bg-[#FAF6EF] border border-[#EAE2D6] flex items-center justify-center text-[#8C65B5] shrink-0">
                  <Smartphone className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-semibold truncate">
                    {t('settings.languageAuto')}
                  </div>
                  <div className="text-[11px] text-[#6C736F] truncate">
                    {t('settings.languageAutoDesc', { lang: detectedOpt.nativeName })}
                  </div>
                </div>
              </div>
              {preference === 'auto' && (
                <span className="w-6 h-6 rounded-full bg-[#8C65B5] text-white flex items-center justify-center shrink-0">
                  <Check className="w-3.5 h-3.5" strokeWidth={2.8} />
                </span>
              )}
            </button>

            {/* 16 supported languages */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {SUPPORTED_LANGUAGES.map((opt) => {
                const isSelected = preference !== 'auto' && language === opt.code;
                const isActiveAuto = preference === 'auto' && language === opt.code;
                return (
                  <button
                    key={opt.code}
                    type="button"
                    onClick={() => {
                      setPreference(opt.code);
                      onNotify?.(
                        t('settings.languageChangedToast', { lang: opt.nativeName })
                      );
                    }}
                    className={`min-h-[46px] px-3 py-2 rounded-xl border text-start transition-colors flex items-center justify-between gap-2 ${
                      isSelected
                        ? 'bg-[#EFEAF7] border-[#8C65B5] text-[#5B3E82]'
                        : isActiveAuto
                          ? 'bg-[#FFFDF9] border-[#C7BCD9] text-[#363B38]'
                          : 'bg-[#FFFDF9] border-[#EAE2D6] text-[#363B38] hover:border-[#C7BCD9]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate">{opt.nativeName}</div>
                      <div className="text-[10px] text-[#7D8581] truncate flex items-center gap-1.5">
                        <span>{opt.shortCode}</span>
                        {opt.dir === 'rtl' && (
                          <span className="px-1.5 py-0.5 rounded bg-[#EFEAF7] text-[#8C65B5] font-semibold text-[9px]">
                            {t('settings.rtlBadge')}
                          </span>
                        )}
                      </div>
                    </div>
                    {isSelected && (
                      <Check className="w-4 h-4 text-[#8C65B5] shrink-0" strokeWidth={2.6} />
                    )}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Studio & Painting Preferences Section */}
          <section aria-labelledby="settings-studio-heading">
            <div className="flex items-center gap-2 mb-3">
              <Paintbrush className="w-4 h-4 text-[#8C65B5] shrink-0" />
              <h3
                id="settings-studio-heading"
                className="font-display font-semibold text-sm text-[#363B38]"
              >
                {t('settings.studioSection')}
              </h3>
            </div>

            <div className="rounded-2xl bg-[#FFFDF9] border border-[#EAE2D6] p-3.5 space-y-3">
              {onOpenRelaxationAudio && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenRelaxationAudio();
                  }}
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-[#EFEAF7] hover:bg-[#E5DCF3] text-[#5B3E82] flex items-center justify-between gap-3 transition-colors"
                >
                  <span className="inline-flex items-center gap-2.5 text-xs font-semibold min-w-0">
                    <Headphones className="w-4 h-4 text-[#8C65B5] shrink-0" />
                    <span className="truncate">{t('relax.openPanelBtn')}</span>
                  </span>
                  <span className="text-[11px] font-semibold text-[#8C65B5] whitespace-nowrap shrink-0 tabular-nums">
                    {relaxationAudio
                      ? `${relaxationAudio.activeSounds.length}/3`
                      : ''}
                  </span>
                </button>
              )}

              <label className="flex items-center justify-between gap-3 cursor-pointer">
                <span className="text-xs font-medium text-[#363B38] inline-flex items-center gap-2 min-w-0">
                  <Volume2 className="w-4 h-4 text-[#8C65B5] shrink-0" />
                  <span className="truncate">{t('relax.coloringSfx')}</span>
                </span>
                <input
                  type="checkbox"
                  checked={studioSettings.soundEnabled}
                  onChange={(e) =>
                    onUpdateStudioSettings({ soundEnabled: e.target.checked })
                  }
                  className="w-4 h-4 accent-[#8C65B5] rounded shrink-0"
                />
              </label>

              <label className="flex items-center justify-between gap-3 cursor-pointer">
                <span className="text-xs font-medium text-[#363B38] inline-flex items-center gap-2 min-w-0">
                  <Sparkles className="w-4 h-4 text-[#8C65B5] shrink-0" />
                  <span className="truncate">{t('relax.completionSound')}</span>
                </span>
                <input
                  type="checkbox"
                  checked={completionSoundEnabled}
                  onChange={(e) =>
                    onUpdateStudioSettings({ completionSoundEnabled: e.target.checked })
                  }
                  className="w-4 h-4 accent-[#8C65B5] rounded shrink-0"
                />
              </label>

              <div className="pt-2 border-t border-[#EFE8DD]">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="text-[11px] font-semibold text-[#6C736F] inline-flex items-center gap-1.5">
                    <Vibrate className="w-3.5 h-3.5 text-[#8C65B5]" />
                    <span>{t('relax.hapticStrength')}</span>
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {HAPTIC_LEVELS.map((level) => {
                    const active = activeHapticStrength === level;
                    return (
                      <button
                        key={level}
                        type="button"
                        onClick={() => {
                          onUpdateStudioSettings({
                            hapticStrength: level,
                            hapticsEnabled: level !== 'off',
                          });
                          if (level !== 'off') {
                            triggerHapticPreview(level);
                          }
                        }}
                        className={`min-h-[34px] px-2 rounded-xl text-[11px] font-semibold truncate transition-colors ${
                          active
                            ? 'bg-[#8C65B5] text-white'
                            : 'bg-[#FAF6EF] text-[#545B57] hover:bg-[#EFEAF7]'
                        }`}
                      >
                        {t(`relax.haptic.${level}`)}
                      </button>
                    );
                  })}
                </div>
              </div>

              <label className="flex items-center justify-between gap-3 pt-2 border-t border-[#EFE8DD] cursor-pointer">
                <span className="text-xs font-medium text-[#363B38] inline-flex items-center gap-2 min-w-0">
                  <Sparkles className="w-4 h-4 text-[#8C65B5] shrink-0" />
                  <span className="truncate">{t('studio.animationsEnabled')}</span>
                </span>
                <input
                  type="checkbox"
                  checked={studioSettings.animationsEnabled}
                  onChange={(e) =>
                    onUpdateStudioSettings({ animationsEnabled: e.target.checked })
                  }
                  className="w-4 h-4 accent-[#8C65B5] rounded shrink-0"
                />
              </label>

              <div className="pt-2 border-t border-[#EFE8DD]">
                <div className="text-[11px] font-semibold text-[#6C736F] mb-2">
                  {t('studio.animationSpeed')}
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['calm', 'normal', 'brisk'] as const).map((speed) => {
                    const active = studioSettings.animationSpeed === speed;
                    return (
                      <button
                        key={speed}
                        type="button"
                        onClick={() => onUpdateStudioSettings({ animationSpeed: speed })}
                        className={`min-h-[34px] px-2 rounded-xl text-[11px] font-semibold truncate transition-colors ${
                          active
                            ? 'bg-[#8C65B5] text-white'
                            : 'bg-[#FAF6EF] text-[#545B57] hover:bg-[#EFEAF7]'
                        }`}
                      >
                        {t(`studio.speed.${speed}`)}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-2 border-t border-[#EFE8DD]">
                <div className="text-[11px] font-semibold text-[#6C736F] mb-2">
                  {t('settings.defaultBrush')}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {BRUSH_STYLES.map((style) => {
                    const active = studioSettings.defaultArtStyle === style;
                    return (
                      <button
                        key={style}
                        type="button"
                        onClick={() => onUpdateStudioSettings({ defaultArtStyle: style })}
                        className={`min-h-[34px] px-2 rounded-xl text-[11px] font-semibold truncate transition-colors ${
                          active
                            ? 'bg-[#8C65B5] text-white'
                            : 'bg-[#FAF6EF] text-[#545B57] hover:bg-[#EFEAF7]'
                        }`}
                      >
                        {t(`studio.style.${style}`)}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>

          {/* Optional Daily Reminder Section */}
          {dailyReminder && onUpdateDailyReminder && (
            <section aria-labelledby="settings-reminder-heading">
              <div className="flex items-center gap-2 mb-3">
                <Bell className="w-4 h-4 text-[#8C65B5] shrink-0" />
                <h3
                  id="settings-reminder-heading"
                  className="font-display font-semibold text-sm text-[#363B38]"
                >
                  {t('daily.reminder.title')}
                </h3>
              </div>

              <div className="rounded-2xl bg-[#FFFDF9] border border-[#EAE2D6] p-3.5 space-y-3">
                <label className="flex items-center justify-between gap-3 cursor-pointer">
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-[#363B38]">
                      {t('daily.reminder.toggleLabel')}
                    </div>
                    <div className="text-[11px] text-[#6C736F] mt-0.5">
                      {t('daily.reminder.desc')}
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={dailyReminder.enabled}
                    onChange={async (e) => {
                      const nextEnabled = e.target.checked;
                      if (
                        nextEnabled &&
                        typeof window !== 'undefined' &&
                        'Notification' in window &&
                        Notification.permission === 'default'
                      ) {
                        try {
                          await Notification.requestPermission();
                        } catch {
                          // Calm in-app fallback
                        }
                      }
                      onUpdateDailyReminder({ enabled: nextEnabled });
                      onNotify?.(
                        nextEnabled
                          ? t('daily.reminder.enabledToast', { time: dailyReminder.time })
                          : t('daily.reminder.disabledToast')
                      );
                    }}
                    className="w-4 h-4 accent-[#8C65B5] rounded shrink-0"
                  />
                </label>

                {dailyReminder.enabled && (
                  <div className="pt-2 border-t border-[#EFE8DD] flex items-center justify-between gap-3">
                    <label
                      htmlFor="settings-reminder-time"
                      className="text-xs font-medium text-[#545B57]"
                    >
                      {t('daily.reminder.timeLabel')}
                    </label>
                    <input
                      id="settings-reminder-time"
                      type="time"
                      value={dailyReminder.time}
                      onChange={(e) =>
                        onUpdateDailyReminder({
                          time: e.target.value || '19:30',
                          lastNotifiedDate: undefined,
                        })
                      }
                      className="min-h-[38px] px-3 rounded-xl bg-[#FAF6EF] border border-[#EAE2D6] text-xs font-semibold text-[#363B38] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#8C65B5]"
                    />
                  </div>
                )}
              </div>
            </section>
          )}

          {/* Offline Storage & App Installation Section */}
          <section aria-labelledby="settings-offline-heading">
            <div className="flex items-center gap-2 mb-3">
              <HardDriveDownload className="w-4 h-4 text-[#8C65B5] shrink-0" />
              <h3
                id="settings-offline-heading"
                className="font-display font-semibold text-sm text-[#363B38]"
              >
                {t('settings.offlineSection')}
              </h3>
            </div>

            <div className="space-y-2.5">
              <PWAInstallButton variant="card" />

              {onOpenOfflineManager && (
                <div className="rounded-2xl bg-[#FFFDF9] border border-[#EAE2D6] p-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#363B38]">
                      {t('offline.storageTitle')}
                    </div>
                    <p className="text-[11px] text-[#6C736F] mt-0.5">
                      {t('settings.offlineSummaryDesc')}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenOfflineManager();
                    }}
                    className="min-h-[38px] px-3.5 rounded-xl bg-[#EFEAF7] hover:bg-[#E4DCF2] text-[#5B3E82] font-semibold text-xs whitespace-nowrap shrink-0 transition-colors"
                  >
                    {t('settings.offlineManageBtn')}
                  </button>
                </div>
              )}
            </div>
          </section>

          {/* Privacy & Legal Section */}
          {onOpenLegal && (
            <section aria-labelledby="settings-privacy-heading">
              <div className="flex items-center gap-2 mb-3">
                <ShieldCheck className="w-4 h-4 text-[#8C65B5] shrink-0" />
                <h3
                  id="settings-privacy-heading"
                  className="font-display font-semibold text-sm text-[#363B38]"
                >
                  {t('ads.privacySectionTitle')}
                </h3>
              </div>

              <div className="rounded-2xl bg-[#FFFDF9] border border-[#EAE2D6] p-3.5">
                <div className="flex flex-wrap items-center gap-2">
                  {adPrivacyRequired && <button
                    type="button"
                    onClick={() => { void getColorluneAdsProvider()?.openPrivacyOptions?.().catch(() => {}); }}
                    className="min-h-[36px] px-3 rounded-xl bg-[#FAF6EF] border border-[#EAE2D6] text-[11px] font-semibold"
                  >{t('ads.manageConsentBtn')}</button>}
                  <button
                    type="button"
                    onClick={() => onOpenLegal('privacy')}
                    className="min-h-[36px] px-3 rounded-xl bg-[#FAF6EF] hover:bg-[#EFE8DD] border border-[#EAE2D6] text-[11px] font-semibold text-[#545B57] inline-flex items-center gap-1.5 transition-colors"
                  >
                    <ShieldCheck className="w-3.5 h-3.5 text-[#8C65B5]" />
                    <span>{t('legal.privacyTitle')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenLegal('terms')}
                    className="min-h-[36px] px-3 rounded-xl bg-[#FAF6EF] hover:bg-[#EFE8DD] border border-[#EAE2D6] text-[11px] font-semibold text-[#545B57] inline-flex items-center gap-1.5 transition-colors"
                  >
                    <FileText className="w-3.5 h-3.5 text-[#8C65B5]" />
                    <span>{t('legal.termsTitle')}</span>
                  </button>
                </div>
              </div>
            </section>
          )}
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
