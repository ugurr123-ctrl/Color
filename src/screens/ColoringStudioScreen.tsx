import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Brush,
  Check,
  ChevronLeft,
  Cloud,
  Crown,
  Droplets,
  Hand,
  Headphones,
  Lightbulb,
  Maximize2,
  Paintbrush,
  Pause,
  Pencil,
  Play,
  RotateCcw,
  Settings,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
  Wand2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { HintStatusModal } from '../components/HintStatusModal';
import { LivingArtFullscreenModal } from '../components/LivingArtFullscreenModal';
import { RelaxationAudioPanel } from '../components/RelaxationAudioPanel';
import { PIXEL_TEMPLATES } from '../data/pixelTemplates';
import { SVG_TEMPLATES } from '../data/svgTemplates';
import {
  playCompletionChime,
  playPaintSound,
  triggerCompletionHaptic,
  triggerHapticPreview,
  triggerPaintHaptic,
} from '../engine/artAudioHaptics';
import { livingAmbientAudio } from '../engine/livingAmbientAudio';
import { countPaintedPixels, decodePixelMask } from '../engine/pixelBitset';
import { PixelColorCanvas, PixelColorCanvasHandle } from '../engine/PixelColorCanvas';
import {
  relaxationAudioEngine,
  RelaxationEngineSnapshot,
} from '../engine/relaxationAudioEngine';
import { SvgColorCanvas } from '../engine/SvgColorCanvas';
import { useCanvasViewport } from '../engine/useCanvasViewport';
import { useTranslation } from '../i18n/I18nContext';
import { SUPPORTED_LANGUAGES } from '../i18n/types';
import { COLORLUNE_PLUS_ENABLED, isArtisticTexturePremium } from '../monetization/subscriptionConfig';
import {
  AmbientSoundId,
  AnimationSpeed,
  ArtisticPaperTexture,
  ArtPaintStyle,
  Artwork,
  ArtworkProgress,
  ColoringHistoryStep,
  HapticStrength,
  LanguagePreference,
  PaletteColor,
  RelaxationAudioPreferences,
  StudioSettings,
} from '../types';

const ARTISTIC_PAPER_TEXTURES: {
  id: ArtisticPaperTexture;
  labelKey: string;
}[] = [
  { id: 'smooth', labelKey: 'plus.texture.smooth' },
  { id: 'cold-press', labelKey: 'plus.texture.coldPress' },
  { id: 'linen', labelKey: 'plus.texture.linen' },
  { id: 'velvet', labelKey: 'plus.texture.velvet' },
];

const ART_STYLES: {
  id: ArtPaintStyle;
  labelKey: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'watercolor', labelKey: 'studio.style.watercolor', icon: Droplets },
  { id: 'pastel', labelKey: 'studio.style.pastel', icon: Cloud },
  { id: 'pencil', labelKey: 'studio.style.pencil', icon: Pencil },
  { id: 'oil', labelKey: 'studio.style.oil', icon: Paintbrush },
];

interface SvgUndoSnapshot {
  filled: Record<string, string>;
  regionStyles: Record<string, ArtPaintStyle>;
  historySteps: ColoringHistoryStep[];
}

interface PixelUndoSnapshot {
  mask: Uint8Array;
  historySteps: ColoringHistoryStep[];
}

interface ColoringStudioScreenProps {
  artwork: Artwork;
  progress?: ArtworkProgress;
  hintsRemaining: number;
  wandsRemaining: number;
  isPremium?: boolean;
  artisticTexture?: ArtisticPaperTexture;
  onSetArtisticTexture?: (texture: ArtisticPaperTexture) => boolean;
  studioSettings: StudioSettings;
  relaxationAudio: RelaxationAudioPreferences;
  onUpdateStudioSettings: (patch: Partial<StudioSettings>) => void;
  onUpdateRelaxationAudio: (patch: Partial<RelaxationAudioPreferences>) => void;
  onToggleRelaxationSound: (soundId: AmbientSoundId) => {
    action: 'added' | 'removed' | 'limit-reached';
    activeSounds: AmbientSoundId[];
  };
  onSetRelaxationSoundVolume: (soundId: AmbientSoundId, volume: number) => void;
  onUpdateResumeState: (
    artworkId: string,
    patch: {
      lastSelectedColor?: number;
      lastArtStyle?: ArtPaintStyle;
      lastArtPaletteKey?: string;
    }
  ) => void;
  onUpdateFill: (
    artworkId: string,
    nextFilled: Record<string, string>,
    options?: {
      consumeHint?: boolean;
      consumeWand?: boolean;
      regionStyles?: Record<string, ArtPaintStyle>;
      historyStep?: ColoringHistoryStep;
      replaceHistory?: ColoringHistoryStep[];
      lastSelectedColor?: number;
      lastArtStyle?: ArtPaintStyle;
      lastArtPaletteKey?: string;
    }
  ) => { justCompleted: boolean; unlockedWorldItem: boolean };
  onUpdatePixelProgress: (
    artworkId: string,
    nextMask: Uint8Array,
    options?: {
      consumeHint?: boolean;
      consumeWand?: boolean;
      historyStep?: ColoringHistoryStep;
      replaceHistory?: ColoringHistoryStep[];
      lastSelectedColor?: number;
    }
  ) => { justCompleted: boolean; unlockedWorldItem: boolean };
  onConsumeHint: () => void;
  onRecordActiveSeconds?: (seconds: number) => void;
  onBack: () => void;
  onComplete: (artwork: Artwork, unlockedWorldItem: boolean, justCompleted?: boolean) => void;
  onNotify: (msg: string) => void;
}

export const ColoringStudioScreen: React.FC<ColoringStudioScreenProps> = ({
  artwork,
  progress,
  hintsRemaining,
  wandsRemaining,
  isPremium = false,
  artisticTexture = 'smooth',
  onSetArtisticTexture,
  studioSettings,
  relaxationAudio,
  onUpdateStudioSettings,
  onUpdateRelaxationAudio,
  onToggleRelaxationSound,
  onSetRelaxationSoundVolume,
  onUpdateResumeState,
  onUpdateFill,
  onUpdatePixelProgress,
  onConsumeHint,
  onRecordActiveSeconds,
  onBack,
  onComplete,
  onNotify,
}) => {
  const { t, preference, setPreference, getArtworkTitle } = useTranslation();
  const artworkTitle = getArtworkTitle(artwork);
  const canvasContainerRef = useRef<HTMLDivElement | null>(null);
  const [hintModalOpen, setHintModalOpen] = useState(false);
  const pixelCanvasRef = useRef<PixelColorCanvasHandle | null>(null);
  const swatchRefs = useRef<Record<number, HTMLButtonElement | null>>({});
  const completionTimersRef = useRef<Set<number>>(new Set());
  const viewport = useCanvasViewport(canvasContainerRef, {
    minScale: 1,
    strictBounds: true,
  });

  useEffect(() => {
    const timers = completionTimersRef.current;
    return () => {
      timers.forEach((id) => window.clearTimeout(id));
      timers.clear();
    };
  }, []);

  // Track real active coloring time while the studio is open and tab is visible
  useEffect(() => {
    if (!onRecordActiveSeconds) return;
    let lastTick = document.visibilityState === 'visible' ? Date.now() : 0;

    const flush = () => {
      if (lastTick <= 0) return;
      const now = Date.now();
      const elapsedSec = Math.floor((now - lastTick) / 1000);
      if (elapsedSec > 0) {
        onRecordActiveSeconds(Math.min(elapsedSec, 600));
        lastTick = now;
      }
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        flush();
        lastTick = 0;
      } else {
        lastTick = Date.now();
      }
    };

    const intervalId = window.setInterval(flush, 15_000);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibility);
      flush();
    };
  }, [artwork.id, onRecordActiveSeconds]);

  const isPixel = artwork.canvasType === 'pixel';
  const isArtMode = artwork.mode === 'art';
  const svgTemplate = !isPixel ? SVG_TEMPLATES[artwork.templateId] : undefined;
  const pixelTemplate = isPixel ? PIXEL_TEMPLATES[artwork.templateId] : undefined;

  const [activeArtStyle, setActiveArtStyle] = useState<ArtPaintStyle>(
    progress?.lastArtStyle ?? artwork.artStyle ?? studioSettings.defaultArtStyle ?? 'watercolor'
  );
  useEffect(() => {
    setActiveArtStyle(
      progress?.lastArtStyle ?? artwork.artStyle ?? studioSettings.defaultArtStyle ?? 'watercolor'
    );
  }, [artwork.id, artwork.artStyle]);
  const [showNumbers, setShowNumbers] = useState(true);
  const [livingMotion, setLivingMotion] = useState(true);
  const [livingPlaying, setLivingPlaying] = useState(() =>
    typeof window !== 'undefined'
      ? !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      : true
  );
  const [livingReplayKey, setLivingReplayKey] = useState(0);
  const [livingSoundEnabled, setLivingSoundEnabled] = useState(false);
  const [livingSoundVolume, setLivingSoundVolume] = useState(0.55);
  const [fullscreenOpen, setFullscreenOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [relaxationOpen, setRelaxationOpen] = useState(false);
  const [relaxationSnapshot, setRelaxationSnapshot] = useState<RelaxationEngineSnapshot>(() =>
    relaxationAudioEngine.getSnapshot()
  );
  const [pixelDragMode, setPixelDragMode] = useState<'smart' | 'pan'>('smart');

  useEffect(() => {
    return relaxationAudioEngine.subscribe(setRelaxationSnapshot);
  }, []);

  const studioAmbientSoundId =
    artwork.mode === 'living'
      ? artwork.livingAmbientSound ?? svgTemplate?.livingAnimations?.ambientSound ?? 'fireplace'
      : undefined;

  useEffect(() => {
    return () => {
      livingAmbientAudio.stop();
    };
  }, [artwork.id]);

  useEffect(() => {
    if (!studioAmbientSoundId || !livingSoundEnabled) {
      livingAmbientAudio.stop();
      return;
    }
    if (!livingPlaying || !livingMotion) {
      livingAmbientAudio.pause();
    } else {
      relaxationAudioEngine.stopAll(0.5);
      livingAmbientAudio.start(studioAmbientSoundId, livingSoundVolume);
    }
  }, [livingMotion, livingPlaying, livingSoundEnabled, livingSoundVolume, studioAmbientSoundId]);

  const [hintRegionId, setHintRegionId] = useState<string | null>(null);
  const [hintPixelIndex, setHintPixelIndex] = useState<number | null>(null);
  const [liveStrokeDelta, setLiveStrokeDelta] = useState(0);

  const [svgUndoStack, setSvgUndoStack] = useState<SvgUndoSnapshot[]>([]);
  const [pixelUndoStack, setPixelUndoStack] = useState<PixelUndoSnapshot[]>([]);

  const filled = useMemo(() => progress?.filled ?? {}, [progress?.filled]);
  const regionStyles = useMemo(() => progress?.regionStyles ?? {}, [progress?.regionStyles]);
  const historySteps = useMemo(() => progress?.historySteps ?? [], [progress?.historySteps]);

  const pixelMask = useMemo(() => {
    if (!isPixel || !pixelTemplate) return new Uint8Array(0);
    return decodePixelMask(
      progress?.pixelMask,
      pixelTemplate.pixels.length,
      progress?.filled,
      pixelTemplate.size
    );
  }, [isPixel, pixelTemplate, progress?.filled, progress?.pixelMask]);

  const palette: PaletteColor[] = useMemo(() => {
    if (isPixel) return pixelTemplate?.palette ?? [];
    return svgTemplate?.palette ?? [];
  }, [isPixel, pixelTemplate, svgTemplate]);

  const { colorStats, totalRegions, filledCount } = useMemo(() => {
    const map: Record<number, { total: number; done: number }> = {};
    palette.forEach((p) => {
      map[p.number] = { total: 0, done: 0 };
    });

    if (isPixel && pixelTemplate) {
      const { totalDone, doneByColor } = countPaintedPixels(pixelMask, pixelTemplate);
      for (const p of pixelTemplate.palette) {
        map[p.number] = {
          total: pixelTemplate.countsByColor[p.number] ?? 0,
          done: doneByColor[p.number] ?? 0,
        };
      }
      return {
        colorStats: map,
        totalRegions: pixelTemplate.totalPaintable,
        filledCount: totalDone,
      };
    }

    if (svgTemplate) {
      svgTemplate.regions.forEach((reg) => {
        if (map[reg.colorNumber]) {
          map[reg.colorNumber].total++;
          if (filled[reg.id]) map[reg.colorNumber].done++;
        }
      });
      return {
        colorStats: map,
        totalRegions: svgTemplate.regions.length,
        filledCount: Object.keys(filled).length,
      };
    }

    return { colorStats: map, totalRegions: 1, filledCount: 0 };
  }, [filled, isPixel, palette, pixelMask, pixelTemplate, svgTemplate]);

  const effectiveFilledCount = Math.min(totalRegions, filledCount + liveStrokeDelta);
  const isCompleted = effectiveFilledCount >= totalRegions;
  const percent = isCompleted
    ? 100
    : effectiveFilledCount === 0
      ? 0
      : Math.min(99, Math.max(1, Math.round((effectiveFilledCount / totalRegions) * 100)));

  const [selectedColorNumber, setSelectedColorNumber] = useState<number>(() => {
    const savedColor = progress?.lastSelectedColor;
    if (savedColor !== undefined && palette.some((p) => p.number === savedColor)) {
      const savedStat = colorStats[savedColor];
      if (!savedStat || savedStat.done < savedStat.total) {
        return savedColor;
      }
    }
    const firstUnfinished = palette.find((p) => {
      const stat = colorStats[p.number];
      return stat && stat.done < stat.total;
    });
    return firstUnfinished?.number ?? palette[0]?.number ?? 1;
  });

  const selectedPaletteItem =
    palette.find((p) => p.number === selectedColorNumber) ?? palette[0];

  useEffect(() => {
    const el = swatchRefs.current[selectedColorNumber];
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  }, [selectedColorNumber]);

  const handleSelectColorSwatch = (num: number) => {
    setSelectedColorNumber(num);
    onUpdateResumeState(artwork.id, { lastSelectedColor: num });
  };

  const handleSelectArtStyle = (style: ArtPaintStyle) => {
    setActiveArtStyle(style);
    onUpdateStudioSettings({ defaultArtStyle: style });
    onUpdateResumeState(artwork.id, { lastArtStyle: style });
    if (relaxationAudio.hapticStrength !== 'off') {
      triggerPaintHaptic(style, relaxationAudio.hapticStrength);
    }
  };

  const findNextSvgColor = useCallback(
    (nextFilled: Record<string, string>, currentNum: number): number | null => {
      if (!svgTemplate) return null;
      const isDone = (num: number) =>
        svgTemplate.regions
          .filter((r) => r.colorNumber === num)
          .every((r) => Boolean(nextFilled[r.id]));
      if (!isDone(currentNum)) return null;

      const idx = palette.findIndex((p) => p.number === currentNum);
      for (let offset = 1; offset <= palette.length; offset++) {
        const candidate = palette[(idx + offset) % palette.length];
        if (candidate && !isDone(candidate.number)) {
          return candidate.number;
        }
      }
      return null;
    },
    [palette, svgTemplate]
  );

  const findNextPixelColor = useCallback(
    (nextMask: Uint8Array, currentNum: number): number | null => {
      if (!pixelTemplate) return null;
      const { doneByColor } = countPaintedPixels(nextMask, pixelTemplate);
      const isDone = (num: number) =>
        (doneByColor[num] ?? 0) >= (pixelTemplate.countsByColor[num] ?? 0);
      if (!isDone(currentNum)) return null;

      const idx = palette.findIndex((p) => p.number === currentNum);
      for (let offset = 1; offset <= palette.length; offset++) {
        const candidate = palette[(idx + offset) % palette.length];
        if (candidate && !isDone(candidate.number)) {
          return candidate.number;
        }
      }
      return null;
    },
    [palette, pixelTemplate]
  );

  const commitSvgUpdate = useCallback(
    (
      nextFilled: Record<string, string>,
      nextStyles: Record<string, ArtPaintStyle>,
      feedbackStyle: ArtPaintStyle | 'classic',
      options?: {
        consumeWand?: boolean;
        pushHistory?: boolean;
        historyStep?: ColoringHistoryStep;
      }
    ) => {
      if (options?.pushHistory !== false) {
        setSvgUndoStack((prev) => [
          ...prev.slice(-39),
          {
            filled: { ...filled },
            regionStyles: { ...regionStyles },
            historySteps: [...historySteps],
          },
        ]);
      }
      setHintRegionId(null);

      if (relaxationAudio.coloringSfxEnabled) {
        playPaintSound(feedbackStyle, relaxationAudio.masterVolume);
      }
      if (relaxationAudio.hapticStrength !== 'off') {
        triggerPaintHaptic(feedbackStyle, relaxationAudio.hapticStrength);
      }

      const nextAuto = findNextSvgColor(nextFilled, selectedColorNumber);
      const activeColorAfter = nextAuto !== null ? nextAuto : selectedColorNumber;

      const { justCompleted, unlockedWorldItem } = onUpdateFill(artwork.id, nextFilled, {
        consumeWand: options?.consumeWand,
        regionStyles: nextStyles,
        historyStep: options?.historyStep,
        lastSelectedColor: activeColorAfter,
        lastArtStyle: isArtMode ? activeArtStyle : undefined,
      });

      if (nextAuto !== null) {
        setSelectedColorNumber(nextAuto);
      }

      if (justCompleted) {
        if (relaxationAudio.completionSoundEnabled) {
          const chimeId = window.setTimeout(() => {
            completionTimersRef.current.delete(chimeId);
            playCompletionChime(relaxationAudio.masterVolume);
          }, 160);
          completionTimersRef.current.add(chimeId);
        }
        if (relaxationAudio.hapticStrength !== 'off') {
          triggerCompletionHaptic(relaxationAudio.hapticStrength);
        }
        const completeId = window.setTimeout(
          () => {
            completionTimersRef.current.delete(completeId);
            onComplete(artwork, unlockedWorldItem, true);
          },
          artwork.mode === 'living' ? 920 : 560
        );
        completionTimersRef.current.add(completeId);
      }
    },
    [
      activeArtStyle,
      artwork,
      filled,
      findNextSvgColor,
      historySteps,
      isArtMode,
      onComplete,
      onUpdateFill,
      regionStyles,
      relaxationAudio.coloringSfxEnabled,
      relaxationAudio.completionSoundEnabled,
      relaxationAudio.hapticStrength,
      relaxationAudio.masterVolume,
      selectedColorNumber,
    ]
  );

  const handleSvgFill = useCallback(
    (regionId: string, hex: string, style?: ArtPaintStyle) => {
      const nextFilled = { ...filled, [regionId]: hex };
      const nextStyles = style
        ? { ...regionStyles, [regionId]: style }
        : { ...regionStyles };
      commitSvgUpdate(nextFilled, nextStyles, style ?? 'classic', {
        historyStep: {
          kind: 'svg',
          regionIds: [regionId],
          hex,
          style,
          ts: Date.now(),
        },
      });
    },
    [commitSvgUpdate, filled, regionStyles]
  );

  const commitPixelMaskUpdate = useCallback(
    (
      nextMask: Uint8Array,
      options?: {
        consumeWand?: boolean;
        pushHistory?: boolean;
        historyStep?: ColoringHistoryStep;
      }
    ) => {
      if (options?.pushHistory !== false) {
        setPixelUndoStack((prev) => [
          ...prev.slice(-29),
          { mask: new Uint8Array(pixelMask), historySteps: [...historySteps] },
        ]);
      }
      setLiveStrokeDelta(0);
      setHintPixelIndex(null);

      if (relaxationAudio.coloringSfxEnabled) {
        playPaintSound('pixel', relaxationAudio.masterVolume);
      }
      if (relaxationAudio.hapticStrength !== 'off') {
        triggerPaintHaptic('pixel', relaxationAudio.hapticStrength);
      }

      const nextAuto = findNextPixelColor(nextMask, selectedColorNumber);
      const activeColorAfter = nextAuto !== null ? nextAuto : selectedColorNumber;

      const { justCompleted, unlockedWorldItem } = onUpdatePixelProgress(artwork.id, nextMask, {
        consumeWand: options?.consumeWand,
        historyStep: options?.historyStep,
        lastSelectedColor: activeColorAfter,
      });

      if (nextAuto !== null) {
        setSelectedColorNumber(nextAuto);
      }

      if (justCompleted) {
        if (relaxationAudio.completionSoundEnabled) {
          const chimeId = window.setTimeout(() => {
            completionTimersRef.current.delete(chimeId);
            playCompletionChime(relaxationAudio.masterVolume);
          }, 160);
          completionTimersRef.current.add(chimeId);
        }
        if (relaxationAudio.hapticStrength !== 'off') {
          triggerCompletionHaptic(relaxationAudio.hapticStrength);
        }
        const completeId = window.setTimeout(() => {
          completionTimersRef.current.delete(completeId);
          onComplete(artwork, unlockedWorldItem, true);
        }, 620);
        completionTimersRef.current.add(completeId);
      }
    },
    [
      artwork,
      findNextPixelColor,
      historySteps,
      onComplete,
      onUpdatePixelProgress,
      pixelMask,
      relaxationAudio.coloringSfxEnabled,
      relaxationAudio.completionSoundEnabled,
      relaxationAudio.hapticStrength,
      relaxationAudio.masterVolume,
      selectedColorNumber,
    ]
  );

  const handlePixelCommitStroke = useCallback(
    (paintedIndices: number[]) => {
      if (paintedIndices.length === 0) {
        setLiveStrokeDelta(0);
        return;
      }
      const nextMask = new Uint8Array(pixelMask);
      for (const idx of paintedIndices) {
        nextMask[idx] = 1;
      }
      commitPixelMaskUpdate(nextMask, {
        historyStep: {
          kind: 'pixel',
          indices: paintedIndices,
          colorNumber: selectedColorNumber,
          ts: Date.now(),
        },
      });
    },
    [commitPixelMaskUpdate, pixelMask, selectedColorNumber]
  );

  const handleLivePaintDelta = useCallback((delta: number) => {
    setLiveStrokeDelta((prev) => prev + delta);
  }, []);

  const canUndo = isPixel ? pixelUndoStack.length > 0 : svgUndoStack.length > 0;

  const handleUndo = useCallback(() => {
    if (isPixel) {
      if (pixelUndoStack.length === 0) return;
      const previous = pixelUndoStack[pixelUndoStack.length - 1];
      setPixelUndoStack((prev) => prev.slice(0, -1));
      setHintPixelIndex(null);
      setLiveStrokeDelta(0);
      onUpdatePixelProgress(artwork.id, previous.mask, {
        replaceHistory: previous.historySteps,
        lastSelectedColor: selectedColorNumber,
      });
    } else {
      if (svgUndoStack.length === 0) return;
      const previous = svgUndoStack[svgUndoStack.length - 1];
      setSvgUndoStack((prev) => prev.slice(0, -1));
      setHintRegionId(null);
      onUpdateFill(artwork.id, previous.filled, {
        regionStyles: previous.regionStyles,
        replaceHistory: previous.historySteps,
        lastSelectedColor: selectedColorNumber,
      });
    }
  }, [
    artwork.id,
    isPixel,
    onUpdateFill,
    onUpdatePixelProgress,
    pixelUndoStack,
    selectedColorNumber,
    svgUndoStack,
  ]);

  const handleResetCanvas = useCallback(() => {
    setSettingsOpen(false);
    if (isPixel && pixelTemplate) {
      setPixelUndoStack((prev) => [
        ...prev.slice(-29),
        { mask: new Uint8Array(pixelMask), historySteps: [...historySteps] },
      ]);
      setHintPixelIndex(null);
      setLiveStrokeDelta(0);
      onUpdatePixelProgress(artwork.id, new Uint8Array(pixelTemplate.pixels.length), {
        replaceHistory: [],
      });
      pixelCanvasRef.current?.resetView();
    } else {
      setSvgUndoStack((prev) => [
        ...prev.slice(-39),
        {
          filled: { ...filled },
          regionStyles: { ...regionStyles },
          historySteps: [...historySteps],
        },
      ]);
      setHintRegionId(null);
      onUpdateFill(artwork.id, {}, { regionStyles: {}, replaceHistory: [] });
      viewport.resetView();
    }
  }, [
    artwork.id,
    filled,
    historySteps,
    isPixel,
    onUpdateFill,
    onUpdatePixelProgress,
    pixelMask,
    pixelTemplate,
    regionStyles,
    viewport,
  ]);

  const handleHint = useCallback(() => {
    if (isCompleted) return;

    if (COLORLUNE_PLUS_ENABLED && !isPremium && hintsRemaining <= 0) {
      setHintModalOpen(true);
      return;
    }

    if (isPixel && pixelTemplate) {
      const center = (pixelTemplate.size - 1) / 2;
      const findNearestPixelIdx = (num: number): number => {
        const { pixels, size } = pixelTemplate;
        let bestIdx = -1;
        let bestDistSq = Infinity;
        for (let i = 0; i < pixels.length; i++) {
          if (pixels[i] === num && pixelMask[i] !== 1) {
            const r = Math.floor(i / size);
            const c = i % size;
            const dSq = (r - center) * (r - center) + (c - center) * (c - center);
            if (dSq < bestDistSq) {
              bestDistSq = dSq;
              bestIdx = i;
            }
          }
        }
        return bestIdx;
      };

      let targetNum = selectedColorNumber;
      let foundIdx = findNearestPixelIdx(targetNum);

      if (foundIdx === -1) {
        for (const p of palette) {
          const candidate = findNearestPixelIdx(p.number);
          if (candidate !== -1) {
            foundIdx = candidate;
            targetNum = p.number;
            setSelectedColorNumber(p.number);
            break;
          }
        }
      }

      if (foundIdx === -1) {
        onNotify(t('studio.hintNoneLeft'));
        return;
      }

      const row = Math.floor(foundIdx / pixelTemplate.size);
      const col = foundIdx % pixelTemplate.size;
      setHintPixelIndex(foundIdx);
      if (COLORLUNE_PLUS_ENABLED && !isPremium && hintsRemaining > 0) onConsumeHint();
      pixelCanvasRef.current?.focusPixel(row, col);
      onNotify(t('studio.hintUsed', { num: targetNum }));
      return;
    }

    if (svgTemplate) {
      const vbParts = svgTemplate.viewBox.trim().split(/\s+/).map(Number);
      const vbX = vbParts.length === 4 && Number.isFinite(vbParts[0]) ? vbParts[0] : 0;
      const vbY = vbParts.length === 4 && Number.isFinite(vbParts[1]) ? vbParts[1] : 0;
      const vbW = vbParts.length === 4 && vbParts[2] > 0 ? vbParts[2] : 400;
      const vbH = vbParts.length === 4 && vbParts[3] > 0 ? vbParts[3] : 480;

      const rect = canvasContainerRef.current?.getBoundingClientRect();
      const curScale = Math.max(0.5, viewport.transform.scale);
      const curNormX =
        rect && rect.width > 0
          ? Math.min(1, Math.max(0, 0.5 - viewport.transform.x / (rect.width * 0.72 * curScale)))
          : 0.5;
      const curNormY =
        rect && rect.height > 0
          ? Math.min(1, Math.max(0, 0.5 - viewport.transform.y / (rect.height * 0.72 * curScale)))
          : 0.5;
      const focusX = vbX + curNormX * vbW;
      const focusY = vbY + curNormY * vbH;

      const findNearestRegion = (colorNum?: number) => {
        let best: (typeof svgTemplate.regions)[number] | undefined;
        let bestDistSq = Infinity;
        for (const r of svgTemplate.regions) {
          if (filled[r.id]) continue;
          if (colorNum !== undefined && r.colorNumber !== colorNum) continue;
          const dx = r.labelX - focusX;
          const dy = r.labelY - focusY;
          const distSq = dx * dx + dy * dy;
          if (distSq < bestDistSq) {
            bestDistSq = distSq;
            best = r;
          }
        }
        return best;
      };

      let targetNum = selectedColorNumber;
      let targetRegion = findNearestRegion(targetNum);

      if (!targetRegion) {
        targetRegion = findNearestRegion();
        if (targetRegion) {
          targetNum = targetRegion.colorNumber;
          setSelectedColorNumber(targetRegion.colorNumber);
        }
      }

      if (!targetRegion) {
        onNotify(t('studio.hintNoneLeft'));
        return;
      }

      setHintRegionId(targetRegion.id);
      if (COLORLUNE_PLUS_ENABLED && !isPremium && hintsRemaining > 0) onConsumeHint();
      const adaptiveZoom = Math.min(
        4.2,
        Math.max(
          viewport.transform.scale,
          targetRegion.labelSize && targetRegion.labelSize < 6.5
            ? 3.2
            : targetRegion.labelSize && targetRegion.labelSize < 10
              ? 2.5
              : 2.05
        )
      );
      viewport.focusNormalizedPoint(
        (targetRegion.labelX - vbX) / vbW,
        (targetRegion.labelY - vbY) / vbH,
        adaptiveZoom
      );
      onNotify(t('studio.hintUsed', { num: targetNum }));
    }
  }, [
    filled,
    hintsRemaining,
    isCompleted,
    isPixel,
    isPremium,
    onConsumeHint,
    onNotify,
    palette,
    pixelMask,
    pixelTemplate,
    selectedColorNumber,
    svgTemplate,
    t,
    viewport,
  ]);

  const handleMagicWand = useCallback(() => {
    if (isCompleted || !selectedPaletteItem) return;

    if (isPixel && pixelTemplate) {
      const nextMask = new Uint8Array(pixelMask);
      const { pixels } = pixelTemplate;
      const addedIndices: number[] = [];
      for (let i = 0; i < pixels.length; i++) {
        if (pixels[i] === selectedColorNumber && nextMask[i] !== 1) {
          nextMask[i] = 1;
          addedIndices.push(i);
        }
      }
      if (addedIndices.length === 0) {
        onNotify(t('studio.hintNoneLeft'));
        return;
      }
      commitPixelMaskUpdate(nextMask, {
        consumeWand: wandsRemaining > 0,
        historyStep: {
          kind: 'pixel',
          indices: addedIndices,
          colorNumber: selectedColorNumber,
          ts: Date.now(),
        },
      });
      onNotify(t('studio.wandUsed', { num: selectedColorNumber }));
      return;
    }

    if (svgTemplate) {
      const nextFilled = { ...filled };
      const nextStyles = { ...regionStyles };
      const addedRegionIds: string[] = [];
      const matchingRegions = svgTemplate.regions.filter(
        (reg) => !nextFilled[reg.id] && reg.colorNumber === selectedColorNumber
      );
      matchingRegions.forEach((reg) => {
        nextFilled[reg.id] = selectedPaletteItem.hex;
        if (isArtMode) {
          nextStyles[reg.id] = activeArtStyle;
        }
        addedRegionIds.push(reg.id);
      });
      if (addedRegionIds.length === 0) {
        onNotify(t('studio.hintNoneLeft'));
        return;
      }
      commitSvgUpdate(nextFilled, nextStyles, isArtMode ? activeArtStyle : 'classic', {
        consumeWand: wandsRemaining > 0,
        historyStep: {
          kind: 'svg',
          regionIds: addedRegionIds,
          hex: selectedPaletteItem.hex,
          style: isArtMode ? activeArtStyle : undefined,
          ts: Date.now(),
        },
      });
      onNotify(t('studio.wandUsed', { num: selectedColorNumber }));
    }
  }, [
    activeArtStyle,
    commitPixelMaskUpdate,
    commitSvgUpdate,
    filled,
    isArtMode,
    isCompleted,
    isPixel,
    onNotify,
    pixelMask,
    pixelTemplate,
    regionStyles,
    selectedColorNumber,
    selectedPaletteItem,
    svgTemplate,
    t,
    wandsRemaining,
  ]);

  const handleResetZoom = () => {
    if (isPixel) {
      pixelCanvasRef.current?.resetView();
    } else {
      viewport.resetView();
    }
  };

  const handleZoomOut = () => {
    if (isPixel) {
      pixelCanvasRef.current?.zoomOut();
    } else {
      viewport.zoomOut();
    }
  };

  const handleZoomIn = () => {
    if (isPixel) {
      pixelCanvasRef.current?.zoomIn();
    } else {
      viewport.zoomIn();
    }
  };

  const speedOptions: { id: AnimationSpeed; label: string }[] = [
    { id: 'calm', label: t('studio.speed.calm') },
    { id: 'normal', label: t('studio.speed.normal') },
    { id: 'brisk', label: t('studio.speed.brisk') },
  ];

  return (
    <div className="fixed inset-0 z-50 bg-[#FAF6EF] text-[#363B38] flex flex-col pt-safe pb-safe overflow-hidden">
      {/* Top Studio Bar */}
      <header className="shrink-0 px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2 border-b border-[#EAE2D6]/70 bg-[#FAF6EF]/95 backdrop-blur-sm z-20">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onBack}
            aria-label={t('studio.back')}
            className="min-h-[44px] min-w-[44px] rounded-full bg-[#FFFDF9] border border-[#EAE2D6] shadow-cozy-sm flex items-center justify-center text-[#363B38] hover:bg-[#F3ECE1] active:scale-95 transition-all shrink-0"
          >
            <ChevronLeft className="w-5 h-5 rtl-flip" />
          </button>
          <div className="min-w-0">
            <h1 className="font-display font-bold text-sm sm:text-base text-[#363B38] truncate">
              {artworkTitle}
            </h1>
            <p className="text-[11px] text-[#6C736F] truncate tabular-nums">
              {t(`mode.${artwork.mode}`)}
              {' · '}
              {t(`difficulty.${artwork.difficulty}`)}
              {isPixel && pixelTemplate ? ` · ${pixelTemplate.size}×${pixelTemplate.size}` : ''}
              {isArtMode ? ` · ${t(`studio.style.${activeArtStyle}`)}` : ''}
            </p>
          </div>
        </div>

        {/* Studio Utility Tools (Undo, Quick Sound Toggle, Hint, Magic Fill, Settings) */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={handleUndo}
            disabled={!canUndo}
            aria-label={t('studio.undo')}
            title={t('studio.undo')}
            className="min-h-[44px] min-w-[44px] rounded-full bg-[#FFFDF9] border border-[#EAE2D6] shadow-cozy-sm flex items-center justify-center text-[#363B38] disabled:opacity-40 hover:bg-[#F3ECE1] active:scale-95 transition-all"
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => {
              setSettingsOpen(false);
              setRelaxationOpen(true);
            }}
            aria-label={t('relax.title')}
            title={t('relax.title')}
            className={`relative min-h-[44px] min-w-[44px] rounded-full border shadow-cozy-sm flex items-center justify-center active:scale-95 transition-all ${
              relaxationSnapshot.isPlaying
                ? 'bg-[#EFEAF7] border-[#8C65B5] text-[#5B3E82]'
                : 'bg-[#FFFDF9] border-[#EAE2D6] text-[#8C65B5] hover:bg-[#EFEAF7]'
            }`}
          >
            <Headphones className="w-4 h-4" />
            {relaxationSnapshot.isPlaying && (
              <span className="absolute -bottom-0.5 -end-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#8C65B5] text-white text-[10px] font-bold tabular-nums flex items-center justify-center shadow-xs">
                {relaxationSnapshot.timerRemainingSec !== null
                  ? `${Math.max(1, Math.ceil(relaxationSnapshot.timerRemainingSec / 60))}m`
                  : relaxationSnapshot.playingIds.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={handleHint}
            aria-label={t('studio.hint')}
            title={t('studio.hint')}
            className="relative min-h-[44px] min-w-[44px] rounded-full bg-[#FFFDF9] border border-[#EAE2D6] shadow-cozy-sm flex items-center justify-center text-[#D4972A] hover:bg-[#FDF6E4] active:scale-95 transition-all"
          >
            <Lightbulb className="w-5 h-5 fill-[#FCE39D]" />
            <span className="absolute -bottom-0.5 -end-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#4CA69E] text-white text-[10px] font-bold tabular-nums flex items-center justify-center shadow-xs">
              {(!COLORLUNE_PLUS_ENABLED || isPremium) ? '∞' : hintsRemaining}
            </span>
          </button>

          <button
            type="button"
            onClick={handleMagicWand}
            aria-label={t('studio.wand')}
            title={t('studio.wand')}
            className="relative min-h-[44px] min-w-[44px] rounded-full bg-[#FFFDF9] border border-[#EAE2D6] shadow-cozy-sm flex items-center justify-center text-[#8C65B5] hover:bg-[#EFEAF7] active:scale-95 transition-all"
          >
            <Wand2 className="w-4 h-4" />
            <span className="absolute -bottom-0.5 -end-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#698CC9] text-white text-[10px] font-bold tabular-nums flex items-center justify-center shadow-xs">
              {wandsRemaining}
            </span>
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => setSettingsOpen((v) => !v)}
              aria-label={t('studio.settings')}
              className={`min-h-[44px] min-w-[44px] rounded-full border shadow-cozy-sm flex items-center justify-center transition-all ${
                settingsOpen
                  ? 'bg-[#8C65B5] text-white border-[#8C65B5]'
                  : 'bg-[#FFFDF9] text-[#545B57] border-[#EAE2D6] hover:bg-[#F3ECE1]'
              }`}
            >
              <Settings className="w-4 h-4" />
            </button>

            {settingsOpen && (
              <div className="absolute end-0 top-13 w-72 rounded-[24px] bg-[#FFFDF9] border border-[#EAE2D6] shadow-cozy-lg p-4 space-y-3 z-40 max-h-[75vh] overflow-y-auto">
                <p className="font-display font-bold text-sm text-[#363B38]">
                  {t('studio.settings')}
                </p>

                <button
                  type="button"
                  onClick={() => {
                    setSettingsOpen(false);
                    setRelaxationOpen(true);
                  }}
                  className="w-full min-h-[40px] px-3 rounded-xl bg-[#EFEAF7] hover:bg-[#E5DCF3] text-[#5B3E82] text-xs font-semibold flex items-center justify-between gap-2 transition-colors"
                >
                  <span className="inline-flex items-center gap-2 truncate">
                    <Headphones className="w-3.5 h-3.5 text-[#8C65B5] shrink-0" />
                    <span className="truncate">{t('relax.openPanelBtn')}</span>
                  </span>
                  <span className="text-[11px] font-semibold tabular-nums shrink-0">
                    {relaxationSnapshot.isPlaying
                      ? `${relaxationSnapshot.playingIds.length}/3`
                      : t('relax.offShort')}
                  </span>
                </button>

                <label className="flex items-center justify-between gap-3 py-1 cursor-pointer">
                  <span className="text-xs font-medium text-[#545B57]">
                    {t('relax.coloringSfx')}
                  </span>
                  <input
                    type="checkbox"
                    checked={relaxationAudio.coloringSfxEnabled}
                    onChange={(e) =>
                      onUpdateRelaxationAudio({ coloringSfxEnabled: e.target.checked })
                    }
                    className="w-4 h-4 accent-[#8C65B5]"
                  />
                </label>

                <label className="flex items-center justify-between gap-3 py-1 cursor-pointer">
                  <span className="text-xs font-medium text-[#545B57]">
                    {t('relax.completionSound')}
                  </span>
                  <input
                    type="checkbox"
                    checked={relaxationAudio.completionSoundEnabled}
                    onChange={(e) =>
                      onUpdateRelaxationAudio({ completionSoundEnabled: e.target.checked })
                    }
                    className="w-4 h-4 accent-[#8C65B5]"
                  />
                </label>

                <div className="space-y-1.5">
                  <span className="text-xs font-medium text-[#545B57]">
                    {t('relax.hapticStrength')}
                  </span>
                  <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-[#FAF6EF] border border-[#EAE2D6]">
                    {(['off', 'gentle', 'medium', 'strong'] as HapticStrength[]).map((level) => (
                      <button
                        key={level}
                        type="button"
                        onClick={() => {
                          onUpdateRelaxationAudio({ hapticStrength: level });
                          if (level !== 'off') {
                            triggerHapticPreview(level);
                          }
                        }}
                        className={`py-1.5 rounded-lg text-[10px] font-semibold transition-colors truncate ${
                          relaxationAudio.hapticStrength === level
                            ? 'bg-[#8C65B5] text-white shadow-xs'
                            : 'text-[#6C736F] hover:text-[#363B38]'
                        }`}
                      >
                        {t(`relax.haptic.${level}`)}
                      </button>
                    ))}
                  </div>
                </div>

                <label className="flex items-center justify-between gap-3 py-1 cursor-pointer">
                  <span className="text-xs font-medium text-[#545B57]">
                    {t('studio.animationsEnabled')}
                  </span>
                  <input
                    type="checkbox"
                    checked={studioSettings.animationsEnabled}
                    onChange={(e) =>
                      onUpdateStudioSettings({ animationsEnabled: e.target.checked })
                    }
                    className="w-4 h-4 accent-[#8C65B5]"
                  />
                </label>

                {studioSettings.animationsEnabled && !isPixel && (
                  <div className="space-y-1.5">
                    <span className="text-xs font-medium text-[#545B57]">
                      {t('studio.animationSpeed')}
                    </span>
                    <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#FAF6EF] border border-[#EAE2D6]">
                      {speedOptions.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() =>
                            onUpdateStudioSettings({ animationSpeed: opt.id })
                          }
                          className={`py-1.5 rounded-lg text-[11px] font-semibold transition-colors ${
                            studioSettings.animationSpeed === opt.id
                              ? 'bg-[#8C65B5] text-white shadow-xs'
                              : 'text-[#6C736F] hover:text-[#363B38]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <label className="flex items-center justify-between gap-3 py-1 cursor-pointer">
                  <span className="text-xs font-medium text-[#545B57]">
                    {t('studio.showNumbers')}
                  </span>
                  <input
                    type="checkbox"
                    checked={showNumbers}
                    onChange={(e) => setShowNumbers(e.target.checked)}
                    className="w-4 h-4 accent-[#8C65B5]"
                  />
                </label>

                {!isPixel && (
                  <label className="flex items-center justify-between gap-3 py-1 cursor-pointer">
                    <span className="text-xs font-medium text-[#545B57]">
                      {t('studio.livingMotion')}
                    </span>
                    <input
                      type="checkbox"
                      checked={livingMotion}
                      onChange={(e) => setLivingMotion(e.target.checked)}
                      className="w-4 h-4 accent-[#8C65B5]"
                    />
                  </label>
                )}

                {artwork.mode === 'art' && onSetArtisticTexture && (
                  <div className="pt-1.5 space-y-1.5 border-t border-[#EFE8DD]">
                    <span className="text-xs font-medium text-[#545B57]">
                      {t('plus.paperTextureLabel')}
                    </span>
                    <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#FAF6EF] border border-[#EAE2D6]">
                      {ARTISTIC_PAPER_TEXTURES.map((tex) => {
                        const locked = isArtisticTexturePremium(tex.id) && !isPremium;
                        const active = artisticTexture === tex.id;
                        return (
                          <button
                            key={tex.id}
                            type="button"
                            onClick={() => {
                              if (locked) {
                                onNotify(t('plus.textureLockedStudioToast'));
                                return;
                              }
                              onSetArtisticTexture(tex.id);
                            }}
                            className={`py-1.5 px-2 rounded-lg text-[10px] font-semibold transition-colors inline-flex items-center justify-center gap-1 truncate ${
                              active
                                ? 'bg-[#8C65B5] text-white shadow-xs'
                                : 'text-[#6C736F] hover:text-[#363B38]'
                            }`}
                          >
                            {locked && (
                              <Crown className="w-2.5 h-2.5 text-[#C48B2B] fill-[#F8D97C] shrink-0" />
                            )}
                            <span className="truncate">{t(tex.labelKey)}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="pt-1 space-y-1.5 border-t border-[#EFE8DD]">
                  <label className="block text-xs font-medium text-[#545B57]">
                    {t('header.language')}
                  </label>
                  <select
                    value={preference}
                    onChange={(e) =>
                      setPreference(e.target.value as LanguagePreference)
                    }
                    aria-label={t('header.language')}
                    className="w-full min-h-[38px] px-2.5 rounded-xl bg-[#FAF6EF] border border-[#EAE2D6] text-xs font-semibold text-[#363B38] focus:outline-none focus:ring-2 focus:ring-[#8C65B5]"
                  >
                    <option value="auto">{t('settings.languageAuto')}</option>
                    {SUPPORTED_LANGUAGES.map((opt) => (
                      <option key={opt.code} value={opt.code}>
                        {opt.nativeName} ({opt.shortCode})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="pt-2 border-t border-[#EFE8DD]">
                  <button
                    type="button"
                    onClick={handleResetCanvas}
                    className="w-full min-h-[40px] rounded-xl bg-[#FBEAE6] text-[#BD5A4F] hover:bg-[#F7DCD5] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{t('studio.reset')}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Main Interactive Canvas Viewport */}
      {isPixel && pixelTemplate ? (
        <div
          dir="ltr"
          className="relative flex-1 min-h-0 overflow-hidden p-2.5 sm:p-5 flex items-center justify-center"
        >
          <div className="w-full h-full max-w-[540px] max-h-[540px] rounded-[28px] bg-[#FFFDF9] shadow-cozy border border-[#EAE2D6]/80 overflow-hidden">
            <PixelColorCanvas
              ref={pixelCanvasRef}
              artwork={pixelTemplate}
              mask={pixelMask}
              selectedColorNumber={selectedColorNumber}
              showNumbers={showNumbers}
              isCompleted={isCompleted}
              dragMode={pixelDragMode}
              hintPixelIndex={hintPixelIndex}
              onCommitStroke={handlePixelCommitStroke}
              onLivePaintDelta={handleLivePaintDelta}
              ariaLabel={t('studio.pixelCanvasAria', { title: artworkTitle })}
            />
          </div>
        </div>
      ) : (
        <div
          ref={canvasContainerRef}
          dir="ltr"
          {...viewport.bind}
          className="relative flex-1 overflow-hidden flex items-center justify-center p-3 sm:p-6 touch-none select-none cursor-grab active:cursor-grabbing"
        >
          <div
            style={{
              transform: `translate3d(${viewport.transform.x}px, ${viewport.transform.y}px, 0) scale(${viewport.transform.scale})`,
              transition: viewport.isTransitioning
                ? 'transform 240ms cubic-bezier(0.16, 1, 0.3, 1)'
                : 'none',
            }}
            className="w-full h-full max-w-[460px] max-h-[560px] flex items-center justify-center will-change-transform"
          >
            {svgTemplate && (
              <div
                className="relative w-full h-full flex items-center justify-center rounded-[28px] bg-[#FFFDF9] shadow-cozy border border-[#EAE2D6]/75 p-2 overflow-hidden"
                data-paper-texture={artwork.mode === 'art' ? artisticTexture : 'smooth'}
              >
                <SvgColorCanvas
                  template={svgTemplate}
                  mode={artwork.mode}
                  filled={filled}
                  regionStyles={regionStyles}
                  activeArtStyle={activeArtStyle}
                  selectedColorNumber={selectedColorNumber}
                  selectedColorHex={selectedPaletteItem?.hex ?? '#8C65B5'}
                  showNumbers={showNumbers}
                  livingMotion={livingMotion}
                  livingPaused={!livingPlaying}
                  livingReplayKey={livingReplayKey}
                  animationsEnabled={studioSettings.animationsEnabled}
                  animationSpeed={studioSettings.animationSpeed}
                  zoomScale={viewport.transform.scale}
                  hintRegionId={hintRegionId}
                  didDragRecently={viewport.didDragRecently}
                  onFillRegion={handleSvgFill}
                  onWrongRegionTap={(expected) =>
                    onNotify(t('studio.selectNumberHint', { num: expected }))
                  }
                  ariaLabel={t('studio.canvasAria', { title: artworkTitle })}
                />
                {artwork.mode === 'art' && artisticTexture !== 'smooth' && (
                  <div
                    aria-hidden="true"
                    className={`pointer-events-none absolute inset-0 rounded-[26px] mix-blend-multiply ${
                      artisticTexture === 'linen'
                        ? 'opacity-[0.14] bg-[repeating-linear-gradient(0deg,rgba(120,104,84,0.22)_0px,rgba(120,104,84,0.22)_1px,transparent_1px,transparent_4px),repeating-linear-gradient(90deg,rgba(120,104,84,0.18)_0px,rgba(120,104,84,0.18)_1px,transparent_1px,transparent_4px)]'
                        : artisticTexture === 'velvet'
                          ? 'opacity-[0.12] bg-[radial-gradient(circle_at_30%_30%,rgba(140,101,181,0.18),transparent_65%),radial-gradient(circle_at_70%_75%,rgba(184,126,30,0.14),transparent_65%)]'
                          : 'opacity-[0.16] bg-[radial-gradient(rgba(110,98,82,0.28)_0.7px,transparent_0.7px)] [background-size:6px_6px]'
                    }`}
                  />
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Bottom Art Style Selector + Living Art Playback Bar + Palette + Progress Dock */}
      <footer className="shrink-0 bg-[#FFFDF9]/96 backdrop-blur-md border-t border-[#EAE2D6]/90 px-3 sm:px-6 pt-2.5 pb-3.5 shadow-[0_-8px_28px_-12px_rgba(54,59,56,0.08)]">
        <div className="max-w-3xl mx-auto space-y-2.5">
          {/* Living Art 100% Playback Strip (Play / Pause / Replay / Fullscreen) */}
          {!isPixel && svgTemplate && isCompleted && (
            <div
              className="flex items-center justify-center gap-2 overflow-x-auto no-scrollbar"
              role="group"
              aria-label={t('studio.livingControlsAria')}
            >
              <button
                type="button"
                onClick={() => {
                  setLivingMotion(true);
                  setLivingPlaying((v) => !v);
                }}
                className={`min-h-[40px] px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 border transition-all whitespace-nowrap ${
                  livingPlaying && livingMotion
                    ? 'bg-[#EFEAF7] border-[#C7BCD9] text-[#8C65B5]'
                    : 'bg-[#8C65B5] border-[#8C65B5] text-white'
                }`}
              >
                {livingPlaying && livingMotion ? (
                  <Pause className="w-3.5 h-3.5" />
                ) : (
                  <Play className="w-3.5 h-3.5" />
                )}
                <span>
                  {livingPlaying && livingMotion
                    ? t('celebration.pause')
                    : t('celebration.animate')}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setLivingMotion(true);
                  setLivingPlaying(true);
                  setLivingReplayKey((k) => k + 1);
                }}
                className="min-h-[40px] px-3.5 rounded-xl bg-[#FAF6EF] hover:bg-[#EFE8DD] border border-[#E5DDD0] text-xs font-semibold text-[#545B57] inline-flex items-center gap-1.5 transition-all whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5 text-[#8C65B5]" />
                <span>{t('celebration.replay')}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setLivingMotion(true);
                  setFullscreenOpen(true);
                }}
                className="min-h-[40px] px-3.5 rounded-xl bg-[#FAF6EF] hover:bg-[#EFE8DD] border border-[#E5DDD0] text-xs font-semibold text-[#545B57] inline-flex items-center gap-1.5 transition-all whitespace-nowrap"
              >
                <Maximize2 className="w-3.5 h-3.5 text-[#8C65B5]" />
                <span>{t('celebration.fullscreen')}</span>
              </button>

              {studioAmbientSoundId && (
                <button
                  type="button"
                  onClick={() => setLivingSoundEnabled((v) => !v)}
                  aria-label={t(`living.sound.${studioAmbientSoundId}`)}
                  className={`min-h-[40px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 border transition-all whitespace-nowrap ${
                    livingSoundEnabled
                      ? 'bg-[#EFEAF7] border-[#C7BCD9] text-[#8C65B5]'
                      : 'bg-[#FAF6EF] hover:bg-[#EFE8DD] border-[#E5DDD0] text-[#545B57]'
                  }`}
                >
                  {livingSoundEnabled ? (
                    <Volume2 className="w-3.5 h-3.5" />
                  ) : (
                    <VolumeX className="w-3.5 h-3.5" />
                  )}
                  <span>{t(`living.sound.${studioAmbientSoundId}`)}</span>
                </button>
              )}
            </div>
          )}
          {/* Art Color 4-Style Selector (Watercolor, Soft Pastel, Colored Pencil, Oil Paint) */}
          {isArtMode && (
            <div
              className="grid grid-cols-4 gap-1.5 sm:gap-2"
              role="radiogroup"
              aria-label={t('studio.paintStyleAria')}
            >
              {ART_STYLES.map((style) => {
                const Icon = style.icon;
                const active = activeArtStyle === style.id;
                return (
                  <button
                    key={style.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => handleSelectArtStyle(style.id)}
                    className={`min-h-[40px] px-2 sm:px-3 rounded-2xl text-[11px] sm:text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all whitespace-nowrap ${
                      active
                        ? 'bg-[#8C65B5] text-white shadow-cozy-sm'
                        : 'bg-[#FAF6EF] text-[#5A615D] border border-[#EAE2D6] hover:border-[#C7BCD9]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{t(style.labelKey)}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Numbered Circular Swatches with Individual Progress Rings */}
          <div className="flex items-center justify-start sm:justify-center gap-2.5 overflow-x-auto no-scrollbar py-1 px-1">
            {palette.map((color) => {
              const stat = colorStats[color.number] ?? { total: 1, done: 0 };
              const colorComplete = stat.total > 0 && stat.done >= stat.total;
              const ratio = stat.total > 0 ? stat.done / stat.total : 0;
              const isSelected = selectedColorNumber === color.number;
              const circumference = 2 * Math.PI * 22;
              const dashOffset = circumference * (1 - ratio);

              return (
                <button
                  key={color.number}
                  ref={(el) => {
                    swatchRefs.current[color.number] = el;
                  }}
                  type="button"
                  onClick={() => handleSelectColorSwatch(color.number)}
                  aria-label={`${color.name} (${color.number})`}
                  aria-pressed={isSelected}
                  className={`relative w-12 h-12 shrink-0 rounded-full flex items-center justify-center transition-transform duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8C65B5] ${
                    isSelected ? '-translate-y-1 scale-105' : 'hover:scale-103'
                  } ${colorComplete ? 'opacity-65' : ''}`}
                >
                  <svg
                    className="absolute inset-0 w-12 h-12 -rotate-90 pointer-events-none"
                    viewBox="0 0 48 48"
                  >
                    <circle
                      cx="24"
                      cy="24"
                      r="22"
                      fill="none"
                      stroke={isSelected ? '#8C65B5' : '#E5DDD0'}
                      strokeWidth={isSelected ? '2.8' : '2'}
                    />
                    {ratio > 0 && (
                      <circle
                        cx="24"
                        cy="24"
                        r="22"
                        fill="none"
                        stroke={colorComplete ? '#68A372' : '#8C65B5'}
                        strokeWidth="3"
                        strokeDasharray={circumference}
                        strokeDashoffset={dashOffset}
                        strokeLinecap="round"
                      />
                    )}
                  </svg>

                  <span
                    className="w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold tabular-nums shadow-inner border border-black/8"
                    style={{
                      backgroundColor: color.hex,
                      color: getReadableInk(color.hex),
                    }}
                  >
                    {colorComplete ? (
                      <Check className="w-4 h-4" strokeWidth={3} />
                    ) : (
                      color.number
                    )}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Zoom Controls + Pixel Drag/Pan Toggle + Real-Time Completion Progress Bar */}
          <div className="flex items-center gap-2 sm:gap-3.5">
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={handleResetZoom}
                aria-label={t('studio.fit')}
                title={t('studio.fit')}
                className="min-h-[40px] min-w-[40px] rounded-xl bg-[#FAF6EF] border border-[#E5DDD0] flex items-center justify-center text-[#545B57] hover:bg-[#EFE8DD] active:scale-95 transition-all"
              >
                <Maximize2 className="w-4 h-4" />
              </button>

              {isPixel && (
                <button
                  type="button"
                  onClick={() =>
                    setPixelDragMode((m) => (m === 'smart' ? 'pan' : 'smart'))
                  }
                  aria-label={
                    pixelDragMode === 'smart'
                      ? t('studio.pixelSwitchToPan')
                      : t('studio.pixelSwitchToPaint')
                  }
                  title={
                    pixelDragMode === 'smart'
                      ? t('studio.pixelModePaint')
                      : t('studio.pixelModePan')
                  }
                  className={`min-h-[40px] min-w-[40px] rounded-xl border flex items-center justify-center active:scale-95 transition-all ${
                    pixelDragMode === 'pan'
                      ? 'bg-[#EFEAF7] border-[#8C65B5] text-[#8C65B5]'
                      : 'bg-[#FAF6EF] border-[#E5DDD0] text-[#545B57] hover:bg-[#EFE8DD]'
                  }`}
                >
                  {pixelDragMode === 'pan' ? (
                    <Hand className="w-4 h-4" />
                  ) : (
                    <Brush className="w-4 h-4" />
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={handleZoomOut}
                aria-label={t('studio.zoomOut')}
                title={t('studio.zoomOut')}
                className="flex min-h-[40px] min-w-[40px] rounded-xl bg-[#FAF6EF] border border-[#E5DDD0] items-center justify-center text-[#545B57] hover:bg-[#EFE8DD] active:scale-95 transition-all"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleZoomIn}
                aria-label={t('studio.zoomIn')}
                title={t('studio.zoomIn')}
                className="flex min-h-[40px] min-w-[40px] rounded-xl bg-[#FAF6EF] border border-[#E5DDD0] items-center justify-center text-[#545B57] hover:bg-[#EFE8DD] active:scale-95 transition-all"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 h-2.5 rounded-full bg-[#EFE9DF] overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#8C65B5] to-[#A882CF] transition-all duration-200"
                style={{ width: `${percent}%` }}
              />
            </div>

            <span className="font-display font-bold text-sm tabular-nums text-[#363B38] min-w-[42px] text-end">
              {percent}%
            </span>

            {isCompleted && (
              <button
                type="button"
                onClick={() => onComplete(artwork, false)}
                className="min-h-[40px] px-3.5 rounded-xl bg-[#8C65B5] hover:bg-[#744E9D] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 max-w-[160px] transition-colors"
              >
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{t('studio.completePreview')}</span>
              </button>
            )}
          </div>
        </div>
      </footer>

      {svgTemplate && (
        <LivingArtFullscreenModal
          open={fullscreenOpen}
          artwork={artwork}
          template={svgTemplate}
          filled={filled}
          regionStyles={regionStyles}
          isPlaying={livingPlaying}
          replayKey={livingReplayKey}
          ambientSoundId={studioAmbientSoundId}
          ambientSoundEnabled={livingSoundEnabled}
          ambientSoundVolume={livingSoundVolume}
          onToggleAmbientSound={() => setLivingSoundEnabled((v) => !v)}
          onChangeAmbientVolume={(v) => {
            setLivingSoundVolume(v);
            livingAmbientAudio.setVolume(v);
          }}
          onTogglePlay={() => setLivingPlaying((v) => !v)}
          onReplay={() => {
            setLivingPlaying(true);
            setLivingReplayKey((k) => k + 1);
          }}
          onClose={() => setFullscreenOpen(false)}
        />
      )}
      <RelaxationAudioPanel
        open={relaxationOpen}
        onClose={() => setRelaxationOpen(false)}
        preferences={relaxationAudio}
        isPremium={isPremium}
        inActiveColoringSession={true}
        onUpdatePreferences={onUpdateRelaxationAudio}
        onToggleSound={onToggleRelaxationSound}
        onSetSoundVolume={onSetRelaxationSoundVolume}
        onNotify={onNotify}
      />

      <HintStatusModal
        open={hintModalOpen}
        onClose={() => setHintModalOpen(false)}
      />
    </div>
  );
};

function getReadableInk(hex: string): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '#363B38';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance < 0.56 ? '#FFFFFF' : '#363B38';
}
