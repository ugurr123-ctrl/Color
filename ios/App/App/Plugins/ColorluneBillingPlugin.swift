import Foundation
import Capacitor
import StoreKit

/**
 * Native iOS StoreKit 2 Capacitor Plugin Interface for Colorlune Plus.
 *
 * Product IDs configured in Colorlune:
 * - com.colorlune.plus.monthly ($4.99 USD reference target)
 * - com.colorlune.plus.yearly ($24.99 USD reference target)
 *
 * IMPORTANT:
 * - Add this file to the Xcode App target and register in your custom CAPBridgeViewController
 *   after configuring App Store Connect subscriptions and the StoreKit capability.
 * - Never simulate purchases or fabricate entitlements.
 */
@objc(ColorluneBillingPlugin)
public class ColorluneBillingPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "ColorluneBillingPlugin"
    public let jsName = "ColorluneBilling"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "getProducts", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "purchase", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "restorePurchases", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "getCurrentEntitlement", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "openSubscriptionManagement", returnType: CAPPluginReturnPromise),
    ]

    @objc func getProducts(_ call: CAPPluginCall) {
        call.unimplemented("Connect StoreKit 2 Product.products(for:) in Xcode after configuring App Store Connect subscription IDs.")
    }

    @objc func purchase(_ call: CAPPluginCall) {
        call.unimplemented("Connect StoreKit 2 product.purchase() and Transaction.checkVerified in Xcode.")
    }

    @objc func restorePurchases(_ call: CAPPluginCall) {
        call.unimplemented("Connect StoreKit 2 AppStore.sync() and Transaction.currentEntitlements in Xcode.")
    }

    @objc func getCurrentEntitlement(_ call: CAPPluginCall) {
        call.unimplemented("Connect StoreKit 2 Transaction.currentEntitlements verification in Xcode.")
    }

    @objc func openSubscriptionManagement(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            if let url = URL(string: "https://apps.apple.com/account/subscriptions") {
                UIApplication.shared.open(url) { opened in
                    call.resolve(["opened": opened])
                }
            } else {
                call.resolve(["opened": false])
            }
        }
    }
}
