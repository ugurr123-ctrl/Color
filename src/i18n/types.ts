import { LanguageCode } from '../types';

export interface LanguageOption {
  code: LanguageCode;
  shortCode: string;
  label: string;
  nativeName: string;
  dir: 'ltr' | 'rtl';
}

export const SUPPORTED_LANGUAGES: LanguageOption[] = [
  { code: 'en', shortCode: 'EN', label: 'English', nativeName: 'English', dir: 'ltr' },
  { code: 'tr', shortCode: 'TR', label: 'Turkish', nativeName: 'Türkçe', dir: 'ltr' },
  { code: 'de', shortCode: 'DE', label: 'German', nativeName: 'Deutsch', dir: 'ltr' },
  { code: 'fr', shortCode: 'FR', label: 'French', nativeName: 'Français', dir: 'ltr' },
  { code: 'es', shortCode: 'ES', label: 'Spanish', nativeName: 'Español', dir: 'ltr' },
  { code: 'pt-BR', shortCode: 'PT', label: 'Portuguese (Brazil)', nativeName: 'Português (Brasil)', dir: 'ltr' },
  { code: 'it', shortCode: 'IT', label: 'Italian', nativeName: 'Italiano', dir: 'ltr' },
  { code: 'ru', shortCode: 'RU', label: 'Russian', nativeName: 'Русский', dir: 'ltr' },
  { code: 'ar', shortCode: 'AR', label: 'Arabic', nativeName: 'العربية', dir: 'rtl' },
  { code: 'ja', shortCode: 'JA', label: 'Japanese', nativeName: '日本語', dir: 'ltr' },
  { code: 'ko', shortCode: 'KO', label: 'Korean', nativeName: '한국어', dir: 'ltr' },
  { code: 'zh-CN', shortCode: 'ZH', label: 'Simplified Chinese', nativeName: '简体中文', dir: 'ltr' },
  { code: 'hi', shortCode: 'HI', label: 'Hindi', nativeName: 'हिन्दी', dir: 'ltr' },
  { code: 'id', shortCode: 'ID', label: 'Indonesian', nativeName: 'Bahasa Indonesia', dir: 'ltr' },
  { code: 'pl', shortCode: 'PL', label: 'Polish', nativeName: 'Polski', dir: 'ltr' },
  { code: 'nl', shortCode: 'NL', label: 'Dutch', nativeName: 'Nederlands', dir: 'ltr' },
];

export const RTL_LANGUAGES: ReadonlySet<LanguageCode> = new Set<LanguageCode>(['ar']);

export function getLanguageDirection(code: LanguageCode): 'ltr' | 'rtl' {
  return RTL_LANGUAGES.has(code) ? 'rtl' : 'ltr';
}

export type TranslationDictionary = Record<string, string>;
