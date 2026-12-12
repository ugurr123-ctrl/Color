import React from 'react';
import { Crown, Heart, Sparkles } from 'lucide-react';
import { useTranslation } from '../i18n/I18nContext';
import { isArtworkPremium } from '../monetization/subscriptionConfig';
import { Artwork, ArtworkProgress } from '../types';
import { ArtworkPreview } from './ArtworkPreview';

interface ArtworkCardProps {
  artwork: Artwork;
  progress?: ArtworkProgress;
  onOpen: (artwork: Artwork) => void;
  onToggleFavorite: (artworkId: string) => void;
  showLiveProgress?: boolean;
  showDifficulty?: boolean;
  compact?: boolean;
}

export const ArtworkCard: React.FC<ArtworkCardProps> = ({
  artwork,
  progress,
  onOpen,
  onToggleFavorite,
  showLiveProgress = false,
  showDifficulty = false,
  compact = false,
}) => {
  const { t, getArtworkTitle } = useTranslation();
  const isFavorite = progress?.favorite ?? false;
  const percent = progress?.percent ?? 0;
  const artworkTitle = getArtworkTitle(artwork);
  const isPlusArtwork = isArtworkPremium(artwork);

  return (
    <article className="group relative bg-[#FFFDF9] rounded-[24px] p-2.5 shadow-cozy-sm hover:shadow-cozy transition-all duration-200 border border-[#EAE2D6]/70 flex flex-col">
      <button
        type="button"
        onClick={() => onOpen(artwork)}
        className="relative w-full text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8C65B5] rounded-[18px]"
      >
        <div
          className={`relative w-full overflow-hidden rounded-[18px] bg-[#F3ECE1] ${
            compact ? 'aspect-square' : 'aspect-[4/4.3]'
          }`}
        >
          <ArtworkPreview
            artwork={artwork}
            progress={progress}
            liveProgressOnly={showLiveProgress}
            alt={artworkTitle}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />

          {(isPlusArtwork || (artwork.isNew && percent === 0)) && (
            <div className="absolute top-2.5 start-2.5 flex items-center gap-1.5">
              {isPlusArtwork && (
                <span
                  className="w-7 h-7 rounded-full bg-[#FFFDF9]/92 border border-[#EED39C] backdrop-blur-sm flex items-center justify-center text-[#B87E1E] shadow-sm"
                  title={t('plus.crownLabel')}
                  aria-label={t('plus.crownLabel')}
                >
                  <Crown className="w-3.5 h-3.5 fill-[#F8D97C]" />
                </span>
              )}
              {artwork.isNew && percent === 0 && (
                <span className="px-2.5 py-0.5 rounded-full bg-[#E67459] text-white text-[11px] font-semibold tracking-tight shadow-sm">
                  {t('discover.newTag')}
                </span>
              )}
            </div>
          )}

          {artwork.mode === 'living' && (
            <span
              className="absolute bottom-2.5 start-2.5 w-7 h-7 rounded-full bg-[#FAF6EF]/90 backdrop-blur-sm flex items-center justify-center text-[#8C65B5] shadow-sm"
              title={t('mode.living')}
            >
              <Sparkles className="w-3.5 h-3.5" />
            </span>
          )}
        </div>

        <div className="pt-2.5 px-1 pb-0.5">
          <h3 className="font-display font-semibold text-[15px] leading-snug text-[#363B38] truncate">
            {artworkTitle}
          </h3>
          <div className="mt-0.5 flex items-center gap-1.5 text-xs text-[#6C736F] min-w-0">
            <span className="truncate">
              {artwork.mode === 'art' && artwork.artStyle
                ? t(`art.filter.${artwork.artStyle}`)
                : artwork.mode === 'living' && artwork.livingCollection
                  ? t(`living.filter.${artwork.livingCollection}`)
                  : t(`mode.${artwork.mode}`)}
            </span>
            {showDifficulty && (
              <>
                <span aria-hidden="true">·</span>
                <span className="shrink-0">{t(`difficulty.${artwork.difficulty}`)}</span>
              </>
            )}
            {showDifficulty && artwork.gridSize && (
              <>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums shrink-0" dir="ltr">
                  {artwork.gridSize}×{artwork.gridSize}
                </span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span className="tabular-nums shrink-0">
              {t('discover.minutes', { count: artwork.estimatedMinutes })}
            </span>
          </div>

          {percent > 0 && (
            <div className="mt-2 flex items-center gap-2">
              <div className="flex-1 h-1.5 rounded-full bg-[#EFE9DF] overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${percent}%`,
                    backgroundColor: percent === 100 ? '#7CA377' : '#8C65B5',
                  }}
                />
              </div>
              <span className="text-[11px] font-semibold tabular-nums text-[#6C736F]">
                {percent}%
              </span>
            </div>
          )}
        </div>
      </button>

      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onToggleFavorite(artwork.id);
        }}
        aria-label={isFavorite ? t('card.removeFavorite') : t('card.addFavorite')}
        className="absolute top-4 end-4 w-9 h-9 rounded-full bg-[#FFFDF9]/90 backdrop-blur-sm flex items-center justify-center text-[#6C736F] hover:text-[#D96D68] shadow-sm transition-transform active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8C65B5]"
      >
        <Heart
          className={`w-4 h-4 transition-colors ${
            isFavorite ? 'fill-[#E07A74] text-[#E07A74]' : ''
          }`}
        />
      </button>
    </article>
  );
};
