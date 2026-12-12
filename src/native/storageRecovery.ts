function getSnapshotTime(raw: string | null): number | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    const progress = parsed?.progressByArtwork;
    if (!progress || typeof progress !== 'object' || Array.isArray(progress)) return null;
    return Number.isFinite(parsed.updatedAt) ? parsed.updatedAt : 0;
  } catch {
    return null;
  }
}

/** A corrupted WebView snapshot must never replace a usable native backup. */
export function chooseProgressSnapshot(
  web: string | null,
  native: string | null
): 'web' | 'native' | 'neither' {
  const webTime = getSnapshotTime(web);
  const nativeTime = getSnapshotTime(native);
  if (nativeTime !== null && (webTime === null || nativeTime > webTime)) return 'native';
  return webTime !== null ? 'web' : 'neither';
}
