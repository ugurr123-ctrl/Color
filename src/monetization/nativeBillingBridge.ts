import type { PluginListenerHandle } from '@capacitor/core';
import {
  getNativePlatform,
  isCapacitorPluginAvailable,
} from '../native/capacitorRuntime';
import { getCapacitorColorluneBilling } from '../native/nativeMonetizationContracts';
import {
  ColorluneEntitlement,
  SubscriptionBillingPeriod,
  SubscriptionProductId,
} from '../types';
import { COLORLUNE_PLUS_PRODUCTS } from './subscriptionConfig';

/**
 * Native StoreKit 2 (iOS) & Google Play Billing v7 (Android) Bridge Interface.
 *
 * When bundled inside Capacitor / iOS WKWebView / Android WebView, the native
 * shell injects `window.ColorluneNativeBilling` (or Capacitor plugin `ColorluneBilling`).
 *
 * Design guarantees:
 * - Displays actual localized StoreKit / Google Play prices in production.
 * - NEVER simulates successful purchases or falsely activates premium status.
 * - Strictly separates development sandbox configuration from production builds.
 * - Clearly reports pending native integration when running in a standard web browser.
 */

export interface StoreLocalizedProduct {
  productId: SubscriptionProductId;
  period: SubscriptionBillingPeriod;
  displayPrice: string;
  currencyCode: string;
  priceAmountMicros?: number;
  monthlyEquivalentDisplay?: string;
  savingsPercent?: number;
  isLiveStorePrice: boolean;
}

export interface NativeBillingPluginContract {
  platform: 'ios' | 'android';
  isSandboxEnvironment?: boolean;
  getProducts: (productIds: SubscriptionProductId[]) => Promise<
    {
      productId: SubscriptionProductId;
      displayPrice: string;
      currencyCode: string;
      priceAmountMicros?: number;
    }[] | { products: { productId: SubscriptionProductId; displayPrice: string; currencyCode: string; priceAmountMicros?: number }[] }
  >;
  purchase: (productId: SubscriptionProductId) => Promise<{
    status: 'purchased' | 'cancelled' | 'pending' | 'error';
    entitlement?: ColorluneEntitlement;
    message?: string;
  }>;
  restorePurchases: () => Promise<{
    status: 'restored' | 'none_found' | 'error';
    entitlement?: ColorluneEntitlement;
    message?: string;
  }>;
  getCurrentEntitlement?: () => Promise<ColorluneEntitlement | null>;
  addListener?: (event: 'entitlementChanged', listener: (entitlement: ColorluneEntitlement) => void) => Promise<PluginListenerHandle>;
  openSubscriptionManagement?: () => Promise<{ opened: boolean }>;
}

interface BillingWindow extends Window {
  ColorluneNativeBilling?: NativeBillingPluginContract;
  Capacitor?: {
    Plugins?: {
      ColorluneBilling?: NativeBillingPluginContract;
    };
  };
}

export interface BillingProductsResult {
  source: 'storekit' | 'google-play' | 'reference-fallback';
  nativeAvailable: boolean;
  isDevelopmentBuild: boolean;
  products: StoreLocalizedProduct[];
}

export interface BillingPurchaseResult {
  status: 'purchased' | 'cancelled' | 'pending' | 'unavailable' | 'offline' | 'error';
  reason?: 'pending_native_integration' | 'offline' | 'store_error';
  entitlement?: ColorluneEntitlement;
  message?: string;
}

export interface BillingRestoreResult {
  status: 'restored' | 'none_found' | 'unavailable' | 'offline' | 'error';
  reason?: 'pending_native_integration' | 'offline' | 'store_error';
  entitlement?: ColorluneEntitlement;
  message?: string;
}

export interface SubscriptionManagementResult {
  opened: boolean;
  platform: 'ios' | 'android' | 'web';
  reason?: 'pending_native_integration';
  managementUrl: string;
}

/**
 * Strictly isolated development test metadata (StoreKit Configuration / Google Play License Testing).
 * Never alters production behavior and never grants fake purchases.
 */
export const DEV_BILLING_TEST_CONFIG = {
  iosStoreKitConfigFile: 'ColorlunePlus.storekit',
  androidLicenseTestingEnabled: true,
  allowSimulatedSuccessInWeb: false as const,
};

function isDevBuild(): boolean {
  try {
    return Boolean((import.meta as unknown as { env?: { DEV?: boolean } }).env?.DEV);
  } catch {
    return false;
  }
}

function getNativeBillingPlugin(): NativeBillingPluginContract | null {
  if (typeof window === 'undefined') return null;
  const w = window as BillingWindow;
  if (w.ColorluneNativeBilling) return w.ColorluneNativeBilling;
  if (isCapacitorPluginAvailable('ColorluneBilling')) {
    return getCapacitorColorluneBilling();
  }
  return w.Capacitor?.Plugins?.ColorluneBilling ?? null;
}

export function getBillingPlatform(): 'ios' | 'android' | 'web' {
  const nativePlatform = getNativePlatform();
  if (nativePlatform === 'ios' || nativePlatform === 'android') {
    return nativePlatform;
  }
  const plugin = getNativeBillingPlugin();
  if (plugin?.platform) return plugin.platform;
  if (typeof navigator !== 'undefined') {
    const ua = navigator.userAgent || '';
    if (/iPad|iPhone|iPod/i.test(ua)) return 'ios';
    if (/Android/i.test(ua)) return 'android';
  }
  return 'web';
}

export function isNativeBillingAvailable(): boolean {
  return getNativeBillingPlugin() !== null;
}

function buildReferenceProducts(): StoreLocalizedProduct[] {
  return COLORLUNE_PLUS_PRODUCTS.map((plan) => ({
    productId: plan.productId,
    period: plan.period,
    displayPrice: plan.fallbackDisplayPrice,
    currencyCode: 'USD',
    monthlyEquivalentDisplay: plan.fallbackMonthlyEquivalent,
    savingsPercent: plan.savingsPercent,
    isLiveStorePrice: false,
  }));
}

export async function fetchLocalizedSubscriptionProducts(): Promise<BillingProductsResult> {
  const plugin = getNativeBillingPlugin();
  const isDev = isDevBuild();

  if (!plugin) {
    return {
      source: 'reference-fallback',
      nativeAvailable: false,
      isDevelopmentBuild: isDev,
      products: buildReferenceProducts(),
    };
  }

  try {
    const ids = COLORLUNE_PLUS_PRODUCTS.map((p) => p.productId);
    const response = await plugin.getProducts(ids);
    const nativeProducts = Array.isArray(response) ? response : response.products;
    const byId = new Map(nativeProducts.map((p) => [p.productId, p]));

    const products: StoreLocalizedProduct[] = COLORLUNE_PLUS_PRODUCTS.map((plan) => {
      const live = byId.get(plan.productId);
      if (!live) {
        return {
          productId: plan.productId,
          period: plan.period,
          displayPrice: plan.fallbackDisplayPrice,
          currencyCode: 'USD',
          monthlyEquivalentDisplay: plan.fallbackMonthlyEquivalent,
          savingsPercent: plan.savingsPercent,
          isLiveStorePrice: false,
        };
      }

      let monthlyEquivalentDisplay: string | undefined;
      if (plan.period === 'yearly' && live.priceAmountMicros && live.currencyCode) {
        try {
          const perMonth = live.priceAmountMicros / 1_000_000 / 12;
          monthlyEquivalentDisplay = new Intl.NumberFormat(undefined, {
            style: 'currency',
            currency: live.currencyCode,
          }).format(perMonth);
        } catch {
          monthlyEquivalentDisplay = undefined;
        }
      }

      const monthly = byId.get('com.colorlune.plus.monthly');
      const savingsPercent = plan.period === 'yearly' && live.priceAmountMicros &&
        monthly?.priceAmountMicros && monthly.currencyCode === live.currencyCode
          ? Math.max(0, Math.round((1 - live.priceAmountMicros / (12 * monthly.priceAmountMicros)) * 100))
          : undefined;
      return {
        productId: plan.productId,
        period: plan.period,
        displayPrice: live.displayPrice,
        currencyCode: live.currencyCode,
        priceAmountMicros: live.priceAmountMicros,
        monthlyEquivalentDisplay,
        savingsPercent,
        isLiveStorePrice: true,
      };
    });

    return {
      source: getBillingPlatform() === 'ios' ? 'storekit' : 'google-play',
      nativeAvailable: products.some((product) => product.isLiveStorePrice),
      isDevelopmentBuild: isDev,
      products,
    };
  } catch {
    return {
      source: 'reference-fallback',
      nativeAvailable: false,
      isDevelopmentBuild: isDev,
      products: buildReferenceProducts(),
    };
  }
}

/**
 * Initiates a real StoreKit 2 / Google Play Billing subscription purchase.
 * NEVER fakes a purchase or falsely activates Colorlune Plus when native billing is unavailable.
 */
export async function purchaseColorlunePlus(
  productId: SubscriptionProductId
): Promise<BillingPurchaseResult> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { status: 'offline', reason: 'offline' };
  }

  const plugin = getNativeBillingPlugin();
  if (!plugin) {
    return {
      status: 'unavailable',
      reason: 'pending_native_integration',
    };
  }

  try {
    const result = await plugin.purchase(productId);
    if (result.status === 'purchased' && result.entitlement?.isPremium) {
      return {
        status: 'purchased',
        entitlement: {
          ...result.entitlement,
          platform: getBillingPlatform() === 'android' ? 'android' : 'ios',
          lastVerifiedAt: Date.now(),
          isSandbox: Boolean(plugin.isSandboxEnvironment || isDevBuild()),
        },
      };
    }
    if (result.status === 'cancelled') {
      return { status: 'cancelled' };
    }
    if (result.status === 'pending') {
      return { status: 'pending' };
    }
    return {
      status: 'error',
      reason: 'store_error',
      message: result.message,
    };
  } catch (err) {
    return {
      status: 'error',
      reason: 'store_error',
      message: err instanceof Error ? err.message : 'Store purchase error',
    };
  }
}

/**
 * Restores active StoreKit / Google Play subscriptions from the native store.
 * NEVER fabricates an active entitlement.
 */
export async function restoreColorlunePlusPurchases(): Promise<BillingRestoreResult> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { status: 'offline', reason: 'offline' };
  }

  const plugin = getNativeBillingPlugin();
  if (!plugin) {
    return {
      status: 'unavailable',
      reason: 'pending_native_integration',
    };
  }

  try {
    const result = await plugin.restorePurchases();
    if (result.status === 'restored' && result.entitlement?.isPremium) {
      return {
        status: 'restored',
        entitlement: {
          ...result.entitlement,
          platform: getBillingPlatform() === 'android' ? 'android' : 'ios',
          lastVerifiedAt: Date.now(),
          isSandbox: Boolean(plugin.isSandboxEnvironment || isDevBuild()),
        },
      };
    }
    if (result.status === 'none_found') {
      return { status: 'none_found' };
    }
    return {
      status: 'error',
      reason: 'store_error',
      message: result.message,
    };
  } catch (err) {
    return {
      status: 'error',
      reason: 'store_error',
      message: err instanceof Error ? err.message : 'Restore failed',
    };
  }
}

export async function refreshNativeEntitlement(): Promise<ColorluneEntitlement | null> {
  const plugin = getNativeBillingPlugin();
  if (!plugin?.getCurrentEntitlement) return null;
  try {
    const entitlement = await plugin.getCurrentEntitlement();
    if (!entitlement) return null;
    return {
      ...entitlement,
      platform: getBillingPlatform() === 'android' ? 'android' : 'ios',
      lastVerifiedAt: Date.now(),
      isSandbox: Boolean(plugin.isSandboxEnvironment || isDevBuild()),
    };
  } catch {
    return null;
  }
}

export function listenForNativeEntitlement(listener: (entitlement: ColorluneEntitlement) => void) {
  const plugin = getNativeBillingPlugin();
  return plugin?.addListener?.('entitlementChanged', listener);
}

export async function openNativeSubscriptionManagement(): Promise<SubscriptionManagementResult> {
  const platform = getBillingPlatform();
  const managementUrl =
    platform === 'ios'
      ? 'https://apps.apple.com/account/subscriptions'
      : 'https://play.google.com/store/account/subscriptions';

  const plugin = getNativeBillingPlugin();
  if (plugin?.openSubscriptionManagement) {
    try {
      const res = await plugin.openSubscriptionManagement();
      return {
        opened: Boolean(res?.opened),
        platform,
        managementUrl,
      };
    } catch {
      // Fall through cleanly
    }
  }

  return {
    opened: false,
    platform,
    reason: 'pending_native_integration',
    managementUrl,
  };
}
