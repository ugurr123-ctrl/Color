import { App as CapApp } from '@capacitor/app';
import type { PluginListenerHandle } from '@capacitor/core';
import { isCapacitorPluginAvailable, isNativeApp } from './capacitorRuntime';

export interface NativeLifecycleCallbacks {
  /** Called when the app enters background, loses audio focus, or is interrupted by OS (call/Siri/alarm) */
  onBackgroundOrAudioInterrupt: () => void;
  /** Called when the app returns cleanly to foreground */
  onForegroundResume: () => void;
  /**
   * Called when Android hardware back button is pressed.
   * Return `true` if the app handled navigation internally (closing modal/studio/returning to Discover).
   * Return `false` at the root screen so the app can minimize cleanly.
   */
  onAndroidBackButton: () => boolean;
}

/**
 * Subscribes to native iOS/Android application lifecycle events, OS audio interruptions,
 * and Android hardware back-button navigation via @capacitor/app, while keeping
 * web pagehide/visibilitychange listeners intact.
 */
export function registerNativeLifecycleHandlers(
  callbacks: NativeLifecycleCallbacks
): () => void {
  const handles: PluginListenerHandle[] = [];
  let disposed = false;

  const handlePause = () => {
    if (!disposed) {
      callbacks.onBackgroundOrAudioInterrupt();
    }
  };

  const handleResume = () => {
    if (!disposed) {
      callbacks.onForegroundResume();
    }
  };

  // Standard web + WKWebView/WebView audio-interruption / visibility safety net
  const onVisibilityChange = () => {
    if (document.hidden) {
      handlePause();
    } else {
      handleResume();
    }
  };

  const onWindowBlur = () => {
    // On iOS/Android, incoming phone calls or control center overlays trigger blur before visibilitychange
    if (isNativeApp()) {
      handlePause();
    }
  };

  const onPageHide = () => {
    handlePause();
  };

  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', onVisibilityChange);
  }
  if (typeof window !== 'undefined') {
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('blur', onWindowBlur);
  }

  // Native Capacitor App lifecycle & Android Back Button
  if (isNativeApp() && isCapacitorPluginAvailable('App')) {
    void CapApp.addListener('appStateChange', ({ isActive }) => {
      if (isActive) {
        handleResume();
      } else {
        handlePause();
      }
    }).then((h) => {
      if (disposed) {
        void h.remove();
      } else {
        handles.push(h);
      }
    });

    void CapApp.addListener('pause', () => {
      handlePause();
    }).then((h) => {
      if (disposed) {
        void h.remove();
      } else {
        handles.push(h);
      }
    });

    void CapApp.addListener('resume', () => {
      handleResume();
    }).then((h) => {
      if (disposed) {
        void h.remove();
      } else {
        handles.push(h);
      }
    });

    void CapApp.addListener('backButton', () => {
      if (disposed) return;
      const handled = callbacks.onAndroidBackButton();
      if (!handled) {
        // Minimize gracefully on root screen instead of abruptly killing state
        void CapApp.minimizeApp().catch(() => {});
      }
    }).then((h) => {
      if (disposed) {
        void h.remove();
      } else {
        handles.push(h);
      }
    });
  }

  return () => {
    disposed = true;
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', onVisibilityChange);
    }
    if (typeof window !== 'undefined') {
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('blur', onWindowBlur);
    }
    for (const h of handles) {
      void h.remove();
    }
  };
}
