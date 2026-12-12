import {
  AmbientSoundId,
  HapticStrength,
  RelaxationAudioPreferences,
  RelaxationTimerOption,
} from '../types';

export const MAX_ACTIVE_AMBIENT_SOUNDS = 3;

export const RELAXATION_TIMER_OPTIONS: RelaxationTimerOption[] = [0, 15, 30, 60];

export const RELAXATION_AUDIO_CACHE_NAME = 'colorlune-relaxation-audio-v1';

export interface AmbientSoundTrack {
  id: AmbientSoundId;
  labelKey: string;
  descKey: string;
  assetUrl: string;
  defaultVolume: number;
  estimatedBytes: number;
}

export const AMBIENT_SOUND_TRACKS: AmbientSoundTrack[] = [
  {
    id: 'rain',
    labelKey: 'relax.sound.rain',
    descKey: 'relax.sound.rainDesc',
    assetUrl: '/audio/ambient/gentle-rain.mp3',
    defaultVolume: 0.72,
    estimatedBytes: 257088,
  },
  {
    id: 'fireplace',
    labelKey: 'relax.sound.fireplace',
    descKey: 'relax.sound.fireplaceDesc',
    assetUrl: '/audio/ambient/fireplace.mp3',
    defaultVolume: 0.7,
    estimatedBytes: 257088,
  },
  {
    id: 'forest',
    labelKey: 'relax.sound.forest',
    descKey: 'relax.sound.forestDesc',
    assetUrl: '/audio/ambient/forest-ambience.mp3',
    defaultVolume: 0.68,
    estimatedBytes: 257088,
  },
  {
    id: 'ocean',
    labelKey: 'relax.sound.ocean',
    descKey: 'relax.sound.oceanDesc',
    assetUrl: '/audio/ambient/ocean-waves.mp3',
    defaultVolume: 0.68,
    estimatedBytes: 257088,
  },
  {
    id: 'birds',
    labelKey: 'relax.sound.birds',
    descKey: 'relax.sound.birdsDesc',
    assetUrl: '/audio/ambient/birds.mp3',
    defaultVolume: 0.62,
    estimatedBytes: 257088,
  },
  {
    id: 'wind',
    labelKey: 'relax.sound.wind',
    descKey: 'relax.sound.windDesc',
    assetUrl: '/audio/ambient/gentle-wind.mp3',
    defaultVolume: 0.65,
    estimatedBytes: 257088,
  },
  {
    id: 'cafe',
    labelKey: 'relax.sound.cafe',
    descKey: 'relax.sound.cafeDesc',
    assetUrl: '/audio/ambient/quiet-cafe.mp3',
    defaultVolume: 0.66,
    estimatedBytes: 257088,
  },
  {
    id: 'piano',
    labelKey: 'relax.sound.piano',
    descKey: 'relax.sound.pianoDesc',
    assetUrl: '/audio/ambient/soft-piano.mp3',
    defaultVolume: 0.72,
    estimatedBytes: 257088,
  },
];

export const AMBIENT_TRACK_BY_ID: Record<AmbientSoundId, AmbientSoundTrack> =
  AMBIENT_SOUND_TRACKS.reduce(
    (acc, track) => {
      acc[track.id] = track;
      return acc;
    },
    {} as Record<AmbientSoundId, AmbientSoundTrack>
  );

export const ALL_AMBIENT_SOUND_IDS: AmbientSoundId[] = AMBIENT_SOUND_TRACKS.map((t) => t.id);

export function createDefaultSoundVolumes(): Record<AmbientSoundId, number> {
  return AMBIENT_SOUND_TRACKS.reduce(
    (acc, track) => {
      acc[track.id] = track.defaultVolume;
      return acc;
    },
    {} as Record<AmbientSoundId, number>
  );
}

export function createDefaultRelaxationAudioPreferences(): RelaxationAudioPreferences {
  return {
    ambientEnabled: false,
    activeSounds: ['rain'],
    soundVolumes: createDefaultSoundVolumes(),
    masterVolume: 0.72,
    coloringSfxEnabled: true,
    completionSoundEnabled: true,
    hapticStrength: 'gentle',
    timerMinutes: 0,
  };
}

export function clampUnit(value: unknown, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.max(0, Math.min(1, value));
}

export function normalizeHapticStrength(
  value: unknown,
  legacyEnabled?: boolean
): HapticStrength {
  if (value === 'off' || value === 'gentle' || value === 'medium' || value === 'strong') {
    return value;
  }
  if (legacyEnabled === false) return 'off';
  return 'gentle';
}

export function normalizeRelaxationPreferences(
  raw: Partial<RelaxationAudioPreferences> | undefined,
  legacyStudio?: { soundEnabled?: boolean; hapticsEnabled?: boolean }
): RelaxationAudioPreferences {
  const defaults = createDefaultRelaxationAudioPreferences();
  const validIdSet = new Set<string>(ALL_AMBIENT_SOUND_IDS);

  const rawActive = Array.isArray(raw?.activeSounds)
    ? raw.activeSounds.filter((id): id is AmbientSoundId => validIdSet.has(id))
    : defaults.activeSounds;
  const dedupedActive = Array.from(new Set(rawActive)).slice(0, MAX_ACTIVE_AMBIENT_SOUNDS);

  const soundVolumes = createDefaultSoundVolumes();
  if (raw?.soundVolumes && typeof raw.soundVolumes === 'object') {
    for (const id of ALL_AMBIENT_SOUND_IDS) {
      soundVolumes[id] = clampUnit(raw.soundVolumes[id], soundVolumes[id]);
    }
  }

  const timerMinutes: RelaxationTimerOption =
    raw?.timerMinutes === 15 || raw?.timerMinutes === 30 || raw?.timerMinutes === 60
      ? raw.timerMinutes
      : 0;

  return {
    ambientEnabled: Boolean(raw?.ambientEnabled),
    activeSounds: dedupedActive,
    soundVolumes,
    masterVolume: clampUnit(raw?.masterVolume, defaults.masterVolume),
    coloringSfxEnabled:
      typeof raw?.coloringSfxEnabled === 'boolean'
        ? raw.coloringSfxEnabled
        : typeof legacyStudio?.soundEnabled === 'boolean'
          ? legacyStudio.soundEnabled
          : defaults.coloringSfxEnabled,
    completionSoundEnabled:
      typeof raw?.completionSoundEnabled === 'boolean'
        ? raw.completionSoundEnabled
        : typeof legacyStudio?.soundEnabled === 'boolean'
          ? legacyStudio.soundEnabled
          : defaults.completionSoundEnabled,
    hapticStrength: normalizeHapticStrength(raw?.hapticStrength, legacyStudio?.hapticsEnabled),
    timerMinutes,
  };
}

/**
 * Pure helper enforcing the 3-sound simultaneous combination rule.
 */
export function toggleAmbientSoundSelection(
  current: AmbientSoundId[],
  soundId: AmbientSoundId,
  maxActive = MAX_ACTIVE_AMBIENT_SOUNDS
): {
  next: AmbientSoundId[];
  action: 'added' | 'removed' | 'limit-reached';
} {
  if (current.includes(soundId)) {
    return {
      next: current.filter((id) => id !== soundId),
      action: 'removed',
    };
  }
  if (current.length >= maxActive) {
    return {
      next: current,
      action: 'limit-reached',
    };
  }
  return {
    next: [...current, soundId],
    action: 'added',
  };
}

export function formatRemainingTimer(totalSeconds: number): string {
  const safe = Math.max(0, Math.ceil(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export type TrackAssetStatus = 'idle' | 'loading' | 'ready' | 'missing';

export interface RelaxationEngineSnapshot {
  isPlaying: boolean;
  isPausedByBackground: boolean;
  playingIds: AmbientSoundId[];
  trackStatus: Record<AmbientSoundId, TrackAssetStatus>;
  missingAssets: { id: AmbientSoundId; assetUrl: string; reason: string }[];
  offlineCachedIds: AmbientSoundId[];
  timerRemainingSec: number | null;
  timerTotalSec: number | null;
}

interface ActiveLayer {
  id: AmbientSoundId;
  source: AudioBufferSourceNode;
  gain: GainNode;
  stopping: boolean;
  stopTimer: number | null;
}

type SnapshotListener = (snapshot: RelaxationEngineSnapshot) => void;
type TimerFinishedListener = () => void;

/**
 * Trims MP3 encoder priming/padding margins (~55ms) and applies an equal-power
 * circular crossfade over 0.35s so Web Audio looping is 100% seamless & click-free.
 */
function createSeamlessLoopBuffer(ctx: AudioContext, decoded: AudioBuffer): AudioBuffer {
  const sampleRate = decoded.sampleRate;
  const trimEdge = Math.min(Math.floor(sampleRate * 0.055), Math.floor(decoded.length * 0.08));
  const usableLen = decoded.length - trimEdge * 2;
  const xfadeLen = Math.min(Math.floor(sampleRate * 0.35), Math.floor(usableLen * 0.15));

  if (usableLen <= xfadeLen * 2) {
    return decoded;
  }

  const outLen = usableLen - xfadeLen;
  const out = ctx.createBuffer(decoded.numberOfChannels, outLen, sampleRate);

  for (let ch = 0; ch < decoded.numberOfChannels; ch++) {
    const src = decoded.getChannelData(ch);
    const dst = out.getChannelData(ch);

    // Copy main body
    for (let i = 0; i < outLen; i++) {
      dst[i] = src[trimEdge + i];
    }

    // Equal-power crossfade tail into start of loop
    for (let i = 0; i < xfadeLen; i++) {
      const t = i / xfadeLen;
      const gainStart = Math.sin(t * Math.PI * 0.5);
      const gainEnd = Math.cos(t * Math.PI * 0.5);
      dst[i] = dst[i] * gainStart + src[trimEdge + outLen + i] * gainEnd;
    }
  }

  return out;
}

/**
 * Multi-layer Web Audio Relaxation & ASMR Soundscape Engine.
 *
 * Capabilities:
 * - Plays up to 3 simultaneous bundled stereo ambient loops with independent volume controls.
 * - Master volume + soft dynamics compressor preventing clipping when layering 3 tracks.
 * - Smooth fade-in and fade-out ramps on every start, stop, toggle, background pause, and timer end.
 * - Sample-accurate seamless looping via trimmed + equal-power crossfaded AudioBuffers.
 * - Offline playback via Cache API storage + real missing-asset detection (never fakes playback).
 * - Automatic background pause on visibilitychange / pagehide and smooth resume on foreground return.
 * - Optional 15, 30, and 60-minute relaxation timer with gentle 3-second fade-out on completion.
 */
class RelaxationAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;

  private decodedBuffers = new Map<AmbientSoundId, AudioBuffer>();
  private loadingPromises = new Map<AmbientSoundId, Promise<AudioBuffer | null>>();
  private activeLayers = new Map<AmbientSoundId, ActiveLayer>();

  private trackStatus: Record<AmbientSoundId, TrackAssetStatus> = ALL_AMBIENT_SOUND_IDS.reduce(
    (acc, id) => {
      acc[id] = 'idle';
      return acc;
    },
    {} as Record<AmbientSoundId, TrackAssetStatus>
  );
  private missingReasonById = new Map<AmbientSoundId, string>();
  private offlineCachedSet = new Set<AmbientSoundId>();

  private isPlaying = false;
  private isPausedByBackground = false;
  private masterVolume = 0.72;
  private soundVolumes: Record<AmbientSoundId, number> = createDefaultSoundVolumes();
  private desiredActiveIds: AmbientSoundId[] = [];
  private syncToken = 0;

  private timerEndAtMs: number | null = null;
  private timerTotalSec: number | null = null;
  private timerTickId: number | null = null;
  private timerFadeOutId: number | null = null;

  private listeners = new Set<SnapshotListener>();
  private timerFinishedListeners = new Set<TimerFinishedListener>();
  private lifecycleAttached = false;

  constructor() {
    if (typeof window !== 'undefined') {
      void this.refreshOfflineCacheIndex();
    }
  }

  private attachLifecycleListeners(): void {
    if (this.lifecycleAttached || typeof document === 'undefined' || typeof window === 'undefined') {
      return;
    }
    this.lifecycleAttached = true;
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
    window.addEventListener('pagehide', this.handlePageHide);
  }

  /**
   * Pauses & suspends ambient audio cleanly on native OS backgrounding or audio interruption
   * (incoming phone call, Siri, alarm, or another app taking audio focus).
   */
  public handleExternalAudioInterruption(): void {
    if (!this.ctx) return;
    if (this.isPlaying && !this.isPausedByBackground) {
      this.isPausedByBackground = true;
      this.fadeMasterTo(0.0001, 0.25);
      window.setTimeout(() => {
        if (this.isPausedByBackground && this.ctx && this.ctx.state === 'running') {
          this.ctx.suspend().catch(() => {});
        }
      }, 280);
      this.emit();
    } else if (this.ctx.state === 'running') {
      this.ctx.suspend().catch(() => {});
    }
  }

  /**
   * Smoothly resumes ambient audio when returning to foreground after an OS interruption.
   */
  public handleExternalAudioResume(): void {
    if (!this.ctx || !this.isPausedByBackground) return;
    this.isPausedByBackground = false;
    if (this.isPlaying) {
      this.ctx.resume().catch(() => {});
      this.fadeMasterTo(this.computeMasterGain(), 0.75);
    }
    this.emit();
  }

  private handleVisibilityChange = (): void => {
    if (!this.ctx) return;
    if (document.hidden) {
      this.handleExternalAudioInterruption();
    } else {
      this.handleExternalAudioResume();
    }
  };

  private handlePageHide = (): void => {
    this.handleExternalAudioInterruption();
  };

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    this.attachLifecycleListeners();

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      // Handle iOS WKWebView 'interrupted' AudioContext state (phone calls / Siri / audio session changes)
      this.ctx.addEventListener('statechange', () => {
        const stateStr = String(this.ctx?.state ?? '');
        if (stateStr === 'interrupted') {
          this.isPausedByBackground = true;
          this.emit();
        }
      });
      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.setValueAtTime(-10, this.ctx.currentTime);
      this.compressor.knee.setValueAtTime(16, this.ctx.currentTime);
      this.compressor.ratio.setValueAtTime(3.5, this.ctx.currentTime);
      this.compressor.attack.setValueAtTime(0.01, this.ctx.currentTime);
      this.compressor.release.setValueAtTime(0.2, this.ctx.currentTime);

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(0.0001, this.ctx.currentTime);
      this.masterGain.connect(this.compressor).connect(this.ctx.destination);
    }

    return this.ctx;
  }

  private computeMasterGain(): number {
    // Soft perceptual curve so low master volumes feel smooth and calm
    const v = clampUnit(this.masterVolume, 0.72);
    return Math.max(0.0001, v * v * 0.82);
  }

  private computeLayerGain(id: AmbientSoundId): number {
    const v = clampUnit(this.soundVolumes[id], 0.7);
    // Slightly scale down when layering multiple sounds to maintain cozy headroom
    const activeCount = Math.max(1, this.desiredActiveIds.length);
    const layerHeadroom = activeCount === 1 ? 1.0 : activeCount === 2 ? 0.84 : 0.72;
    return Math.max(0.0001, v * v * layerHeadroom);
  }

  private fadeMasterTo(target: number, durationSec: number): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    try {
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setValueAtTime(Math.max(0.0001, this.masterGain.gain.value), now);
      this.masterGain.gain.linearRampToValueAtTime(Math.max(0.0001, target), now + durationSec);
    } catch {
      // Ignore Web Audio scheduling edge cases
    }
  }

  public subscribe(listener: SnapshotListener): () => void {
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => {
      this.listeners.delete(listener);
    };
  }

  public onTimerFinished(listener: TimerFinishedListener): () => void {
    this.timerFinishedListeners.add(listener);
    return () => {
      this.timerFinishedListeners.delete(listener);
    };
  }

  public getSnapshot(): RelaxationEngineSnapshot {
    const missingAssets: { id: AmbientSoundId; assetUrl: string; reason: string }[] = [];
    for (const id of ALL_AMBIENT_SOUND_IDS) {
      if (this.trackStatus[id] === 'missing') {
        missingAssets.push({
          id,
          assetUrl: AMBIENT_TRACK_BY_ID[id].assetUrl,
          reason: this.missingReasonById.get(id) ?? 'Audio file could not be loaded',
        });
      }
    }

    const remainingSec =
      this.timerEndAtMs !== null
        ? Math.max(0, Math.ceil((this.timerEndAtMs - Date.now()) / 1000))
        : null;

    return {
      isPlaying: this.isPlaying,
      isPausedByBackground: this.isPausedByBackground,
      playingIds: Array.from(this.activeLayers.values())
        .filter((l) => !l.stopping)
        .map((l) => l.id),
      trackStatus: { ...this.trackStatus },
      missingAssets,
      offlineCachedIds: Array.from(this.offlineCachedSet),
      timerRemainingSec: remainingSec,
      timerTotalSec: this.timerTotalSec,
    };
  }

  private emit(): void {
    const snap = this.getSnapshot();
    this.listeners.forEach((fn) => fn(snap));
  }

  public async refreshOfflineCacheIndex(): Promise<AmbientSoundId[]> {
    if (typeof window === 'undefined' || !('caches' in window)) {
      return [];
    }
    try {
      const cache = await window.caches.open(RELAXATION_AUDIO_CACHE_NAME);
      const cached: AmbientSoundId[] = [];
      for (const track of AMBIENT_SOUND_TRACKS) {
        const hit = await cache.match(track.assetUrl);
        if (hit) {
          cached.push(track.id);
        }
      }
      this.offlineCachedSet = new Set(cached);
      this.emit();
      return cached;
    } catch {
      return [];
    }
  }

  /**
   * Fetches and caches all bundled ambient audio tracks for guaranteed offline playback.
   * Reports any genuinely missing assets transparently.
   */
  public async cacheAllTracksOffline(): Promise<{
    cachedCount: number;
    missingIds: AmbientSoundId[];
  }> {
    let cachedCount = 0;
    const missingIds: AmbientSoundId[] = [];
    const hasCaches = typeof window !== 'undefined' && 'caches' in window;
    const cache = hasCaches
      ? await window.caches.open(RELAXATION_AUDIO_CACHE_NAME).catch(() => null)
      : null;

    await Promise.all(
      AMBIENT_SOUND_TRACKS.map(async (track) => {
        try {
          if (cache) {
            const existing = await cache.match(track.assetUrl);
            if (existing && existing.ok) {
              this.offlineCachedSet.add(track.id);
              if (this.trackStatus[track.id] === 'missing') {
                this.trackStatus[track.id] = 'idle';
                this.missingReasonById.delete(track.id);
              }
              cachedCount++;
              return;
            }
          }
          const res = await fetch(track.assetUrl);
          const contentType = res.headers.get('content-type') ?? '';
          if (!res.ok || contentType.includes('text/html')) {
            throw new Error(`HTTP ${res.status} (${track.assetUrl})`);
          }
          const bytes = await res.clone().arrayBuffer();
          if (bytes.byteLength < 1024) {
            throw new Error(`Empty audio file (${track.assetUrl})`);
          }
          if (cache) {
            await cache.put(track.assetUrl, res);
          }
          this.offlineCachedSet.add(track.id);
          if (this.trackStatus[track.id] === 'missing') {
            this.trackStatus[track.id] = 'idle';
            this.missingReasonById.delete(track.id);
          }
          cachedCount++;
        } catch (err) {
          this.trackStatus[track.id] = 'missing';
          this.missingReasonById.set(
            track.id,
            err instanceof Error ? err.message : 'Asset unavailable'
          );
          missingIds.push(track.id);
        }
      })
    );

    this.emit();
    return { cachedCount, missingIds };
  }

  private async loadTrackBuffer(id: AmbientSoundId): Promise<AudioBuffer | null> {
    const existing = this.decodedBuffers.get(id);
    if (existing) {
      this.trackStatus[id] = 'ready';
      return existing;
    }

    const inflight = this.loadingPromises.get(id);
    if (inflight) return inflight;

    const promise = (async (): Promise<AudioBuffer | null> => {
      const ctx = this.ensureContext();
      if (!ctx) return null;
      const track = AMBIENT_TRACK_BY_ID[id];
      if (!track) return null;

      this.trackStatus[id] = 'loading';
      this.emit();

      try {
        let response: Response | undefined;
        let cache: Cache | null = null;
        if (typeof window !== 'undefined' && 'caches' in window) {
          try {
            cache = await window.caches.open(RELAXATION_AUDIO_CACHE_NAME);
            response = (await cache.match(track.assetUrl)) ?? undefined;
          } catch {
            cache = null;
          }
        }

        if (!response) {
          const fetched = await fetch(track.assetUrl);
          const contentType = fetched.headers.get('content-type') ?? '';
          if (!fetched.ok || contentType.includes('text/html')) {
            throw new Error(`Missing audio asset: ${track.assetUrl} (HTTP ${fetched.status})`);
          }
          if (cache) {
            cache.put(track.assetUrl, fetched.clone()).catch(() => {});
            this.offlineCachedSet.add(id);
          }
          response = fetched;
        } else {
          this.offlineCachedSet.add(id);
        }

        const arrayBuffer = await response.arrayBuffer();
        if (arrayBuffer.byteLength < 1024) {
          throw new Error(`Invalid audio asset: ${track.assetUrl}`);
        }

        const decoded = await ctx.decodeAudioData(arrayBuffer.slice(0));
        const seamless = createSeamlessLoopBuffer(ctx, decoded);
        this.decodedBuffers.set(id, seamless);
        this.trackStatus[id] = 'ready';
        this.missingReasonById.delete(id);
        this.emit();
        return seamless;
      } catch (err) {
        this.trackStatus[id] = 'missing';
        this.missingReasonById.set(
          id,
          err instanceof Error ? err.message : `Unable to load ${track.assetUrl}`
        );
        this.emit();
        return null;
      } finally {
        this.loadingPromises.delete(id);
      }
    })();

    this.loadingPromises.set(id, promise);
    return promise;
  }

  private startLayer(id: AmbientSoundId, buffer: AudioBuffer, fadeSec = 0.85): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const existing = this.activeLayers.get(id);
    if (existing) {
      if (existing.stopTimer !== null) {
        window.clearTimeout(existing.stopTimer);
        existing.stopTimer = null;
      }
      if (!existing.stopping) {
        const now = ctx.currentTime;
        existing.gain.gain.setTargetAtTime(this.computeLayerGain(id), now, 0.08);
        return;
      }
      this.teardownLayerImmediately(existing);
    }

    const now = ctx.currentTime;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(this.computeLayerGain(id), now + fadeSec);

    source.connect(gain).connect(this.masterGain);
    source.start(now);

    this.activeLayers.set(id, {
      id,
      source,
      gain,
      stopping: false,
      stopTimer: null,
    });
  }

  private teardownLayerImmediately(layer: ActiveLayer): void {
    if (layer.stopTimer !== null) {
      window.clearTimeout(layer.stopTimer);
      layer.stopTimer = null;
    }
    try {
      layer.source.stop();
    } catch {
      // Already stopped
    }
    try {
      layer.source.disconnect();
      layer.gain.disconnect();
    } catch {
      // Ignore disconnect errors
    }
    if (this.activeLayers.get(layer.id) === layer) {
      this.activeLayers.delete(layer.id);
    }
  }

  private fadeOutAndStopLayer(id: AmbientSoundId, fadeSec = 0.65): void {
    const layer = this.activeLayers.get(id);
    if (!layer || layer.stopping) return;
    layer.stopping = true;

    if (this.ctx) {
      const now = this.ctx.currentTime;
      try {
        layer.gain.gain.cancelScheduledValues(now);
        layer.gain.gain.setValueAtTime(Math.max(0.0001, layer.gain.gain.value), now);
        layer.gain.gain.linearRampToValueAtTime(0.0001, now + fadeSec);
      } catch {
        // Ignore
      }
    }

    layer.stopTimer = window.setTimeout(() => {
      this.teardownLayerImmediately(layer);
      this.emit();
    }, Math.round(fadeSec * 1000) + 60);
  }

  /**
   * Synchronizes live audio playback with user preferences (must be triggered
   * after user interaction when starting playback).
   */
  public async syncMix(options: {
    enabled: boolean;
    activeSounds: AmbientSoundId[];
    soundVolumes: Record<AmbientSoundId, number>;
    masterVolume: number;
  }): Promise<{ failedIds: AmbientSoundId[] }> {
    const token = ++this.syncToken;
    this.masterVolume = clampUnit(options.masterVolume, 0.72);
    this.soundVolumes = { ...this.soundVolumes, ...options.soundVolumes };
    const nextIds = Array.from(new Set(options.activeSounds)).slice(0, MAX_ACTIVE_AMBIENT_SOUNDS);
    this.desiredActiveIds = nextIds;

    if (!options.enabled || nextIds.length === 0) {
      this.stopAll(0.65);
      return { failedIds: [] };
    }

    const ctx = this.ensureContext();
    if (!ctx) return { failedIds: nextIds };

    if (ctx.state === 'suspended' && !document.hidden) {
      try {
        await ctx.resume();
      } catch {
        // Ignore resume failure if blocked before user gesture
      }
    }

    // Fade out any layers that were removed
    const nextSet = new Set<AmbientSoundId>(nextIds);
    for (const id of Array.from(this.activeLayers.keys())) {
      if (!nextSet.has(id)) {
        this.fadeOutAndStopLayer(id, 0.55);
      }
    }

    // Load & start requested layers in parallel
    const failedIds: AmbientSoundId[] = [];
    const results = await Promise.all(
      nextIds.map(async (id) => ({
        id,
        buffer: await this.loadTrackBuffer(id),
      }))
    );

    if (token !== this.syncToken) {
      return { failedIds: [] };
    }

    let startedAny = false;
    for (const { id, buffer } of results) {
      if (!buffer) {
        failedIds.push(id);
        continue;
      }
      this.startLayer(id, buffer, 0.85);
      startedAny = true;
    }

    // Smoothly rebalance existing layers' volumes
    const now = ctx.currentTime;
    for (const id of nextIds) {
      const layer = this.activeLayers.get(id);
      if (layer && !layer.stopping) {
        layer.gain.gain.setTargetAtTime(this.computeLayerGain(id), now, 0.08);
      }
    }

    if (startedAny) {
      this.isPlaying = true;
      this.isPausedByBackground = Boolean(document.hidden);
      this.fadeMasterTo(document.hidden ? 0.0001 : this.computeMasterGain(), 0.85);
    } else {
      this.isPlaying = false;
      this.fadeMasterTo(0.0001, 0.35);
    }

    this.emit();
    return { failedIds };
  }

  public setMasterVolume(volume: number): void {
    this.masterVolume = clampUnit(volume, 0.72);
    if (this.ctx && this.masterGain && this.isPlaying && !this.isPausedByBackground) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.setTargetAtTime(this.computeMasterGain(), now, 0.06);
    }
  }

  public setSoundVolume(id: AmbientSoundId, volume: number): void {
    this.soundVolumes[id] = clampUnit(volume, 0.7);
    const layer = this.activeLayers.get(id);
    if (this.ctx && layer && !layer.stopping) {
      const now = this.ctx.currentTime;
      layer.gain.gain.setTargetAtTime(this.computeLayerGain(id), now, 0.06);
    }
  }

  public stopAll(fadeSec = 0.7): void {
    this.syncToken++;
    this.isPlaying = false;
    this.isPausedByBackground = false;

    if (this.ctx && this.masterGain) {
      this.fadeMasterTo(0.0001, fadeSec);
    }

    for (const id of Array.from(this.activeLayers.keys())) {
      this.fadeOutAndStopLayer(id, fadeSec);
    }
    this.emit();
  }

  public setRelaxationTimer(minutes: RelaxationTimerOption): void {
    this.clearTimerHandles();

    if (minutes === 0) {
      this.timerEndAtMs = null;
      this.timerTotalSec = null;
      this.emit();
      return;
    }

    const totalSec = minutes * 60;
    this.timerTotalSec = totalSec;
    this.timerEndAtMs = Date.now() + totalSec * 1000;

    this.timerTickId = window.setInterval(() => {
      if (this.timerEndAtMs === null) {
        this.clearTimerHandles();
        return;
      }
      const remainingMs = this.timerEndAtMs - Date.now();
      if (remainingMs <= 0) {
        this.handleTimerExpired();
      } else {
        this.emit();
      }
    }, 1000);

    this.emit();
  }

  private clearTimerHandles(): void {
    if (this.timerTickId !== null) {
      window.clearInterval(this.timerTickId);
      this.timerTickId = null;
    }
    if (this.timerFadeOutId !== null) {
      window.clearTimeout(this.timerFadeOutId);
      this.timerFadeOutId = null;
    }
  }

  private handleTimerExpired(): void {
    this.clearTimerHandles();
    this.timerEndAtMs = null;
    this.timerTotalSec = null;

    if (this.isPlaying) {
      // Gentle 3-second fade-out so relaxation ends smoothly
      this.stopAll(3.0);
    } else {
      this.emit();
    }

    this.timerFinishedListeners.forEach((fn) => fn());
  }
}

export const relaxationAudioEngine = new RelaxationAudioEngine();
