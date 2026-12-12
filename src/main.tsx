import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { initializeNativeShell } from './native/capacitorRuntime';
import { hydrateStorageFromNativePreferences } from './native/nativeStorage';

async function bootstrapColorlune() {
  // On Capacitor iOS/Android, restore critical progress from native Preferences
  // if WKWebView/WebView ever purged localStorage before mounting React.
  try {
    await hydrateStorageFromNativePreferences();
  } catch {
    // Non-fatal; continue launching cleanly
  }

  createRoot(document.getElementById('root')!).render(<App />);

  // Style native StatusBar and fade out SplashScreen cleanly once React paints
  requestAnimationFrame(() => {
    void initializeNativeShell();
  });
}

void bootstrapColorlune();
