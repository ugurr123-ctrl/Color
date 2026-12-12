import { useCallback, useEffect, useRef, useState } from 'react';
import { registerSW } from 'virtual:pwa-register';
import {
  isCapacitorNative,
  runSafeCacheMaintenance,
  warmStarterOfflineContent,
} from './offlineManager';

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

/**
 * Tracks real browser/device online connectivity cleanly.
 */
export function useOnlineStatus(): boolean {
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return isOnline;
}

/**
 * Manages the in-app PWA installation prompt across Chromium/Android/Desktop
 * and iOS Safari, while automatically suppressing itself when already installed
 * (standalone mode) or running inside a Capacitor native iOS/Android shell.
 */
export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return (
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true
    );
  });

  const nativeCapacitor = isCapacitorNative();

  const isIOS =
    typeof navigator !== 'undefined' &&
    /iPad|iPhone|iPod/.test(navigator.userAgent) &&
    !(window as unknown as { MSStream?: unknown }).MSStream;

  useEffect(() => {
    if (typeof window === 'undefined' || nativeCapacitor) return;

    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    if (standalone) {
      setIsInstalled(true);
      return;
    }

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const onInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, [nativeCapacitor]);

  const promptInstall = useCallback(async (): Promise<boolean> => {
    if (!deferredPrompt) return false;
    try {
      await deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      setDeferredPrompt(null);
      return outcome === 'accepted';
    } catch {
      return false;
    }
  }, [deferredPrompt]);

  return {
    isInstallable: !nativeCapacitor && !isInstalled && Boolean(deferredPrompt),
    isInstalled,
    isIOS: !nativeCapacitor && isIOS,
    isNativeCapacitor: nativeCapacitor,
    promptInstall,
  };
}

/**
 * Registers the VitePWA Service Worker safely (automatically skipped inside Capacitor native),
 * runs safe cache version maintenance without touching user progress, warms starter 4-mode
 * + Cozy Village content once idle, and exposes a non-intrusive update flow that NEVER
 * interrupts an active coloring session.
 */
export function usePwaLifecycle(isInActiveColoringSession: boolean) {
  const [needRefresh, setNeedRefresh] = useState(false);
  const [offlineReady, setOfflineReady] = useState(false);
  const [dismissedUpdate, setDismissedUpdate] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const updateSwRef = useRef<((reloadPage?: boolean) => Promise<void>) | null>(null);
  const registrationRef = useRef<ServiceWorkerRegistration | null>(null);

  useEffect(() => {
    let cancelled = false;

    // 1. Safe cache schema maintenance (works in both Web PWA and Capacitor)
    void runSafeCacheMaintenance();

    // 2. Quietly warm starter artworks (all 4 modes) + Cozy Village + starter ambient audio after boot
    const warmTimer = window.setTimeout(() => {
      if (!cancelled) {
        void warmStarterOfflineContent();
      }
    }, 1800);

    // 3. Register Service Worker only in web environments (skip in Capacitor native WebView)
    if (!isCapacitorNative() && typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      try {
        const updateSW = registerSW({
          immediate: true,
          onNeedRefresh() {
            if (!cancelled) {
              setNeedRefresh(true);
              setDismissedUpdate(false);
            }
          },
          onOfflineReady() {
            if (!cancelled) {
              setOfflineReady(true);
            }
          },
          onRegisteredSW(_swUrl, registration) {
            if (registration) {
              registrationRef.current = registration;
            }
          },
          onRegisterError() {
            // Gracefully degrade in restricted iframe/sandboxed environments
          },
        });
        updateSwRef.current = updateSW;
      } catch {
        // Ignore registration errors in unsupported contexts
      }
    }

    return () => {
      cancelled = true;
      window.clearTimeout(warmTimer);
    };
  }, []);

  const applySafeUpdate = useCallback(async () => {
    if (!updateSwRef.current) return;
    setIsUpdating(true);
    try {
      // All user coloring progress is persisted synchronously in localStorage before reload
      await updateSwRef.current(true);
    } catch {
      setIsUpdating(false);
    }
  }, []);

  const dismissUpdate = useCallback(() => {
    setDismissedUpdate(true);
  }, []);

  const checkForUpdates = useCallback(async () => {
    if (registrationRef.current) {
      try {
        await registrationRef.current.update();
      } catch {
        // Ignore offline update check failures
      }
    }
  }, []);

  return {
    /** Only surfaces update UI when NOT inside an active coloring session */
    showUpdatePrompt: needRefresh && !dismissedUpdate && !isInActiveColoringSession,
    needRefresh,
    offlineReady,
    isUpdating,
    applySafeUpdate,
    dismissUpdate,
    checkForUpdates,
  };
}
