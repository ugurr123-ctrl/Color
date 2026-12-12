import { registerSvgTemplate, SVG_TEMPLATES } from '../data/svgTemplates';
import { Artwork, SvgCanvasTemplate } from '../types';

const CLASSIC_CACHE_NAME = 'colorlune-classic-packs-v1';
const ART_CACHE_NAME = 'colorlune-art-packs-v1';
const LIVING_CACHE_NAME = 'colorlune-living-packs-v1';
const inflightRequests = new Map<string, Promise<SvgCanvasTemplate | null>>();

export function isLazySvgArtwork(
  artwork: Pick<Artwork, 'isLazyClassicPack' | 'isLazyArtPack' | 'isLazyLivingPack'>
): boolean {
  return Boolean(artwork.isLazyClassicPack || artwork.isLazyArtPack || artwork.isLazyLivingPack);
}

export function getLazyPackUrl(
  artwork: Pick<Artwork, 'baseArtworkId' | 'difficulty' | 'isLazyClassicPack' | 'isLazyLivingPack'>
): string {
  const baseId = artwork.baseArtworkId ?? '';
  const dir = artwork.isLazyClassicPack
    ? 'classic-packs'
    : artwork.isLazyLivingPack
      ? 'living-packs'
      : 'art-packs';
  return `/${dir}/${baseId}-${artwork.difficulty}.json`;
}

function getCacheNameForArtwork(
  artwork: Pick<Artwork, 'isLazyClassicPack' | 'isLazyLivingPack'>
): string {
  if (artwork.isLazyClassicPack) return CLASSIC_CACHE_NAME;
  return artwork.isLazyLivingPack ? LIVING_CACHE_NAME : ART_CACHE_NAME;
}

/** Backwards-compatible alias for lazy SVG packs */
export function getArtPackUrl(
  artwork: Pick<Artwork, 'baseArtworkId' | 'difficulty' | 'isLazyClassicPack' | 'isLazyLivingPack'>
): string {
  return getLazyPackUrl(artwork);
}

async function readTemplateFromCache(
  cacheName: string,
  url: string
): Promise<SvgCanvasTemplate | null> {
  if (typeof window === 'undefined' || !('caches' in window)) return null;
  try {
    const cache = await window.caches.open(cacheName);
    const cached = await cache.match(url);
    if (!cached) return null;
    const data = (await cached.json()) as SvgCanvasTemplate;
    return data && Array.isArray(data.regions) ? data : null;
  } catch {
    return null;
  }
}

async function writeResponseToCache(
  cacheName: string,
  url: string,
  response: Response
): Promise<void> {
  if (typeof window === 'undefined' || !('caches' in window)) return;
  try {
    const cache = await window.caches.open(cacheName);
    await cache.put(url, response.clone());
  } catch {
    // Ignore Cache API quota or sandboxed iframe restrictions gracefully
  }
}

async function fetchAndRegisterLazyTemplate(
  artwork: Pick<
    Artwork,
    'baseArtworkId' | 'difficulty' | 'templateId' | 'isLazyClassicPack' | 'isLazyLivingPack'
  >
): Promise<SvgCanvasTemplate | null> {
  const existing = SVG_TEMPLATES[artwork.templateId];
  if (existing) return existing;

  const url = getLazyPackUrl(artwork);
  const cacheName = getCacheNameForArtwork(artwork);
  const pending = inflightRequests.get(url);
  if (pending) return pending;

  const promise = (async (): Promise<SvgCanvasTemplate | null> => {
    // 1. Prefer local offline Cache API for instant offline/mobile loading
    const cached = await readTemplateFromCache(cacheName, url);
    if (cached) {
      const normalized: SvgCanvasTemplate = { ...cached, id: artwork.templateId };
      registerSvgTemplate(normalized);
      return normalized;
    }

    // 2. Fetch lazily from /art-packs/ or /living-packs/ and persist into offline cache
    try {
      const res = await fetch(url);
      if (!res.ok) return null;
      await writeResponseToCache(cacheName, url, res);
      const data = (await res.json()) as SvgCanvasTemplate;
      if (!data || !Array.isArray(data.regions) || data.regions.length === 0) {
        return null;
      }
      const normalized: SvgCanvasTemplate = { ...data, id: artwork.templateId };
      registerSvgTemplate(normalized);
      return normalized;
    } catch {
      return null;
    }
  })().finally(() => {
    inflightRequests.delete(url);
  });

  inflightRequests.set(url, promise);
  return promise;
}

/**
 * Ensures any lazy Art Color or Living Art artwork's SVG template is loaded
 * and registered in SVG_TEMPLATES before entering ColoringStudio, Celebration,
 * Timelapse Replay, or PNG/Video Export.
 */
export async function ensureArtArtworkLoaded(artwork: Artwork): Promise<boolean> {
  if (!isLazySvgArtwork(artwork)) {
    return true;
  }
  if (SVG_TEMPLATES[artwork.templateId]) {
    return true;
  }
  const tpl = await fetchAndRegisterLazyTemplate(artwork);
  return Boolean(tpl);
}

/**
 * Explicitly downloads and caches a lazy Art Color or Living Art SVG template + thumbnail
 * inside the browser Cache API so it remains 100% playable offline on mobile devices.
 */
export async function cacheArtArtworkOffline(
  artwork: Artwork
): Promise<{ ok: boolean; sizeBytes: number }> {
  const tpl = await fetchAndRegisterLazyTemplate(artwork);
  if (!tpl) return { ok: false, sizeBytes: 0 };

  const cacheName = getCacheNameForArtwork(artwork);
  let sizeBytes = new Blob([JSON.stringify(tpl)]).size;

  // Also cache the completed artwork thumbnail so offline Collection cards stay crisp
  if (artwork.coverImage && typeof window !== 'undefined' && 'caches' in window) {
    try {
      const cache = await window.caches.open(cacheName);
      const existingThumb = await cache.match(artwork.coverImage);
      if (!existingThumb) {
        const res = await fetch(artwork.coverImage);
        if (res.ok) {
          await cache.put(artwork.coverImage, res.clone());
          const blob = await res.blob();
          sizeBytes += blob.size;
        }
      }
    } catch {
      // Non-fatal: template itself is already cached offline
    }
  }

  return { ok: true, sizeBytes };
}

/**
 * Removes a lazy Art Color or Living Art cached JSON pack from the offline Cache API.
 */
export async function removeArtArtworkOffline(artwork: Artwork): Promise<void> {
  if (!isLazySvgArtwork(artwork) || typeof window === 'undefined' || !('caches' in window)) return;
  try {
    const cache = await window.caches.open(getCacheNameForArtwork(artwork));
    await cache.delete(getLazyPackUrl(artwork));
  } catch {
    // Ignore cache cleanup errors
  }
}
