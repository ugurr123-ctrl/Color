import React, { useMemo, useState } from 'react';
import { Award, Check, Lightbulb } from 'lucide-react';
import { useTranslation } from '../i18n/I18nContext';
import {
  AchievementCategory,
  AchievementStatus,
  PersonalColoringStats,
} from '../types';
import { AchievementBadgeIcon } from './AchievementBadgeIcon';

interface AchievementsSectionProps {
  stats: PersonalColoringStats;
  achievements: AchievementStatus[];
}

type CategoryFilter = 'all' | AchievementCategory;

function formatActiveDuration(
  seconds: number,
  t: (k: string, p?: Record<string, string | number>) => string
): string {
  if (seconds <= 0) return t('stats.time.zero');
  if (seconds < 60) return t('stats.time.underMinute');
  const totalMinutes = Math.round(seconds / 60);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours > 0) {
    return t('stats.time.hoursMinutes', { hours, minutes });
  }
  return t('stats.time.minutes', { minutes });
}

export const AchievementsSection: React.FC<AchievementsSectionProps> = ({
  stats,
  achievements,
}) => {
  const { t, language } = useTranslation();
  const [category, setCategory] = useState<CategoryFilter>('all');

  const dateFormatter = useMemo(() => {
    try {
      return new Intl.DateTimeFormat(language, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      });
    } catch {
      return new Intl.DateTimeFormat('en', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      });
    }
  }, [language]);

  const unlockedCount = useMemo(
    () => achievements.filter((a) => a.unlocked).length,
    [achievements]
  );

  const visibleAchievements = useMemo(() => {
    if (category === 'all') return achievements;
    return achievements.filter((a) => a.category === category);
  }, [achievements, category]);

  const categoryTabs: { id: CategoryFilter; label: string }[] = [
    { id: 'all', label: t('ach.cat.all') },
    { id: 'milestones', label: t('ach.cat.milestones') },
    { id: 'streak', label: t('ach.cat.streak') },
    { id: 'modes', label: t('ach.cat.modes') },
    { id: 'world', label: t('ach.cat.world') },
  ];

  return (
    <div className="space-y-6">
      {/* Personal Coloring Statistics (strictly real persisted activity, never fabricated) */}
      <section
        aria-labelledby="personal-stats-heading"
        className="rounded-[28px] bg-[#FFFDF9] border border-[#EAE2D6] p-5 sm:p-6 shadow-cozy-sm"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2 pb-4 border-b border-[#EFE8DD]">
          <div>
            <h2
              id="personal-stats-heading"
              className="font-display font-bold text-lg text-[#363B38]"
            >
              {t('stats.heading')}
            </h2>
            <p className="text-xs text-[#6C736F] mt-0.5">{t('stats.subtitle')}</p>
          </div>
          <span className="text-xs font-semibold text-[#8C65B5] tabular-nums inline-flex items-center gap-1.5">
            <Award className="w-4 h-4" />
            <span>
              {t('ach.unlockedSummary', {
                unlocked: unlockedCount,
                total: achievements.length,
              })}
            </span>
          </span>
        </div>

        {/* Clean unboxed typographic metrics grid */}
        <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-x-4 gap-y-5">
          <div>
            <p className="text-[11px] font-medium text-[#6C736F]">
              {t('stats.completedArtworks')}
            </p>
            <p className="mt-1 font-display font-bold text-2xl text-[#363B38] tabular-nums">
              {stats.totalCompletedArtworks.toLocaleString(language)}
            </p>
          </div>

          <div>
            <p className="text-[11px] font-medium text-[#6C736F]">
              {t('stats.regionsAndPixels')}
            </p>
            <p className="mt-1 font-display font-bold text-2xl text-[#8C65B5] tabular-nums">
              {stats.totalUnitsColored.toLocaleString(language)}
            </p>
            <p className="text-[11px] text-[#808783] tabular-nums mt-0.5 truncate">
              {t('stats.regionsPixelsSplit', {
                regions: stats.totalRegionsColored.toLocaleString(language),
                pixels: stats.totalPixelsColored.toLocaleString(language),
              })}
            </p>
          </div>

          <div>
            <p className="text-[11px] font-medium text-[#6C736F]">
              {t('stats.activeTime')}
            </p>
            <p className="mt-1 font-display font-bold text-2xl text-[#363B38] tabular-nums">
              {formatActiveDuration(stats.activeColoringSeconds, t)}
            </p>
          </div>

          <div>
            <p className="text-[11px] font-medium text-[#6C736F]">
              {t('stats.favoriteMode')}
            </p>
            <p className="mt-1 font-display font-bold text-lg sm:text-xl text-[#363B38] truncate">
              {stats.favoriteMode ? t(`mode.${stats.favoriteMode}`) : t('stats.noneYet')}
            </p>
          </div>

          <div>
            <p className="text-[11px] font-medium text-[#6C736F]">
              {t('stats.completedWorlds')}
            </p>
            <p className="mt-1 font-display font-bold text-2xl text-[#5D8759] tabular-nums">
              {stats.completedWorlds} / {stats.totalWorlds}
            </p>
          </div>
        </div>
      </section>

      {/* Achievement Category Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div
          className="flex items-center gap-1.5 overflow-x-auto no-scrollbar"
          role="tablist"
          aria-label={t('ach.heading')}
        >
          {categoryTabs.map((item) => {
            const active = category === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setCategory(item.id)}
                className={`min-h-[38px] px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-[#EFEAF7] text-[#8C65B5]'
                    : 'text-[#6C736F] hover:text-[#363B38] hover:bg-[#F3ECE1]/80'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        <p className="text-xs font-medium text-[#6C736F] tabular-nums">
          {t('ach.unlockedSummary', {
            unlocked: visibleAchievements.filter((a) => a.unlocked).length,
            total: visibleAchievements.length,
          })}
        </p>
      </div>

      {/* Achievement Badges Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {visibleAchievements.map((ach) => (
          <article
            key={ach.id}
            className={`rounded-[24px] p-4 border transition-all flex items-start gap-3.5 ${
              ach.unlocked
                ? 'bg-[#FFFDF9] border-[#DFD2EC] shadow-cozy-sm'
                : 'bg-[#FAF6EF]/80 border-[#EAE2D6]'
            }`}
          >
            <AchievementBadgeIcon
              variant={ach.badgeVariant}
              unlocked={ach.unlocked}
              accentBg={ach.accentBg}
              accentPrimary={ach.accentPrimary}
              accentSecondary={ach.accentSecondary}
              size={56}
            />

            <div className="flex-1 min-w-0">
              <div className="flex items-start justify-between gap-2">
                <h3
                  className={`font-display font-bold text-sm leading-snug ${
                    ach.unlocked ? 'text-[#363B38]' : 'text-[#686E6A]'
                  }`}
                >
                  {t(ach.titleKey)}
                </h3>
                {ach.unlocked && (
                  <span
                    className="w-5 h-5 rounded-full bg-[#EAF3E8] text-[#4E754B] flex items-center justify-center shrink-0"
                    aria-label={t('ach.status.unlocked')}
                  >
                    <Check className="w-3 h-3" strokeWidth={3} />
                  </span>
                )}
              </div>

              <p className="mt-0.5 text-xs text-[#6C736F] leading-snug">
                {t(ach.descKey, { target: ach.target })}
              </p>

              {/* Progress bar */}
              <div className="mt-2.5 flex items-center gap-2">
                <div className="flex-1 h-1.5 rounded-full bg-[#EFE9DF] overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${ach.percent}%`,
                      backgroundColor: ach.unlocked ? ach.accentPrimary : '#BBA8D4',
                    }}
                  />
                </div>
                <span className="text-[11px] font-semibold text-[#6C736F] tabular-nums shrink-0">
                  {ach.current.toLocaleString(language)} / {ach.target.toLocaleString(language)}
                </span>
              </div>

              {/* Footer meta: unlock date or hint reward */}
              <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-[#7A817D]">
                <span className="inline-flex items-center gap-1 tabular-nums text-[#8C65B5] font-medium">
                  <Lightbulb className="w-3 h-3 shrink-0" />
                  <span>{t('daily.reward.hintsLabel', { count: ach.hintReward })}</span>
                </span>
                <span className="truncate">
                  {ach.unlocked && ach.unlockedAt
                    ? t('ach.unlockedOn', {
                        date: dateFormatter.format(new Date(ach.unlockedAt)),
                      })
                    : t('ach.status.locked')}
                </span>
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
};
