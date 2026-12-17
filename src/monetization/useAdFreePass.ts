import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AD_PASS_STORAGE_KEY, AdPassState, creditReward, initialAdPassState,
  isAdFreePassActive, mayShowGalleryAd, parseAdPassState, recordGalleryCompletion, recordGalleryImpression,
} from './adFreePass';
import { getColorluneAdsProvider } from './nativeAdsBridge';

function readPass(): AdPassState {
  try { return parseAdPassState(localStorage.getItem(AD_PASS_STORAGE_KEY)); }
  catch { return initialAdPassState(); }
}

export function useAdFreePass(isPremium: boolean, online: boolean) {
  const [pass, setPass] = useState(readPass);
  const [now, setNow] = useState(Date.now);
  const [busy, setBusy] = useState(false);
  const [rewardUnavailable, setRewardUnavailable] = useState(false);
  const latest = useRef(pass);
  const presentation = useRef(false);
  const provider = getColorluneAdsProvider();

  const commit = useCallback((next: AdPassState) => {
    latest.current = next;
    setPass(next);
    setNow(Date.now());
    try { localStorage.setItem(AD_PASS_STORAGE_KEY, JSON.stringify(next)); } catch { /* Session still works. */ }
  }, []);

  useEffect(() => {
    const tick = () => setNow(Date.now());
    const id = window.setInterval(tick, 60_000);
    const untilExpiry = pass.adFreeUntil - Date.now();
    const expiry = untilExpiry > 0 ? window.setTimeout(tick, untilExpiry + 1) : undefined;
    document.addEventListener('visibilitychange', tick);
    return () => {
      window.clearInterval(id);
      if (expiry !== undefined) window.clearTimeout(expiry);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [pass.adFreeUntil]);

  const watch = async () => {
    if (isPremium || !online || !provider || presentation.current || isAdFreePassActive(latest.current, Date.now())) return;
    presentation.current = true;
    setBusy(true);
    setRewardUnavailable(false);
    try {
      const result = await provider.showRewarded();
      if (result.status === 'earned') commit(creditReward(latest.current, result.receiptId, Date.now()));
      else if (result.status === 'unavailable') setRewardUnavailable(true);
    } catch {
      setRewardUnavailable(true);
    } finally {
      presentation.current = false;
      setBusy(false);
    }
  };

  const recordColoringCompletion = useCallback(() => {
    const previous = latest.current;
    // Warm the ad only at the first natural transition, not during drawing.
    // On eligible returns, the native layer shows only inventory already loaded.
    if (!isPremium && online && provider && !isAdFreePassActive(previous, Date.now())) {
      void provider.prepareGalleryInterstitial().catch(() => {});
    }
    const next = recordGalleryCompletion(previous);
    commit(next);
    return next.completedSinceGalleryAd >= 2;
  }, [commit, isPremium, online, provider]);

  const afterGalleryReturn = useCallback(async (actualCompletion: boolean) => {
    if (presentation.current || !provider || document.visibilityState !== 'visible' ||
        !mayShowGalleryAd(latest.current, { actualCompletion, isPremium, online, providerAvailable: true }, Date.now())) return;
    presentation.current = true;
    try {
      const result = await provider.showGalleryInterstitial();
      if (result.shown === true) commit(recordGalleryImpression(latest.current, Date.now()));
    } catch { /* Ads must never block navigation. */ }
    finally { presentation.current = false; }
  }, [commit, isPremium, online, provider]);

  return {
    providerAvailable: provider !== null, active: isAdFreePassActive(pass, now),
    expiresAt: pass.adFreeUntil, pendingRewards: pass.pendingRewards, busy, rewardUnavailable,
    watch, recordColoringCompletion, afterGalleryReturn,
  };
}
