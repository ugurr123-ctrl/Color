import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Artwork, LanguageCode, LanguagePreference } from '../types';
import { ar } from './locales/ar';
import { de } from './locales/de';
import { en } from './locales/en';
import { es } from './locales/es';
import { fr } from './locales/fr';
import { hi } from './locales/hi';
import { id } from './locales/id';
import { it } from './locales/it';
import { ja } from './locales/ja';
import { ko } from './locales/ko';
import { nl } from './locales/nl';
import { pl } from './locales/pl';
import { ptBR } from './locales/pt-BR';
import { ru } from './locales/ru';
import { tr } from './locales/tr';
import { zhCN } from './locales/zh-CN';
import {
  getLanguageDirection,
  LanguageOption,
  SUPPORTED_LANGUAGES,
  TranslationDictionary,
} from './types';
import { getWorldTranslationOverlay } from './worldTranslations';
import { getClassicCatalogTranslationOverlay } from './classicCatalogTranslations';
import { getPixelCatalogTranslationOverlay } from './pixelCatalogTranslations';
import { getArtCatalogTranslationOverlay } from './artCatalogTranslations';
import { getLivingCatalogTranslationOverlay } from './livingCatalogTranslations';
import { getDailyAchievementsTranslationOverlay } from './dailyAchievementsTranslations';
import { getRelaxationAudioTranslationOverlay } from './relaxationAudioTranslations';
import { getMonetizationTranslationOverlay } from './monetizationTranslations';
import { getOfflinePwaTranslationOverlay } from './offlinePwaTranslations';
import { mirrorKeyToNativePreferences } from '../native/nativeStorage';

const LEGACY_LOCALE_STORAGE_KEY = 'colorlune.language.v1';
const LOCALE_STORAGE_KEY = 'colorlune.language.v2';

export const DICTIONARIES: Record<LanguageCode, TranslationDictionary> = {
  en: { ...en, ...getWorldTranslationOverlay('en'), ...getClassicCatalogTranslationOverlay('en'), ...getPixelCatalogTranslationOverlay('en'), ...getArtCatalogTranslationOverlay('en'), ...getLivingCatalogTranslationOverlay('en'), ...getDailyAchievementsTranslationOverlay('en'), ...getRelaxationAudioTranslationOverlay('en'), ...getMonetizationTranslationOverlay('en'), ...getOfflinePwaTranslationOverlay('en') },
  tr: { ...tr, ...getWorldTranslationOverlay('tr'), ...getClassicCatalogTranslationOverlay('tr'), ...getPixelCatalogTranslationOverlay('tr'), ...getArtCatalogTranslationOverlay('tr'), ...getLivingCatalogTranslationOverlay('tr'), ...getDailyAchievementsTranslationOverlay('tr'), ...getRelaxationAudioTranslationOverlay('tr'), ...getMonetizationTranslationOverlay('tr'), ...getOfflinePwaTranslationOverlay('tr') },
  de: { ...de, ...getWorldTranslationOverlay('de'), ...getClassicCatalogTranslationOverlay('de'), ...getPixelCatalogTranslationOverlay('de'), ...getArtCatalogTranslationOverlay('de'), ...getLivingCatalogTranslationOverlay('de'), ...getDailyAchievementsTranslationOverlay('de'), ...getRelaxationAudioTranslationOverlay('de'), ...getMonetizationTranslationOverlay('de'), ...getOfflinePwaTranslationOverlay('de') },
  fr: { ...fr, ...getWorldTranslationOverlay('fr'), ...getClassicCatalogTranslationOverlay('fr'), ...getPixelCatalogTranslationOverlay('fr'), ...getArtCatalogTranslationOverlay('fr'), ...getLivingCatalogTranslationOverlay('fr'), ...getDailyAchievementsTranslationOverlay('fr'), ...getRelaxationAudioTranslationOverlay('fr'), ...getMonetizationTranslationOverlay('fr'), ...getOfflinePwaTranslationOverlay('fr') },
  es: { ...es, ...getWorldTranslationOverlay('es'), ...getClassicCatalogTranslationOverlay('es'), ...getPixelCatalogTranslationOverlay('es'), ...getArtCatalogTranslationOverlay('es'), ...getLivingCatalogTranslationOverlay('es'), ...getDailyAchievementsTranslationOverlay('es'), ...getRelaxationAudioTranslationOverlay('es'), ...getMonetizationTranslationOverlay('es'), ...getOfflinePwaTranslationOverlay('es') },
  'pt-BR': { ...ptBR, ...getWorldTranslationOverlay('pt-BR'), ...getClassicCatalogTranslationOverlay('pt-BR'), ...getPixelCatalogTranslationOverlay('pt-BR'), ...getArtCatalogTranslationOverlay('pt-BR'), ...getLivingCatalogTranslationOverlay('pt-BR'), ...getDailyAchievementsTranslationOverlay('pt-BR'), ...getRelaxationAudioTranslationOverlay('pt-BR'), ...getMonetizationTranslationOverlay('pt-BR'), ...getOfflinePwaTranslationOverlay('pt-BR') },
  it: { ...it, ...getWorldTranslationOverlay('it'), ...getClassicCatalogTranslationOverlay('it'), ...getPixelCatalogTranslationOverlay('it'), ...getArtCatalogTranslationOverlay('it'), ...getLivingCatalogTranslationOverlay('it'), ...getDailyAchievementsTranslationOverlay('it'), ...getRelaxationAudioTranslationOverlay('it'), ...getMonetizationTranslationOverlay('it'), ...getOfflinePwaTranslationOverlay('it') },
  ru: { ...ru, ...getWorldTranslationOverlay('ru'), ...getClassicCatalogTranslationOverlay('ru'), ...getPixelCatalogTranslationOverlay('ru'), ...getArtCatalogTranslationOverlay('ru'), ...getLivingCatalogTranslationOverlay('ru'), ...getDailyAchievementsTranslationOverlay('ru'), ...getRelaxationAudioTranslationOverlay('ru'), ...getMonetizationTranslationOverlay('ru'), ...getOfflinePwaTranslationOverlay('ru') },
  ar: { ...ar, ...getWorldTranslationOverlay('ar'), ...getClassicCatalogTranslationOverlay('ar'), ...getPixelCatalogTranslationOverlay('ar'), ...getArtCatalogTranslationOverlay('ar'), ...getLivingCatalogTranslationOverlay('ar'), ...getDailyAchievementsTranslationOverlay('ar'), ...getRelaxationAudioTranslationOverlay('ar'), ...getMonetizationTranslationOverlay('ar'), ...getOfflinePwaTranslationOverlay('ar') },
  ja: { ...ja, ...getWorldTranslationOverlay('ja'), ...getClassicCatalogTranslationOverlay('ja'), ...getPixelCatalogTranslationOverlay('ja'), ...getArtCatalogTranslationOverlay('ja'), ...getLivingCatalogTranslationOverlay('ja'), ...getDailyAchievementsTranslationOverlay('ja'), ...getRelaxationAudioTranslationOverlay('ja'), ...getMonetizationTranslationOverlay('ja'), ...getOfflinePwaTranslationOverlay('ja') },
  ko: { ...ko, ...getWorldTranslationOverlay('ko'), ...getClassicCatalogTranslationOverlay('ko'), ...getPixelCatalogTranslationOverlay('ko'), ...getArtCatalogTranslationOverlay('ko'), ...getLivingCatalogTranslationOverlay('ko'), ...getDailyAchievementsTranslationOverlay('ko'), ...getRelaxationAudioTranslationOverlay('ko'), ...getMonetizationTranslationOverlay('ko'), ...getOfflinePwaTranslationOverlay('ko') },
  'zh-CN': { ...zhCN, ...getWorldTranslationOverlay('zh-CN'), ...getClassicCatalogTranslationOverlay('zh-CN'), ...getPixelCatalogTranslationOverlay('zh-CN'), ...getArtCatalogTranslationOverlay('zh-CN'), ...getLivingCatalogTranslationOverlay('zh-CN'), ...getDailyAchievementsTranslationOverlay('zh-CN'), ...getRelaxationAudioTranslationOverlay('zh-CN'), ...getMonetizationTranslationOverlay('zh-CN'), ...getOfflinePwaTranslationOverlay('zh-CN') },
  hi: { ...hi, ...getWorldTranslationOverlay('hi'), ...getClassicCatalogTranslationOverlay('hi'), ...getPixelCatalogTranslationOverlay('hi'), ...getArtCatalogTranslationOverlay('hi'), ...getLivingCatalogTranslationOverlay('hi'), ...getDailyAchievementsTranslationOverlay('hi'), ...getRelaxationAudioTranslationOverlay('hi'), ...getMonetizationTranslationOverlay('hi'), ...getOfflinePwaTranslationOverlay('hi') },
  id: { ...id, ...getWorldTranslationOverlay('id'), ...getClassicCatalogTranslationOverlay('id'), ...getPixelCatalogTranslationOverlay('id'), ...getArtCatalogTranslationOverlay('id'), ...getLivingCatalogTranslationOverlay('id'), ...getDailyAchievementsTranslationOverlay('id'), ...getRelaxationAudioTranslationOverlay('id'), ...getMonetizationTranslationOverlay('id'), ...getOfflinePwaTranslationOverlay('id') },
  pl: { ...pl, ...getWorldTranslationOverlay('pl'), ...getClassicCatalogTranslationOverlay('pl'), ...getPixelCatalogTranslationOverlay('pl'), ...getArtCatalogTranslationOverlay('pl'), ...getLivingCatalogTranslationOverlay('pl'), ...getDailyAchievementsTranslationOverlay('pl'), ...getRelaxationAudioTranslationOverlay('pl'), ...getMonetizationTranslationOverlay('pl'), ...getOfflinePwaTranslationOverlay('pl') },
  nl: { ...nl, ...getWorldTranslationOverlay('nl'), ...getClassicCatalogTranslationOverlay('nl'), ...getPixelCatalogTranslationOverlay('nl'), ...getArtCatalogTranslationOverlay('nl'), ...getLivingCatalogTranslationOverlay('nl'), ...getDailyAchievementsTranslationOverlay('nl'), ...getRelaxationAudioTranslationOverlay('nl'), ...getMonetizationTranslationOverlay('nl'), ...getOfflinePwaTranslationOverlay('nl') },
};

const SUPPORTED_CODE_SET = new Set<string>(Object.keys(DICTIONARIES));

const BASE_LANGUAGE_MAP: Record<string, LanguageCode> = {
  en: 'en',
  tr: 'tr',
  de: 'de',
  fr: 'fr',
  es: 'es',
  pt: 'pt-BR',
  it: 'it',
  ru: 'ru',
  ar: 'ar',
  ja: 'ja',
  ko: 'ko',
  zh: 'zh-CN',
  hi: 'hi',
  id: 'id',
  in: 'id', // Legacy ISO 639-1 tag for Indonesian used in some WebViews
  pl: 'pl',
  nl: 'nl',
};

/**
 * Resolves a single BCP-47 language tag (e.g., "pt-BR", "zh-Hans-CN", "ar-SA", "de-AT")
 * to one of Colorlune's 16 supported LanguageCode values, or null if unsupported.
 */
export function matchSupportedLanguageTag(tag: string | null | undefined): LanguageCode | null {
  if (!tag || typeof tag !== 'string') return null;
  const normalized = tag.trim().replace(/_/g, '-');
  if (!normalized) return null;

  // Direct exact match (case-insensitive)
  const lower = normalized.toLowerCase();
  for (const code of Object.keys(DICTIONARIES) as LanguageCode[]) {
    if (code.toLowerCase() === lower) {
      return code;
    }
  }

  // Regional / script variants for Chinese & Portuguese
  if (lower.startsWith('zh-hans') || lower.startsWith('zh-cn') || lower.startsWith('zh-sg')) {
    return 'zh-CN';
  }
  if (lower.startsWith('pt-br') || lower.startsWith('pt-pt') || lower === 'pt') {
    return 'pt-BR';
  }

  // Base primary subtag match (e.g., "es-MX" -> "es", "ar-EG" -> "ar", "fr-CA" -> "fr")
  const primary = lower.split('-')[0];
  return BASE_LANGUAGE_MAP[primary] ?? null;
}

/**
 * Automatically detects the user's preferred supported language from the browser/device.
 * Always falls back cleanly to English ('en') if no supported language matches.
 */
export function detectDeviceLanguage(browserLanguages?: readonly string[]): LanguageCode {
  const candidates: string[] = [];

  if (browserLanguages && browserLanguages.length > 0) {
    candidates.push(...browserLanguages);
  } else if (typeof navigator !== 'undefined') {
    if (Array.isArray(navigator.languages) && navigator.languages.length > 0) {
      candidates.push(...navigator.languages);
    }
    if (navigator.language) {
      candidates.push(navigator.language);
    }
  }

  for (const candidate of candidates) {
    const matched = matchSupportedLanguageTag(candidate);
    if (matched) return matched;
  }

  return 'en';
}

export function getLanguageOption(code: LanguageCode): LanguageOption {
  return SUPPORTED_LANGUAGES.find((item) => item.code === code) ?? SUPPORTED_LANGUAGES[0];
}

function getInitialPreference(): LanguagePreference {
  try {
    const storedV2 = localStorage.getItem(LOCALE_STORAGE_KEY);
    if (storedV2 === 'auto') return 'auto';
    if (storedV2 && SUPPORTED_CODE_SET.has(storedV2)) {
      return storedV2 as LanguageCode;
    }
    // Migrate legacy v1 preference if present
    const storedV1 = localStorage.getItem(LEGACY_LOCALE_STORAGE_KEY);
    if (storedV1 && SUPPORTED_CODE_SET.has(storedV1)) {
      localStorage.setItem(LOCALE_STORAGE_KEY, storedV1);
      return storedV1 as LanguageCode;
    }
  } catch {
    // Ignore storage access restrictions in private WebViews
  }
  return 'auto';
}

export interface I18nContextValue {
  /** Active resolved language code used for rendering */
  language: LanguageCode;
  /** Stored user preference: 'auto' (follow device) or explicit LanguageCode */
  preference: LanguagePreference;
  /** Auto-detected device language */
  detectedDeviceLanguage: LanguageCode;
  /** Active text direction ('rtl' for Arabic, 'ltr' for all other languages) */
  dir: 'ltr' | 'rtl';
  isRtl: boolean;
  /** Manually select a specific language (persists immediately) */
  setLanguage: (lang: LanguageCode) => void;
  /** Set either 'auto' or a specific LanguageCode */
  setPreference: (pref: LanguagePreference) => void;
  /** Translate a key with optional {{placeholder}} interpolation and English fallback */
  t: (key: string, params?: Record<string, string | number>) => string;
  /** Resolve a localized artwork title (supports localizedTitles map or titleKey) */
  getArtworkTitle: (artwork: Pick<Artwork, 'titleKey' | 'localizedTitles'>) => string;
  /** Resolve a localized artwork description/subtitle */
  getArtworkSubtitle: (artwork: Pick<Artwork, 'subtitleKey' | 'localizedSubtitles'>) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export const I18nProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [detectedDeviceLanguage, setDetectedDeviceLanguage] = useState<LanguageCode>(() =>
    detectDeviceLanguage()
  );
  const [preference, setPreferenceState] = useState<LanguagePreference>(getInitialPreference);

  // React to OS/browser language changes when in 'auto' mode
  useEffect(() => {
    const handleLanguageChange = () => {
      setDetectedDeviceLanguage(detectDeviceLanguage());
    };
    window.addEventListener('languagechange', handleLanguageChange);
    return () => window.removeEventListener('languagechange', handleLanguageChange);
  }, []);

  const language: LanguageCode =
    preference === 'auto' ? detectedDeviceLanguage : preference;
  const dir = getLanguageDirection(language);
  const isRtl = dir === 'rtl';

  const setPreference = useCallback((pref: LanguagePreference) => {
    setPreferenceState(pref);
    try {
      localStorage.setItem(LOCALE_STORAGE_KEY, pref);
      mirrorKeyToNativePreferences(LOCALE_STORAGE_KEY, pref);
    } catch {
      // Ignore storage write failure in restricted contexts
    }
  }, []);

  const setLanguage = useCallback(
    (lang: LanguageCode) => {
      setPreference(lang);
    },
    [setPreference]
  );

  const t = useCallback(
    (key: string, params?: Record<string, string | number>): string => {
      const dict = DICTIONARIES[language] || DICTIONARIES.en;
      let text = dict[key] ?? DICTIONARIES.en[key] ?? key;
      if (params) {
        for (const [paramKey, val] of Object.entries(params)) {
          text = text.replace(new RegExp(`{{\\s*${paramKey}\\s*}}`, 'g'), String(val));
        }
      }
      return text;
    },
    [language]
  );

  const getArtworkTitle = useCallback(
    (artwork: Pick<Artwork, 'titleKey' | 'localizedTitles'>): string => {
      const direct = artwork.localizedTitles?.[language] ?? artwork.localizedTitles?.en;
      if (direct && direct.trim().length > 0) return direct;
      return t(artwork.titleKey);
    },
    [language, t]
  );

  const getArtworkSubtitle = useCallback(
    (artwork: Pick<Artwork, 'subtitleKey' | 'localizedSubtitles'>): string => {
      const direct = artwork.localizedSubtitles?.[language] ?? artwork.localizedSubtitles?.en;
      if (direct && direct.trim().length > 0) return direct;
      return t(artwork.subtitleKey);
    },
    [language, t]
  );

  // Sync HTML lang, dir (RTL for Arabic), and localized document title
  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = dir;
    document.title = `${t('app.name')} — ${t('app.tagline')}`;
  }, [language, dir, t]);

  const value = useMemo<I18nContextValue>(
    () => ({
      language,
      preference,
      detectedDeviceLanguage,
      dir,
      isRtl,
      setLanguage,
      setPreference,
      t,
      getArtworkTitle,
      getArtworkSubtitle,
    }),
    [
      language,
      preference,
      detectedDeviceLanguage,
      dir,
      isRtl,
      setLanguage,
      setPreference,
      t,
      getArtworkTitle,
      getArtworkSubtitle,
    ]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
};

export function useTranslation(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error('useTranslation must be used within an I18nProvider');
  }
  return ctx;
}
