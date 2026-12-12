import { registerSvgTemplate } from '../data/svgTemplates';
import { buildWorldObjectArtworkId, getWorldObjectById } from '../data/worldsData';
import {
  Artwork,
  ArtworkDifficulty,
  SvgCanvasTemplate,
  WorldId,
} from '../types';

export interface WorldObjectPackFile {
  version: number;
  worldId: WorldId;
  objectId: string;
  difficulties: Record<ArtworkDifficulty, SvgCanvasTemplate>;
}

export const WORLD_PACKS_CACHE_NAME = 'colorlune-world-packs-v1';
const PACK_CACHE_PREFIX = 'colorlune.worldpack.v1:';
const memoryPackCache = new Map<string, WorldObjectPackFile>();

function getPackKey(worldId: WorldId, objectId: string): string {
  return `${worldId}:${objectId}`;
}

export function getWorldObjectPackUrl(worldId: WorldId, objectId: string): string {
  return `/world-packs/${worldId}/${objectId}.json`;
}

export function getWorldManifestUrl(worldId: WorldId): string {
  return `/world-packs/${worldId}/manifest.json`;
}

async function readPackFromCacheApi(url: string): Promise<WorldObjectPackFile | null> {
  if (typeof window === 'undefined' || !('caches' in window)) return null;
  try {
    const cache = await window.caches.open(WORLD_PACKS_CACHE_NAME);
    const cached = await cache.match(url);
    if (!cached) return null;
    const parsed = (await cached.json()) as WorldObjectPackFile;
    if (
      parsed &&
      parsed.difficulties?.calm &&
      parsed.difficulties?.medium &&
      parsed.difficulties?.detailed
    ) {
      return parsed;
    }
  } catch {
    // Ignore Cache API errors gracefully
  }
  return null;
}

async function writeResponseToCacheApi(url: string, response: Response): Promise<boolean> {
  if (typeof window === 'undefined' || !('caches' in window)) return false;
  try {
    const cache = await window.caches.open(WORLD_PACKS_CACHE_NAME);
    await cache.put(url, response.clone());
    return true;
  } catch {
    return false;
  }
}

function readLegacyCachedPack(worldId: WorldId, objectId: string): WorldObjectPackFile | null {
  const key = getPackKey(worldId, objectId);
  try {
    const raw = localStorage.getItem(`${PACK_CACHE_PREFIX}${key}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as WorldObjectPackFile;
    if (
      parsed &&
      parsed.difficulties?.calm &&
      parsed.difficulties?.medium &&
      parsed.difficulties?.detailed
    ) {
      memoryPackCache.set(key, parsed);
      return parsed;
    }
  } catch {
    // Ignore invalid cache entry
  }
  return null;
}

function writeLegacyCachedPack(worldId: WorldId, objectId: string, pack: WorldObjectPackFile): void {
  const key = getPackKey(worldId, objectId);
  const fullKey = `${PACK_CACHE_PREFIX}${key}`;
  const serialized = JSON.stringify(pack);

  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      localStorage.setItem(fullKey, serialized);
      return;
    } catch {
      // Evict another cached world pack entry (never touches user progress keys)
      let evicted = false;
      try {
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (k && k.startsWith(PACK_CACHE_PREFIX) && k !== fullKey) {
            localStorage.removeItem(k);
            evicted = true;
            break;
          }
        }
      } catch {
        return;
      }
      if (!evicted) return;
    }
  }
}

/**
 * Checks whether a world object JSON package is already stored in Cache API or legacy localStorage.
 */
export async function isWorldObjectCachedOffline(
  worldId: WorldId,
  objectId: string
): Promise<boolean> {
  const url = getWorldObjectPackUrl(worldId, objectId);
  if (typeof window !== 'undefined' && 'caches' in window) {
    try {
      const cache = await window.caches.open(WORLD_PACKS_CACHE_NAME);
      const match = await cache.match(url);
      if (match) return true;
    } catch {
      // Ignore
    }
  }
  return Boolean(readLegacyCachedPack(worldId, objectId));
}

/**
 * Explicitly downloads and caches a world object's JSON pack + optional transparent thumbnail
 * inside Cache API (`colorlune-world-packs-v1`) so full 15-object worlds work offline
 * without exhausting localStorage quota.
 */
export async function cacheWorldObjectOffline(
  worldId: WorldId,
  objectId: string,
  thumbUrl?: string,
  signal?: AbortSignal
): Promise<{ ok: boolean; sizeBytes: number; skippedAlreadyCached?: boolean }> {
  const url = getWorldObjectPackUrl(worldId, objectId);
  let sizeBytes = 0;
  let packAlreadyCached = false;

  if (typeof window !== 'undefined' && 'caches' in window) {
    try {
      const cache = await window.caches.open(WORLD_PACKS_CACHE_NAME);
      const existing = await cache.match(url);
      if (existing) {
        packAlreadyCached = true;
        const blob = await existing.clone().blob();
        sizeBytes += blob.size;
      } else {
        const res = await fetch(url, { signal });
        if (!res.ok) return { ok: false, sizeBytes: 0 };
        const blob = await res.clone().blob();
        const parsed = JSON.parse(await blob.text()) as WorldObjectPackFile;
        if (!parsed?.difficulties?.calm) return { ok: false, sizeBytes: 0 };
        await cache.put(url, res);
        memoryPackCache.set(getPackKey(worldId, objectId), parsed);
        sizeBytes += blob.size;
      }

      if (thumbUrl) {
        const existingThumb = await cache.match(thumbUrl);
        if (existingThumb) {
          const thumbBlob = await existingThumb.clone().blob();
          sizeBytes += thumbBlob.size;
        } else {
          const thumbRes = await fetch(thumbUrl, { signal });
          if (thumbRes.ok) {
            const thumbBlob = await thumbRes.clone().blob();
            await cache.put(thumbUrl, thumbRes);
            sizeBytes += thumbBlob.size;
          }
        }
      }

      return { ok: true, sizeBytes, skippedAlreadyCached: packAlreadyCached };
    } catch {
      return { ok: false, sizeBytes: 0 };
    }
  }

  // Fallback when Cache API is unavailable (e.g., restricted context)
  try {
    const res = await fetch(url, { signal });
    if (!res.ok) return { ok: false, sizeBytes: 0 };
    const text = await res.text();
    const parsed = JSON.parse(text) as WorldObjectPackFile;
    if (!parsed?.difficulties?.calm) return { ok: false, sizeBytes: 0 };
    memoryPackCache.set(getPackKey(worldId, objectId), parsed);
    writeLegacyCachedPack(worldId, objectId, parsed);
    return { ok: true, sizeBytes: new Blob([text]).size };
  } catch {
    return { ok: false, sizeBytes: 0 };
  }
}

/**
 * Removes downloaded world pack assets from Cache API and legacy pack cache.
 * NEVER touches user coloring progress (worldObjectProgress, unlockedObjectIds, completedWorldIds).
 */
export async function removeWorldPackageFromCache(
  worldId: WorldId,
  objectIds: string[],
  thumbUrls: string[] = [],
  dioramaUrl?: string
): Promise<void> {
  const urlsToDelete: string[] = [getWorldManifestUrl(worldId)];
  for (const objectId of objectIds) {
    memoryPackCache.delete(getPackKey(worldId, objectId));
    urlsToDelete.push(getWorldObjectPackUrl(worldId, objectId));
    try {
      localStorage.removeItem(`${PACK_CACHE_PREFIX}${getPackKey(worldId, objectId)}`);
    } catch {
      // Ignore storage errors
    }
  }
  for (const thumb of thumbUrls) {
    if (thumb) urlsToDelete.push(thumb);
  }
  if (dioramaUrl) {
    urlsToDelete.push(dioramaUrl);
  }

  if (typeof window !== 'undefined' && 'caches' in window) {
    try {
      const cache = await window.caches.open(WORLD_PACKS_CACHE_NAME);
      await Promise.all(urlsToDelete.map((u) => cache.delete(u)));
    } catch {
      // Ignore Cache API errors
    }
  }
}

/**
 * Lazily fetches a world object's 3-difficulty SVG paint-by-number package,
 * prefers Cache API for fast offline reuse, and registers all 3 difficulty templates
 * into the live SVG coloring engine.
 */
export async function loadWorldObjectPackage(
  worldId: WorldId,
  objectId: string
): Promise<WorldObjectPackFile | null> {
  const key = getPackKey(worldId, objectId);
  const inMem = memoryPackCache.get(key);
  if (inMem) {
    registerPackTemplates(inMem);
    return inMem;
  }

  const url = getWorldObjectPackUrl(worldId, objectId);

  // 1. Check Cache API first (supports all 6 worlds offline cleanly)
  const fromCacheApi = await readPackFromCacheApi(url);
  if (fromCacheApi) {
    memoryPackCache.set(key, fromCacheApi);
    registerPackTemplates(fromCacheApi);
    return fromCacheApi;
  }

  // 2. Check legacy localStorage cache
  const legacy = readLegacyCachedPack(worldId, objectId);
  if (legacy) {
    registerPackTemplates(legacy);
    return legacy;
  }

  // 3. Fetch lazily from network (also served by SW precache for Cozy Village starter world!)
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const savedInCacheApi = await writeResponseToCacheApi(url, res);
    const pack = (await res.json()) as WorldObjectPackFile;
    if (!pack?.difficulties?.calm) return null;
    memoryPackCache.set(key, pack);
    if (!savedInCacheApi) {
      writeLegacyCachedPack(worldId, objectId, pack);
    }
    registerPackTemplates(pack);
    return pack;
  } catch {
    return null;
  }
}

export function registerPackTemplates(pack: WorldObjectPackFile): void {
  for (const diff of ['calm', 'medium', 'detailed'] as ArtworkDifficulty[]) {
    const tmpl = pack.difficulties[diff];
    if (tmpl) {
      registerSvgTemplate(tmpl);
    }
  }
}

/**
 * Builds an isolated Artwork object compatible with ColoringStudioScreen & SvgColorCanvas
 * without ever adding it to Discover / Categories / Classic / Pixel / Art / Living catalogs.
 */
export async function prepareWorldObjectArtwork(
  worldId: WorldId,
  objectId: string,
  difficulty: ArtworkDifficulty
): Promise<Artwork | null> {
  const obj = getWorldObjectById(objectId);
  if (!obj) return null;

  const pack = await loadWorldObjectPackage(worldId, objectId);
  if (!pack) return null;

  const tmpl = pack.difficulties[difficulty];
  if (!tmpl) return null;

  registerSvgTemplate(tmpl);
  const artworkId = buildWorldObjectArtworkId(worldId, objectId, difficulty);
  const meta = obj.difficultyMeta?.[difficulty];

  return {
    id: artworkId,
    baseArtworkId: `world:${worldId}:${objectId}`,
    titleKey: obj.nameKey,
    subtitleKey: obj.descriptionKey,
    categoryId: 'cozy-life',
    mode: 'classic',
    canvasType: 'svg',
    templateId: tmpl.id,
    coverImage: obj.thumbUrl,
    accentTint: '#EFEAF7',
    estimatedMinutes: meta?.estimatedMinutes ?? 4,
    difficulty,
    isWorldObject: true,
    worldId,
    worldObjectId: objectId,
  };
}
