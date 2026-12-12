import { Preferences } from '@capacitor/preferences';
import { isCapacitorPluginAvailable, isNativeApp } from './capacitorRuntime';

/**
 * Native persistent storage mirror backed by @capacitor/preferences
 * (NSUserDefaults on iOS, SharedPreferences on Android).
 *
 * Guarantees that user coloring progress, My World unlocks, achievements,
 * relaxation audio settings, and language choice survive iOS WKWebView
 * low-storage eviction while preserving synchronous localStorage reads.
 *
 * Never stores sensitive billing receipts or payment tokens.
 */

export const NATIVE_MIRRORED_KEYS = [
  'colorlune.state.v4',
  'colorlune.language.v2',
  'colorlune.offline.schema.v1',
] as const;

const writeTimers = new Map<string, number>();

export function mirrorKeyToNativePreferences(key: string, value: string): void {
  if (!isNativeApp() || !isCapacitorPluginAvailable('Preferences')) return;

  // Debounce rapid paint strokes slightly so native storage writes remain silky smooth
  const existing = writeTimers.get(key);
  if (existing !== undefined && typeof window !== 'undefined') {
    window.clearTimeout(existing);
  }

  if (typeof window === 'undefined') {
    void Preferences.set({ key, value }).catch(() => {});
    return;
  }

  const timer = window.setTimeout(() => {
    writeTimers.delete(key);
    void Preferences.set({ key, value }).catch(() => {});
  }, 250);
  writeTimers.set(key, timer);
}

/**
 * Immediately flushes all critical localStorage keys into native @capacitor/preferences
 * (called on app backgrounding / pause so zero progress is ever lost).
 */
export async function flushCriticalStorageToNative(): Promise<void> {
  if (!isNativeApp() || !isCapacitorPluginAvailable('Preferences')) return;
  if (typeof localStorage === 'undefined') return;

  for (const [key, timer] of writeTimers.entries()) {
    if (typeof window !== 'undefined') window.clearTimeout(timer);
    writeTimers.delete(key);
  }

  await Promise.all(
    NATIVE_MIRRORED_KEYS.map(async (key) => {
      try {
        const value = localStorage.getItem(key);
        if (value !== null) {
          await Preferences.set({ key, value });
        }
      } catch {
        // Ignore storage write errors
      }
    })
  );
}

/**
 * Hydrates localStorage from native @capacitor/preferences before React mounts.
 * If WKWebView purged localStorage while native Preferences retained the user's progress,
 * this seamlessly restores 100% of saved coloring progress before first render.
 */
export async function hydrateStorageFromNativePreferences(): Promise<{
  restoredKeys: string[];
}> {
  const restoredKeys: string[] = [];
  if (!isNativeApp() || !isCapacitorPluginAvailable('Preferences')) {
    return { restoredKeys };
  }
  if (typeof localStorage === 'undefined') {
    return { restoredKeys };
  }

  await Promise.all(
    NATIVE_MIRRORED_KEYS.map(async (key) => {
      try {
        const localVal = localStorage.getItem(key);
        const { value: nativeVal } = await Preferences.get({ key });

        if (!localVal && nativeVal) {
          localStorage.setItem(key, nativeVal);
          restoredKeys.push(key);
        } else if (localVal && !nativeVal) {
          await Preferences.set({ key, value: localVal });
        } else if (localVal && nativeVal && key === 'colorlune.state.v4') {
          // Keep whichever snapshot has the newer updatedAt timestamp
          try {
            const localObj = JSON.parse(localVal) as { updatedAt?: number };
            const nativeObj = JSON.parse(nativeVal) as { updatedAt?: number };
            if ((nativeObj.updatedAt ?? 0) > (localObj.updatedAt ?? 0)) {
              localStorage.setItem(key, nativeVal);
              restoredKeys.push(key);
            }
          } catch {
            // Keep existing localStorage on parse error
          }
        }
      } catch {
        // Ignore individual key hydration errors
      }
    })
  );

  return { restoredKeys };
}
