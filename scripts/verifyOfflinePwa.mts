import assert from 'assert';
import fs from 'fs';
import { registerHooks } from 'module';
import path from 'path';
import { PNG } from 'pngjs';

registerHooks({
  load(url, context, nextLoad) {
    if (url.endsWith('.jpg') || url.endsWith('.png') || url.endsWith('.webp')) {
      const rel = url.replace(/^file:\/\//, '').replace(process.cwd(), '');
      return {
        format: 'module',
        shortCircuit: true,
        source: `export default ${JSON.stringify(rel)};`,
      };
    }
    return nextLoad(url, context);
  },
});

const { ARTWORKS } = await import('../src/data/artworks');
const { SVG_TEMPLATES } = await import('../src/data/svgTemplates');
const { ensureArtArtworkLoaded } = await import('../src/engine/artPackageLoader');
const {
  downloadArtworkPackageWithProgress,
  downloadWorldPackageWithProgress,
  inspectOfflineStorage,
  isCapacitorNative,
  isSensitiveBillingUrl,
  OFFLINE_CACHE_NAMES,
  removeArtworkPackageAssets,
  removeWorldPackageOffline,
  runSafeCacheMaintenance,
  STARTER_OFFLINE_ARTWORK_IDS,
  STARTER_OFFLINE_WORLD_ID,
  warmStarterOfflineContent,
} = await import('../src/engine/offlineManager');
const { loadWorldObjectPackage } = await import('../src/engine/worldPackageLoader');

// In-memory mock Cache API + localStorage for deterministic Node verification
class MockCache {
  private entries = new Map<string, { body: Buffer; status: number; headers: Record<string, string> }>();

  async match(req: RequestInfo | URL): Promise<Response | undefined> {
    const key = typeof req === 'string' ? req : req instanceof URL ? req.pathname : req.url;
    const item = this.entries.get(key);
    if (!item) return undefined;
    return new Response(new Uint8Array(item.body), { status: item.status, headers: item.headers });
  }

  async put(req: RequestInfo | URL, res: Response): Promise<void> {
    const key = typeof req === 'string' ? req : req instanceof URL ? req.pathname : req.url;
    const buf = Buffer.from(await res.clone().arrayBuffer());
    const headers: Record<string, string> = {};
    res.headers.forEach((v, k) => {
      headers[k] = v;
    });
    if (!headers['content-length']) {
      headers['content-length'] = String(buf.length);
    }
    this.entries.set(key, { body: buf, status: res.status, headers });
  }

  async delete(req: RequestInfo | URL): Promise<boolean> {
    const key = typeof req === 'string' ? req : req instanceof URL ? req.pathname : req.url;
    return this.entries.delete(key);
  }

  async keys(): Promise<Request[]> {
    return Array.from(this.entries.keys()).map((u) => new Request(`https://colorlune.local${u.startsWith('/') ? u : `/${u}`}`));
  }
}

class MockCacheStorage {
  private store = new Map<string, MockCache>();

  async open(name: string): Promise<MockCache> {
    let c = this.store.get(name);
    if (!c) {
      c = new MockCache();
      this.store.set(name, c);
    }
    return c;
  }

  async has(name: string): Promise<boolean> {
    return this.store.has(name);
  }

  async delete(name: string): Promise<boolean> {
    return this.store.delete(name);
  }

  async keys(): Promise<string[]> {
    return Array.from(this.store.keys());
  }
}

class MockLocalStorage {
  private map = new Map<string, string>();
  get length(): number {
    return this.map.size;
  }
  key(i: number): string | null {
    return Array.from(this.map.keys())[i] ?? null;
  }
  getItem(k: string): string | null {
    return this.map.get(k) ?? null;
  }
  setItem(k: string, v: string): void {
    this.map.set(k, v);
  }
  removeItem(k: string): void {
    this.map.delete(k);
  }
  clear(): void {
    this.map.clear();
  }
}

async function main() {
  const root = process.cwd();
  const distDir = path.join(root, 'dist');
  const publicDir = path.join(root, 'public');

  console.log('1) Verifying built PWA manifest, icons, and Service Worker in dist/...');
  assert(fs.existsSync(path.join(distDir, 'manifest.webmanifest')), 'dist/manifest.webmanifest must exist');
  assert(fs.existsSync(path.join(distDir, 'sw.js')), 'dist/sw.js must exist');

  const manifest = JSON.parse(fs.readFileSync(path.join(distDir, 'manifest.webmanifest'), 'utf-8')) as {
    id: string;
    name: string;
    short_name: string;
    start_url: string;
    display: string;
    theme_color: string;
    background_color: string;
    icons: { src: string; sizes: string; purpose: string }[];
  };
  assert.strictEqual(manifest.id, '/');
  assert(manifest.short_name.length <= 12, 'short_name must be <= 12 chars');
  assert.strictEqual(manifest.start_url, '/');
  assert.strictEqual(manifest.display, 'standalone');
  assert.strictEqual(manifest.theme_color, '#FAF6EF');
  assert.strictEqual(manifest.background_color, '#FAF6EF');
  assert(manifest.icons.some((i) => i.sizes === '192x192' && i.purpose === 'any'));
  assert(manifest.icons.some((i) => i.sizes === '512x512' && i.purpose === 'any'));
  assert(manifest.icons.some((i) => i.sizes === '512x512' && i.purpose === 'maskable'));

  for (const [file, expectedSize] of [
    ['pwa-192x192.png', 192],
    ['pwa-512x512.png', 512],
    ['pwa-maskable-512x512.png', 512],
    ['apple-touch-icon.png', 180],
  ] as const) {
    const full = path.join(distDir, file);
    assert(fs.existsSync(full), `${file} missing from dist/`);
    const parsed = PNG.sync.read(fs.readFileSync(full));
    assert.strictEqual(parsed.width, expectedSize, `${file} width mismatch`);
    assert.strictEqual(parsed.height, expectedSize, `${file} height mismatch`);
  }
  assert(fs.existsSync(path.join(distDir, 'icon.svg')), 'icon.svg missing from dist/');

  const swCode = fs.readFileSync(path.join(distDir, 'sw.js'), 'utf-8');
  assert(swCode.includes('colorlune-v1'), 'SW must include versioned cacheId');
  assert(swCode.includes('world-packs/cozy-village/cv-cottage.json'), 'SW must precache Cozy Village starter world');
  assert(swCode.includes('classic-packs/classic-cozy-sunlit-bakery-medium.json'), 'SW must precache Classic starter artwork');
  assert(swCode.includes('art-packs/art-wc-cottage-garden-medium.json'), 'SW must precache Art starter artwork');
  assert(swCode.includes('living-packs/living-cozy-rainy-window-medium.json'), 'SW must precache Living starter artwork');
  assert(swCode.includes('audio/ambient/gentle-rain.mp3'), 'SW must precache starter ambient audio');
  assert(swCode.includes('NetworkOnly'), 'SW must enforce NetworkOnly for sensitive billing routes');
  console.log('   PASS: Manifest, PNG icons, starter precaching, and billing NetworkOnly verified.');

  console.log('2) Testing starter content warming + offline startup & coloring across all 4 modes + Cozy Village...');
  const mockCaches = new MockCacheStorage();
  const mockLocalStorage = new MockLocalStorage();
  let networkOnline = true;
  let failAfterFetchCount = Infinity;
  let fetchCount = 0;

  const mockWindow = {
    caches: mockCaches,
    location: { protocol: 'https:' },
  };
  (globalThis as unknown as Record<string, unknown>).window = mockWindow;
  (globalThis as unknown as Record<string, unknown>).localStorage = mockLocalStorage;
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: {
      get onLine() {
        return networkOnline;
      },
      userAgent: 'ColorluneTestRunner',
    },
  });

  (globalThis as unknown as Record<string, unknown>).fetch = async (
    input: RequestInfo | URL,
    init?: RequestInit
  ): Promise<Response> => {
    if (init?.signal?.aborted) {
      throw new Error('AbortError');
    }
    if (!networkOnline) {
      throw new Error('Network offline');
    }
    fetchCount++;
    if (fetchCount > failAfterFetchCount) {
      throw new Error('Simulated mid-download network drop');
    }
    const urlStr = typeof input === 'string' ? input : input instanceof URL ? input.pathname : input.url;
    const rel = urlStr.replace(/^https?:\/\/[^/]+/, '').replace(/^\//, '');
    const candidates = [path.join(publicDir, rel), path.join(distDir, rel)];
    const hit = candidates.find((p) => fs.existsSync(p) && fs.statSync(p).isFile());
    if (!hit) {
      return new Response('Not found', { status: 404 });
    }
    const data = fs.readFileSync(hit);
    return new Response(new Uint8Array(data), {
      status: 200,
      headers: { 'content-length': String(data.length) },
    });
  };

  // Warm starter content while online
  const warmed = await warmStarterOfflineContent();
  assert.strictEqual(warmed.artworksWarmed, STARTER_OFFLINE_ARTWORK_IDS.length);
  assert.strictEqual(warmed.worldObjectsWarmed, 15, 'All 15 Cozy Village objects must warm offline');
  assert.strictEqual(warmed.audioWarmed, 2, 'Starter ambient audio tracks must warm offline');

  // Simulate going completely OFFLINE
  networkOnline = false;
  const starterSampleIds = [
    'classic:classic-cozy-sunlit-bakery:medium',
    'pixel:pixel-sleepy-cat:medium',
    'art:art-wc-cottage-garden:medium',
    'living:living-cozy-rainy-window:medium',
  ];
  for (const id of starterSampleIds) {
    const art = ARTWORKS.find((a) => a.id === id);
    assert(art, `Starter artwork ${id} must exist`);
    delete SVG_TEMPLATES[art.templateId];
    const ok = await ensureArtArtworkLoaded(art);
    assert(ok, `Starter artwork ${id} must load offline from Cache API`);
  }
  const cozyOfflinePack = await loadWorldObjectPackage(STARTER_OFFLINE_WORLD_ID, 'cv-cottage');
  assert(cozyOfflinePack && cozyOfflinePack.difficulties.medium.regions.length > 0, 'Cozy Village object must load offline');
  console.log('   PASS: All 4 modes + Cozy Village load cleanly while 100% offline.');

  console.log('3) Testing interrupted world download + graceful resume + offline playability...');
  networkOnline = true;
  fetchCount = 0;
  failAfterFetchCount = 8; // Drop connection partway through Enchanted Forest download
  const interruptedRes = await downloadWorldPackageWithProgress('enchanted-forest');
  assert.strictEqual(interruptedRes.ok, false, 'Interrupted download must not report ok=true');
  assert.strictEqual(interruptedRes.interrupted, true, 'Interrupted download must flag interrupted=true');
  assert(interruptedRes.completedItems > 0 && interruptedRes.completedItems < interruptedRes.totalItems);

  // Restore network and resume download
  fetchCount = 0;
  failAfterFetchCount = Infinity;
  let lastPercent = 0;
  const resumedRes = await downloadWorldPackageWithProgress('enchanted-forest', (p) => {
    lastPercent = p.percent;
  });
  assert.strictEqual(resumedRes.ok, true, 'Resumed world download must succeed');
  assert.strictEqual(lastPercent, 100);

  // Go offline and verify Enchanted Forest object loads cleanly!
  networkOnline = false;
  const { getWorldById } = await import('../src/data/worldsData');
  const firstEfObjId = getWorldById('enchanted-forest').objects[0].id;
  const efPack = await loadWorldObjectPackage('enchanted-forest', firstEfObjId);
  assert(efPack && efPack.difficulties.detailed.regions.length > 0, 'Downloaded Enchanted Forest object must load offline');
  console.log(`   PASS: Interrupted download handled gracefully and resumed cleanly to 100% (verified ${firstEfObjId} offline).`);

  console.log('4) Testing removing downloaded content preserves 100% of coloring progress...');
  // Save realistic user coloring progress in localStorage
  const userProgressKey = 'colorlune.state.v1';
  const savedProgressSnapshot = JSON.stringify({
    progressByArtwork: {
      'classic:classic-land-windmill-valley:medium': {
        percent: 64,
        filled: { 'r-1': '#8C65B5', 'r-2': '#F2C1AF' },
      },
    },
    worldState: {
      unlockedObjectIds: ['cv-cottage', firstEfObjId],
      worldObjectProgress: {
        [`world:enchanted-forest:${firstEfObjId}:medium`]: { percent: 100, completed: true },
      },
    },
  });
  mockLocalStorage.setItem(userProgressKey, savedProgressSnapshot);

  networkOnline = true;
  const packRes = await downloadArtworkPackageWithProgress('pack-classic-nature');
  assert.strictEqual(packRes.ok, true);

  await removeArtworkPackageAssets('pack-classic-nature');
  await removeWorldPackageOffline('enchanted-forest');

  // Progress MUST be byte-for-byte intact!
  assert.strictEqual(
    mockLocalStorage.getItem(userProgressKey),
    savedProgressSnapshot,
    'Removing downloaded content must NEVER alter coloring progress'
  );
  const storageAfterRemove = await inspectOfflineStorage();
  assert(!storageAfterRemove.downloadedWorldIds.includes('enchanted-forest'));
  assert(storageAfterRemove.downloadedWorldIds.includes('cozy-village'), 'Cozy Village starter world remains cached');
  console.log('   PASS: Removing downloaded packs freed cache without touching user progress.');

  console.log('5) Testing cache versioning cleanup + sensitive billing denylist + Capacitor compatibility...');
  // Seed legacy outdated caches from v0
  const oldWorldCache = await mockCaches.open('colorlune-world-packs-v0');
  await oldWorldCache.put('/world-packs/old.json', new Response('{}', { status: 200 }));
  const oldArtCache = await mockCaches.open('colorlune-art-packs-v0');
  await oldArtCache.put('/art-packs/old.json', new Response('{}', { status: 200 }));

  const maintenance = await runSafeCacheMaintenance();
  assert(maintenance.removedCaches.includes('colorlune-world-packs-v0'));
  assert(maintenance.removedCaches.includes('colorlune-art-packs-v0'));
  assert(await mockCaches.has(OFFLINE_CACHE_NAMES.worlds), 'Current v1 world cache must be preserved');
  assert.strictEqual(
    mockLocalStorage.getItem(userProgressKey),
    savedProgressSnapshot,
    'Cache update maintenance must preserve all saved progress'
  );

  // Sensitive billing URL checks
  assert.strictEqual(isSensitiveBillingUrl('/api/billing/verify'), true);
  assert.strictEqual(isSensitiveBillingUrl('https://buy.itunes.apple.com/verifyReceipt'), true);
  assert.strictEqual(isSensitiveBillingUrl('https://play.googleapis.com/androidpublisher/v3/purchases'), true);
  assert.strictEqual(isSensitiveBillingUrl('https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js'), true);
  assert.strictEqual(isSensitiveBillingUrl('/world-packs/cozy-village/cv-cottage.json'), false);
  assert.strictEqual(isSensitiveBillingUrl('/audio/ambient/gentle-rain.mp3'), false);

  // Capacitor native detection check
  assert.strictEqual(isCapacitorNative(), false);
  (mockWindow as unknown as Record<string, unknown>).Capacitor = { isNativePlatform: () => true };
  assert.strictEqual(isCapacitorNative(), true);
  delete (mockWindow as unknown as Record<string, unknown>).Capacitor;
  console.log('   PASS: Cache versioning, billing exclusion, and Capacitor compatibility verified.');

  console.log('\nALL OFFLINE & PWA VERIFICATION CHECKS PASSED!');
}

main().catch((err) => {
  console.error('VERIFICATION FAILED:', err);
  process.exit(1);
});
