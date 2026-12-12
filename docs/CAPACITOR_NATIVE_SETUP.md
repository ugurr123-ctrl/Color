# Colorlune — Capacitor iOS & Android Native Distribution Guide

This application is prepared for native iOS and Android packaging using **Capacitor 7** with:
- **App Name**: `Colorlune`
- **Application ID / Bundle ID**: `com.colorlune.app`
- **Web Build Output**: `dist/`

> **Important Store-Readiness Notice**: Native billing, advertising, signing, and physical device tests cannot run inside a Linux web container. Do **not** submit to the Apple App Store or Google Play until the native SDK integrations and physical device checks below are completed and verified.

---

## 1. Included Official Capacitor Plugins
All core native capabilities are wired using maintained `@capacitor/*` v7 plugins:
- `@capacitor/app` — Background/foreground lifecycle, audio interruption pausing, Android hardware back button handling
- `@capacitor/status-bar` — Warm cream (`#FAF6EF`) status bar with dark icons
- `@capacitor/splash-screen` — Smooth launch screen matching Colorlune's `#FAF6EF` background
- `@capacitor/preferences` — Native persistent mirror (`NSUserDefaults` / `SharedPreferences`) protecting coloring progress from WebView storage eviction
- `@capacitor/haptics` — Native iOS Taptic Engine & Android Vibrator haptics mapped to Colorlune's Off / Gentle / Medium / Strong settings
- `@capacitor/local-notifications` — Native daily coloring reminder scheduling & cancellation
- `@capacitor/share` & `@capacitor/filesystem` — Native finished artwork PNG saving (`Documents/Colorlune/`) and native iOS/Android Share Sheet sharing

---

## 2. Build & Sync Commands
```bash
npm run build
npx cap sync
npx cap open ios      # Requires macOS + Xcode + CocoaPods
npx cap open android  # Requires Android Studio + Android SDK
```

---

## 3. Native Configuration & Credentials Still Required Before Store Submission

### A. Signing & Store Metadata
1. **iOS (Xcode on macOS)**:
   - Open `ios/App/App.xcworkspace` (run `pod install` inside `ios/App/` first).
   - Set your Apple Developer Team, Signing Certificate, and Provisioning Profile for bundle ID `com.colorlune.app`.
   - Generate and assign full iOS AppIcon (1024×1024) and LaunchScreen artwork assets using `public/pwa-512x512.png` / a 1024×1024 export.
2. **Android (Android Studio)**:
   - Open `android/`.
   - Create/configure a release keystore (`signingConfigs.release`) in `android/app/build.gradle` (never commit keystore secrets).
   - Generate adaptive launcher icons (`ic_launcher`, `ic_launcher_foreground`, `ic_stat_colorlune` monochrome notification icon) and branded splash drawable.

### B. Apple StoreKit 2 & Google Play Billing (Colorlune Plus)
- **Subscription Product IDs**:
  - `com.colorlune.plus.monthly` ($4.99 USD target)
  - `com.colorlune.plus.yearly` ($24.99 USD target)
- **iOS**: Enable the **In-App Purchase** capability in Xcode, create subscriptions in App Store Connect, and implement the StoreKit 2 methods in `ios/App/App/Plugins/ColorluneBillingPlugin.swift` (and register the plugin in your `CAPBridgeViewController`). Test using a `ColorlunePlus.storekit` file in Xcode and Sandbox Apple IDs on a physical iPhone/iPad.
- **Android**: Add `com.android.billingclient:billing-ktx:7.1.1` to `android/app/build.gradle`, configure base plans in Google Play Console, and implement `android/app/src/main/java/com/colorlune/app/plugins/ColorluneBillingPlugin.kt` (registered in `MainActivity`). Test with Play Console License Testing on a physical Android device.

> **Note for Git clones**: `dist/`, `ios/App/App/public/`, and `android/app/src/main/assets/public/` are gitignored generated build outputs. After cloning from GitHub, run `npm install && npm run build && npx cap sync` before opening Xcode or Android Studio.

---

## 4. Physical Device Verification Checklist
- [ ] Cold launch on notched iPhone (Dynamic Island / Home Indicator) and Android edge-to-edge phone — verify safe-area spacing, StatusBar icons, and SplashScreen fade.
- [ ] Enable Airplane Mode after initial launch — verify offline startup, all 4 modes starter artworks, Cozy Village, downloaded packs, and offline ambient audio.
- [ ] Trigger phone call / switch apps during ambient audio playback — verify audio pauses cleanly on interruption and resumes smoothly.
- [ ] Test Android hardware back button across modals, Coloring Studio, Celebration screen, My World diorama, tabs, and root screen minimize.
- [ ] Test native haptics (Off / Gentle / Medium / Strong), Daily Reminder local notification delivery, native PNG image save, and native Share Sheet.
- [ ] Test real sandbox subscription purchase, purchase restoration, and subscription management redirect on both iOS and Android devices.
- [ ] (When AdMob is enabled) Verify GDPR/UMP consent form, iOS ATT prompt, rewarded hint ad completion, and interstitial cooldown/first-session exclusion rules.
