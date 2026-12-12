# Colorlune Plus and the ad-free pass

- Plus and the time pass are independent. Ads never grant Plus, rewards or
  premium art access. The catalog targets 85% free and does not relock
  artwork that was free under the former 70/30 policy.
- The pass starts on the second successfully rewarded impression and
  lasts exactly 24 hours. The first credit survives reopening on the
  same installation. No credit is given for a skipped or failed ad.
- Free painting is never gated on the offer. The first completed artwork
  does not trigger an ad; replaying the finish screen does not either.
  Interstitials may appear after dismissing a subsequent actual
  completion back to the gallery, at least 15 minutes apart. Plus,
  the time pass, and offline mode suppress them.
- The ad SDK is **not** attached in this change. The Discover card is
  shown only when the native `ColorluneAds` Capacitor bridge is present.
  Future implementations must honor ad consent and use test ads before
  live inventory. Implement `showRewarded` and `showGalleryInterstitial`
  per `nativeAdsBridge.ts`. Wait for dismissal; issue a unique receipt
  only after the reward callback. Do not present interstitials outside
  the one wired placement.
- The iOS Plus bridge uses StoreKit products and verified transactions.
  Before release confirm the two product IDs and agreements in App Store
  Connect, then test localized prices, purchase, cancellation, pending,
  restore, and expiry on an iPhone with sandbox products. Android billing
  remains unconnected in this change.
