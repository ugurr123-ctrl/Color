import { SVG_TEMPLATES } from '../data/svgTemplates';
import { saveMediaFileNative } from '../native/nativeMediaActions';
import { Artwork, LivingOverlayLayer, SvgCanvasTemplate } from '../types';
import { ensureArtArtworkLoaded, isLazySvgArtwork } from './artPackageLoader';

export interface VideoExportCapability {
  supported: boolean;
  mimeType: string | null;
  extension: 'mp4' | 'webm' | null;
  formatLabel: 'MP4' | 'WebM' | null;
}

/**
 * Honestly inspects real browser MediaRecorder + captureStream capabilities.
 * Returns MP4 ONLY when the browser natively supports an MP4 container codec;
 * returns WebM when only WebM is supported; returns supported=false otherwise.
 */
export function getLivingVideoExportCapability(): VideoExportCapability {
  if (
    typeof window === 'undefined' ||
    typeof document === 'undefined' ||
    typeof MediaRecorder === 'undefined'
  ) {
    return { supported: false, mimeType: null, extension: null, formatLabel: null };
  }

  const probeCanvas = document.createElement('canvas');
  if (typeof probeCanvas.captureStream !== 'function') {
    return { supported: false, mimeType: null, extension: null, formatLabel: null };
  }

  const mp4Candidates = [
    'video/mp4;codecs=avc1.42E01E',
    'video/mp4;codecs=avc1',
    'video/mp4',
  ];
  for (const mime of mp4Candidates) {
    if (MediaRecorder.isTypeSupported(mime)) {
      return { supported: true, mimeType: mime, extension: 'mp4', formatLabel: 'MP4' };
    }
  }

  const webmCandidates = [
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm',
  ];
  for (const mime of webmCandidates) {
    if (MediaRecorder.isTypeSupported(mime)) {
      return { supported: true, mimeType: mime, extension: 'webm', formatLabel: 'WebM' };
    }
  }

  return { supported: false, mimeType: null, extension: null, formatLabel: null };
}

function seeded(seed: number): number {
  const x = Math.sin(seed * 9301 + 49297) * 233280;
  return x - Math.floor(x);
}

function renderBaseArtworkToCanvas(
  template: SvgCanvasTemplate,
  filled: Record<string, string>,
  w: number,
  h: number
): HTMLCanvasElement {
  const off = document.createElement('canvas');
  off.width = w;
  off.height = h;
  const ctx = off.getContext('2d');
  if (!ctx) return off;

  ctx.fillStyle = template.backgroundFill || '#FAF6EF';
  ctx.fillRect(0, 0, w, h);

  const sx = w / 400;
  const sy = h / 480;
  ctx.save();
  ctx.scale(sx, sy);

  const hexByNum = new Map(template.palette.map((p) => [p.number, p.hex]));
  for (const reg of template.regions) {
    const p2d = new Path2D(reg.path);
    const fill = filled[reg.id] ?? hexByNum.get(reg.colorNumber) ?? '#FFFDF9';
    ctx.fillStyle = fill;
    ctx.fill(p2d, 'evenodd');
    ctx.strokeStyle = fill;
    ctx.lineWidth = 0.5;
    ctx.lineJoin = 'round';
    ctx.stroke(p2d);
  }
  ctx.restore();
  return off;
}

function drawLivingLayersAtTime(
  ctx: CanvasRenderingContext2D,
  layers: LivingOverlayLayer[],
  tSec: number,
  sx: number,
  sy: number
): void {
  ctx.save();
  ctx.scale(sx, sy);

  for (const layer of layers) {
    switch (layer.type) {
      case 'rain': {
        const { x, y, width, height } = layer.bounds;
        const density = layer.density ?? 18;
        const slant = layer.slant ?? 6;
        ctx.save();
        ctx.beginPath();
        ctx.rect(x, y, width, height);
        ctx.clip();
        ctx.strokeStyle = layer.color ?? '#D5E7F7';
        ctx.lineCap = 'round';
        for (let i = 0; i < density; i++) {
          const rx = x + seeded(i * 13 + 1) * (width + 20);
          const dur = 1.1 + seeded(i * 17 + 7) * 0.5;
          const phase = (tSec / dur + seeded(i * 31 + 3)) % 1;
          const ry = y - 16 + phase * (height + 24);
          const len = 10 + seeded(i * 23 + 2) * 9;
          ctx.globalAlpha = Math.sin(phase * Math.PI) * 0.72;
          ctx.lineWidth = i % 3 === 0 ? 1.5 : 1.05;
          ctx.beginPath();
          ctx.moveTo(rx - phase * 18, ry);
          ctx.lineTo(rx - phase * 18 - slant, ry + len);
          ctx.stroke();
        }
        ctx.restore();
        break;
      }

      case 'snow': {
        const { x, y, width, height } = layer.bounds;
        const density = layer.density ?? 22;
        ctx.save();
        ctx.beginPath();
        ctx.rect(x, y, width, height);
        ctx.clip();
        ctx.fillStyle = layer.color ?? '#FFFDF9';
        for (let i = 0; i < density; i++) {
          const sx0 = x + seeded(i * 11 + 4) * width;
          const dur = 4.2 + seeded(i * 37 + 1) * 2.8;
          const phase = (tSec / dur + seeded(i * 41 + 6)) % 1;
          const px = sx0 + Math.sin(phase * Math.PI * 2 + i) * 11;
          const py = y - 10 + phase * (height + 16);
          const r = 1.6 + seeded(i * 17 + 9) * 2.1;
          ctx.globalAlpha = Math.sin(phase * Math.PI) * 0.88;
          ctx.beginPath();
          ctx.arc(px, py, r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
        break;
      }

      case 'fireflies': {
        const { x, y, width, height } = layer.bounds;
        const count = layer.count ?? 14;
        const color = layer.color ?? '#FFE885';
        for (let i = 0; i < count; i++) {
          const bx = x + seeded(i * 19 + 3) * width;
          const by = y + seeded(i * 29 + 7) * height;
          const px = bx + Math.sin(tSec * 1.1 + i * 1.7) * 14;
          const py = by + Math.cos(tSec * 0.9 + i * 2.3) * 12;
          const pulse = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(tSec * 2.2 + i * 1.4));
          const grad = ctx.createRadialGradient(px, py, 0.5, px, py, 9);
          grad.addColorStop(0, '#FFFFFF');
          grad.addColorStop(0.35, color);
          grad.addColorStop(1, 'rgba(255,232,133,0)');
          ctx.globalAlpha = pulse;
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(px, py, 9, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
        break;
      }

      case 'window-glow': {
        for (let i = 0; i < layer.items.length; i++) {
          const item = layer.items[i];
          const pulse = 0.78 + 0.22 * Math.sin(tSec * 2.1 + (item.delay ?? i * 0.6));
          const maxR = Math.max(item.rx, item.ry);
          const grad = ctx.createRadialGradient(item.x, item.y, 1, item.x, item.y, maxR);
          grad.addColorStop(0, item.color ?? '#FFD884');
          grad.addColorStop(1, 'rgba(255,216,132,0)');
          ctx.save();
          ctx.globalAlpha = (item.opacity ?? 0.36) * pulse;
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.ellipse(item.x, item.y, item.rx, item.ry, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        break;
      }

      case 'coffee-steam': {
        for (let i = 0; i < layer.items.length; i++) {
          const item = layer.items[i];
          const sc = item.scale ?? 1;
          ctx.strokeStyle = item.color ?? '#FFFDF9';
          ctx.lineCap = 'round';
          for (let w = 0; w < 3; w++) {
            const phase = ((tSec + w * 1.1) % 3.2) / 3.2;
            const ox = item.x + (w - 1) * 5 * sc + Math.sin(phase * Math.PI * 2 + w) * 4 * sc;
            const oy = item.y - phase * 28 * sc;
            ctx.globalAlpha = Math.sin(phase * Math.PI) * 0.56;
            ctx.lineWidth = 2.1 * sc;
            ctx.beginPath();
            ctx.moveTo(ox, oy + 10 * sc);
            ctx.quadraticCurveTo(ox - 5 * sc, oy, ox + 3 * sc, oy - 12 * sc);
            ctx.stroke();
          }
        }
        ctx.globalAlpha = 1;
        break;
      }

      case 'fireplace': {
        const cx = layer.x + layer.width / 2;
        const bottomY = layer.y + layer.height;
        const w = layer.width;
        const h = layer.height;
        const flicker = 0.92 + 0.12 * Math.sin(tSec * 6.5);
        const sway = Math.sin(tSec * 4.2) * 3;
        const grad = ctx.createRadialGradient(
          cx,
          bottomY - h * 0.35,
          4,
          cx,
          bottomY - h * 0.35,
          layer.glowRadius ?? w
        );
        grad.addColorStop(0, 'rgba(255,228,158,0.42)');
        grad.addColorStop(1, 'rgba(244,154,94,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(cx, bottomY - h * 0.35, layer.glowRadius ?? w, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#EB7B4C';
        ctx.beginPath();
        ctx.moveTo(cx - w * 0.32, bottomY);
        ctx.quadraticCurveTo(cx - w * 0.36, bottomY - h * 0.55 * flicker, cx + sway, bottomY - h * 0.92 * flicker);
        ctx.quadraticCurveTo(cx + w * 0.36, bottomY - h * 0.55 * flicker, cx + w * 0.32, bottomY);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#F9D272';
        ctx.beginPath();
        ctx.moveTo(cx - w * 0.18, bottomY);
        ctx.quadraticCurveTo(cx - w * 0.2, bottomY - h * 0.42 * flicker, cx - sway * 0.6, bottomY - h * 0.66 * flicker);
        ctx.quadraticCurveTo(cx + w * 0.2, bottomY - h * 0.42 * flicker, cx + w * 0.18, bottomY);
        ctx.closePath();
        ctx.fill();
        break;
      }

      case 'candles': {
        for (let i = 0; i < layer.items.length; i++) {
          const c = layer.items[i];
          const sc = c.scale ?? 1;
          const flick = 0.92 + 0.12 * Math.sin(tSec * 5.8 + i * 1.4);
          const grad = ctx.createRadialGradient(c.x, c.y - 4 * sc, 1, c.x, c.y - 4 * sc, c.glowRadius ?? 26);
          grad.addColorStop(0, 'rgba(255,246,214,0.55)');
          grad.addColorStop(1, 'rgba(248,185,85,0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(c.x, c.y - 4 * sc, c.glowRadius ?? 26, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = c.color ?? '#F8B955';
          ctx.beginPath();
          ctx.ellipse(c.x, c.y - 3 * sc, 4.2 * sc, 8.2 * sc * flick, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      }

      case 'petals':
      case 'leaves': {
        const { x, y, width, height } = layer.bounds;
        const count = layer.count ?? 10;
        const colors = layer.colors ?? ['#FFBBD2', '#FFD6E5'];
        for (let i = 0; i < count; i++) {
          const dur = 5.6 + seeded(i * 19 + 4) * 2.8;
          const phase = (tSec / dur + seeded(i * 29 + 1)) % 1;
          const px = x + seeded(i * 17 + 2) * width + Math.sin(phase * Math.PI * 2 + i) * 24;
          const py = y + phase * height;
          ctx.save();
          ctx.translate(px, py);
          ctx.rotate(phase * 4.5 + i);
          ctx.globalAlpha = Math.sin(phase * Math.PI) * 0.9;
          ctx.fillStyle = colors[i % colors.length];
          ctx.beginPath();
          ctx.ellipse(0, 0, layer.type === 'petals' ? 4.5 : 6.2, layer.type === 'petals' ? 2.5 : 3.2, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        ctx.globalAlpha = 1;
        break;
      }

      case 'water-flow': {
        const { x, y, width, height } = layer.bounds;
        const density = layer.density ?? 10;
        ctx.save();
        ctx.beginPath();
        ctx.rect(x, y, width, height);
        ctx.clip();
        ctx.strokeStyle = layer.foamColor ?? '#FFFFFF';
        ctx.lineCap = 'round';
        for (let i = 0; i < density; i++) {
          const phase = (tSec * 0.7 + seeded(i * 23 + 3)) % 1;
          ctx.globalAlpha = Math.sin(phase * Math.PI) * 0.52;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          if (layer.direction === 'vertical') {
            const px = x + seeded(i * 13 + 7) * width;
            const py = y + phase * height;
            ctx.moveTo(px, py);
            ctx.lineTo(px, py + 24);
          } else {
            const px = x + phase * width;
            const py = y + seeded(i * 13 + 7) * height;
            ctx.moveTo(px, py);
            ctx.lineTo(px + 28, py);
          }
          ctx.stroke();
        }
        ctx.restore();
        break;
      }

      case 'ocean-waves': {
        const { x, y, width, height } = layer.bounds;
        const rows = layer.rows ?? 4;
        ctx.save();
        ctx.beginPath();
        ctx.rect(x, y, width, height);
        ctx.clip();
        ctx.strokeStyle = layer.foamColor ?? '#FFFDF6';
        ctx.lineCap = 'round';
        for (let r = 0; r < rows; r++) {
          const ry = y + (height / (rows + 1)) * (r + 1);
          const shift = Math.sin(tSec * 1.4 + r * 1.3) * 18;
          ctx.globalAlpha = 0.42;
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(x - 20 + shift, ry);
          ctx.quadraticCurveTo(x + width * 0.35 + shift, ry - 6, x + width * 0.7 + shift, ry);
          ctx.quadraticCurveTo(x + width * 0.9 + shift, ry + 5, x + width + 20 + shift, ry);
          ctx.stroke();
        }
        ctx.restore();
        break;
      }

      case 'aurora': {
        const { x, y, width, height } = layer.bounds;
        const colors = layer.colors ?? ['#5EF2B8', '#4AC8E8', '#A57CF6'];
        ctx.save();
        ctx.beginPath();
        ctx.rect(x, y, width, height);
        ctx.clip();
        for (let i = 0; i < 3; i++) {
          const waveX = Math.sin(tSec * 0.9 + i * 2) * 20;
          const grad = ctx.createLinearGradient(x, y + height, x, y);
          grad.addColorStop(0, 'rgba(94,242,184,0)');
          grad.addColorStop(0.5, colors[i % colors.length]);
          grad.addColorStop(1, 'rgba(165,124,246,0)');
          ctx.globalAlpha = (layer.opacity ?? 0.42) * (0.7 + 0.3 * Math.sin(tSec * 1.2 + i));
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.moveTo(x + width * (0.08 + i * 0.26) + waveX, y + height);
          ctx.quadraticCurveTo(
            x + width * (0.2 + i * 0.26) - waveX,
            y + height * 0.45,
            x + width * (0.26 + i * 0.26) + waveX,
            y
          );
          ctx.lineTo(x + width * (0.38 + i * 0.26) + waveX, y);
          ctx.quadraticCurveTo(
            x + width * (0.32 + i * 0.26) - waveX,
            y + height * 0.45,
            x + width * (0.22 + i * 0.26) + waveX,
            y + height
          );
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
        break;
      }

      case 'chimney-smoke': {
        for (let i = 0; i < layer.items.length; i++) {
          const item = layer.items[i];
          const sc = item.scale ?? 1;
          ctx.fillStyle = item.color ?? '#E8EFF8';
          for (let p = 0; p < 3; p++) {
            const phase = ((tSec + p * 1.4 + (item.delay ?? 0)) % 4.2) / 4.2;
            const px = item.x + phase * (item.driftX ?? 20);
            const py = item.y - phase * 62 * sc;
            ctx.globalAlpha = Math.sin(phase * Math.PI) * 0.46;
            ctx.beginPath();
            ctx.arc(px, py, (5 + phase * 11) * sc, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.globalAlpha = 1;
        break;
      }

      default:
        break;
    }
  }
  ctx.restore();
}

export interface ExportLivingVideoResult {
  ok: boolean;
  formatLabel?: 'MP4' | 'WebM';
  reason?: 'unsupported' | 'missing-template' | 'recording-failed';
}

/**
 * Records a real 4.5-second 30fps animated video loop of the completed Living Art scene
 * using native browser Canvas captureStream + MediaRecorder.
 */
export async function exportLivingArtworkVideo(
  artwork: Artwork,
  filled: Record<string, string>,
  filename: string
): Promise<ExportLivingVideoResult> {
  const cap = getLivingVideoExportCapability();
  if (!cap.supported || !cap.mimeType || !cap.extension || !cap.formatLabel) {
    return { ok: false, reason: 'unsupported' };
  }

  if (isLazySvgArtwork(artwork) && !SVG_TEMPLATES[artwork.templateId]) {
    await ensureArtArtworkLoaded(artwork);
  }
  const template = SVG_TEMPLATES[artwork.templateId];
  if (!template) {
    return { ok: false, reason: 'missing-template' };
  }

  const W = 720;
  const H = 864;
  const baseCanvas = renderBaseArtworkToCanvas(template, filled, W, H);
  const recordCanvas = document.createElement('canvas');
  recordCanvas.width = W;
  recordCanvas.height = H;
  const ctx = recordCanvas.getContext('2d');
  if (!ctx) return { ok: false, reason: 'recording-failed' };

  const layers = template.livingAnimations?.layers ?? [];
  const durationMs = 4500;
  const sx = W / 400;
  const sy = H / 480;

  try {
    const stream = recordCanvas.captureStream(30);
    const chunks: BlobPart[] = [];
    const recorder = new MediaRecorder(stream, {
      mimeType: cap.mimeType,
      videoBitsPerSecond: 3_200_000,
    });

    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) chunks.push(ev.data);
    };

    const donePromise = new Promise<Blob | null>((resolve) => {
      recorder.onstop = () => {
        resolve(chunks.length > 0 ? new Blob(chunks, { type: cap.mimeType! }) : null);
      };
      recorder.onerror = () => resolve(null);
    });

    recorder.start(200);
    const startTs = performance.now();

    await new Promise<void>((resolve) => {
      const tick = (now: number) => {
        const elapsed = now - startTs;
        ctx.drawImage(baseCanvas, 0, 0);
        drawLivingLayersAtTime(ctx, layers, elapsed / 1000, sx, sy);
        if (elapsed < durationMs) {
          requestAnimationFrame(tick);
        } else {
          resolve();
        }
      };
      requestAnimationFrame(tick);
    });

    recorder.stop();
    stream.getTracks().forEach((tr) => tr.stop());
    const blob = await donePromise;
    if (!blob || blob.size === 0) {
      return { ok: false, reason: 'recording-failed' };
    }

    const nativeSave = await saveMediaFileNative(blob, filename, cap.extension);
    if (nativeSave.handled) {
      return nativeSave.ok
        ? { ok: true, formatLabel: cap.formatLabel }
        : { ok: false, reason: 'recording-failed' };
    }

    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${filename}.${cap.extension}`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 2000);

    return { ok: true, formatLabel: cap.formatLabel };
  } catch {
    return { ok: false, reason: 'recording-failed' };
  }
}
