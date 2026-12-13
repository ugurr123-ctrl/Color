import Capacitor
import GoogleMobileAds
import UIKit

@objc(ColorluneAdsPlugin)
public final class ColorluneAdsPlugin: CAPPlugin, CAPBridgedPlugin, FullScreenContentDelegate {
    public let identifier = "ColorluneAdsPlugin"
    public let jsName = "ColorluneAds"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "showRewarded", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "showGalleryInterstitial", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "prepareGalleryInterstitial", returnType: CAPPluginReturnPromise),
    ]

    // Only Google's demo inventory is allowed in this internal build.
    // Production units stay disabled until privacy and store checks are complete.
    private let rewardedID = "ca-app-pub-3940256099942544/1712485313"
    private let galleryID = "ca-app-pub-3940256099942544/4411468910"
    @MainActor private var cachedGallery: InterstitialAd?
    @MainActor private var cachedAt: Date?
    @MainActor private var loadingGallery = false
    @MainActor private var startingReward = false
    @MainActor private var started = false
    @MainActor private var pending: CAPPluginCall?
    @MainActor private var showingRewarded: RewardedAd?
    @MainActor private var showingGallery: InterstitialAd?
    @MainActor private var receipt: String?
    @MainActor private var impression = false

    @MainActor private func presenter() -> UIViewController? {
        guard UIApplication.shared.applicationState == .active,
              let root = bridge?.viewController, root.viewIfLoaded?.window != nil,
              root.presentedViewController == nil else { return nil }
        return root
    }

    @MainActor private func startIfNeeded() {
        guard !started else { return }
        started = true
        MobileAds.shared.start(completionHandler: nil)
    }

    @objc func prepareGalleryInterstitial(_ call: CAPPluginCall) {
        Task { @MainActor in
            call.resolve()
            guard presenter() != nil, !loadingGallery,
                  cachedAt.map({ Date().timeIntervalSince($0) >= 45 * 60 }) ?? true else { return }
            loadingGallery = true
            defer { loadingGallery = false }
            startIfNeeded()
            cachedGallery = try? await InterstitialAd.load(with: galleryID, request: Request())
            cachedAt = cachedGallery == nil ? nil : Date()
        }
    }

    @objc func showGalleryInterstitial(_ call: CAPPluginCall) {
        Task { @MainActor in
            guard pending == nil, !startingReward, let root = presenter(),
                  let ad = cachedGallery, let date = cachedAt,
                  Date().timeIntervalSince(date) < 45 * 60 else {
                call.resolve(["shown": false])
                return
            }
            cachedGallery = nil
            cachedAt = nil
            pending = call
            showingGallery = ad
            impression = false
            ad.fullScreenContentDelegate = self
            ad.present(from: root)
        }
    }

    @objc func showRewarded(_ call: CAPPluginCall) {
        Task { @MainActor in
            guard pending == nil, !startingReward, presenter() != nil else {
                call.resolve(["status": "unavailable"])
                return
            }
            startingReward = true
            defer { startingReward = false }
            startIfNeeded()
            guard let ad = try? await RewardedAd.load(with: rewardedID, request: Request()),
                  let root = presenter() else {
                call.resolve(["status": "unavailable"])
                return
            }
            pending = call
            showingRewarded = ad
            receipt = nil
            ad.fullScreenContentDelegate = self
            ad.present(from: root) { [weak self] in
                // Google-served ads call this before the dismissal callback.
                if self?.showingRewarded === ad, self?.receipt == nil {
                    self?.receipt = UUID().uuidString
                }
            }
        }
    }

    @MainActor public func adDidRecordImpression(_ ad: FullScreenPresentingAd) {
        if showingGallery != nil { impression = true }
    }

    @MainActor public func adDidDismissFullScreenContent(_ ad: FullScreenPresentingAd) {
        finish(failed: false)
    }

    @MainActor public func ad(_ ad: FullScreenPresentingAd,
                              didFailToPresentFullScreenContentWithError error: Error) {
        finish(failed: true)
    }

    @MainActor private func finish(failed: Bool) {
        guard let call = pending else { return }
        let rewarded = showingRewarded != nil
        let earned = receipt
        let shown = impression
        pending = nil
        showingRewarded = nil
        showingGallery = nil
        receipt = nil
        impression = false
        if rewarded {
            if failed { call.resolve(["status": "unavailable"]) }
            else if let earned { call.resolve(["status": "earned", "receiptId": earned]) }
            else { call.resolve(["status": "dismissed"]) }
        } else {
            call.resolve(["shown": shown])
        }
    }
}
