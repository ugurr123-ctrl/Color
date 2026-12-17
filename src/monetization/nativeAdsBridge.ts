import { registerPlugin } from '@capacitor/core';
import { isCapacitorPluginAvailable, isNativeApp } from '../native/capacitorRuntime';

export interface ColorluneAdsContract {
  privacyStatus?(): Promise<{required: boolean}>;
  openPrivacyOptions?(): Promise<{opened: boolean}>;
  // Resolve after dismissal. Only return earned on the SDK's reward callback,
  // with an impression-specific ID; a close or failed load is not a reward.
  showRewarded(): Promise<{ status: 'earned'; receiptId: string } | { status: 'dismissed' | 'unavailable' }>;
  // Resolve after dismissal, recording shown only if the SDK displayed an ad.
  prepareGalleryInterstitial(): Promise<void>;
  showGalleryInterstitial(): Promise<{ shown: boolean }>;
}

const COLORLUNE_ADS = registerPlugin<ColorluneAdsContract>('ColorluneAds');

export function getColorluneAdsProvider(): ColorluneAdsContract | null {
  return isNativeApp() && isCapacitorPluginAvailable('ColorluneAds') ? COLORLUNE_ADS : null;
}
