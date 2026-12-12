package com.colorlune.app.plugins

import android.content.Intent
import android.net.Uri
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin

/**
 * Native Android Google Play Billing v7 Capacitor Plugin Interface for Colorlune Plus.
 *
 * Product IDs configured in Colorlune:
 * - com.colorlune.plus.monthly ($4.99 USD reference target)
 * - com.colorlune.plus.yearly ($24.99 USD reference target)
 *
 * IMPORTANT:
 * - Add `com.android.billingclient:billing-ktx:7.1.1` in android/app/build.gradle
 *   and register this plugin in MainActivity.java/kt once Play Console subscriptions exist.
 * - Never simulate purchases or fabricate entitlements.
 */
@CapacitorPlugin(name = "ColorluneBilling")
class ColorluneBillingPlugin : Plugin() {

    @PluginMethod
    fun getProducts(call: PluginCall) {
        call.unimplemented("Connect BillingClient.queryProductDetailsAsync in Android Studio after configuring Play Console subscriptions.")
    }

    @PluginMethod
    fun purchase(call: PluginCall) {
        call.unimplemented("Connect BillingClient.launchBillingFlow and acknowledgePurchase in Android Studio.")
    }

    @PluginMethod
    fun restorePurchases(call: PluginCall) {
        call.unimplemented("Connect BillingClient.queryPurchasesAsync(SUBS) in Android Studio.")
    }

    @PluginMethod
    fun getCurrentEntitlement(call: PluginCall) {
        call.unimplemented("Connect BillingClient.queryPurchasesAsync(SUBS) entitlement verification in Android Studio.")
    }

    @PluginMethod
    fun openSubscriptionManagement(call: PluginCall) {
        val result = JSObject()
        try {
            val intent = Intent(
                Intent.ACTION_VIEW,
                Uri.parse("https://play.google.com/store/account/subscriptions")
            )
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            context.startActivity(intent)
            result.put("opened", true)
        } catch (_: Exception) {
            result.put("opened", false)
        }
        call.resolve(result)
    }
}
