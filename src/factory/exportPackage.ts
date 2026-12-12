import { DecodedPixelArtwork, PixelArtworkJson, SvgCanvasTemplate } from '../types';
import { buildPixelArtworkSvg } from './pixelPipeline';
import { CustomArtworkPackage } from './types';
import { buildStandaloneNumberedSvg } from './vectorPipeline';

function triggerBrowserDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function slugifyFilename(name: string): string {
  const clean = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return clean || 'colorlune-artwork';
}

/**
 * Exports a complete Colorlune-compatible JSON artwork package (containing
 * metadata + either SvgCanvasTemplate or PixelArtworkJson).
 */
export function downloadArtworkPackageJson(pkg: CustomArtworkPackage): void {
  const jsonText = JSON.stringify(pkg, null, 2);
  const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
  triggerBrowserDownload(blob, `${slugifyFilename(pkg.artwork.customTitle)}.colorlune.json`);
}

/**
 * Exports a standalone PixelArtworkJson file directly compatible with src/data/pixelArtworks/*.json.
 */
export function downloadRawPixelJson(pixelJson: PixelArtworkJson, title: string): void {
  const blob = new Blob([JSON.stringify(pixelJson, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  triggerBrowserDownload(blob, `${slugifyFilename(title)}_${pixelJson.size}.json`);
}

/**
 * Exports a standalone numbered or colored SVG file for a Vector paint-by-number artwork.
 */
export function downloadVectorSvg(
  template: SvgCanvasTemplate,
  title: string,
  coloredPreview: boolean
): void {
  const svgString = buildStandaloneNumberedSvg(template, coloredPreview);
  const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
  const suffix = coloredPreview ? 'colored' : 'numbered-outlines';
  triggerBrowserDownload(blob, `${slugifyFilename(title)}_${suffix}.svg`);
}

/**
 * Exports a standalone SVG file for a Pixel Color artwork.
 */
export function downloadPixelSvg(
  decoded: DecodedPixelArtwork,
  title: string,
  mode: 'colored' | 'numbered'
): void {
  const svgString = buildPixelArtworkSvg(decoded, mode);
  const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
  triggerBrowserDownload(blob, `${slugifyFilename(title)}_pixel_${mode}.svg`);
}
