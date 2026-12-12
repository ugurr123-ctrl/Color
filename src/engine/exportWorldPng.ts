import { saveArtworkPngNative, shareArtworkPngNative } from '../native/nativeMediaActions';
import { WorldConfig, WorldTimeOfDay } from '../types';

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function paintFeatheredEllipse(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(rx, ry);
  const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.68, 'rgba(255,255,255,0.98)');
  grad.addColorStop(0.88, 'rgba(255,255,255,0.58)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, 1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * Composites the high-resolution painterly isometric diorama onto an HTML5 canvas
 * with the exact per-object unlocked color-restore masks, active Day/Night atmosphere,
 * and Colorlune gallery footer bar.
 */
export async function renderWorldPngBlob(
  world: WorldConfig,
  unlockedIds: Set<string>,
  hiddenIds: Set<string>,
  worldTitle: string,
  completionPercent: number,
  timeOfDay: WorldTimeOfDay = 'day'
): Promise<Blob | null> {
  if (!world.dioramaImage) return null;

  try {
    const img = await loadImage(world.dioramaImage);
    if (!img) return null;

    const artSize = 1200;
    const footerH = 88;
    const outW = artSize;
    const outH = artSize + footerH;

    const canvas = document.createElement('canvas');
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    const isNight = timeOfDay === 'night';

    // Sky backdrop
    ctx.fillStyle = isNight ? '#182340' : world.theme.skyTop;
    ctx.fillRect(0, 0, outW, artSize);

    const visibleUnlocked = world.objects.filter(
      (obj) => unlockedIds.has(obj.id) && !hiddenIds.has(obj.id)
    );
    const allRestored =
      world.objects.length > 0 && visibleUnlocked.length === world.objects.length;

    if (allRestored) {
      ctx.drawImage(img, 0, 0, artSize, artSize);
    } else {
      // 1. Dreamy desaturated storybook base for uncolored zones
      ctx.save();
      ctx.filter =
        world.theme.isNight || isNight
          ? 'grayscale(0.92) brightness(0.84) contrast(0.9)'
          : 'grayscale(0.92) sepia(0.18) brightness(1.06) contrast(0.84)';
      ctx.globalAlpha = world.theme.isNight || isNight ? 0.76 : 0.86;
      ctx.drawImage(img, 0, 0, artSize, artSize);
      ctx.restore();

      // 2. Masked vibrant color-restore layer for every completed object
      if (visibleUnlocked.length > 0) {
        const layerCanvas = document.createElement('canvas');
        layerCanvas.width = artSize;
        layerCanvas.height = artSize;
        const lctx = layerCanvas.getContext('2d');
        if (lctx) {
          const scale = artSize / 1000;
          for (const obj of visibleUnlocked) {
            paintFeatheredEllipse(
              lctx,
              obj.x * scale,
              obj.y * scale,
              obj.revealRadius.rx * scale,
              obj.revealRadius.ry * scale
            );
            if (obj.extraZones) {
              for (const zone of obj.extraZones) {
                paintFeatheredEllipse(
                  lctx,
                  zone.x * scale,
                  zone.y * scale,
                  zone.rx * scale,
                  zone.ry * scale
                );
              }
            }
          }
          lctx.globalCompositeOperation = 'source-in';
          lctx.drawImage(img, 0, 0, artSize, artSize);
          ctx.drawImage(layerCanvas, 0, 0);
        }
      }
    }

    // 3. Optional Night Mode atmospheric lighting + glowing windows/lanterns
    if (isNight) {
      ctx.save();
      ctx.globalCompositeOperation = 'multiply';
      const skyGrad = ctx.createLinearGradient(0, 0, 0, artSize);
      skyGrad.addColorStop(0, 'rgba(18, 28, 56, 0.62)');
      skyGrad.addColorStop(0.55, 'rgba(27, 40, 77, 0.44)');
      skyGrad.addColorStop(1, 'rgba(20, 30, 58, 0.52)');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, outW, artSize);
      ctx.restore();

      const scale = artSize / 1000;
      const lights = visibleUnlocked.flatMap((o) => o.nightLights ?? []);
      const effectiveLights = lights.length > 0 ? lights : allRestored ? world.nightLights ?? [] : [];
      for (const light of effectiveLights) {
        const gx = light.x * scale;
        const gy = light.y * scale;
        const gr = light.r * 1.45 * scale;
        const rad = ctx.createRadialGradient(gx, gy, 0, gx, gy, gr);
        rad.addColorStop(0, 'rgba(255, 247, 212, 0.88)');
        rad.addColorStop(0.45, 'rgba(255, 225, 132, 0.44)');
        rad.addColorStop(1, 'rgba(255, 206, 92, 0)');
        ctx.fillStyle = rad;
        ctx.beginPath();
        ctx.arc(gx, gy, gr, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Quiet Colorlune gallery footer strip
    ctx.fillStyle = '#FFFDF9';
    ctx.fillRect(0, artSize, outW, footerH);
    ctx.strokeStyle = '#EAE2D6';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, artSize);
    ctx.lineTo(outW, artSize);
    ctx.stroke();

    ctx.fillStyle = '#363B38';
    ctx.font = '700 30px Outfit, system-ui, sans-serif';
    ctx.fillText(`Colorlune · ${worldTitle}`, 44, artSize + 54);

    ctx.fillStyle = '#8C65B5';
    ctx.font = '700 28px Outfit, system-ui, sans-serif';
    const pctLabel = `${completionPercent}%`;
    const metrics = ctx.measureText(pctLabel);
    ctx.fillText(pctLabel, outW - 44 - metrics.width, artSize + 54);

    return await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((blob) => resolve(blob), 'image/png');
    });
  } catch {
    return null;
  }
}

export async function exportWorldAsPng(
  world: WorldConfig,
  unlockedIds: Set<string>,
  hiddenIds: Set<string>,
  worldTitle: string,
  completionPercent: number,
  filename: string,
  timeOfDay: WorldTimeOfDay = 'day'
): Promise<boolean> {
  const blob = await renderWorldPngBlob(
    world,
    unlockedIds,
    hiddenIds,
    worldTitle,
    completionPercent,
    timeOfDay
  );
  if (!blob) return false;

  const nativeSave = await saveArtworkPngNative(blob, filename);
  if (nativeSave.handled) {
    return nativeSave.ok;
  }

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${filename}.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  return true;
}

export async function shareWorldSnapshot(
  world: WorldConfig,
  unlockedIds: Set<string>,
  hiddenIds: Set<string>,
  worldTitle: string,
  completionPercent: number,
  customShareText?: string,
  timeOfDay: WorldTimeOfDay = 'day'
): Promise<'shared' | 'copied'> {
  const shareText = customShareText ?? `Colorlune — ${worldTitle} (${completionPercent}%)`;
  try {
    const blob = await renderWorldPngBlob(
      world,
      unlockedIds,
      hiddenIds,
      worldTitle,
      completionPercent,
      timeOfDay
    );

    const nativeShare = await shareArtworkPngNative(
      blob,
      `colorlune-world-${world.id}`,
      `Colorlune — ${worldTitle}`,
      shareText
    );
    if (nativeShare.handled) {
      return nativeShare.outcome === 'shared' ? 'shared' : 'copied';
    }

    if (blob && typeof navigator !== 'undefined' && navigator.share) {
      const file = new File([blob], `colorlune-world-${world.id}.png`, { type: 'image/png' });
      const nav = navigator as Navigator & {
        canShare?: (data: ShareData) => boolean;
      };
      if (nav.canShare && nav.canShare({ files: [file] })) {
        await navigator.share({
          title: `Colorlune — ${worldTitle}`,
          text: shareText,
          files: [file],
        });
        return 'shared';
      }
      await navigator.share({
        title: `Colorlune — ${worldTitle}`,
        text: shareText,
      });
      return 'shared';
    }
  } catch {
    // Fallback cleanly to clipboard copy
  }

  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      await navigator.clipboard.writeText(shareText);
    }
  } catch {
    // Ignore iframe clipboard restrictions
  }
  return 'copied';
}
