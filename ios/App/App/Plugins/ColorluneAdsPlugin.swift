import Capacitor
import GoogleMobileAds
import UIKit
import UserMessagingPlatform

@objc(ColorluneAdsPlugin)
public final class ColorluneAdsPlugin: CAPPlugin, CAPBridgedPlugin, FullScreenContentDelegate {
    public let identifier = "ColorluneAdsPlugin"
    public let jsName = "ColorluneAds"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "showRewarded", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "showGalleryInterstitial", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "prepareGalleryInterstitial", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "privacyStatus", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "openPrivacyOptions", returnType: CAPPluginReturnPromise),
    ]

    private static func value(_ key: String) -> String {
        Bundle.main.object(forInfoDictionaryKey: key) as? String ?? ""
    }
    private static let rewardedID = value("ColorluneAdsRewardedID")
    private static let galleryID = value("ColorluneAdsGalleryID")
    private static let appID = value("GADApplicationIdentifier")
    static var configured: Bool {
        let mode = value("ColorluneAdsMode")
        guard let appProvider = publisher(appID, separator: "~"),
              publisher(rewardedID, separator: "/") == appProvider,
              publisher(galleryID, separator: "/") == appProvider,
              rewardedID != galleryID else { return false }
        return (mode == "test" && appProvider == "3940256099942544")
            || (mode == "live" && appProvider != "3940256099942544")
    }
    private static func publisher(_ value: String, separator: Character) -> String? {
        guard value.hasPrefix("ca-app-pub-") else { return nil }
        let parts = value.dropFirst("ca-app-pub-".count).split(separator: separator)
        guard parts.count == 2, parts[0].count == 16, parts[1].count == 10,
              parts.allSatisfy({ $0.utf8.allSatisfy { (48...57).contains($0) } }) else { return nil }
        return String(parts[0])
    }
    @MainActor private var consentChecked = false
    @MainActor private var consentInProgress = false
    @MainActor private func allowAds(from root: UIViewController) async -> Bool {
        guard Self.configured, !consentInProgress else { return false }
        if consentChecked { return ConsentInformation.shared.canRequestAds }
        consentInProgress = true
        defer { consentInProgress = false }
        let updated: Bool = await withCheckedContinuation { continuation in
            ConsentInformation.shared.requestConsentInfoUpdate(with: RequestParameters()) { error in
                continuation.resume(returning: error == nil)
            }
        }
        guard updated else { return false }
        do { try await ConsentForm.loadAndPresentIfRequired(from: root) }
        catch { return false }
        consentChecked = true
        return ConsentInformation.shared.canRequestAds
    }

    @MainActor private func contextualRequest() -> Request {
        let request = Request()
        let extras = Extras()
        extras.additionalParameters = ["npa": "1"]
        request.register(extras)
        return request
    }

    @objc func privacyStatus(_ call: CAPPluginCall) {
        Task { @MainActor in
            if let root = presenter() { _ = await allowAds(from: root) }
            call.resolve(["required": ConsentInformation.shared.privacyOptionsRequirementStatus == .required])
        }
    }

    @objc func openPrivacyOptions(_ call: CAPPluginCall) {
        Task { @MainActor in
            guard !consentInProgress, pending == nil, let root = presenter(),
                  ConsentInformation.shared.privacyOptionsRequirementStatus == .required else {
                call.resolve(["opened": false]); return
            }
            consentInProgress = true
            defer { consentInProgress = false }
            cachedGallery = nil
            cachedAt = nil
            do {
                try await ConsentForm.presentPrivacyOptionsForm(from: root)
                call.resolve(["opened": true])
            } catch { call.resolve(["opened": false]) }
        }
    }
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
        let privacy = MobileAds.shared.requestConfiguration
        privacy.setPublisherFirstPartyIDEnabled(false)
        privacy.publisherPrivacyPersonalizationState = .disabled
        MobileAds.shared.start(completionHandler: nil)
    }

    @objc func prepareGalleryInterstitial(_ call: CAPPluginCall) {
        Task { @MainActor in
            defer { call.resolve() }
            guard let root = presenter(), !loadingGallery,
                  cachedAt.map({ Date().timeIntervalSince($0) >= 45 * 60 }) ?? true else { return }
            loadingGallery = true
            defer { loadingGallery = false }
            guard await allowAds(from: root) else { return }
            startIfNeeded()
            let loaded = try? await InterstitialAd.load(with: Self.galleryID, request: contextualRequest())
            guard !consentInProgress, ConsentInformation.shared.canRequestAds else { return }
            cachedGallery = loaded
            cachedAt = cachedGallery == nil ? nil : Date()
        }
    }

    @objc func showGalleryInterstitial(_ call: CAPPluginCall) {
        Task { @MainActor in
            guard pending == nil, !startingReward, !consentInProgress, ConsentInformation.shared.canRequestAds, let root = presenter(),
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
            guard pending == nil, !startingReward, let initialRoot = presenter() else {
                call.resolve(["status": "unavailable"])
                return
            }
            startingReward = true
            defer { startingReward = false }
            guard await allowAds(from: initialRoot) else { call.resolve(["status": "unavailable"]); return }
            startIfNeeded()
            guard let ad = try? await RewardedAd.load(with: Self.rewardedID, request: contextualRequest()),
                  !consentInProgress, ConsentInformation.shared.canRequestAds,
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
