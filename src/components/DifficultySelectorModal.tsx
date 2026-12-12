import React, { useEffect } from 'react';
import { ArrowRight, Check, X } from 'lucide-react';
import { getDifficultyVariantsForArtwork } from '../data/artworks';
import { PIXEL_TEMPLATES } from '../data/pixelTemplates';
import { SVG_TEMPLATES } from '../data/svgTemplates';
import { useTranslation } from '../i18n/I18nContext';
import { Artwork, ArtworkDifficulty, ArtworkProgress, ColoringMode } from '../types';
import { ArtworkPreview } from './ArtworkPreview';

interface DifficultySelectorModalProps {
  artwork: Artwork | null;
  /** Preserved coloring mode that the user entered before selecting this artwork */
  mode: ColoringMode;
  progressByArtwork: Record<string, ArtworkProgress>;
  onSelectVariant: (variant: Artwork) => void;
  onClose: () => void;
}

const DIFFICULTY_ACCENTS: Record<
  ArtworkDifficulty,
  { bg: string; border: string; badgeBg: string; badgeText: string }
> = {
  calm: {
    bg: '#F4F8F2',
    border: '#D5E5D0',
    badgeBg: '#E5EFE3',
    badgeText: '#496E45',
  },
  medium: {
    bg: '#F7F4FB',
    border: '#DDD2EC',
    badgeBg: '#EFEAF7',
    badgeText: '#6F4B9A',
  },
  detailed: {
    bg: '#FCF4F0',
    border: '#EED6CB',
    badgeBg: '#FBE9E2',
    badgeText: '#AD5F45',
  },
};

/**
 * Pure difficulty selection modal for a chosen artwork within a preserved coloring mode.
 * Displays ONLY Easy (Calm/Sakin), Medium (Orta), and Detailed (Detaylı) — never mixes
 * coloring modes or Pixel Color options into the difficulty selector.
 */
export const DifficultySelectorModal: React.FC<DifficultySelectorModalProps> = ({
  artwork,
  mode,
  progressByArtwork,
  onSelectVariant,
  onClose,
}) => {
  const { t, getArtworkTitle, getArtworkSubtitle } = useTranslation();

  useEffect(() => {
    if (!artwork) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [artwork, onClose]);

  if (!artwork) return null;

  const variants = getDifficultyVariantsForArtwork(artwork, mode);
  const artworkTitle = getArtworkTitle(artwork);
  const artworkSubtitle = getArtworkSubtitle(artwork);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-[#26232D]/45 backdrop-blur-[3px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="difficulty-modal-title"
    >
      <div
        className="w-full sm:max-w-lg rounded-t-[30px] sm:rounded-[30px] bg-[#FFFDF9] border border-[#EAE2D6] shadow-cozy overflow-hidden max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header with artwork preview & read-only preserved coloring mode label */}
        <div className="p-5 sm:p-6 pb-4 border-b border-[#EFE9DF] flex items-start gap-4">
          <div className="w-20 h-24 rounded-[18px] overflow-hidden bg-[#F3ECE1] border border-[#EAE2D6]/75 shrink-0 shadow-cozy-sm">
            <ArtworkPreview
              artwork={variants.find((v) => v.difficulty === 'medium') ?? variants[0]}
              alt={artworkTitle}
              className="w-full h-full object-cover"
            />
          </div>

          <div className="flex-1 min-w-0 pt-0.5">
            <p className="text-xs font-semibold text-[#8C65B5] tracking-wide">
              {t(`mode.${mode}`)}
              {mode === 'art' && artwork.artStyle
                ? ` · ${t(`art.filter.${artwork.artStyle}`)}`
                : mode === 'living' && artwork.livingCollection
                  ? ` · ${t(`living.filter.${artwork.livingCollection}`)}`
                  : ''}
            </p>
            <h2
              id="difficulty-modal-title"
              className="mt-0.5 font-display font-bold text-xl text-[#363B38] leading-snug truncate"
            >
              {artworkTitle}
            </h2>
            <p className="mt-1 text-xs text-[#6C736F] line-clamp-2 leading-relaxed">
              {artworkSubtitle}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t('action.close')}
            className="w-9 h-9 rounded-full bg-[#FAF6EF] hover:bg-[#EFE9DF] text-[#5A615D] flex items-center justify-center shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8C65B5]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Difficulty Options ONLY: Easy (Calm) · Medium · Detailed */}
        <div className="p-5 sm:p-6 space-y-3 overflow-y-auto">
          <p className="text-xs font-semibold text-[#6C736F] uppercase tracking-wider">
            {t('factory.ctrl.complexity')}
          </p>

          <div className="space-y-2.5" role="list" aria-label={t('factory.ctrl.complexity')}>
            {variants.map((variant) => {
              const accent = DIFFICULTY_ACCENTS[variant.difficulty];
              const prog = progressByArtwork[variant.id];
              const percent = prog?.percent ?? 0;
              const isCompleted = Boolean(prog?.completed);
              const isInProgress = percent > 0 && !isCompleted;

              let detailLine = '';
              if (variant.canvasType === 'pixel') {
                const pix = PIXEL_TEMPLATES[variant.templateId];
                const gridSize = variant.gridSize ?? pix?.size ?? 64;
                const colors = pix?.palette.length ?? 16;
                detailLine = `${gridSize}×${gridSize} · ${colors} ${t('factory.stat.colors')}`;
              } else {
                const svg = SVG_TEMPLATES[variant.templateId];
                const regions = svg?.regions.length ?? variant.difficultyMeta?.regions ?? 0;
                const colors = svg?.palette.length ?? variant.difficultyMeta?.colors ?? 0;
                detailLine = t('factory.export.vectorSubtitle', { regions, colors });
              }

              return (
                <button
                  key={variant.id}
                  type="button"
                  role="listitem"
                  onClick={() => onSelectVariant(variant)}
                  className="group w-full rounded-[22px] p-4 border text-start transition-all duration-150 hover:shadow-cozy-sm active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8C65B5]"
                  style={{
                    backgroundColor: accent.bg,
                    borderColor: accent.border,
                  }}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-display font-bold text-base text-[#363B38]">
                          {t(`difficulty.${variant.difficulty}`)}
                        </span>
                        {variant.canvasType === 'pixel' && variant.gridSize && (
                          <span
                            className="px-2 py-0.5 rounded-lg text-[11px] font-bold tabular-nums"
                            style={{
                              backgroundColor: accent.badgeBg,
                              color: accent.badgeText,
                            }}
                            dir="ltr"
                          >
                            {variant.gridSize}×{variant.gridSize}
                          </span>
                        )}
                        {isCompleted && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#E5EFE3] text-[#496E45] text-[11px] font-semibold">
                            <Check className="w-3 h-3" />
                            <span>{t('collection.completedLabel')}</span>
                          </span>
                        )}
                      </div>

                      <p className="mt-1 text-xs text-[#5A615D] flex items-center gap-1.5 flex-wrap">
                        <span className="tabular-nums">{detailLine}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">
                          {t('discover.minutes', { count: variant.estimatedMinutes })}
                        </span>
                      </p>

                      {isInProgress && (
                        <div className="mt-2.5 flex items-center gap-2 max-w-[230px]">
                          <div className="flex-1 h-1.5 rounded-full bg-[#FFFDF9] overflow-hidden border border-[#E6DED2]/80">
                            <div
                              className="h-full rounded-full bg-[#8C65B5] transition-all"
                              style={{ width: `${percent}%` }}
                            />
                          </div>
                          <span className="text-[11px] font-bold tabular-nums text-[#8C65B5]">
                            {percent}%
                          </span>
                        </div>
                      )}
                    </div>

                    <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FFFDF9] group-hover:bg-[#8C65B5] text-[#5E457A] group-hover:text-white border border-[#E6DED2] group-hover:border-[#8C65B5] text-xs font-semibold shrink-0 transition-colors">
                      <span>
                        {isInProgress ? t('discover.continue.resume') : t('discover.featured.cta')}
                      </span>
                      <ArrowRight className="w-3.5 h-3.5 rtl-flip" />
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
