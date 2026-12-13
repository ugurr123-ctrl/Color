import { registerPlugin } from '@capacitor/core';
import type { NativeBillingPluginContract } from '../monetization/nativeBillingBridge';
import type { SubscriptionProductId } from '../types';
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
type CapacitorBillingApi = Required<Omit<NativeBillingPluginContract, 'getProducts' | 'purchase' | 'platform' | 'isSandboxEnvironment'>> & {
  getProducts(options: { productIds: SubscriptionProductId[] }): ReturnType<NativeBillingPluginContract['getProducts']>;
  purchase(options: { productId: SubscriptionProductId }): ReturnType<NativeBillingPluginContract['purchase']>;
};

// Capacitor forwards a single options object to CAPPluginCall, not positional values.
// Keep the legacy injected bridge's positional contract separate from the Capacitor proxy.
export function adaptCapacitorBilling(
  native: CapacitorBillingApi,
  platform: NativeBillingPluginContract['platform'],
): NativeBillingPluginContract {
  return {
    platform,
    getProducts: (productIds) => native.getProducts({ productIds }),
    purchase: (productId) => native.purchase({ productId }),
    restorePurchases: () => native.restorePurchases(),
    getCurrentEntitlement: () => native.getCurrentEntitlement(),
    addListener: (event, listener) => native.addListener(event, listener),
    openSubscriptionManagement: () => native.openSubscriptionManagement(),
  };
}

const nativeBilling = registerPlugin<CapacitorBillingApi>('ColorluneBilling');

export function getCapacitorColorluneBilling(): NativeBillingPluginContract {
  return adaptCapacitorBilling(nativeBilling, getNativePlatform() === 'android' ? 'android' : 'ios');
}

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
