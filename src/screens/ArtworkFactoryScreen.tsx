import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  Cpu,
  Download,
  FileCode2,
  FileJson,
  GitMerge,
  Grid2x2,
  ImagePlus,
  Layers,
  Play,
  ShieldCheck,
  Sliders,
  Sparkles,
  Trash2,
  Upload,
  Wand2,
} from 'lucide-react';
import {
  FactoryCanvasStage,
  StageViewMode,
} from '../components/factory/FactoryCanvasStage';
import cozyFireplaceMasterImg from '../assets/images/cozy_fireplace_illustration_1796840443059.jpg';
import { CATEGORIES } from '../data/categories';
import { WORLD_DIORAMA_IMAGES } from '../data/worldsData';
import {
  downloadArtworkPackageJson,
  downloadPixelSvg,
  downloadRawPixelJson,
  downloadVectorSvg,
} from '../factory/exportPackage';
import {
  FactoryLoaderError,
  LoadedSourceImage,
  loadSourceImageFromFile,
  loadSourceImageFromUrl,
} from '../factory/imageLoader';
import {
  mergePixelPaletteColors,
  runPixelArtworkPipeline,
  updatePixelPaletteColor,
} from '../factory/pixelPipeline';
import {
  validatePixelArtwork,
  validateSvgTemplate,
} from '../factory/qualityValidator';
import {
  CustomArtworkPackage,
  FactoryComplexity,
  FactoryMode,
  FactoryRegionStats,
  PixelFactoryResult,
  PixelFactorySettings,
  PublishFactoryPayload,
  QualityReport,
  VectorFactoryResult,
  VectorFactorySettings,
} from '../factory/types';
import {
  autoMergeTinyRegionsInTemplate,
  mergeSvgTemplateRegions,
  pruneUnusedPaletteColors,
  runVectorArtworkPipeline,
} from '../factory/vectorPipeline';
import { useTranslation } from '../i18n/I18nContext';
import { Artwork, CategoryId, PixelGridSize, SvgCanvasTemplate } from '../types';

type InspectorTab = 'generate' | 'edit' | 'validate' | 'export';

interface ArtworkFactoryScreenProps {
  customPackages: CustomArtworkPackage[];
  onPublishArtwork: (payload: PublishFactoryPayload) => CustomArtworkPackage | null;
  onDeleteCustomArtwork: (artworkId: string) => void;
  onOpenArtwork: (artwork: Artwork) => void;
  onNotify: (msg: string) => void;
}

const SAMPLE_SOURCES = [
  { id: 'cozy-fireplace', labelKey: 'art.cozy-fireplace.title', url: cozyFireplaceMasterImg },
  { id: 'cozy-village', labelKey: 'world.cozy-village.name', url: WORLD_DIORAMA_IMAGES['cozy-village'] },
  { id: 'enchanted-forest', labelKey: 'world.enchanted-forest.name', url: WORLD_DIORAMA_IMAGES['enchanted-forest'] },
  { id: 'dream-city', labelKey: 'world.dream-city.name', url: WORLD_DIORAMA_IMAGES['dream-city'] },
  { id: 'ocean-paradise', labelKey: 'world.ocean-paradise.name', url: WORLD_DIORAMA_IMAGES['ocean-paradise'] },
];

const DEFAULT_VECTOR_SETTINGS: VectorFactorySettings = {
  colorCount: 16,
  minRegionSize: 135,
  boundarySmoothing: 50,
  complexity: 'medium',
  labelSize: 8.0,
  outlineThickness: 0.72,
};

const DEFAULT_PIXEL_SETTINGS: PixelFactorySettings = {
  gridSize: 32,
  colorCount: 16,
  skipBackground: false,
};

export const ArtworkFactoryScreen: React.FC<ArtworkFactoryScreenProps> = ({
  customPackages,
  onPublishArtwork,
  onDeleteCustomArtwork,
  onOpenArtwork,
  onNotify,
}) => {
  const { t } = useTranslation();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const pipelineTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (pipelineTimerRef.current !== null) {
        window.clearTimeout(pipelineTimerRef.current);
        pipelineTimerRef.current = null;
      }
    };
  }, []);

  const [factoryMode, setFactoryMode] = useState<FactoryMode>('vector');
  const [stageView, setStageView] = useState<StageViewMode>('editor');
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('generate');
  const [isProcessing, setIsProcessing] = useState(false);

  // Source image state
  const [sourceImage, setSourceImage] = useState<LoadedSourceImage | null>(null);
  const [activeSampleId, setActiveSampleId] = useState<string | null>(null);

  // Pipeline parameters
  const [vectorSettings, setVectorSettings] = useState<VectorFactorySettings>(
    DEFAULT_VECTOR_SETTINGS
  );
  const [pixelSettings, setPixelSettings] = useState<PixelFactorySettings>(
    DEFAULT_PIXEL_SETTINGS
  );

  // Processing outputs
  const [vectorResult, setVectorResult] = useState<VectorFactoryResult | null>(null);
  const [editableTemplate, setEditableTemplate] = useState<SvgCanvasTemplate | null>(null);
  const [editableStats, setEditableStats] = useState<Record<string, FactoryRegionStats>>({});
  const [pixelResult, setPixelResult] = useState<PixelFactoryResult | null>(null);

  // Interactive editor state
  const [selectedRegionId, setSelectedRegionId] = useState<string | null>(null);
  const [selectedColorNumber, setSelectedColorNumber] = useState<number | null>(null);
  const [mergeSourceRegionId, setMergeSourceRegionId] = useState<string | null>(null);
  const [showOriginalOverlay, setShowOriginalOverlay] = useState(false);
  const [pixelMergeTarget, setPixelMergeTarget] = useState<number | null>(null);

  // Export & publish form state
  const [exportTitle, setExportTitle] = useState(() =>
    t('factory.sample.vectorTitle', { name: t('world.cozy-village.name') })
  );
  const exportSubtitle = '';
  const [exportCategory, setExportCategory] = useState<CategoryId>('cozy-life');
  const [exportVectorMode, setExportVectorMode] = useState<'classic' | 'art'>('classic');
  const [showArchitectureNote, setShowArchitectureNote] = useState(false);

  // Real-time quality validation report
  const qualityReport: QualityReport | null = useMemo(() => {
    if (factoryMode === 'vector' && editableTemplate) {
      return validateSvgTemplate(
        editableTemplate,
        editableStats,
        Math.max(30, Math.round(vectorSettings.minRegionSize * 0.7))
      );
    }
    if (factoryMode === 'pixel' && pixelResult) {
      return validatePixelArtwork(pixelResult.json, pixelResult.decoded);
    }
    return null;
  }, [editableStats, editableTemplate, factoryMode, pixelResult, vectorSettings.minRegionSize]);

  // Execute the real image processing pipeline asynchronously on next animation frame
  const runPipelineForSource = useCallback(
    (
      src: LoadedSourceImage,
      mode: FactoryMode,
      vSettings: VectorFactorySettings,
      pSettings: PixelFactorySettings
    ) => {
      setIsProcessing(true);
      setMergeSourceRegionId(null);
      setSelectedRegionId(null);
      setSelectedColorNumber(null);

      if (pipelineTimerRef.current !== null) {
        window.clearTimeout(pipelineTimerRef.current);
      }

      pipelineTimerRef.current = window.setTimeout(() => {
        pipelineTimerRef.current = null;
        try {
          const templateId = `factory-preview-${Date.now().toString(36)}`;
          if (mode === 'vector') {
            const res = runVectorArtworkPipeline(src.image, templateId, vSettings);
            setVectorResult(res);
            setEditableTemplate(res.template);
            setEditableStats(res.regionStats);
            if (res.template.regions[0]) {
              setSelectedRegionId(res.template.regions[0].id);
            }
          } else {
            const res = runPixelArtworkPipeline(src, templateId, pSettings);
            setPixelResult(res);
            if (res.decoded.palette[0]) {
              setSelectedColorNumber(res.decoded.palette[0].number);
            }
          }
        } catch (err) {
          onNotify(err instanceof FactoryLoaderError ? t(err.i18nKey) : t('factory.error.process'));
        } finally {
          setIsProcessing(false);
        }
      }, 30);
    },
    [onNotify, t]
  );

  // Auto-load the first built-in diorama sample on initial mount so the user sees real results immediately
  useEffect(() => {
    let cancelled = false;
    const sample = SAMPLE_SOURCES[0];
    setActiveSampleId(sample.id);
    loadSourceImageFromUrl(sample.url, `${sample.id}.jpg`)
      .then((loaded) => {
        if (cancelled) return;
        setSourceImage(loaded);
        runPipelineForSource(loaded, 'vector', DEFAULT_VECTOR_SETTINGS, DEFAULT_PIXEL_SETTINGS);
      })
      .catch(() => {
        // User can still import any local image
      });
    return () => {
      cancelled = true;
    };
  }, [runPipelineForSource]);

  const handleFileSelected = async (file: File) => {
    try {
      setIsProcessing(true);
      const loaded = await loadSourceImageFromFile(file);
      setSourceImage(loaded);
      setActiveSampleId(null);
      setVectorResult(null);
      setEditableTemplate(null);
      setEditableStats({});
      setPixelResult(null);
      const cleanName = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
      if (cleanName) setExportTitle(cleanName);
      runPipelineForSource(loaded, factoryMode, vectorSettings, pixelSettings);
    } catch (err) {
      setIsProcessing(false);
      onNotify(err instanceof FactoryLoaderError ? t(err.i18nKey) : t('factory.error.import'));
    }
  };

  const handleLoadSample = async (sample: (typeof SAMPLE_SOURCES)[number]) => {
    try {
      setIsProcessing(true);
      setActiveSampleId(sample.id);
      const sampleLabel = t(sample.labelKey);
      const loaded = await loadSourceImageFromUrl(sample.url, `${sample.id}.jpg`);
      setSourceImage(loaded);
      setVectorResult(null);
      setEditableTemplate(null);
      setEditableStats({});
      setPixelResult(null);
      setExportTitle(
        t(factoryMode === 'pixel' ? 'factory.sample.pixelTitle' : 'factory.sample.vectorTitle', {
          name: sampleLabel,
        })
      );
      runPipelineForSource(loaded, factoryMode, vectorSettings, pixelSettings);
    } catch (err) {
      setIsProcessing(false);
      onNotify(err instanceof FactoryLoaderError ? t(err.i18nKey) : t('factory.error.sampleLoad'));
    }
  };

  const handleSwitchMode = (nextMode: FactoryMode) => {
    setFactoryMode(nextMode);
    setMergeSourceRegionId(null);
    if (sourceImage) {
      if (nextMode === 'pixel' && !pixelResult) {
        runPipelineForSource(sourceImage, 'pixel', vectorSettings, pixelSettings);
      } else if (nextMode === 'vector' && !editableTemplate) {
        runPipelineForSource(sourceImage, 'vector', vectorSettings, pixelSettings);
      }
    }
  };

  // --- Vector Interactive Editor Handlers ---

  const selectedRegion = useMemo(() => {
    if (!editableTemplate || !selectedRegionId) return null;
    return editableTemplate.regions.find((r) => r.id === selectedRegionId) ?? null;
  }, [editableTemplate, selectedRegionId]);

  const handleMoveRegionLabel = useCallback((regionId: string, x: number, y: number) => {
    setEditableTemplate((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        regions: prev.regions.map((r) =>
          r.id === regionId ? { ...r, labelX: x, labelY: y } : r
        ),
      };
    });
  }, []);

  const handleNudgeSelectedLabel = (dx: number, dy: number) => {
    if (!selectedRegion) return;
    handleMoveRegionLabel(
      selectedRegion.id,
      +(Math.max(4, Math.min(396, selectedRegion.labelX + dx))).toFixed(1),
      +(Math.max(4, Math.min(476, selectedRegion.labelY + dy))).toFixed(1)
    );
  };

  const handleReassignRegionColor = (regionId: string, newColorNumber: number) => {
    setEditableTemplate((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        regions: prev.regions.map((r) =>
          r.id === regionId ? { ...r, colorNumber: newColorNumber } : r
        ),
      };
    });
  };

  const handleUpdateVectorPaletteHex = (colorNumber: number, newHex: string) => {
    setEditableTemplate((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        palette: prev.palette.map((p) =>
          p.number === colorNumber ? { ...p, hex: newHex.toUpperCase() } : p
        ),
      };
    });
  };

  const handleUpdateSelectedLabelSize = (nextSize: number) => {
    if (!selectedRegionId) return;
    setEditableTemplate((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        regions: prev.regions.map((r) =>
          r.id === selectedRegionId ? { ...r, labelSize: nextSize } : r
        ),
      };
    });
  };

  const handleMergeRegionTarget = (targetRegionId: string) => {
    if (!editableTemplate || !mergeSourceRegionId) return;
    const { template: merged, regionStats: nextStats } = mergeSvgTemplateRegions(
      editableTemplate,
      editableStats,
      mergeSourceRegionId,
      targetRegionId
    );
    setEditableTemplate(merged);
    setEditableStats(nextStats);
    setSelectedRegionId(targetRegionId);
    setMergeSourceRegionId(null);
    onNotify(t('factory.toast.merged'));
  };

  const handleAutoMergeTiny = () => {
    if (!editableTemplate || !qualityReport || qualityReport.tinyRegionIds.length === 0) return;
    const { template: cleaned, regionStats: nextStats, merged } = autoMergeTinyRegionsInTemplate(
      editableTemplate,
      editableStats,
      qualityReport.tinyRegionIds
    );
    setEditableTemplate(cleaned);
    setEditableStats(nextStats);
    if (selectedRegionId && !cleaned.regions.some((r) => r.id === selectedRegionId)) {
      setSelectedRegionId(cleaned.regions[0]?.id ?? null);
    }
    onNotify(t('factory.toast.autoMerged', { count: merged }));
  };

  const handlePruneUnusedColors = () => {
    if (!editableTemplate) return;
    const pruned = pruneUnusedPaletteColors(editableTemplate);
    setEditableTemplate(pruned);
    onNotify(t('factory.toast.cleanedColors'));
  };

  // --- Pixel Editor Handlers ---

  const handleUpdatePixelHex = (colorNumber: number, newHex: string) => {
    if (!pixelResult) return;
    setPixelResult(updatePixelPaletteColor(pixelResult.json, colorNumber, newHex));
  };

  const handleMergePixelColor = (sourceNum: number, targetNum: number) => {
    if (!pixelResult || sourceNum === targetNum) return;
    const next = mergePixelPaletteColors(pixelResult.decoded, sourceNum, targetNum);
    setPixelResult(next);
    setSelectedColorNumber(next.decoded.palette[0]?.number ?? null);
    setPixelMergeTarget(null);
    onNotify(t('factory.toast.mergedColor'));
  };

  // --- Export & Publish Handlers ---

  const buildCurrentPackagePreview = (): CustomArtworkPackage | null => {
    const cleanTitle = exportTitle.trim() || t('factory.export.defaultTitle');
    if (factoryMode === 'vector' && editableTemplate) {
      const vectorSub =
        exportSubtitle.trim() ||
        t('factory.export.vectorSubtitle', {
          regions: editableTemplate.regions.length,
          colors: editableTemplate.palette.length,
        });
      return {
        schemaVersion: 1,
        exportedAt: Date.now(),
        generator: 'Colorlune Artwork Factory',
        artwork: {
          id: editableTemplate.id,
          titleKey: cleanTitle,
          subtitleKey: vectorSub,
          customTitle: cleanTitle,
          customSubtitle: vectorSub,
          categoryId: exportCategory,
          mode: exportVectorMode,
          canvasType: 'svg',
          templateId: editableTemplate.id,
          accentTint: '#EFEAF7',
          estimatedMinutes: Math.max(4, Math.round(editableTemplate.regions.length / 14)),
          difficulty: vectorSettings.complexity,
        },
        svgTemplate: editableTemplate,
      };
    }
    if (factoryMode === 'pixel' && pixelResult) {
      const pixelSub =
        exportSubtitle.trim() ||
        t('factory.export.pixelSubtitle', { size: pixelResult.json.size });
      return {
        schemaVersion: 1,
        exportedAt: Date.now(),
        generator: 'Colorlune Artwork Factory',
        artwork: {
          id: pixelResult.json.id,
          titleKey: cleanTitle,
          subtitleKey: pixelSub,
          customTitle: cleanTitle,
          customSubtitle: pixelSub,
          categoryId: exportCategory,
          mode: 'pixel',
          canvasType: 'pixel',
          templateId: pixelResult.json.id,
          gridSize: pixelResult.json.size,
          accentTint: '#EFEAF7',
          estimatedMinutes: pixelResult.json.size <= 32 ? 6 : 14,
          difficulty: pixelResult.json.size <= 16 ? 'calm' : pixelResult.json.size <= 32 ? 'medium' : 'detailed',
        },
        pixelJson: pixelResult.json,
      };
    }
    return null;
  };

  const handlePublishAndPlay = () => {
    if (qualityReport && !qualityReport.valid) {
      setInspectorTab('validate');
      onNotify(t('factory.toast.fixErrorsFirst'));
      return;
    }

    const pkg = onPublishArtwork({
      title: exportTitle,
      subtitle: exportSubtitle,
      categoryId: exportCategory,
      mode: factoryMode === 'pixel' ? 'pixel' : exportVectorMode,
      svgTemplate: factoryMode === 'vector' ? editableTemplate ?? undefined : undefined,
      pixelJson: factoryMode === 'pixel' ? pixelResult?.json : undefined,
    });

    if (pkg) {
      onNotify(t('factory.toast.published'));
      onOpenArtwork(pkg.artwork);
    }
  };

  const handleDownloadJson = () => {
    if (factoryMode === 'pixel' && pixelResult) {
      downloadRawPixelJson(pixelResult.json, exportTitle);
      onNotify(t('factory.toast.exportedJson'));
      return;
    }
    const pkg = buildCurrentPackagePreview();
    if (!pkg) return;
    downloadArtworkPackageJson(pkg);
    onNotify(t('factory.toast.exportedJson'));
  };

  const handleDownloadSvg = (colored: boolean) => {
    if (factoryMode === 'vector' && editableTemplate) {
      downloadVectorSvg(editableTemplate, exportTitle, colored);
      onNotify(t('factory.toast.exportedSvg'));
    } else if (factoryMode === 'pixel' && pixelResult) {
      downloadPixelSvg(pixelResult.decoded, exportTitle, colored ? 'colored' : 'numbered');
      onNotify(t('factory.toast.exportedSvg'));
    }
  };

  const inspectorTabs: { id: InspectorTab; label: string; icon: React.ComponentType<{ className?: string }>; badge?: number }[] = [
    { id: 'generate', label: t('factory.tab.generate'), icon: Sliders },
    { id: 'edit', label: t('factory.tab.edit'), icon: Wand2 },
    {
      id: 'validate',
      label: t('factory.tab.validate'),
      icon: ShieldCheck,
      badge: qualityReport ? qualityReport.errorCount + qualityReport.warningCount : undefined,
    },
    { id: 'export', label: t('factory.tab.export'), icon: Download },
  ];

  const processingMs =
    factoryMode === 'vector' ? vectorResult?.processingMs ?? 0 : pixelResult?.processingMs ?? 0;

  return (
    <div className="pt-3 md:pt-6 pb-8 space-y-5">
      {/* Header & Mode Switcher */}
      <section className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl md:text-3xl font-bold text-[#363B38] tracking-tight">
            {t('factory.title')}
          </h1>
          <p className="text-sm text-[#6B726E] mt-1 max-w-2xl">{t('factory.subtitle')}</p>
        </div>

        <div className="inline-flex p-1 rounded-2xl bg-[#EFE9DF] border border-[#E5DDD0] self-start md:self-auto">
          <button
            type="button"
            onClick={() => handleSwitchMode('vector')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-all ${
              factoryMode === 'vector'
                ? 'bg-[#8C65B5] text-white shadow-cozy-sm'
                : 'text-[#5A615D] hover:text-[#363B38]'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>{t('factory.mode.vector')}</span>
          </button>
          <button
            type="button"
            onClick={() => handleSwitchMode('pixel')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-all ${
              factoryMode === 'pixel'
                ? 'bg-[#8C65B5] text-white shadow-cozy-sm'
                : 'text-[#5A615D] hover:text-[#363B38]'
            }`}
          >
            <Grid2x2 className="w-3.5 h-3.5" />
            <span>{t('factory.mode.pixel')}</span>
          </button>
        </div>
      </section>

      {/* Source Import Bar + Quick Sample Starters */}
      <section className="rounded-[24px] bg-[#FFFDF9] border border-[#EAE2D6] p-4 shadow-cozy-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/svg+xml,.png,.jpg,.jpeg,.svg"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleFileSelected(file);
                e.target.value = '';
              }}
            />

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[44px] px-4 py-2.5 rounded-2xl bg-[#8C65B5] hover:bg-[#744E9D] text-white text-xs font-semibold inline-flex items-center gap-2 shadow-cozy-sm transition-colors shrink-0"
            >
              <Upload className="w-4 h-4" />
              <span>{t('factory.import.button')}</span>
            </button>

            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#363B38] truncate">
                {sourceImage ? sourceImage.name : t('factory.import.hint')}
              </p>
              <p className="text-[11px] text-[#7A817D]">
                {sourceImage
                  ? `${sourceImage.naturalWidth} × ${sourceImage.naturalHeight} px • PNG / JPG / SVG`
                  : t('factory.import.formats')}
              </p>
            </div>
          </div>

          {/* 1-Tap Local Sample Illustrations */}
          <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
            <span className="text-[11px] font-semibold text-[#7A817D] shrink-0 flex items-center gap-1">
              <ImagePlus className="w-3.5 h-3.5 text-[#8C65B5]" />
              {t('factory.import.samples')}
            </span>
            {SAMPLE_SOURCES.map((sample) => {
              const active = activeSampleId === sample.id;
              const sampleLabel = t(sample.labelKey);
              return (
                <button
                  key={sample.id}
                  type="button"
                  onClick={() => handleLoadSample(sample)}
                  className={`shrink-0 ps-1.5 pe-3 py-1 rounded-xl border text-xs font-semibold inline-flex items-center gap-2 transition-colors ${
                    active
                      ? 'bg-[#EFEAF7] border-[#C7BCD9] text-[#5F3F86]'
                      : 'bg-[#FAF6EF] border-[#E7DFD3] text-[#545B57] hover:border-[#C7BCD9]'
                  }`}
                >
                  <img
                    src={sample.url}
                    alt={sampleLabel}
                    className="w-6 h-6 rounded-lg object-cover"
                  />
                  <span>{sampleLabel}</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Main 2-Column Studio Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.25fr)_minmax(340px,0.92fr)] gap-5 items-start">
        {/* Left: Interactive Canvas Stage & Summary Metrics */}
        <div className="space-y-3">
          <FactoryCanvasStage
            mode={factoryMode}
            viewMode={stageView}
            onViewModeChange={setStageView}
            template={editableTemplate}
            regionStats={editableStats}
            pixelDecoded={pixelResult?.decoded ?? null}
            qualityReport={qualityReport}
            selectedRegionId={selectedRegionId}
            selectedColorNumber={selectedColorNumber}
            mergeSourceRegionId={mergeSourceRegionId}
            showOriginalOverlay={showOriginalOverlay}
            quantizedDataUrl={vectorResult?.quantizedDataUrl ?? null}
            isProcessing={isProcessing}
            onSelectRegion={(id) => {
              setSelectedRegionId(id);
              if (id && inspectorTab === 'generate') {
                setInspectorTab('edit');
              }
            }}
            onSelectColorNumber={(num) => {
              setSelectedColorNumber((prev) => (prev === num ? null : num));
            }}
            onMergeRegionTarget={handleMergeRegionTarget}
            onMoveRegionLabel={handleMoveRegionLabel}
          />

          {/* Compact Pipeline Metrics Strip */}
          {qualityReport && (
            <div className="grid grid-cols-4 gap-2.5">
              <div className="rounded-2xl bg-[#FFFDF9] border border-[#EAE2D6] px-3 py-2.5 text-center">
                <p className="text-[11px] font-medium text-[#7A817D]">
                  {factoryMode === 'vector' ? t('factory.stat.regions') : t('factory.stat.pixels')}
                </p>
                <p className="text-base font-bold text-[#363B38] tabular-nums mt-0.5">
                  {qualityReport.totalRegions}
                </p>
              </div>
              <div className="rounded-2xl bg-[#FFFDF9] border border-[#EAE2D6] px-3 py-2.5 text-center">
                <p className="text-[11px] font-medium text-[#7A817D]">{t('factory.stat.colors')}</p>
                <p className="text-base font-bold text-[#363B38] tabular-nums mt-0.5">
                  {qualityReport.usedColors}
                </p>
              </div>
              <div className="rounded-2xl bg-[#FFFDF9] border border-[#EAE2D6] px-3 py-2.5 text-center">
                <p className="text-[11px] font-medium text-[#7A817D]">{t('factory.stat.quality')}</p>
                <p
                  className={`text-base font-bold tabular-nums mt-0.5 ${
                    qualityReport.valid && qualityReport.score >= 85
                      ? 'text-[#4C7A47]'
                      : qualityReport.valid
                        ? 'text-[#B37524]'
                        : 'text-[#C64848]'
                  }`}
                >
                  {qualityReport.score}/100
                </p>
              </div>
              <div className="rounded-2xl bg-[#FFFDF9] border border-[#EAE2D6] px-3 py-2.5 text-center">
                <p className="text-[11px] font-medium text-[#7A817D]">{t('factory.stat.time')}</p>
                <p className="text-base font-bold text-[#363B38] tabular-nums mt-0.5">
                  {processingMs}ms
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Right: Tabbed Studio Inspector */}
        <aside className="rounded-[26px] bg-[#FFFDF9] border border-[#EAE2D6] shadow-cozy-md overflow-hidden">
          <div className="grid grid-cols-4 border-b border-[#EFE8DC] bg-[#FAF6EF]/70 p-1.5 gap-1">
            {inspectorTabs.map((tab) => {
              const Icon = tab.icon;
              const active = inspectorTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setInspectorTab(tab.id)}
                  className={`relative py-2 px-1.5 rounded-xl text-[11px] font-semibold flex flex-col items-center justify-center gap-1 transition-colors ${
                    active
                      ? 'bg-[#FFFDF9] text-[#8C65B5] shadow-cozy-sm border border-[#E7DFD3]'
                      : 'text-[#666D69] hover:text-[#363B38]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate max-w-full">{tab.label}</span>
                  {tab.badge !== undefined && tab.badge > 0 && (
                    <span className="absolute top-1 end-1.5 min-w-[16px] h-4 px-1 rounded-full bg-[#F2C1AF] text-[#6B2D1F] text-[10px] font-bold flex items-center justify-center">
                      {tab.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="p-4 space-y-4 max-h-[600px] overflow-y-auto">
            {/* TAB 1: GENERATE CONTROLS */}
            {inspectorTab === 'generate' && (
              <div className="space-y-4">
                {factoryMode === 'vector' ? (
                  <>
                    {/* Complexity Presets */}
                    <div>
                      <label className="text-xs font-semibold text-[#363B38] block mb-2">
                        {t('factory.ctrl.complexity')}
                      </label>
                      <div className="grid grid-cols-3 gap-2">
                        {(['calm', 'medium', 'detailed'] as FactoryComplexity[]).map((level) => {
                          const active = vectorSettings.complexity === level;
                          return (
                            <button
                              key={level}
                              type="button"
                              onClick={() =>
                                setVectorSettings((s) => ({
                                  ...s,
                                  complexity: level,
                                  minRegionSize:
                                    level === 'calm' ? 195 : level === 'medium' ? 135 : 92,
                                  colorCount:
                                    level === 'calm' ? 12 : level === 'medium' ? 18 : 24,
                                  labelSize:
                                    level === 'calm' ? 9.0 : level === 'medium' ? 8.0 : 7.2,
                                  outlineThickness:
                                    level === 'calm' ? 0.82 : level === 'medium' ? 0.72 : 0.62,
                                }))
                              }
                              className={`py-2 px-2 rounded-xl text-xs font-semibold border transition-colors ${
                                active
                                  ? 'bg-[#EFEAF7] border-[#8C65B5] text-[#5F3F86]'
                                  : 'bg-[#FAF6EF] border-[#E7DFD3] text-[#5A615D] hover:border-[#C7BCD9]'
                              }`}
                            >
                              {t(`difficulty.${level}`)}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Number of Colors: 8-64 */}
                    <div>
                      <div className="flex items-center justify-between text-xs mb-1.5">
                        <span className="font-semibold text-[#363B38]">
                          {t('factory.ctrl.colors')}
                        </span>
                        <span className="font-bold text-[#8C65B5] tabular-nums">
                          {vectorSettings.colorCount}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={8}
                        max={64}
                        step={1}
                        value={vectorSettings.colorCount}
                        onChange={(e) =>
                          setVectorSettings((s) => ({ ...s, colorCount: Number(e.target.value) }))
                        }
                        className="w-full accent-[#8C65B5]"
                      />
                      <div className="flex justify-between text-[10px] text-[#8B928E]">
                        <span>8</span>
                        <span>32</span>
                        <span>64</span>
                      </div>
                    </div>

                    {/* Minimum Region Size */}
                    <div>
                      <div className="flex items-center justify-between text-xs mb-1.5">
                        <span className="font-semibold text-[#363B38]">
                          {t('factory.ctrl.minRegion')}
                        </span>
                        <span className="font-bold text-[#8C65B5] tabular-nums">
                          {vectorSettings.minRegionSize} {t('factory.stat.pxUnit')}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={8}
                        max={300}
                        step={2}
                        value={vectorSettings.minRegionSize}
                        onChange={(e) =>
                          setVectorSettings((s) => ({
                            ...s,
                            minRegionSize: Number(e.target.value),
                          }))
                        }
                        className="w-full accent-[#8C65B5]"
                      />
                    </div>

                    {/* Boundary Smoothing */}
                    <div>
                      <div className="flex items-center justify-between text-xs mb-1.5">
                        <span className="font-semibold text-[#363B38]">
                          {t('factory.ctrl.smoothing')}
                        </span>
                        <span className="font-bold text-[#8C65B5] tabular-nums">
                          {vectorSettings.boundarySmoothing}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        step={5}
                        value={vectorSettings.boundarySmoothing}
                        onChange={(e) =>
                          setVectorSettings((s) => ({
                            ...s,
                            boundarySmoothing: Number(e.target.value),
                          }))
                        }
                        className="w-full accent-[#8C65B5]"
                      />
                    </div>

                    {/* Label Size & Outline Thickness */}
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <div className="flex items-center justify-between text-xs mb-1.5">
                          <span className="font-semibold text-[#363B38]">
                            {t('factory.ctrl.labelSize')}
                          </span>
                          <span className="font-bold text-[#8C65B5] tabular-nums">
                            {vectorSettings.labelSize}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={4}
                          max={14}
                          step={0.5}
                          value={vectorSettings.labelSize}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            setVectorSettings((s) => ({ ...s, labelSize: val }));
                            setEditableTemplate((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    regions: prev.regions.map((r) => {
                                      const radius = editableStats[r.id]?.inscribedRadius;
                                      const clamped =
                                        radius !== undefined
                                          ? +Math.max(2.4, Math.min(val, radius * 1.05)).toFixed(1)
                                          : val;
                                      return { ...r, labelSize: clamped };
                                    }),
                                  }
                                : prev
                            );
                          }}
                          className="w-full accent-[#8C65B5]"
                        />
                      </div>

                      <div>
                        <div className="flex items-center justify-between text-xs mb-1.5">
                          <span className="font-semibold text-[#363B38]">
                            {t('factory.ctrl.outline')}
                          </span>
                          <span className="font-bold text-[#8C65B5] tabular-nums">
                            {vectorSettings.outlineThickness.toFixed(1)}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0.3}
                          max={2.4}
                          step={0.1}
                          value={vectorSettings.outlineThickness}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            setVectorSettings((s) => ({ ...s, outlineThickness: val }));
                            setEditableTemplate((prev) =>
                              prev ? { ...prev, outlineWidth: val } : prev
                            );
                          }}
                          className="w-full accent-[#8C65B5]"
                        />
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    {/* Pixel Grid Size */}
                    <div>
                      <label className="text-xs font-semibold text-[#363B38] block mb-2">
                        {t('factory.ctrl.pixelGrid')}
                      </label>
                      <div className="grid grid-cols-4 gap-2">
                        {([16, 32, 64, 128] as PixelGridSize[]).map((sz) => {
                          const active = pixelSettings.gridSize === sz;
                          return (
                            <button
                              key={sz}
                              type="button"
                              onClick={() => setPixelSettings((s) => ({ ...s, gridSize: sz }))}
                              className={`py-2 rounded-xl text-xs font-bold border transition-colors tabular-nums ${
                                active
                                  ? 'bg-[#EFEAF7] border-[#8C65B5] text-[#5F3F86]'
                                  : 'bg-[#FAF6EF] border-[#E7DFD3] text-[#5A615D] hover:border-[#C7BCD9]'
                              }`}
                            >
                              {sz}×{sz}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Pixel Number of Colors */}
                    <div>
                      <div className="flex items-center justify-between text-xs mb-1.5">
                        <span className="font-semibold text-[#363B38]">
                          {t('factory.ctrl.colors')}
                        </span>
                        <span className="font-bold text-[#8C65B5] tabular-nums">
                          {pixelSettings.colorCount}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={8}
                        max={64}
                        step={1}
                        value={pixelSettings.colorCount}
                        onChange={(e) =>
                          setPixelSettings((s) => ({ ...s, colorCount: Number(e.target.value) }))
                        }
                        className="w-full accent-[#8C65B5]"
                      />
                    </div>

                    {/* Transparent Background Toggle */}
                    <label className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-[#FAF6EF] border border-[#EAE2D6] cursor-pointer">
                      <div>
                        <p className="text-xs font-semibold text-[#363B38]">
                          {t('factory.ctrl.skipBg')}
                        </p>
                        <p className="text-[11px] text-[#7A817D]">
                          {t('factory.ctrl.skipBgDesc')}
                        </p>
                      </div>
                      <input
                        type="checkbox"
                        checked={pixelSettings.skipBackground}
                        onChange={(e) =>
                          setPixelSettings((s) => ({ ...s, skipBackground: e.target.checked }))
                        }
                        className="w-4 h-4 accent-[#8C65B5]"
                      />
                    </label>
                  </>
                )}

                <button
                  type="button"
                  disabled={!sourceImage || isProcessing}
                  onClick={() => {
                    if (sourceImage) {
                      runPipelineForSource(
                        sourceImage,
                        factoryMode,
                        vectorSettings,
                        pixelSettings
                      );
                    }
                  }}
                  className="w-full min-h-[46px] rounded-2xl bg-[#8C65B5] hover:bg-[#744E9D] disabled:opacity-50 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-cozy-sm transition-colors"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>{t('factory.action.generate')}</span>
                </button>
              </div>
            )}

            {/* TAB 2: INTERACTIVE EDITOR */}
            {inspectorTab === 'edit' && (
              <div className="space-y-4">
                {factoryMode === 'vector' && editableTemplate ? (
                  <>
                    {/* Overlay toggle */}
                    <label className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#FAF6EF] border border-[#EAE2D6] text-xs font-semibold text-[#545B57] cursor-pointer">
                      <span>{t('factory.editor.showQuantized')}</span>
                      <input
                        type="checkbox"
                        checked={showOriginalOverlay}
                        onChange={(e) => setShowOriginalOverlay(e.target.checked)}
                        className="w-4 h-4 accent-[#8C65B5]"
                      />
                    </label>

                    {/* Selected Region Inspector */}
                    {selectedRegion ? (
                      <div className="rounded-2xl bg-[#FAF6EF] border border-[#E6DDD0] p-3.5 space-y-3">
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="text-xs font-bold text-[#363B38]">
                              {t('factory.editor.selectedRegion', { id: selectedRegion.id })}
                            </p>
                            <p className="text-[11px] text-[#7A817D] tabular-nums">
                              {editableStats[selectedRegion.id]?.areaPx ?? 0} {t('factory.stat.pxUnit')} • (
                              {selectedRegion.labelX}, {selectedRegion.labelY})
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setMergeSourceRegionId((prev) =>
                                prev === selectedRegion.id ? null : selectedRegion.id
                              )
                            }
                            className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1 transition-colors ${
                              mergeSourceRegionId === selectedRegion.id
                                ? 'bg-[#F2C1AF] text-[#6B2D1F]'
                                : 'bg-[#FFFDF9] border border-[#DCD2C4] text-[#363B38] hover:border-[#8C65B5]'
                            }`}
                          >
                            <GitMerge className="w-3.5 h-3.5" />
                            <span>
                              {mergeSourceRegionId === selectedRegion.id
                                ? t('factory.editor.cancelMerge')
                                : t('factory.editor.merge')}
                            </span>
                          </button>
                        </div>

                        {/* Reassign Region Color */}
                        <div>
                          <p className="text-[11px] font-semibold text-[#5A615D] mb-1.5">
                            {t('factory.editor.assignColor')}
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            {editableTemplate.palette.map((sw) => {
                              const isAssigned = selectedRegion.colorNumber === sw.number;
                              return (
                                <button
                                  key={sw.number}
                                  type="button"
                                  onClick={() =>
                                    handleReassignRegionColor(selectedRegion.id, sw.number)
                                  }
                                  className={`w-7 h-7 rounded-lg text-[10px] font-bold flex items-center justify-center border-2 transition-transform ${
                                    isAssigned
                                      ? 'border-[#8C65B5] scale-110 shadow-cozy-sm'
                                      : 'border-white/90 hover:scale-105'
                                  }`}
                                  style={{ backgroundColor: sw.hex }}
                                  title={`#${sw.number} ${sw.name}`}
                                >
                                  <span className="bg-[#FFFDF9]/85 text-[#363B38] px-1 rounded">
                                    {sw.number}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Label Reposition Controls */}
                        <div className="pt-1 border-t border-[#E9E0D3] flex items-center justify-between gap-2">
                          <div>
                            <p className="text-[11px] font-semibold text-[#5A615D]">
                              {t('factory.editor.labelPos')}
                            </p>
                            <p className="text-[10px] text-[#838A86]">
                              {t('factory.editor.dragHint')}
                            </p>
                          </div>
                          <div className="flex items-center gap-1" dir="ltr">
                            <button
                              type="button"
                              onClick={() => handleNudgeSelectedLabel(-3, 0)}
                              aria-label={t('factory.editor.nudgeLeft')}
                              className="w-7 h-7 rounded-lg bg-[#FFFDF9] border border-[#E2D8C9] flex items-center justify-center text-[#545B57]"
                            >
                              <ArrowLeft className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleNudgeSelectedLabel(0, -3)}
                              aria-label={t('factory.editor.nudgeUp')}
                              className="w-7 h-7 rounded-lg bg-[#FFFDF9] border border-[#E2D8C9] flex items-center justify-center text-[#545B57]"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleNudgeSelectedLabel(0, 3)}
                              aria-label={t('factory.editor.nudgeDown')}
                              className="w-7 h-7 rounded-lg bg-[#FFFDF9] border border-[#E2D8C9] flex items-center justify-center text-[#545B57]"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleNudgeSelectedLabel(3, 0)}
                              aria-label={t('factory.editor.nudgeRight')}
                              className="w-7 h-7 rounded-lg bg-[#FFFDF9] border border-[#E2D8C9] flex items-center justify-center text-[#545B57]"
                            >
                              <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {/* Individual Region Label Size */}
                        <div className="flex items-center gap-3">
                          <span className="text-[11px] font-semibold text-[#5A615D] shrink-0">
                            {t('factory.ctrl.labelSize')}
                          </span>
                          <input
                            type="range"
                            min={5}
                            max={16}
                            step={0.5}
                            value={selectedRegion.labelSize ?? 9}
                            onChange={(e) => handleUpdateSelectedLabelSize(Number(e.target.value))}
                            className="flex-1 accent-[#8C65B5]"
                          />
                          <span className="text-[11px] font-bold text-[#8C65B5] tabular-nums w-6 text-end">
                            {selectedRegion.labelSize ?? 9}
                          </span>
                        </div>
                      </div>
                    ) : (
                      <p className="text-xs text-[#7A817D] p-3 rounded-2xl bg-[#FAF6EF] border border-[#EAE2D6]">
                        {t('factory.editor.tapRegionHint')}
                      </p>
                    )}

                    {/* Palette Color Correction List */}
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <p className="text-xs font-bold text-[#363B38]">
                          {t('factory.editor.paletteTitle', {
                            count: editableTemplate.palette.length,
                          })}
                        </p>
                        {selectedColorNumber !== null && (
                          <button
                            type="button"
                            onClick={() => setSelectedColorNumber(null)}
                            className="text-[11px] font-semibold text-[#8C65B5]"
                          >
                            {t('factory.editor.clearFilter')}
                          </button>
                        )}
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        {editableTemplate.palette.map((sw) => {
                          const count = editableTemplate.regions.filter(
                            (r) => r.colorNumber === sw.number
                          ).length;
                          const active = selectedColorNumber === sw.number;
                          return (
                            <div
                              key={sw.number}
                              className={`flex items-center justify-between gap-2 p-2 rounded-xl border transition-colors ${
                                active
                                  ? 'bg-[#EFEAF7] border-[#8C65B5]'
                                  : 'bg-[#FAF6EF] border-[#EAE2D6]'
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() =>
                                  setSelectedColorNumber((prev) =>
                                    prev === sw.number ? null : sw.number
                                  )
                                }
                                className="flex items-center gap-2 min-w-0 flex-1 text-start"
                              >
                                <span className="text-[11px] font-bold text-[#5A615D] w-4 tabular-nums">
                                  {sw.number}
                                </span>
                                <span className="text-[11px] font-semibold text-[#363B38] truncate">
                                  {sw.name}
                                </span>
                                <span className="text-[10px] text-[#838A86] tabular-nums">
                                  ({count})
                                </span>
                              </button>
                              <input
                                type="color"
                                value={sw.hex}
                                onChange={(e) =>
                                  handleUpdateVectorPaletteHex(sw.number, e.target.value)
                                }
                                aria-label={t('factory.editor.editColorAria', { num: sw.number })}
                                className="w-7 h-7 rounded-lg border border-[#D9D0C3] cursor-pointer bg-transparent p-0.5 shrink-0"
                              />
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </>
                ) : factoryMode === 'pixel' && pixelResult ? (
                  <div className="space-y-3">
                    <p className="text-xs text-[#6B726E]">{t('factory.editor.pixelPaletteHint')}</p>
                    <div className="space-y-2">
                      {pixelResult.decoded.palette.map((sw) => {
                        const pxCount = pixelResult.decoded.countsByColor[sw.number] ?? 0;
                        const isSelected = selectedColorNumber === sw.number;
                        return (
                          <div
                            key={sw.number}
                            className={`flex items-center justify-between gap-2 p-2.5 rounded-xl border ${
                              isSelected
                                ? 'bg-[#EFEAF7] border-[#8C65B5]'
                                : 'bg-[#FAF6EF] border-[#EAE2D6]'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                if (pixelMergeTarget !== null && pixelMergeTarget !== sw.number) {
                                  handleMergePixelColor(pixelMergeTarget, sw.number);
                                  return;
                                }
                                setSelectedColorNumber(isSelected ? null : sw.number);
                              }}
                              className="flex items-center gap-2 min-w-0 flex-1 text-start"
                            >
                              <span className="w-6 h-6 rounded-lg bg-[#FFFDF9] border border-[#E5DDD0] text-[11px] font-bold flex items-center justify-center tabular-nums">
                                {sw.number}
                              </span>
                              <div className="min-w-0">
                                <p className="text-xs font-semibold text-[#363B38] truncate">
                                  {sw.name}
                                </p>
                                <p className="text-[10px] text-[#7A817D] tabular-nums">
                                  {pxCount} px
                                </p>
                              </div>
                            </button>

                            <div className="flex items-center gap-1.5">
                              {pixelResult.decoded.palette.length > 2 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setPixelMergeTarget((prev) =>
                                      prev === sw.number ? null : sw.number
                                    )
                                  }
                                  className={`px-2 py-1 rounded-lg text-[10px] font-semibold border ${
                                    pixelMergeTarget === sw.number
                                      ? 'bg-[#F2C1AF] border-[#E09981] text-[#6B2D1F]'
                                      : 'bg-[#FFFDF9] border-[#E2D8C9] text-[#5A615D]'
                                  }`}
                                >
                                  {pixelMergeTarget === sw.number
                                    ? t('factory.editor.pickTarget')
                                    : t('factory.editor.merge')}
                                </button>
                              )}
                              <input
                                type="color"
                                value={sw.hex}
                                onChange={(e) => handleUpdatePixelHex(sw.number, e.target.value)}
                                aria-label={t('factory.editor.editPixelColorAria', {
                                  num: sw.number,
                                })}
                                className="w-7 h-7 rounded-lg border border-[#D9D0C3] cursor-pointer bg-transparent p-0.5"
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-[#7A817D]">{t('factory.stage.emptyBody')}</p>
                )}
              </div>
            )}

            {/* TAB 3: QUALITY VALIDATION */}
            {inspectorTab === 'validate' && (
              <div className="space-y-4">
                {qualityReport ? (
                  <>
                    <div
                      className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 ${
                        qualityReport.valid
                          ? 'bg-[#EAF2E8] border-[#C9DEC5] text-[#2F532C]'
                          : 'bg-[#FCEBE8] border-[#F0C6BF] text-[#7D2B22]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        {qualityReport.valid ? (
                          <CheckCircle2 className="w-5 h-5 shrink-0" />
                        ) : (
                          <AlertCircle className="w-5 h-5 shrink-0" />
                        )}
                        <div>
                          <p className="text-xs font-bold">
                            {qualityReport.valid
                              ? t('factory.val.passed')
                              : t('factory.val.needsFix')}
                          </p>
                          <p className="text-[11px] opacity-85">
                            {t('factory.val.summary', {
                              errors: qualityReport.errorCount,
                              warnings: qualityReport.warningCount,
                            })}
                          </p>
                        </div>
                      </div>
                      <span className="text-lg font-extrabold tabular-nums">
                        {qualityReport.score}
                      </span>
                    </div>

                    {/* 1-Click Auto-Fix Actions */}
                    {factoryMode === 'vector' &&
                      (qualityReport.tinyRegionIds.length > 0 ||
                        qualityReport.unusedColorNumbers.length > 0) && (
                        <div className="flex flex-wrap gap-2">
                          {qualityReport.tinyRegionIds.length > 0 && (
                            <button
                              type="button"
                              onClick={handleAutoMergeTiny}
                              className="px-3 py-2 rounded-xl bg-[#8C65B5] text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-cozy-sm"
                            >
                              <GitMerge className="w-3.5 h-3.5" />
                              <span>
                                {t('factory.val.fixTiny', {
                                  count: qualityReport.tinyRegionIds.length,
                                })}
                              </span>
                            </button>
                          )}
                          {qualityReport.unusedColorNumbers.length > 0 && (
                            <button
                              type="button"
                              onClick={handlePruneUnusedColors}
                              className="px-3 py-2 rounded-xl bg-[#FAF6EF] border border-[#DDD4C7] text-[#363B38] text-xs font-semibold inline-flex items-center gap-1.5"
                            >
                              <Sparkles className="w-3.5 h-3.5 text-[#8C65B5]" />
                              <span>
                                {t('factory.val.cleanColors', {
                                  count: qualityReport.unusedColorNumbers.length,
                                })}
                              </span>
                            </button>
                          )}
                        </div>
                      )}

                    {/* Issue List */}
                    {qualityReport.issues.length === 0 ? (
                      <div className="p-4 rounded-2xl bg-[#FAF6EF] border border-[#EAE2D6] text-center">
                        <p className="text-xs font-semibold text-[#363B38]">
                          {t('factory.val.allClear')}
                        </p>
                        <p className="text-[11px] text-[#7A817D] mt-1">
                          {t('factory.val.allClearSub')}
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {qualityReport.issues.slice(0, 40).map((issue) => (
                          <button
                            key={issue.id}
                            type="button"
                            onClick={() => {
                              if (issue.regionId) {
                                setStageView('editor');
                                setSelectedRegionId(issue.regionId);
                                setInspectorTab('edit');
                              } else if (issue.colorNumber !== undefined) {
                                setSelectedColorNumber(issue.colorNumber);
                              }
                            }}
                            className="w-full text-start p-2.5 rounded-xl bg-[#FAF6EF] hover:bg-[#F3ECE2] border border-[#EAE2D6] flex items-start gap-2.5 transition-colors"
                          >
                            {issue.severity === 'error' ? (
                              <AlertCircle className="w-4 h-4 text-[#C64848] shrink-0 mt-0.5" />
                            ) : (
                              <AlertTriangle className="w-4 h-4 text-[#C98527] shrink-0 mt-0.5" />
                            )}
                            <div className="min-w-0">
                              <p className="text-xs font-medium text-[#363B38]">
                                {issue.messageKey
                                  ? t(issue.messageKey, issue.messageParams)
                                  : issue.message}
                              </p>
                              <p className="text-[10px] font-semibold text-[#8A918D] mt-0.5">
                                {issue.code}
                              </p>
                            </div>
                          </button>
                        ))}
                      </div>
                    )}
                  </>
                ) : (
                  <p className="text-xs text-[#7A817D]">{t('factory.stage.emptyBody')}</p>
                )}
              </div>
            )}

            {/* TAB 4: EXPORT & PUBLISH */}
            {inspectorTab === 'export' && (
              <div className="space-y-4">
                <div className="space-y-3">
                  <div>
                    <label className="text-xs font-semibold text-[#363B38] block mb-1">
                      {t('factory.export.titleLabel')}
                    </label>
                    <input
                      type="text"
                      value={exportTitle}
                      onChange={(e) => setExportTitle(e.target.value)}
                      placeholder={t('factory.export.titlePlaceholder')}
                      className="w-full px-3 py-2 rounded-xl bg-[#FAF6EF] border border-[#E5DDD0] text-sm text-[#363B38] focus:outline-none focus:border-[#8C65B5]"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-[#363B38] block mb-1">
                      {t('factory.export.categoryLabel')}
                    </label>
                    <select
                      value={exportCategory}
                      onChange={(e) => setExportCategory(e.target.value as CategoryId)}
                      className="w-full px-3 py-2 rounded-xl bg-[#FAF6EF] border border-[#E5DDD0] text-sm text-[#363B38] focus:outline-none focus:border-[#8C65B5]"
                    >
                      {CATEGORIES.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {t(cat.nameKey)}
                        </option>
                      ))}
                    </select>
                  </div>

                  {factoryMode === 'vector' && (
                    <div>
                      <label className="text-xs font-semibold text-[#363B38] block mb-1.5">
                        {t('factory.export.engineMode')}
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        {(['classic', 'art'] as const).map((m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() => setExportVectorMode(m)}
                            className={`py-2 rounded-xl text-xs font-semibold border transition-colors ${
                              exportVectorMode === m
                                ? 'bg-[#EFEAF7] border-[#8C65B5] text-[#5F3F86]'
                                : 'bg-[#FAF6EF] border-[#E7DFD3] text-[#5A615D]'
                            }`}
                          >
                            {t(`mode.${m}`)}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Publish into Colorlune & Play */}
                <button
                  type="button"
                  disabled={factoryMode === 'vector' ? !editableTemplate : !pixelResult}
                  onClick={handlePublishAndPlay}
                  className="w-full min-h-[46px] rounded-2xl bg-[#8C65B5] hover:bg-[#744E9D] disabled:opacity-50 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-cozy-sm transition-colors"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>{t('factory.export.publishAndPlay')}</span>
                </button>

                {/* File Downloads */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={factoryMode === 'vector' ? !editableTemplate : !pixelResult}
                    onClick={handleDownloadJson}
                    className="min-w-0 py-2.5 px-3 rounded-xl bg-[#FAF6EF] hover:bg-[#F1EAE0] border border-[#E5DDD0] text-xs font-semibold text-[#363B38] inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                  >
                    <FileJson className="w-4 h-4 text-[#8C65B5] shrink-0" />
                    <span className="truncate">{t('factory.export.downloadJson')}</span>
                  </button>

                  <button
                    type="button"
                    disabled={factoryMode === 'vector' ? !editableTemplate : !pixelResult}
                    onClick={() => handleDownloadSvg(false)}
                    className="min-w-0 py-2.5 px-3 rounded-xl bg-[#FAF6EF] hover:bg-[#F1EAE0] border border-[#E5DDD0] text-xs font-semibold text-[#363B38] inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                  >
                    <FileCode2 className="w-4 h-4 text-[#6B8F67] shrink-0" />
                    <span className="truncate">{t('factory.export.downloadNumberedSvg')}</span>
                  </button>
                </div>

                <button
                  type="button"
                  disabled={factoryMode === 'vector' ? !editableTemplate : !pixelResult}
                  onClick={() => handleDownloadSvg(true)}
                  className="w-full py-2 px-3 rounded-xl bg-[#FFFDF9] hover:bg-[#FAF6EF] border border-[#E5DDD0] text-xs font-semibold text-[#5A615D] inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                >
                  <Download className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{t('factory.export.downloadColoredSvg')}</span>
                </button>

                {/* Published Custom Artworks Library */}
                {customPackages.length > 0 && (
                  <div className="pt-3 border-t border-[#EFE8DC] space-y-2">
                    <p className="text-xs font-bold text-[#363B38]">
                      {t('factory.library.title', { count: customPackages.length })}
                    </p>
                    <div className="space-y-2">
                      {customPackages.map((pkg) => (
                        <div
                          key={pkg.artwork.id}
                          className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#FAF6EF] border border-[#EAE2D6]"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-[#363B38] truncate">
                              {pkg.artwork.customTitle}
                            </p>
                            <p className="text-[10px] text-[#7A817D] truncate">
                              {pkg.artwork.customSubtitle}
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => onOpenArtwork(pkg.artwork)}
                              className="px-2.5 py-1.5 rounded-lg bg-[#8C65B5] text-white text-[11px] font-semibold"
                            >
                              {t('action.play')}
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteCustomArtwork(pkg.artwork.id)}
                              aria-label={t('factory.library.deleteAria')}
                              className="w-7 h-7 rounded-lg bg-[#FFFDF9] border border-[#E5DDD0] text-[#8E5751] flex items-center justify-center"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Pipeline Architecture & Optional Python/OpenCV Batch Server Note */}
                <div className="pt-2 border-t border-[#EFE8DC]">
                  <button
                    type="button"
                    onClick={() => setShowArchitectureNote((v) => !v)}
                    className="w-full flex items-center justify-between text-xs font-semibold text-[#5A615D] py-1"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <Cpu className="w-3.5 h-3.5 text-[#8C65B5]" />
                      {t('factory.arch.title')}
                    </span>
                    <span className="text-[11px] text-[#8C65B5]">
                      {showArchitectureNote ? t('action.close') : t('factory.arch.details')}
                    </span>
                  </button>
                  {showArchitectureNote && (
                    <div className="mt-2 p-3 rounded-xl bg-[#FAF6EF] border border-[#EAE2D6] text-[11px] text-[#5A615D] space-y-1.5 leading-relaxed">
                      <p>{t('factory.arch.local')}</p>
                      <p>{t('factory.arch.optionalBackend')}</p>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
};
