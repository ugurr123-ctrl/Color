import assert from 'assert';
import fs from 'fs';
import path from 'path';
import {
  isNativeBillingAvailable,
  purchaseColorlunePlus,
  restoreColorlunePlusPurchases,
} from '../src/monetization/nativeBillingBridge';
import { getNativeIntegrationReadiness } from '../src/native/nativeMonetizationContracts';

async function main() {
  const root = process.cwd();

  console.log('1) Verifying capacitor.config.json...');
  const capConfig = JSON.parse(fs.readFileSync(path.join(root, 'capacitor.config.json'), 'utf-8')) as {
    appId: string;
    appName: string;
    webDir: string;
    backgroundColor: string;
    plugins: {
      SplashScreen?: { backgroundColor?: string };
      StatusBar?: { backgroundColor?: string; style?: string };
    };
  };
  assert.strictEqual(capConfig.appId, 'com.colorlune.app');
  assert.strictEqual(capConfig.appName, 'Colorlune');
  assert.strictEqual(capConfig.webDir, 'dist');
  assert.strictEqual(capConfig.backgroundColor, '#FAF6EF');
  assert.strictEqual(capConfig.plugins.SplashScreen?.backgroundColor, '#FAF6EF');
  assert.strictEqual(capConfig.plugins.StatusBar?.backgroundColor, '#FAF6EF');
  console.log('   PASS: capacitor.config.json verified (Colorlune / com.colorlune.app).');

  console.log('2) Verifying generated native iOS & Android projects and offline assets...');
  assert(fs.existsSync(path.join(root, 'ios/App/App.xcodeproj/project.pbxproj')), 'iOS Xcode project must exist');
  assert(fs.existsSync(path.join(root, 'public/world-packs/cozy-village/cv-cottage.json')), 'Offline starter world assets must exist in public/');
  if (fs.existsSync(path.join(root, 'ios/App/App/public'))) {
    assert(fs.existsSync(path.join(root, 'ios/App/App/public/index.html')), 'iOS synced web index.html must exist');
    assert(fs.existsSync(path.join(root, 'ios/App/App/public/world-packs/cozy-village/cv-cottage.json')), 'iOS offline assets must be synced');
  }
  assert(fs.existsSync(path.join(root, 'ios/App/App/Plugins/ColorluneBillingPlugin.swift')), 'iOS StoreKit 2 plugin interface must exist');
  assert(!fs.existsSync(path.join(root, 'ios/App/App/Plugins/ColorluneAdMobPlugin.swift')), 'iOS AdMob plugin should be removed');

  const infoPlist = fs.readFileSync(path.join(root, 'ios/App/App/Info.plist'), 'utf-8');
  assert(infoPlist.includes('NSPhotoLibraryAddUsageDescription'), 'iOS Info.plist must include photo save usage description');
  assert(!infoPlist.includes('NSUserTrackingUsageDescription'), 'iOS Info.plist must not declare unused ATT tracking prompt');
  assert(infoPlist.includes('UIStatusBarStyleDarkContent'), 'iOS Info.plist must set dark status bar content');

  assert(fs.existsSync(path.join(root, 'android/app/build.gradle')), 'Android app build.gradle must exist');
  if (fs.existsSync(path.join(root, 'android/app/src/main/assets/public'))) {
    assert(fs.existsSync(path.join(root, 'android/app/src/main/assets/public/index.html')), 'Android synced web index.html must exist');
    assert(fs.existsSync(path.join(root, 'android/app/src/main/assets/public/world-packs/cozy-village/cv-cottage.json')), 'Android offline assets must be synced');
  }
  assert(fs.existsSync(path.join(root, 'android/app/src/main/java/com/colorlune/app/plugins/ColorluneBillingPlugin.kt')), 'Android Play Billing plugin interface must exist');
  assert(!fs.existsSync(path.join(root, 'android/app/src/main/java/com/colorlune/app/plugins/ColorluneAdMobPlugin.kt')), 'Android AdMob plugin should be removed');

  const manifestXml = fs.readFileSync(path.join(root, 'android/app/src/main/AndroidManifest.xml'), 'utf-8');
  assert(manifestXml.includes('android.permission.POST_NOTIFICATIONS'), 'AndroidManifest must declare POST_NOTIFICATIONS');
  assert(manifestXml.includes('android.permission.VIBRATE'), 'AndroidManifest must declare VIBRATE');
  assert(manifestXml.includes('FileProvider'), 'AndroidManifest must configure FileProvider for native share');

  const buildGradle = fs.readFileSync(path.join(root, 'android/app/build.gradle'), 'utf-8');
  assert(buildGradle.includes('applicationId "com.colorlune.app"'), 'Android applicationId must be com.colorlune.app');
  console.log('   PASS: Native iOS & Android projects, permissions, plugins, and offline assets verified.');

  console.log('3) Verifying honest no-simulation behavior for Billing bridge outside native SDK...');
  assert.strictEqual(isNativeBillingAvailable(), false);

  const purchaseRes = await purchaseColorlunePlus('com.colorlune.plus.monthly');
  assert.strictEqual(purchaseRes.status, 'unavailable');
  assert.strictEqual(purchaseRes.reason, 'pending_native_integration');
  assert.strictEqual(purchaseRes.entitlement, undefined);

  const restoreRes = await restoreColorlunePlusPurchases();
  assert.strictEqual(restoreRes.status, 'unavailable');
  assert.strictEqual(restoreRes.reason, 'pending_native_integration');

  const readiness = getNativeIntegrationReadiness();
  assert.strictEqual(readiness.monetizationBridges.storeKitOrPlayBillingRegistered, false);
  console.log('   PASS: No purchases or entitlements are ever simulated.');

  console.log('\nALL CAPACITOR NATIVE PREPARATION CHECKS PASSED!');
}

main().catch((err) => {
  console.error('VERIFICATION FAILED:', err);
  process.exit(1);
});
