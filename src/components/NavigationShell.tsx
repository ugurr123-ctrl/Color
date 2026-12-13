import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Crown,
  Globe,
  Home,
  Image as ImageIcon,
  LayoutGrid,
  Leaf,
  Settings,
  Smartphone,
} from 'lucide-react';
import { getLanguageOption, useTranslation } from '../i18n/I18nContext';
import { SUPPORTED_LANGUAGES } from '../i18n/types';
import { COLORLUNE_PLUS_BRAND_NAME } from '../monetization/subscriptionConfig';
import { TabId } from '../types';
import { BrandLogo } from './BrandLogo';
import { PWAInstallButton } from './PWAInstallButton';

interface NavigationShellProps {
  activeTab: TabId;
  isPremium?: boolean;
  onSelectTab: (tab: TabId) => void;
  onOpenPremium?: () => void;
  onOpenSettings: () => void;
  children: React.ReactNode;
}

export const NavigationShell: React.FC<NavigationShellProps> = ({
  activeTab,
  isPremium = false,
  onSelectTab,
  onOpenPremium,
  onOpenSettings,
  children,
}) => {
  const { language, preference, detectedDeviceLanguage, setPreference, t } = useTranslation();
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const desktopLangRef = useRef<HTMLDivElement | null>(null);
  const mobileLangRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!langMenuOpen) return;
    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (
        target &&
        !desktopLangRef.current?.contains(target) &&
        !mobileLangRef.current?.contains(target)
      ) {
        setLangMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLangMenuOpen(false);
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [langMenuOpen]);

  const activeLangOpt = getLanguageOption(language);
  const detectedOpt = getLanguageOption(detectedDeviceLanguage);

  const navItems: { id: TabId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'discover', label: t('nav.discover'), icon: Home },
    { id: 'categories', label: t('nav.categories'), icon: LayoutGrid },
    { id: 'world', label: t('nav.world'), icon: Leaf },
    { id: 'collection', label: t('nav.collection'), icon: ImageIcon },
  ];

  const renderLanguageMenu = (alignClass: string) => (
    <div
      className={`absolute ${alignClass} top-12 w-60 max-h-80 overflow-y-auto rounded-2xl bg-[#FFFDF9] border border-[#EAE2D6] shadow-cozy-lg p-1.5 z-50`}
      role="menu"
    >
      <button
        type="button"
        role="menuitem"
        onClick={() => {
          setPreference('auto');
          setLangMenuOpen(false);
        }}
        className={`w-full text-start px-3 py-2 rounded-xl text-xs font-semibold transition-colors flex items-center justify-between gap-2 mb-1 border-b border-[#EFE8DD] pb-2.5 ${
          preference === 'auto'
            ? 'bg-[#EFEAF7] text-[#8C65B5]'
            : 'text-[#363B38] hover:bg-[#FAF6EF]'
        }`}
      >
        <span className="inline-flex items-center gap-2 min-w-0">
          <Smartphone className="w-3.5 h-3.5 text-[#8C65B5] shrink-0" />
          <span className="truncate">
            {t('settings.languageAuto')} ({detectedOpt.shortCode})
          </span>
        </span>
        {preference === 'auto' && <Check className="w-3.5 h-3.5 text-[#8C65B5] shrink-0" />}
      </button>

      {SUPPORTED_LANGUAGES.map((opt) => {
        const selected = preference !== 'auto' && language === opt.code;
        return (
          <button
            key={opt.code}
            type="button"
            role="menuitem"
            onClick={() => {
              setPreference(opt.code);
              setLangMenuOpen(false);
            }}
            className={`w-full text-start px-3 py-2 rounded-xl text-sm font-medium transition-colors flex items-center justify-between gap-2 ${
              selected
                ? 'bg-[#EFEAF7] text-[#8C65B5]'
                : 'text-[#363B38] hover:bg-[#FAF6EF]'
            }`}
          >
            <span className="truncate">{opt.nativeName}</span>
            <span className="text-[11px] text-[#8B928E] shrink-0 inline-flex items-center gap-1">
              <span>{opt.shortCode}</span>
              {selected && <Check className="w-3.5 h-3.5 text-[#8C65B5]" />}
            </span>
          </button>
        );
      })}
    </div>
  );

  return (
    <div className="min-h-dvh w-full max-w-full overflow-x-clip bg-[#FAF6EF] text-[#363B38] flex flex-col">
      {/* Desktop 3-Zone Top Bar */}
      <header className="hidden md:block sticky top-0 z-30 bg-[#FAF6EF]/90 backdrop-blur-md border-b border-[#EAE2D6]/80">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-6">
          <button
            type="button"
            onClick={() => onSelectTab('discover')}
            className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8C65B5] rounded-xl shrink-0"
          >
            <BrandLogo size="md" />
          </button>

          <nav className="flex items-center gap-4 lg:gap-7 min-w-0" aria-label={t('nav.primaryAria')}>
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={`relative py-2 text-sm font-semibold whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8C65B5] rounded-lg ${
                    active ? 'text-[#8C65B5]' : 'text-[#5A615D] hover:text-[#363B38]'
                  }`}
                >
                  {item.label}
                  {active && (
                    <span className="absolute inset-x-0 -bottom-[1px] h-[2.5px] rounded-full bg-[#8C65B5]" />
                  )}
                </button>
              );
            })}
          </nav>

          <div ref={desktopLangRef} className="relative flex items-center gap-2 shrink-0">
            <PWAInstallButton variant="compact" />

            <button
              type="button"
              onClick={() => setLangMenuOpen((v) => !v)}
              aria-label={t('header.language')}
              title={activeLangOpt.nativeName}
              className="min-h-[40px] px-3 rounded-xl bg-[#FFFDF9] border border-[#E5DDD0] text-xs font-semibold text-[#545B57] hover:text-[#363B38] hover:border-[#C7BCD9] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
            >
              <Globe className="w-3.5 h-3.5 text-[#8C65B5]" />
              <span>{activeLangOpt.shortCode}</span>
            </button>

            <button
              type="button"
              onClick={onOpenSettings}
              aria-label={t('header.settings')}
              title={t('header.settings')}
              className="min-h-[40px] min-w-[40px] rounded-xl bg-[#FFFDF9] border border-[#E5DDD0] text-[#545B57] hover:text-[#363B38] hover:border-[#C7BCD9] inline-flex items-center justify-center transition-colors shrink-0"
            >
              <Settings className="w-4 h-4 text-[#8C65B5]" />
            </button>

            {onOpenPremium && (
              <button
                type="button"
                onClick={onOpenPremium}
                className={`min-h-[40px] px-4 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 shadow-cozy-sm transition-colors whitespace-nowrap shrink-0 ${
                  isPremium
                    ? 'bg-[#FBE8C2] hover:bg-[#F5DCAA] text-[#8F5F10] border border-[#EED39C]'
                    : 'bg-[#8C65B5] hover:bg-[#744E9D] text-white'
                }`}
              >
                <Crown className={`w-3.5 h-3.5 ${isPremium ? 'text-[#B87E1E] fill-[#F4C44E]' : 'text-[#FCE08B]'}`} />
                <span>{COLORLUNE_PLUS_BRAND_NAME}</span>
              </button>
            )}

            {langMenuOpen && renderLanguageMenu('end-0')}
          </div>
        </div>
      </header>

      {/* Mobile Compact Header */}
      <header className="md:hidden sticky top-0 z-30 bg-[#FAF6EF]/92 backdrop-blur-md pt-safe">
        <div className="px-4 h-14 flex items-center justify-between gap-2">
          <div ref={mobileLangRef} className="relative flex items-center">
            <button
              type="button"
              onClick={() => setLangMenuOpen((v) => !v)}
              aria-label={t('header.language')}
              className="min-h-[44px] min-w-[44px] -ms-1.5 flex items-center justify-center rounded-full text-[#6C736F] hover:bg-[#EFE8DD]/70 transition-colors"
            >
              <span className="inline-flex items-center gap-1 text-xs font-semibold">
                <Globe className="w-4 h-4 text-[#8C65B5]" />
                <span>{activeLangOpt.shortCode}</span>
              </span>
            </button>

            {langMenuOpen && renderLanguageMenu('start-0')}
          </div>

          <button
            type="button"
            onClick={() => onSelectTab('discover')}
            className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8C65B5] rounded-xl shrink-0"
          >
            <BrandLogo size="sm" />
          </button>

          <div className="flex items-center gap-0.5 -me-1.5">
            <button
              type="button"
              onClick={onOpenSettings}
              aria-label={t('header.settings')}
              className="min-h-[44px] min-w-[40px] flex items-center justify-center rounded-full text-[#6C736F] hover:bg-[#EFE8DD]/70 transition-colors"
            >
              <Settings className="w-[18px] h-[18px]" />
            </button>

            {onOpenPremium && (
              <button
                type="button"
                onClick={onOpenPremium}
                aria-label={COLORLUNE_PLUS_BRAND_NAME}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center"
              >
                <span className="w-9 h-9 rounded-full bg-[#F8D97C] text-[#9E6A14] flex items-center justify-center shadow-cozy-sm active:scale-95 transition-transform">
                  <Crown className="w-4 h-4 fill-[#F4C44E]" />
                </span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Scrollable Main Content */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 md:px-6 pb-24 md:pb-12">
        {children}
      </main>

      {/* Mobile Fixed Bottom Navigation Bar */}
      <nav
        aria-label={t('nav.mobileAria')}
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#FFFDF9]/95 backdrop-blur-md border-t border-[#EAE2D6]/90 pb-safe shadow-[0_-6px_24px_-10px_rgba(54,59,56,0.08)]"
      >
        <div className="grid grid-cols-4 h-[60px] max-w-lg mx-auto px-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] min-w-0 px-1 transition-colors focus-visible:outline-none ${
                  active ? 'text-[#8C65B5]' : 'text-[#7F8783]'
                }`}
              >
                <span
                  className={`flex items-center justify-center w-9 h-7 rounded-xl transition-colors ${
                    active ? 'bg-[#EFEAF7]' : ''
                  }`}
                >
                  <Icon className="w-[20px] h-[20px]" />
                </span>
                <span className="text-[10px] sm:text-[11px] font-semibold tracking-tight leading-none truncate max-w-full">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
};
