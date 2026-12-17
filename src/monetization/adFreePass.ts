export const AD_FREE_DURATION_MS = 24 * 60 * 60 * 1000;
export const GALLERY_AD_COOLDOWN_MS = 15 * 60 * 1000;
export const PASS_AD_COUNT = 2;
export const AD_PASS_STORAGE_KEY = 'colorlune.adFreePass.v1';

export interface AdPassState {
  rewardIds: string[];
  pendingRewards: 0 | 1;
  adFreeUntil: number;
  completedSinceGalleryAd: number;
  lastGalleryAdAt: number | null;
}

export const initialAdPassState = (): AdPassState => ({
  rewardIds: [], pendingRewards: 0, adFreeUntil: 0,
  completedSinceGalleryAd: 0, lastGalleryAdAt: null,
});

const isTime = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 && value <= 8_640_000_000_000_000 - AD_FREE_DURATION_MS;

export function parseAdPassState(raw: string | null): AdPassState {
  try {
    const value = JSON.parse(raw ?? 'null') as (Partial<AdPassState> & { hasCompletedArtwork?: boolean }) | null;
    if (!value || typeof value !== 'object') return initialAdPassState();
    const rewardIds = Array.isArray(value.rewardIds)
      ? [...new Set(value.rewardIds.filter((id) => typeof id === 'string' && id.length > 0 && id.length <= 128))].slice(-64)
      : [];
    return {
      rewardIds,
      pendingRewards: value.pendingRewards === 1 && rewardIds.length > 0 ? 1 : 0,
      adFreeUntil: isTime(value.adFreeUntil) ? value.adFreeUntil : 0,
      completedSinceGalleryAd: typeof value.completedSinceGalleryAd === "number" && Number.isInteger(value.completedSinceGalleryAd)
        ? Math.max(0, Math.min(2, value.completedSinceGalleryAd)) : value.hasCompletedArtwork === true ? 1 : 0,
      lastGalleryAdAt: isTime(value.lastGalleryAdAt) ? value.lastGalleryAdAt : null,
    };
  } catch {
    return initialAdPassState();
  }
}

export function isAdFreePassActive(state: AdPassState, now: number): boolean {
  return state.adFreeUntil > now;
}

/** Invoke only with a unique receipt from the native SDK reward callback. */
export function creditReward(state: AdPassState, receiptId: string, now: number): AdPassState {
  if (!isTime(now) || typeof receiptId !== 'string' || !receiptId.trim() || receiptId.length > 128 ||
      state.rewardIds.includes(receiptId) || isAdFreePassActive(state, now)) return state;
  const rewardIds = [...state.rewardIds, receiptId].slice(-64);
  return state.pendingRewards === 1
    ? { ...state, rewardIds, pendingRewards: 0, adFreeUntil: now + AD_FREE_DURATION_MS }
    : { ...state, rewardIds, pendingRewards: 1 };
}

export function recordGalleryCompletion(state: AdPassState): AdPassState {
  return { ...state, completedSinceGalleryAd: Math.min(2, state.completedSinceGalleryAd + 1) };
}

export function recordGalleryImpression(state: AdPassState, now: number): AdPassState {
  return { ...state, completedSinceGalleryAd: 0, lastGalleryAdAt: now };
}

export function mayShowGalleryAd(state: AdPassState, flags: {
  actualCompletion: boolean; isPremium: boolean; online: boolean; providerAvailable: boolean;
}, now: number): boolean {
  return flags.actualCompletion && flags.online && flags.providerAvailable && !flags.isPremium &&
    state.completedSinceGalleryAd >= 2 && !isAdFreePassActive(state, now) &&
    (state.lastGalleryAdAt === null || now - state.lastGalleryAdAt >= GALLERY_AD_COOLDOWN_MS);
}
