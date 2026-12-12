import {
  Artwork,
  CategoryId,
  DecodedPixelArtwork,
  PixelArtworkJson,
  PixelGridSize,
  SvgCanvasTemplate,
} from '../types';

export type FactoryMode = 'vector' | 'pixel';
export type FactoryComplexity = 'calm' | 'medium' | 'detailed';

export interface VectorFactorySettings {
  colorCount: number; // 8 - 64
  minRegionSize: number; // minimum region area in normalized 400x480 px^2 (e.g. 25 - 450)
  boundarySmoothing: number; // 0 - 100
  complexity: FactoryComplexity;
  labelSize: number; // 6 - 16
  outlineThickness: number; // 0.8 - 3.6
}

export interface PixelFactorySettings {
  gridSize: PixelGridSize; // 16 | 32 | 64 | 128
  colorCount: number; // 8 - 64
  skipBackground: boolean;
}

export interface FactoryRegionStats {
  regionId: string;
  areaPx: number; // area in normalized 400x480 coordinate space
  inscribedRadius: number;
  bbox: { minX: number; minY: number; maxX: number; maxY: number };
}

export interface VectorFactoryResult {
  template: SvgCanvasTemplate;
  regionStats: Record<string, FactoryRegionStats>;
  sourceWidth: number;
  sourceHeight: number;
  workingWidth: number;
  workingHeight: number;
  quantizedDataUrl: string;
  processingMs: number;
  mergedTinyCount: number;
}

export interface PixelFactoryResult {
  json: PixelArtworkJson;
  decoded: DecodedPixelArtwork;
  processingMs: number;
}

export type QualitySeverity = 'error' | 'warning';

export interface QualityIssue {
  id: string;
  severity: QualitySeverity;
  code:
    | 'INVALID_PATH'
    | 'MISSING_LABEL'
    | 'LABEL_OUTSIDE_BOUNDS'
    | 'TINY_REGION'
    | 'INVALID_PALETTE_REF'
    | 'INVALID_HEX'
    | 'UNUSED_PALETTE_COLOR'
    | 'DUPLICATE_REGION_ID'
    | 'UNCOLORABLE_AREA';
  message: string;
  messageKey?: string;
  messageParams?: Record<string, string | number>;
  regionId?: string;
  colorNumber?: number;
}

export interface QualityReport {
  valid: boolean;
  score: number; // 0 - 100
  errorCount: number;
  warningCount: number;
  totalRegions: number;
  usedColors: number;
  totalColors: number;
  tinyRegionIds: string[];
  unusedColorNumbers: number[];
  issues: QualityIssue[];
}

export interface CustomArtworkPackage {
  schemaVersion: 1;
  exportedAt: number;
  generator: 'Colorlune Artwork Factory';
  artwork: Artwork & { customTitle: string; customSubtitle: string };
  svgTemplate?: SvgCanvasTemplate;
  pixelJson?: PixelArtworkJson;
}

export interface PublishFactoryPayload {
  title: string;
  subtitle: string;
  categoryId: CategoryId;
  mode: 'classic' | 'art' | 'pixel';
  svgTemplate?: SvgCanvasTemplate;
  pixelJson?: PixelArtworkJson;
}
