import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { isCapacitorPluginAvailable, isNativeApp } from './capacitorRuntime';

function sanitizeFilename(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]+/g, '-').replace(/^-+|-+$/g, '') || 'colorlune-artwork';
}

async function blobToBase64(blob: Blob): Promise<string> {
  return await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Failed to encode image'));
    reader.readAsDataURL(blob);
  });
}

/**
 * Saves an exported media Blob (PNG, MP4, WebM) natively to the device's Documents/Colorlune folder
 * via @capacitor/filesystem when running inside Capacitor iOS/Android.
 */
export async function saveMediaFileNative(
  blob: Blob,
  filename: string,
  extension: string
): Promise<{ handled: boolean; ok: boolean; uri?: string }> {
  if (!isNativeApp() || !isCapacitorPluginAvailable('Filesystem')) {
    return { handled: false, ok: false };
  }

  try {
    const safeName = sanitizeFilename(filename);
    const cleanExt = extension.replace(/^\.+/, '').toLowerCase() || 'bin';
    const base64Data = await blobToBase64(blob);
    const result = await Filesystem.writeFile({
      path: `Colorlune/${safeName}.${cleanExt}`,
      data: base64Data,
      directory: Directory.Documents,
      recursive: true,
    });
    return { handled: true, ok: true, uri: result.uri };
  } catch {
    return { handled: true, ok: false };
  }
}

/**
 * Saves a finished artwork PNG natively to the device's Documents/Colorlune folder
 * via @capacitor/filesystem when running inside Capacitor iOS/Android.
 */
export async function saveArtworkPngNative(
  blob: Blob,
  filename: string
): Promise<{ handled: boolean; ok: boolean; uri?: string }> {
  return saveMediaFileNative(blob, filename, 'png');
}

/**
 * Shares a finished artwork PNG natively via iOS Share Sheet / Android Share Intent
 * by writing the image to Directory.Cache and attaching the native file URI to @capacitor/share.
 */
export async function shareArtworkPngNative(
  blob: Blob | null,
  filename: string,
  title: string,
  text: string
): Promise<{ handled: boolean; outcome: 'shared' | 'cancelled' | 'error' }> {
  if (!isNativeApp() || !isCapacitorPluginAvailable('Share')) {
    return { handled: false, outcome: 'error' };
  }

  try {
    let fileUri: string | undefined;
    if (blob && isCapacitorPluginAvailable('Filesystem')) {
      const safeName = sanitizeFilename(filename);
      const base64Data = await blobToBase64(blob);
      const written = await Filesystem.writeFile({
        path: `share/${safeName}-${Date.now()}.png`,
        data: base64Data,
        directory: Directory.Cache,
        recursive: true,
      });
      fileUri = written.uri;
    }

    await Share.share({
      title,
      text,
      files: fileUri ? [fileUri] : undefined,
      dialogTitle: title,
    });
    return { handled: true, outcome: 'shared' };
  } catch (err) {
    const msg = err instanceof Error ? err.message.toLowerCase() : '';
    if (msg.includes('cancel')) {
      return { handled: true, outcome: 'cancelled' };
    }
    return { handled: true, outcome: 'error' };
  }
}

/**
 * Resolves a bundled offline asset URL cleanly across Web PWA, Capacitor iOS (`capacitor://localhost`),
 * and Capacitor Android (`https://localhost`) without ever hardcoding web origins.
 */
export function resolveOfflineAssetUrl(assetPath: string): string {
  if (!assetPath) return assetPath;
  if (/^(https?:|capacitor:|blob:|data:)/i.test(assetPath)) {
    return assetPath;
  }
  return assetPath.startsWith('/') ? assetPath : `/${assetPath}`;
}
