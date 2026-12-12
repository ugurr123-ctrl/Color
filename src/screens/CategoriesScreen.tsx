import React, { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Search, X } from 'lucide-react';
import { ArtworkCard } from '../components/ArtworkCard';
import { CategoryIllustration } from '../components/CategoryIllustration';
import {
  getCatalogForMode,
  getModeCatalogProgress,
  getPrimaryCatalog,
} from '../data/artworks';
import { CATEGORIES } from '../data/categories';
import { useTranslation } from '../i18n/I18nContext';
import {
  ArtPaintStyle,
  Artwork,
  ArtworkProgress,
  CategoryId,
  ColoringMode,
  LivingCollectionId,
} from '../types';

const editorialCovers: Partial<Record<CategoryId, string>> = {
  nature: '/living-packs/thumbs/living-nature-butterfly-garden.png',
  'food-drinks': '/living-packs/thumbs/living-cozy-coffee-shop.png',
  mandala: '/classic-packs/thumbs/classic-mandala-stained-bloom.png',
  romance: '/classic-packs/thumbs/classic-romance-garden-gazebo.png',
  seasonal: '/living-packs/thumbs/living-season-autumn-park.png',
  flowers: '/art-packs/thumbs/art-wc-wildflower-bouquet.png',
  architecture: '/art-packs/thumbs/art-ol-paris-street.png',
};

interface CategoriesScreenProps {
  initialModeFilter: ColoringMode | 'all';
  onModeFilterChange: (mode: ColoringMode | 'all') => void;
  progressByArtwork: Record<string, ArtworkProgress>;
  catalogVersion?: number;
  onSelectArtwork: (artwork: Artwork, modeOverride?: ColoringMode) => void;
  onToggleFavorite: (artworkId: string) => void;
}

export const CategoriesScreen: React.FC<CategoriesScreenProps> = ({
  initialModeFilter,
  onModeFilterChange,
  progressByArtwork,
  catalogVersion = 0,
  onSelectArtwork,
  onToggleFavorite,
}) => {
  const { t, getArtworkTitle } = useTranslation();
  const [selectedCategoryId, setSelectedCategoryId] = useState<CategoryId | null>(null);
  const [classicCategoryFilter, setClassicCategoryFilter] = useState<CategoryId | 'all'>('all');
  const [pixelCategoryFilter, setPixelCategoryFilter] = useState<CategoryId | 'all'>('all');
  const [artStyleFilter, setArtStyleFilter] = useState<ArtPaintStyle | 'all'>('all');
  const [livingCollectionFilter, setLivingCollectionFilter] = useState<LivingCollectionId | 'all'>(
    'all'
  );
  const [searchQuery, setSearchQuery] = useState('');

  const modeOptions: { id: ColoringMode | 'all'; label: string }[] = [
    { id: 'all', label: t('mode.all') },
    { id: 'classic', label: t('mode.classic') },
    { id: 'pixel', label: t('mode.pixel') },
    { id: 'art', label: t('mode.art') },
    { id: 'living', label: t('mode.living') },
  ];

  const classicCategoryOptions: { id: CategoryId | 'all'; label: string }[] = [
    { id: 'all', label: t('classic.filter.all') },
    { id: 'cozy-life', label: t('cat.cozy-life') },
    { id: 'cute-animals', label: t('cat.cute-animals') },
    { id: 'landscapes', label: t('cat.landscapes') },
    { id: 'flowers', label: t('cat.flowers') },
    { id: 'fantasy', label: t('cat.fantasy') },
    { id: 'mandala', label: t('cat.mandala') },
    { id: 'romance', label: t('cat.romance') },
    { id: 'seasonal', label: t('cat.seasonal') },
  ];

  const artStyleOptions: { id: ArtPaintStyle | 'all'; label: string }[] = [
    { id: 'all', label: t('art.filter.all') },
    { id: 'watercolor', label: t('art.filter.watercolor') },
    { id: 'pastel', label: t('art.filter.pastel') },
    { id: 'pencil', label: t('art.filter.pencil') },
    { id: 'oil', label: t('art.filter.oil') },
  ];

  const livingCollectionOptions: { id: LivingCollectionId | 'all'; label: string }[] = [
    { id: 'all', label: t('living.filter.all') },
    { id: 'cozy-life', label: t('living.filter.cozy-life') },
    { id: 'magical-worlds', label: t('living.filter.magical-worlds') },
    { id: 'living-nature', label: t('living.filter.living-nature') },
    { id: 'seasonal', label: t('living.filter.seasonal') },
  ];

  const pixelCategoryOptions: { id: CategoryId | 'all'; label: string }[] = [
    { id: 'all', label: t('mode.all') },
    { id: 'cute-animals', label: t('cat.cute-animals') },
    { id: 'cozy-life', label: t('cat.cozy-life') },
    { id: 'fantasy', label: t('cat.fantasy') },
    { id: 'food-drinks', label: t('cat.food-drinks') },
    { id: 'nature', label: t('cat.nature') },
    { id: 'seasonal', label: t('cat.seasonal') },
  ];

  const isClassicCatalogView = initialModeFilter === 'classic';
  const isPixelCatalogView = initialModeFilter === 'pixel';
  const isArtCatalogView = initialModeFilter === 'art';
  const isLivingCatalogView = initialModeFilter === 'living';

  // Independent catalog per mode (each artwork appears strictly once within its catalog)
  const activeModeCatalog = useMemo(
    () =>
      initialModeFilter === 'all'
        ? getPrimaryCatalog()
        : getCatalogForMode(initialModeFilter),
    [catalogVersion, initialModeFilter]
  );

  const selectedCategory = useMemo(
    () => CATEGORIES.find((c) => c.id === selectedCategoryId) ?? null,
    [selectedCategoryId]
  );

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredArtworks = useMemo(() => {
    return activeModeCatalog.filter((art) => {
      if (
        isClassicCatalogView &&
        classicCategoryFilter !== 'all' &&
        art.categoryId !== classicCategoryFilter
      ) {
        return false;
      }
      if (
        isPixelCatalogView &&
        pixelCategoryFilter !== 'all' &&
        art.categoryId !== pixelCategoryFilter
      ) {
        return false;
      }
      if (isArtCatalogView && artStyleFilter !== 'all' && art.artStyle !== artStyleFilter) {
        return false;
      }
      if (
        isLivingCatalogView &&
        livingCollectionFilter !== 'all' &&
        art.livingCollection !== livingCollectionFilter
      ) {
        return false;
      }
      if (
        !isClassicCatalogView &&
        !isPixelCatalogView &&
        !isArtCatalogView &&
        !isLivingCatalogView &&
        selectedCategoryId &&
        art.categoryId !== selectedCategoryId
      ) {
        return false;
      }
      if (normalizedQuery) {
        const title = getArtworkTitle(art).toLowerCase();
        const catName = t(`cat.${art.categoryId}`).toLowerCase();
        const styleName = art.artStyle ? t(`art.filter.${art.artStyle}`).toLowerCase() : '';
        const livingName = art.livingCollection
          ? t(`living.filter.${art.livingCollection}`).toLowerCase()
          : '';
        return (
          title.includes(normalizedQuery) ||
          catName.includes(normalizedQuery) ||
          (styleName.length > 0 && styleName.includes(normalizedQuery)) ||
          (livingName.length > 0 && livingName.includes(normalizedQuery))
        );
      }
      return true;
    });
  }, [
    activeModeCatalog,
    artStyleFilter,
    classicCategoryFilter,
    getArtworkTitle,
    isArtCatalogView,
    isClassicCatalogView,
    isLivingCatalogView,
    isPixelCatalogView,
    livingCollectionFilter,
    normalizedQuery,
    pixelCategoryFilter,
    selectedCategoryId,
    t,
  ]);

  const showArtworkResults =
    selectedCategoryId !== null || initialModeFilter !== 'all' || normalizedQuery.length > 0;

  return (
    <div className="pt-2 md:pt-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          {selectedCategory ? (
            <button
              type="button"
              onClick={() => setSelectedCategoryId(null)}
              className="inline-flex items-center gap-1.5 min-h-[40px] text-xs font-semibold text-[#8C65B5] hover:text-[#744E9D] mb-1"
            >
              <ArrowLeft className="w-4 h-4 rtl-flip" />
              <span>{t('categories.allCategories')}</span>
            </button>
          ) : null}

          <h1 className="font-display font-bold text-2xl sm:text-3xl text-[#363B38] text-center md:text-start">
            {selectedCategory ? t(selectedCategory.nameKey) : t('categories.title')}
          </h1>
          <p className="mt-1 text-sm text-[#6C736F] text-center md:text-start">
            {selectedCategory ? t(selectedCategory.descriptionKey) : t('categories.subtitle')}
          </p>
        </div>

        {/* Search input */}
        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-[#8B928E] absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('categories.searchPlaceholder')}
            className="w-full h-11 ps-10 pe-9 rounded-2xl bg-[#FFFDF9] border border-[#E5DDD0] text-sm text-[#363B38] placeholder:text-[#969D99] focus:outline-none focus:border-[#8C65B5] focus:ring-2 focus:ring-[#8C65B5]/20 transition-all"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label={t('categories.clearSearch')}
              className="absolute end-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full flex items-center justify-center text-[#6C736F] hover:bg-[#F3ECE1]"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Mode Filter Segmented Control */}
      <div
        className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1"
        role="tablist"
        aria-label={t('discover.modes.title')}
      >
        {modeOptions.map((opt) => {
          const active = initialModeFilter === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setSelectedCategoryId(null);
                setClassicCategoryFilter('all');
                setPixelCategoryFilter('all');
                setArtStyleFilter('all');
                setLivingCollectionFilter('all');
                onModeFilterChange(opt.id);
              }}
              className={`min-h-[40px] px-4 rounded-2xl text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-all ${
                active
                  ? 'bg-[#8C65B5] text-white shadow-cozy-sm'
                  : 'bg-[#FFFDF9] text-[#5A615D] border border-[#EAE2D6] hover:border-[#C7BCD9]'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>

      {/* Classic Color Category Filters (All + 8 curated Classic Color categories) */}
      {isClassicCatalogView && (
        <div
          className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1"
          role="tablist"
          aria-label={t('classic.filter.label')}
        >
          {classicCategoryOptions.map((opt) => {
            const active = classicCategoryFilter === opt.id;
            const count =
              opt.id === 'all'
                ? activeModeCatalog.length
                : activeModeCatalog.filter((a) => a.categoryId === opt.id).length;
            return (
              <button
                key={opt.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setClassicCategoryFilter(opt.id)}
                className={`min-h-[38px] px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 transition-all ${
                  active
                    ? 'bg-[#EFEAF7] text-[#6B4696] border border-[#C7BCD9] shadow-2xs'
                    : 'bg-[#FFFDF9] text-[#626965] border border-[#EAE2D6] hover:border-[#C7BCD9]'
                }`}
              >
                <span>{opt.label}</span>
                <span className="text-[11px] opacity-75 tabular-nums">{count}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Pixel Color Category Filters (All + 6 curated Pixel Color categories) */}
      {isPixelCatalogView && (
        <div
          className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1"
          role="tablist"
          aria-label={t('mode.pixel')}
        >
          {pixelCategoryOptions.map((opt) => {
            const active = pixelCategoryFilter === opt.id;
            const count =
              opt.id === 'all'
                ? activeModeCatalog.length
                : activeModeCatalog.filter((a) => a.categoryId === opt.id).length;
            return (
              <button
                key={opt.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setPixelCategoryFilter(opt.id)}
                className={`min-h-[38px] px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 transition-all ${
                  active
                    ? 'bg-[#EFEAF7] text-[#6B4696] border border-[#C7BCD9] shadow-2xs'
                    : 'bg-[#FFFDF9] text-[#626965] border border-[#EAE2D6] hover:border-[#C7BCD9]'
                }`}
              >
                <span>{opt.label}</span>
                <span className="text-[11px] opacity-75 tabular-nums">{count}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Art Color Painting Style Category Filters (All, Watercolor, Soft Pastel, Colored Pencil, Oil Painting) */}
      {isArtCatalogView && (
        <div
          className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1"
          role="tablist"
          aria-label={t('art.filter.label')}
        >
          {artStyleOptions.map((opt) => {
            const active = artStyleFilter === opt.id;
            const count =
              opt.id === 'all'
                ? activeModeCatalog.length
                : activeModeCatalog.filter((a) => a.artStyle === opt.id).length;
            return (
              <button
                key={opt.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setArtStyleFilter(opt.id)}
                className={`min-h-[38px] px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 transition-all ${
                  active
                    ? 'bg-[#EFEAF7] text-[#6B4696] border border-[#C7BCD9] shadow-2xs'
                    : 'bg-[#FFFDF9] text-[#626965] border border-[#EAE2D6] hover:border-[#C7BCD9]'
                }`}
              >
                <span>{opt.label}</span>
                <span className="text-[11px] opacity-75 tabular-nums">{count}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Living Art Collection Category Filters (All, Cozy Life, Magical Worlds, Nature, Seasonal) */}
      {isLivingCatalogView && (
        <div
          className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1"
          role="tablist"
          aria-label={t('living.filter.label')}
        >
          {livingCollectionOptions.map((opt) => {
            const active = livingCollectionFilter === opt.id;
            const count =
              opt.id === 'all'
                ? activeModeCatalog.length
                : activeModeCatalog.filter((a) => a.livingCollection === opt.id).length;
            return (
              <button
                key={opt.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setLivingCollectionFilter(opt.id)}
                className={`min-h-[38px] px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 transition-all ${
                  active
                    ? 'bg-[#EFEAF7] text-[#6B4696] border border-[#C7BCD9] shadow-2xs'
                    : 'bg-[#FFFDF9] text-[#626965] border border-[#EAE2D6] hover:border-[#C7BCD9]'
                }`}
              >
                <span>{opt.label}</span>
                <span className="text-[11px] opacity-75 tabular-nums">{count}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Illustrated Category Cards Grid (shown when browsing general categories overview) */}
      {!selectedCategory &&
        !normalizedQuery &&
        !isClassicCatalogView &&
        !isPixelCatalogView &&
        !isArtCatalogView &&
        !isLivingCatalogView && (
        <section aria-label={t('categories.title')}>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5 md:gap-5">
            {CATEGORIES.filter((category) =>
              activeModeCatalog.some((a) => a.categoryId === category.id)
            ).map((category, index) => {
              const matches = activeModeCatalog.filter((a) => a.categoryId === category.id);
              const count = matches.length;
              const cover = category.image ?? editorialCovers[category.id]
                ?? matches.find((art) => art.coverImage)?.coverImage;

              return (
                <button
                  key={category.id}
                  type="button"
                  onClick={() => setSelectedCategoryId(category.id)}
                  className="group relative isolate flex aspect-[1/1.08] min-h-[157px] flex-col justify-end overflow-hidden rounded-[22px] border border-white/65 bg-[#66536a] text-start shadow-cozy-sm outline-none transition-shadow hover:shadow-cozy focus-visible:ring-2 focus-visible:ring-[#8c65b5] focus-visible:ring-offset-2 sm:aspect-[1/1.02]"
                >
                  <div aria-hidden="true" className="absolute inset-0 -z-10 overflow-hidden bg-[#ded0de]">
                    {cover ? <img src={cover} alt="" loading={index < 4 ? 'eager' : 'lazy'} decoding="async"
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.035] motion-reduce:transition-none" />
                      : <CategoryIllustration category={category} alt="" className="h-full w-full object-cover" />}
                  </div>
                  <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-t from-[#241a2e]/95 via-[#241a2e]/35 to-transparent" />
                  <span aria-hidden="true" className="absolute top-2.5 start-2.5 rounded-full border border-white/75 bg-[#fffaf0]/95 px-2 py-1 text-[10px] font-bold tabular-nums tracking-[0.12em] text-[#61496c]">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <div className="flex w-full items-end justify-between gap-1.5 p-2.5 sm:p-4">
                    <div className="min-w-0">
                      <h2 className="break-words font-display text-[clamp(0.83rem,3.6vw,1.04rem)] font-bold leading-tight text-white">{t(category.nameKey)}</h2>
                      <p className="mt-0.5 text-[11px] text-[#fff0e5] tabular-nums">{t('discover.piecesCount', { count })}</p>
                    </div>
                    <span aria-hidden="true" className="grid size-7 shrink-0 place-items-center rounded-full border border-white/60 bg-black/20 text-white">
                      <ArrowRight size={13} className="rtl-flip" />
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Filtered Artworks Section (when a category, mode, or search query is active) */}
      {showArtworkResults && (
        <section className="space-y-4">
          {!selectedCategory && (
            <div className="flex items-center justify-between">
              <h2 className="font-display font-bold text-lg text-[#363B38]">
                {isClassicCatalogView && classicCategoryFilter !== 'all'
                  ? t(`cat.${classicCategoryFilter}`)
                  : isPixelCatalogView && pixelCategoryFilter !== 'all'
                    ? t(`cat.${pixelCategoryFilter}`)
                    : isArtCatalogView && artStyleFilter !== 'all'
                      ? t(`art.filter.${artStyleFilter}`)
                      : isLivingCatalogView && livingCollectionFilter !== 'all'
                        ? t(`living.filter.${livingCollectionFilter}`)
                        : initialModeFilter !== 'all'
                          ? t(`mode.${initialModeFilter}`)
                          : t('discover.popular.title')}
              </h2>
              <span className="text-xs font-medium text-[#6C736F] tabular-nums">
                {t('discover.piecesCount', { count: filteredArtworks.length })}
              </span>
            </div>
          )}

          {filteredArtworks.length > 0 ? (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 md:gap-5">
              {filteredArtworks.map((art) => (
                <ArtworkCard
                  key={art.id}
                  artwork={art}
                  progress={getModeCatalogProgress(art, progressByArtwork)}
                  onOpen={(item) =>
                    onSelectArtwork(
                      item,
                      initialModeFilter === 'all' ? item.mode : initialModeFilter
                    )
                  }
                  onToggleFavorite={onToggleFavorite}
                />
              ))}
            </div>
          ) : (
            <div className="rounded-[26px] bg-[#FFFDF9] border border-[#EAE2D6] p-8 text-center">
              <p className="text-sm text-[#5A615D]">{t('categories.empty')}</p>
              <button
                type="button"
                onClick={() => {
                  setSelectedCategoryId(null);
                  setClassicCategoryFilter('all');
                  setPixelCategoryFilter('all');
                  setArtStyleFilter('all');
                  setLivingCollectionFilter('all');
                  setSearchQuery('');
                  onModeFilterChange('all');
                }}
                className="mt-4 min-h-[44px] px-5 rounded-2xl bg-[#EFEAF7] text-[#8C65B5] text-sm font-semibold hover:bg-[#8C65B5] hover:text-white transition-colors"
              >
                {t('categories.resetFilter')}
              </button>
            </div>
          )}
        </section>
      )}
    </div>
  );
};
