import { registerPlugin } from '@capacitor/core';
import type { NativeBillingPluginContract } from '../monetization/nativeBillingBridge';
import {
  getNativePlatform,
  isCapacitorPluginAvailable,
  isNativeApp,
  NativePlatform,
} from './capacitorRuntime';

/**
 * Official Capacitor plugin registry binding for Colorlune's native billing bridge:
 * - ColorluneBilling: Apple StoreKit 2 (iOS) & Google Play Billing v7 (Android) + Purchase Restoration
 *
 * Never simulates purchases or entitlements in web or native runtimes.
 * Native Swift/Kotlin plugin registrations are required before this plugin reports available.
 */
export const CapacitorColorluneBilling = registerPlugin<NativeBillingPluginContract>(
  'ColorluneBilling'
);

export interface NativeIntegrationReadiness {
  platform: NativePlatform;
  isNativeRuntime: boolean;
  corePlugins: {
    app: boolean;
    statusBar: boolean;
    splashScreen: boolean;
    preferences: boolean;
    haptics: boolean;
    localNotifications: boolean;
    share: boolean;
    filesystem: boolean;
  };
  monetizationBridges: {
    storeKitOrPlayBillingRegistered: boolean;
  };
}

export function getNativeIntegrationReadiness(): NativeIntegrationReadiness {
  const platform = getNativePlatform();
  return {
    platform,
    isNativeRuntime: isNativeApp(),
    corePlugins: {
      app: isCapacitorPluginAvailable('App'),
      statusBar: isCapacitorPluginAvailable('StatusBar'),
      splashScreen: isCapacitorPluginAvailable('SplashScreen'),
      preferences: isCapacitorPluginAvailable('Preferences'),
      haptics: isCapacitorPluginAvailable('Haptics'),
      localNotifications: isCapacitorPluginAvailable('LocalNotifications'),
      share: isCapacitorPluginAvailable('Share'),
      filesystem: isCapacitorPluginAvailable('Filesystem'),
    },
    monetizationBridges: {
      storeKitOrPlayBillingRegistered: isCapacitorPluginAvailable('ColorluneBilling'),
    },
  };
}
