import { Capacitor } from '@capacitor/core';
import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar, Style } from '@capacitor/status-bar';

export type NativePlatform = 'ios' | 'android' | 'web';

export function isNativeApp(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

export function getNativePlatform(): NativePlatform {
  try {
    const p = Capacitor.getPlatform();
    if (p === 'ios' || p === 'android') return p;
    return 'web';
  } catch {
    return 'web';
  }
}

export function isCapacitorPluginAvailable(pluginName: string): boolean {
  try {
    return Capacitor.isPluginAvailable(pluginName);
  } catch {
    return false;
  }
}

/**
 * Configures native StatusBar appearance (warm cream background, dark icons)
 * and dismisses the native SplashScreen smoothly once the React app shell is ready.
 * Safe no-op in standard web browsers.
 */
export async function initializeNativeShell(): Promise<void> {
  if (typeof document !== 'undefined') {
    const platform = getNativePlatform();
    document.documentElement.dataset.platform = platform;
    if (isNativeApp()) {
      document.documentElement.classList.add('capacitor-native');
    }
  }

  if (!isNativeApp()) return;

  // 1. Style native Status Bar to match Colorlune's warm ivory palette (#FAF6EF)
  if (isCapacitorPluginAvailable('StatusBar')) {
    try {
      // Style.Light = dark text/icons suited for light backgrounds
      await StatusBar.setStyle({ style: Style.Light });
      await StatusBar.setOverlaysWebView({ overlay: false });
      if (getNativePlatform() === 'android') {
        await StatusBar.setBackgroundColor({ color: '#FAF6EF' });
      }
    } catch {
      // Ignore unsupported OS version status bar calls
    }
  }

  // 2. Smoothly hide native SplashScreen after first paint
  if (isCapacitorPluginAvailable('SplashScreen')) {
    try {
      await SplashScreen.hide({ fadeOutDuration: 280 });
    } catch {
      // Ignore if already hidden
    }
  }
}
