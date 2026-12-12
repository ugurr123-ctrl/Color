import { ARTWORKS } from '../data/artworks';
import { OFFLINE_PACKAGES } from '../data/offlinePackages';
import { getWorldById, WORLDS } from '../data/worldsData';
import { mirrorKeyToNativePreferences } from '../native/nativeStorage';
import { AmbientSoundId, Artwork, WorldId } from '../types';
import {
  cacheArtArtworkOffline,
  getLazyPackUrl,
  isLazySvgArtwork,
  removeArtArtworkOffline,
} from './artPackageLoader';
import {
  AMBIENT_SOUND_TRACKS,
  RELAXATION_AUDIO_CACHE_NAME,
} from './relaxationAudioEngine';
import {
  cacheWorldObjectOffline,
  getWorldManifestUrl,
  getWorldObjectPackUrl,
  removeWorldPackageFromCache,
  WORLD_PACKS_CACHE_NAME,
} from './worldPackageLoader';

export const OFFLINE_CACHE_SCHEMA_VERSION = 1;
const OFFLINE_SCHEMA_STORAGE_KEY = 'colorlune.offline.schema.v1';

/**
 * Versioned Cache API buckets owned by Colorlune.
 * Matches Workbox runtimeCaching cache names in vite.config.ts so
 * Service Worker responses and explicit user downloads share one unified store.
 */
export const OFFLINE_CACHE_NAMES = {
  classic: 'colorlune-classic-packs-v1',
  art: 'colorlune-art-packs-v1',
  living: 'colorlune-living-packs-v1',
  worlds: WORLD_PACKS_CACHE_NAME,
  audio: RELAXATION_AUDIO_CACHE_NAME,
  media: 'colorlune-media-v1',
  fonts: 'colorlune-google-fonts-v1',
  fontsCss: 'colorlune-google-fonts-css-v1',
} as const;

const ACTIVE_COLORLUNE_CACHES = new Set<string>(Object.values(OFFLINE_CACHE_NAMES));

/**
 * SECURITY DENYLIST: Sensitive billing, store receipt, subscription, entitlement,
 * and advertising/consent URLs must NEVER be stored in offline caches.
 */
export const SENSITIVE_BILLING_URL_PATTERN =
  /\/(billing|purchase|purchases|receipt|receipts|subscription|subscriptions|entitlement|entitlements|checkout|payment|admob|consent)\b|play\.googleapis\.com|buy\.itunes\.apple\.com|sandbox\.itunes\.apple\.com|googleads\.g\.doubleclick\.net|pagead2\.googlesyndication\.com/i;

export function isSensitiveBillingUrl(url: string): boolean {
  return SENSITIVE_BILLING_URL_PATTERN.test(url);
}

/**
 * Starter offline world bundled & warmed automatically on install so users
 * can enjoy My World immediately offline.
 */
export const STARTER_OFFLINE_WORLD_ID: WorldId = 'cozy-village';

/**
 * Starter offline artworks bundled across ALL FOUR coloring modes
 * (Classic Color, Pixel Color, Art Color, Living Art) — all free-tier accessible.
 */
export const STARTER_OFFLINE_ARTWORK_IDS: readonly string[] = [
  // Classic Color
  'classic:classic-cozy-sunlit-bakery:calm',
  'classic:classic-cozy-sunlit-bakery:medium',
  'classic:classic-animal-sleepy-fox:calm',
  'classic:classic-animal-sleepy-fox:medium',
  // Pixel Color (bundled inside app shell JS)
  'pixel:pixel-sleepy-cat:calm',
  'pixel:pixel-sleepy-cat:medium',
  'pixel:cozy-fireplace:calm',
  'pixel:cozy-fireplace:medium',
  // Art Color
  'art:art-wc-cottage-garden:calm',
  'art:art-wc-cottage-garden:medium',
  'art:art-ps-lavender-sunset:calm',
  'art:art-ps-lavender-sunset:medium',
  // Living Art (cozy-fireplace bundled in JS + rainy-window precached)
  'living:cozy-fireplace:calm',
  'living:cozy-fireplace:medium',
  'living:living-cozy-rainy-window:calm',
  'living:living-cozy-rainy-window:medium',
];

export const STARTER_AMBIENT_SOUND_IDS: readonly AmbientSoundId[] = ['rain', 'fireplace'];

export type DownloadTaskKind = 'artwork-pack' | 'world-pack' | 'audio-bundle';
export type DownloadTaskStatus = 'idle' | 'downloading' | 'interrupted' | 'completed';

export interface DownloadTaskProgress {
  id: string;
  kind: DownloadTaskKind;
  status: DownloadTaskStatus;
  completedItems: number;
  totalItems: number;
  downloadedBytes: number;
  percent: number;
  errorReason?: 'offline' | 'cancelled' | 'network';
}

export interface OfflineStorageSummary {
  artworkBytes: number;
  worldBytes: number;
  audioBytes: number;
  shellAndMediaBytes: number;
  totalCachedBytes: number;
  quotaBytes: number | null;
  usageBytes: number | null;
  cachedAudioCount: number;
  totalAudioCount: number;
  downloadedWorldIds: WorldId[];
  starterWorldReady: boolean;
  starterArtworksReadyCount: number;
  starterArtworksTotalCount: number;
}

/**
 * Detects whether Colorlune is currently running inside a Capacitor native
 * iOS or Android shell. Service Worker registration and browser install prompts
 * safely no-op inside Capacitor WebView while Cache API & offline storage stay active.
 */
export function isCapacitorNative(): boolean {
  if (typeof window === 'undefined') return false;
  const win = window as unknown as {
    Capacitor?: {
      isNativePlatform?: () => boolean;
      getPlatform?: () => string;
    };
  };
  if (typeof win.Capacitor?.isNativePlatform === 'function') {
    try {
      return Boolean(win.Capacitor.isNativePlatform());
    } catch {
      return false;
    }
  }
  const proto = window.location?.protocol ?? '';
  return proto === 'capacitor:' || proto === 'ionic:';
}

export function formatStorageBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// Active AbortControllers keyed by task ID (packageId / worldId / 'ambient-audio')
const activeDownloadControllers = new Map<string, AbortController>();

export function cancelOfflineDownload(taskId: string): void {
  const controller = activeDownloadControllers.get(taskId);
  if (controller) {
    controller.abort();
    activeDownloadControllers.delete(taskId);
  }
}

export function isDownloadActive(taskId: string): boolean {
  return activeDownloadControllers.has(taskId);
}

/**
 * Safe cache versioning & migration:
 * Removes obsolete `colorlune-*` Cache API buckets from previous schema versions
 * while strictly preserving all Workbox precaches and ALL user progress in localStorage.
 */
export async function runSafeCacheMaintenance(): Promise<{
  removedCaches: string[];
  schemaVersion: number;
}> {
  const removedCaches: string[] = [];

  if (typeof window !== 'undefined' && 'caches' in window) {
    try {
      const keys = await window.caches.keys();
      for (const key of keys) {
        // Keep Workbox precaches (`workbox-precache-*` / `colorlune-v1-*`) and current active caches
        const isColorluneOwned = key.startsWith('colorlune-');
        const isCurrentPrecache = key.startsWith(`colorlune-v${OFFLINE_CACHE_SCHEMA_VERSION}-`);
        if (isColorluneOwned && !isCurrentPrecache && !ACTIVE_COLORLUNE_CACHES.has(key)) {
          const deleted = await window.caches.delete(key);
          if (deleted) removedCaches.push(key);
        }
      }
    } catch {
      // Ignore Cache API errors gracefully
    }
  }

  try {
    if (typeof localStorage !== 'undefined') {
      const schemaPayload = JSON.stringify({
        schemaVersion: OFFLINE_CACHE_SCHEMA_VERSION,
        verifiedAt: Date.now(),
      });
      localStorage.setItem(OFFLINE_SCHEMA_STORAGE_KEY, schemaPayload);
      mirrorKeyToNativePreferences(OFFLINE_SCHEMA_STORAGE_KEY, schemaPayload);
    }
  } catch {
    // Ignore storage errors
  }

  return { removedCaches, schemaVersion: OFFLINE_CACHE_SCHEMA_VERSION };
}

/**
 * Warms starter artworks across all 4 modes, Cozy Village starter world (all 15 objects),
 * and starter ambient audio tracks into Cache API quietly in the background while online.
 * Completely idempotent: skips already-cached assets and never blocks the UI.
 */
export async function warmStarterOfflineContent(): Promise<{
  artworksWarmed: number;
  worldObjectsWarmed: number;
  audioWarmed: number;
}> {
  if (typeof window === 'undefined' || !('caches' in window)) {
    return { artworksWarmed: 0, worldObjectsWarmed: 0, audioWarmed: 0 };
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { artworksWarmed: 0, worldObjectsWarmed: 0, audioWarmed: 0 };
  }

  let artworksWarmed = 0;
  let worldObjectsWarmed = 0;
  let audioWarmed = 0;

  // 1. Starter artworks across Classic, Pixel, Art, and Living modes
  for (const artworkId of STARTER_OFFLINE_ARTWORK_IDS) {
    const art = ARTWORKS.find((a) => a.id === artworkId);
    if (!art) continue;
    if (isLazySvgArtwork(art)) {
      const res = await cacheArtArtworkOffline(art);
      if (res.ok) artworksWarmed++;
    } else {
      // Pixel & bundled Living templates are already inside the app shell JS bundle
      artworksWarmed++;
    }
  }

  // 2. Cozy Village starter world (manifest + diorama + all 15 objects & thumbs)
  const cozyWorld = getWorldById(STARTER_OFFLINE_WORLD_ID);
  if (cozyWorld) {
    try {
      const cache = await window.caches.open(WORLD_PACKS_CACHE_NAME);
      const manifestUrl = getWorldManifestUrl(cozyWorld.id);
      if (!isSensitiveBillingUrl(manifestUrl) && !(await cache.match(manifestUrl))) {
        const mRes = await fetch(manifestUrl);
        if (mRes.ok) await cache.put(manifestUrl, mRes);
      }
      if (cozyWorld.dioramaImage && !isSensitiveBillingUrl(cozyWorld.dioramaImage)) {
        const mediaCache = await window.caches.open(OFFLINE_CACHE_NAMES.media);
        if (!(await mediaCache.match(cozyWorld.dioramaImage))) {
          const dRes = await fetch(cozyWorld.dioramaImage);
          if (dRes.ok) await mediaCache.put(cozyWorld.dioramaImage, dRes);
        }
      }
    } catch {
      // Non-fatal
    }

    for (const obj of cozyWorld.objects) {
      const res = await cacheWorldObjectOffline(cozyWorld.id, obj.id, obj.thumbUrl);
      if (res.ok) worldObjectsWarmed++;
    }
  }

  // 3. Starter ambient audio tracks (Gentle Rain + Fireplace)
  try {
    const audioCache = await window.caches.open(RELAXATION_AUDIO_CACHE_NAME);
    for (const soundId of STARTER_AMBIENT_SOUND_IDS) {
      const track = AMBIENT_SOUND_TRACKS.find((t) => t.id === soundId);
      if (!track || isSensitiveBillingUrl(track.assetUrl)) continue;
      const existing = await audioCache.match(track.assetUrl);
      if (existing) {
        audioWarmed++;
        continue;
      }
      const res = await fetch(track.assetUrl);
      if (res.ok) {
        await audioCache.put(track.assetUrl, res);
        audioWarmed++;
      }
    }
  } catch {
    // Non-fatal
  }

  return { artworksWarmed, worldObjectsWarmed, audioWarmed };
}

/**
 * Checks if a lazy artwork JSON is already cached in Cache API.
 */
async function isLazyArtworkCached(artwork: Artwork): Promise<boolean> {
  if (!isLazySvgArtwork(artwork)) return true;
  if (typeof window === 'undefined' || !('caches' in window)) return false;
  const cacheName = artwork.isLazyClassicPack
    ? OFFLINE_CACHE_NAMES.classic
    : artwork.isLazyLivingPack
      ? OFFLINE_CACHE_NAMES.living
      : OFFLINE_CACHE_NAMES.art;
  try {
    const cache = await window.caches.open(cacheName);
    const match = await cache.match(getLazyPackUrl(artwork));
    return Boolean(match);
  } catch {
    return false;
  }
}

/**
 * Downloads a curated artwork package with real item-by-item progress, byte counting,
 * cancellation support, and graceful interrupted-download resumption (already-cached
 * items are preserved and skipped on Resume).
 */
export async function downloadArtworkPackageWithProgress(
  packageId: string,
  onProgress?: (progress: DownloadTaskProgress) => void
): Promise<{
  ok: boolean;
  interrupted: boolean;
  sizeBytes: number;
  completedItems: number;
  totalItems: number;
  errorReason?: 'offline' | 'cancelled' | 'network';
}> {
  const pkg = OFFLINE_PACKAGES.find((p) => p.id === packageId);
  if (!pkg) {
    return { ok: false, interrupted: false, sizeBytes: 0, completedItems: 0, totalItems: 0 };
  }

  const artworksInPkg = pkg.artworkIds
    .map((id) => ARTWORKS.find((a) => a.id === id))
    .filter((a): a is Artwork => Boolean(a));

  const totalItems = artworksInPkg.length;
  if (totalItems === 0) {
    return { ok: false, interrupted: false, sizeBytes: 0, completedItems: 0, totalItems: 0 };
  }

  cancelOfflineDownload(packageId);
  const controller = new AbortController();
  activeDownloadControllers.set(packageId, controller);

  let completedItems = 0;
  let downloadedBytes = 0;

  const emit = (status: DownloadTaskStatus, errorReason?: 'offline' | 'cancelled' | 'network') => {
    onProgress?.({
      id: packageId,
      kind: 'artwork-pack',
      status,
      completedItems,
      totalItems,
      downloadedBytes,
      percent: Math.round((completedItems / totalItems) * 100),
      errorReason,
    });
  };

  emit('downloading');

  try {
    for (const art of artworksInPkg) {
      if (controller.signal.aborted) {
        emit('interrupted', 'cancelled');
        return {
          ok: false,
          interrupted: true,
          sizeBytes: downloadedBytes,
          completedItems,
          totalItems,
          errorReason: 'cancelled',
        };
      }

      if (isLazySvgArtwork(art)) {
        const packUrl = getLazyPackUrl(art);
        if (isSensitiveBillingUrl(packUrl)) {
          continue;
        }
        const alreadyCached = await isLazyArtworkCached(art);
        if (!alreadyCached && typeof navigator !== 'undefined' && navigator.onLine === false) {
          emit('interrupted', 'offline');
          return {
            ok: false,
            interrupted: true,
            sizeBytes: downloadedBytes,
            completedItems,
            totalItems,
            errorReason: 'offline',
          };
        }

        const res = await cacheArtArtworkOffline(art);
        if (!res.ok) {
          const reason =
            controller.signal.aborted
              ? 'cancelled'
              : typeof navigator !== 'undefined' && navigator.onLine === false
                ? 'offline'
                : 'network';
          emit('interrupted', reason);
          return {
            ok: false,
            interrupted: true,
            sizeBytes: downloadedBytes,
            completedItems,
            totalItems,
            errorReason: reason,
          };
        }
        downloadedBytes += res.sizeBytes;
      } else {
        // Bundled Pixel or Living template — measure lightweight serialized footprint
        downloadedBytes += 12 * 1024;
      }

      completedItems++;
      emit('downloading');
    }

    emit('completed');
    return {
      ok: true,
      interrupted: false,
      sizeBytes: downloadedBytes,
      completedItems,
      totalItems,
    };
  } finally {
    if (activeDownloadControllers.get(packageId) === controller) {
      activeDownloadControllers.delete(packageId);
    }
  }
}

/**
 * Removes a downloaded artwork package's cached files from Cache API without touching
 * any user coloring progress. Preserves assets shared with starter artworks.
 */
export async function removeArtworkPackageAssets(packageId: string): Promise<void> {
  const pkg = OFFLINE_PACKAGES.find((p) => p.id === packageId);
  if (!pkg) return;

  const starterSet = new Set(STARTER_OFFLINE_ARTWORK_IDS);
  for (const id of pkg.artworkIds) {
    if (starterSet.has(id)) continue;
    const art = ARTWORKS.find((a) => a.id === id);
    if (art && isLazySvgArtwork(art)) {
      await removeArtArtworkOffline(art);
    }
  }
}

/**
 * Downloads a complete My World package (manifest + diorama + all 15 objects & transparent thumbs)
 * into Cache API (`colorlune-world-packs-v1`) with live progress, cancellation, and safe resume.
 */
export async function downloadWorldPackageWithProgress(
  worldId: WorldId,
  onProgress?: (progress: DownloadTaskProgress) => void
): Promise<{
  ok: boolean;
  interrupted: boolean;
  sizeBytes: number;
  completedItems: number;
  totalItems: number;
  errorReason?: 'offline' | 'cancelled' | 'network';
}> {
  const world = getWorldById(worldId);
  if (!world) {
    return { ok: false, interrupted: false, sizeBytes: 0, completedItems: 0, totalItems: 0 };
  }

  const taskId = `world:${worldId}`;
  cancelOfflineDownload(taskId);
  const controller = new AbortController();
  activeDownloadControllers.set(taskId, controller);

  const totalItems = world.objects.length + 1; // 15 objects + manifest/diorama step
  let completedItems = 0;
  let downloadedBytes = 0;

  const emit = (status: DownloadTaskStatus, errorReason?: 'offline' | 'cancelled' | 'network') => {
    onProgress?.({
      id: taskId,
      kind: 'world-pack',
      status,
      completedItems,
      totalItems,
      downloadedBytes,
      percent: Math.round((completedItems / totalItems) * 100),
      errorReason,
    });
  };

  emit('downloading');

  try {
    // Step 1: Cache manifest + diorama image
    if (typeof window !== 'undefined' && 'caches' in window) {
      const worldCache = await window.caches.open(WORLD_PACKS_CACHE_NAME);
      const manifestUrl = getWorldManifestUrl(worldId);
      if (!isSensitiveBillingUrl(manifestUrl)) {
        const existingManifest = await worldCache.match(manifestUrl);
        if (existingManifest) {
          downloadedBytes += (await existingManifest.clone().blob()).size;
        } else {
          const mRes = await fetch(manifestUrl, { signal: controller.signal });
          if (mRes.ok) {
            const mBlob = await mRes.clone().blob();
            await worldCache.put(manifestUrl, mRes);
            downloadedBytes += mBlob.size;
          }
        }
      }

      if (world.dioramaImage && !isSensitiveBillingUrl(world.dioramaImage)) {
        const mediaCache = await window.caches.open(OFFLINE_CACHE_NAMES.media);
        const existingDiorama = await mediaCache.match(world.dioramaImage);
        if (existingDiorama) {
          downloadedBytes += (await existingDiorama.clone().blob()).size;
        } else {
          const dRes = await fetch(world.dioramaImage, { signal: controller.signal });
          if (dRes.ok) {
            const dBlob = await dRes.clone().blob();
            await mediaCache.put(world.dioramaImage, dRes);
            downloadedBytes += dBlob.size;
          }
        }
      }
    }
    completedItems++;
    emit('downloading');

    // Step 2: Download all 15 objects + transparent thumbnails sequentially with abort & resume support
    for (const obj of world.objects) {
      if (controller.signal.aborted) {
        emit('interrupted', 'cancelled');
        return {
          ok: false,
          interrupted: true,
          sizeBytes: downloadedBytes,
          completedItems,
          totalItems,
          errorReason: 'cancelled',
        };
      }

      const res = await cacheWorldObjectOffline(
        worldId,
        obj.id,
        obj.thumbUrl,
        controller.signal
      );

      if (!res.ok) {
        const reason = controller.signal.aborted
          ? 'cancelled'
          : typeof navigator !== 'undefined' && navigator.onLine === false
            ? 'offline'
            : 'network';
        emit('interrupted', reason);
        return {
          ok: false,
          interrupted: true,
          sizeBytes: downloadedBytes,
          completedItems,
          totalItems,
          errorReason: reason,
        };
      }

      downloadedBytes += res.sizeBytes;
      completedItems++;
      emit('downloading');
    }

    emit('completed');
    return {
      ok: true,
      interrupted: false,
      sizeBytes: downloadedBytes,
      completedItems,
      totalItems,
    };
  } catch {
    const reason = controller.signal.aborted
      ? 'cancelled'
      : typeof navigator !== 'undefined' && navigator.onLine === false
        ? 'offline'
        : 'network';
    emit('interrupted', reason);
    return {
      ok: false,
      interrupted: true,
      sizeBytes: downloadedBytes,
      completedItems,
      totalItems,
      errorReason: reason,
    };
  } finally {
    if (activeDownloadControllers.get(taskId) === controller) {
      activeDownloadControllers.delete(taskId);
    }
  }
}

/**
 * Removes a downloaded world's cached JSON packs & thumbnails while strictly preserving
 * all world coloring progress, unlocked objects, and completed world badges.
 */
export async function removeWorldPackageOffline(worldId: WorldId): Promise<void> {
  const world = getWorldById(worldId);
  if (!world) return;
  await removeWorldPackageFromCache(
    worldId,
    world.objects.map((o) => o.id),
    world.objects.map((o) => o.thumbUrl).filter((u): u is string => Boolean(u)),
    undefined // Keep diorama preview image in media cache so My World hub cards stay crisp
  );
}

/**
 * Checks whether all 15 objects of a world are currently cached offline in Cache API.
 */
export async function isWorldFullyCachedOffline(worldId: WorldId): Promise<{
  cachedCount: number;
  totalCount: number;
  isComplete: boolean;
}> {
  const world = getWorldById(worldId);
  const totalCount = world.objects.length;
  if (typeof window === 'undefined' || !('caches' in window)) {
    return { cachedCount: 0, totalCount, isComplete: false };
  }

  let cachedCount = 0;
  try {
    const cache = await window.caches.open(WORLD_PACKS_CACHE_NAME);
    const checks = await Promise.all(
      world.objects.map((obj) => cache.match(getWorldObjectPackUrl(worldId, obj.id)))
    );
    cachedCount = checks.filter(Boolean).length;
  } catch {
    return { cachedCount: 0, totalCount, isComplete: false };
  }

  return {
    cachedCount,
    totalCount,
    isComplete: totalCount > 0 && cachedCount >= totalCount,
  };
}

/**
 * Downloads all 8 ambient relaxation audio tracks into `colorlune-relaxation-audio-v1`
 * with live progress, abort, and resume support.
 */
export async function downloadAllAmbientAudioWithProgress(
  onProgress?: (progress: DownloadTaskProgress) => void
): Promise<{
  ok: boolean;
  interrupted: boolean;
  sizeBytes: number;
  completedItems: number;
  totalItems: number;
  errorReason?: 'offline' | 'cancelled' | 'network';
}> {
  const taskId = 'ambient-audio-all';
  const totalItems = AMBIENT_SOUND_TRACKS.length;
  if (typeof window === 'undefined' || !('caches' in window)) {
    return { ok: false, interrupted: false, sizeBytes: 0, completedItems: 0, totalItems };
  }

  cancelOfflineDownload(taskId);
  const controller = new AbortController();
  activeDownloadControllers.set(taskId, controller);

  let completedItems = 0;
  let downloadedBytes = 0;

  const emit = (status: DownloadTaskStatus, errorReason?: 'offline' | 'cancelled' | 'network') => {
    onProgress?.({
      id: taskId,
      kind: 'audio-bundle',
      status,
      completedItems,
      totalItems,
      downloadedBytes,
      percent: Math.round((completedItems / totalItems) * 100),
      errorReason,
    });
  };

  emit('downloading');

  try {
    const cache = await window.caches.open(RELAXATION_AUDIO_CACHE_NAME);

    for (const track of AMBIENT_SOUND_TRACKS) {
      if (controller.signal.aborted) {
        emit('interrupted', 'cancelled');
        return {
          ok: false,
          interrupted: true,
          sizeBytes: downloadedBytes,
          completedItems,
          totalItems,
          errorReason: 'cancelled',
        };
      }

      if (isSensitiveBillingUrl(track.assetUrl)) continue;

      const existing = await cache.match(track.assetUrl);
      if (existing) {
        downloadedBytes += (await existing.clone().blob()).size;
        completedItems++;
        emit('downloading');
        continue;
      }

      const res = await fetch(track.assetUrl, { signal: controller.signal });
      if (!res.ok) {
        const reason =
          typeof navigator !== 'undefined' && navigator.onLine === false ? 'offline' : 'network';
        emit('interrupted', reason);
        return {
          ok: false,
          interrupted: true,
          sizeBytes: downloadedBytes,
          completedItems,
          totalItems,
          errorReason: reason,
        };
      }

      const blob = await res.clone().blob();
      await cache.put(track.assetUrl, res);
      downloadedBytes += blob.size;
      completedItems++;
      emit('downloading');
    }

    emit('completed');
    return {
      ok: true,
      interrupted: false,
      sizeBytes: downloadedBytes,
      completedItems,
      totalItems,
    };
  } catch {
    const reason = controller.signal.aborted
      ? 'cancelled'
      : typeof navigator !== 'undefined' && navigator.onLine === false
        ? 'offline'
        : 'network';
    emit('interrupted', reason);
    return {
      ok: false,
      interrupted: true,
      sizeBytes: downloadedBytes,
      completedItems,
      totalItems,
      errorReason: reason,
    };
  } finally {
    if (activeDownloadControllers.get(taskId) === controller) {
      activeDownloadControllers.delete(taskId);
    }
  }
}

/**
 * Clears cached ambient audio tracks (preserving starter Rain & Fireplace unless `clearAll` is true)
 * without ever modifying the user's audio volume or mixer preferences.
 */
export async function removeAmbientAudioOffline(clearAll = false): Promise<void> {
  if (typeof window === 'undefined' || !('caches' in window)) return;
  try {
    const cache = await window.caches.open(RELAXATION_AUDIO_CACHE_NAME);
    const starterSet = new Set<string>(STARTER_AMBIENT_SOUND_IDS);
    for (const track of AMBIENT_SOUND_TRACKS) {
      if (!clearAll && starterSet.has(track.id)) continue;
      await cache.delete(track.assetUrl);
    }
  } catch {
    // Ignore
  }
}

async function measureCacheBucketBytes(cacheName: string): Promise<number> {
  if (typeof window === 'undefined' || !('caches' in window)) return 0;
  try {
    const hasCache = await window.caches.has(cacheName);
    if (!hasCache) return 0;
    const cache = await window.caches.open(cacheName);
    const requests = await cache.keys();
    let total = 0;
    for (const req of requests) {
      try {
        const res = await cache.match(req);
        if (!res) continue;
        const contentLength = res.headers.get('content-length');
        if (contentLength && /^\d+$/.test(contentLength)) {
          total += Number(contentLength);
        } else {
          const blob = await res.blob();
          total += blob.size;
        }
      } catch {
        // Ignore opaque or unreadable entries
      }
    }
    return total;
  } catch {
    return 0;
  }
}

/**
 * Inspects real offline storage across all Colorlune caches, localStorage offline blobs,
 * downloaded worlds, starter artworks, ambient audio tracks, and browser storage quota.
 */
export async function inspectOfflineStorage(): Promise<OfflineStorageSummary> {
  const [classicBytes, artBytes, livingBytes, worldBytes, audioBytes, mediaBytes] =
    await Promise.all([
      measureCacheBucketBytes(OFFLINE_CACHE_NAMES.classic),
      measureCacheBucketBytes(OFFLINE_CACHE_NAMES.art),
      measureCacheBucketBytes(OFFLINE_CACHE_NAMES.living),
      measureCacheBucketBytes(OFFLINE_CACHE_NAMES.worlds),
      measureCacheBucketBytes(OFFLINE_CACHE_NAMES.audio),
      measureCacheBucketBytes(OFFLINE_CACHE_NAMES.media),
    ]);

  // Include localStorage offline pack blobs (Pixel/bundled packs)
  let localOfflineBytes = 0;
  try {
    if (typeof localStorage !== 'undefined') {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (
          key &&
          (key.startsWith('colorlune.offline.pkg.v1:') ||
            key.startsWith('colorlune.offline.art.v1:') ||
            key.startsWith('colorlune.offline.pkg.v1.') ||
            key.startsWith('colorlune.offline.art.v1.'))
        ) {
          const val = localStorage.getItem(key);
          if (val) localOfflineBytes += val.length * 2;
        }
      }
    }
  } catch {
    // Ignore
  }

  // Count cached ambient tracks
  let cachedAudioCount = 0;
  if (typeof window !== 'undefined' && 'caches' in window) {
    try {
      const audioCache = await window.caches.open(RELAXATION_AUDIO_CACHE_NAME);
      const matches = await Promise.all(
        AMBIENT_SOUND_TRACKS.map((t) => audioCache.match(t.assetUrl))
      );
      cachedAudioCount = matches.filter(Boolean).length;
    } catch {
      cachedAudioCount = 0;
    }
  }

  // Verify downloaded worlds
  const worldChecks = await Promise.all(
    WORLDS.map(async (w) => ({
      worldId: w.id,
      status: await isWorldFullyCachedOffline(w.id),
    }))
  );
  const downloadedWorldIds = worldChecks
    .filter((entry) => entry.status.isComplete)
    .map((entry) => entry.worldId);

  // Verify starter artworks across all 4 modes
  let starterArtworksReadyCount = 0;
  for (const id of STARTER_OFFLINE_ARTWORK_IDS) {
    const art = ARTWORKS.find((a) => a.id === id);
    if (!art) continue;
    if (!isLazySvgArtwork(art) || (await isLazyArtworkCached(art))) {
      starterArtworksReadyCount++;
    }
  }

  // Browser storage quota estimate (when available)
  let quotaBytes: number | null = null;
  let usageBytes: number | null = null;
  if (typeof navigator !== 'undefined' && navigator.storage?.estimate) {
    try {
      const est = await navigator.storage.estimate();
      quotaBytes = typeof est.quota === 'number' ? est.quota : null;
      usageBytes = typeof est.usage === 'number' ? est.usage : null;
    } catch {
      // Ignore
    }
  }

  const artworkBytes = classicBytes + artBytes + livingBytes + localOfflineBytes;
  const shellAndMediaBytes = mediaBytes;
  const totalCachedBytes = artworkBytes + worldBytes + audioBytes + shellAndMediaBytes;

  return {
    artworkBytes,
    worldBytes,
    audioBytes,
    shellAndMediaBytes,
    totalCachedBytes,
    quotaBytes,
    usageBytes,
    cachedAudioCount,
    totalAudioCount: AMBIENT_SOUND_TRACKS.length,
    downloadedWorldIds,
    starterWorldReady: downloadedWorldIds.includes(STARTER_OFFLINE_WORLD_ID),
    starterArtworksReadyCount,
    starterArtworksTotalCount: STARTER_OFFLINE_ARTWORK_IDS.length,
  };
}
