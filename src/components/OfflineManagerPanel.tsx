import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  CloudDownload,
  Globe2,
  HardDrive,
  Headphones,
  RotateCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { OFFLINE_PACKAGES } from '../data/offlinePackages';
import { WORLDS } from '../data/worldsData';
import {
  cancelOfflineDownload,
  downloadAllAmbientAudioWithProgress,
  downloadArtworkPackageWithProgress,
  DownloadTaskProgress,
  downloadWorldPackageWithProgress,
  formatStorageBytes,
  inspectOfflineStorage,
  OfflineStorageSummary,
  removeAmbientAudioOffline,
  removeWorldPackageOffline,
  STARTER_OFFLINE_WORLD_ID,
} from '../engine/offlineManager';
import { useOnlineStatus } from '../engine/usePwaOffline';
import { useTranslation } from '../i18n/I18nContext';
import { DownloadedOfflinePackage, WorldId } from '../types';

interface OfflineManagerPanelProps {
  offlinePackages: Record<string, DownloadedOfflinePackage>;
  onRecordArtworkPackDownloaded: (packageId: string, sizeBytes: number) => void;
  onRemoveArtworkPack: (packageId: string) => void;
  onNotify: (message: string) => void;
}

export const OfflineManagerPanel: React.FC<OfflineManagerPanelProps> = ({
  offlinePackages,
  onRecordArtworkPackDownloaded,
  onRemoveArtworkPack,
  onNotify,
}) => {
  const { t } = useTranslation();
  const isOnline = useOnlineStatus();

  const [storage, setStorage] = useState<OfflineStorageSummary | null>(null);
  const [tasks, setTasks] = useState<Record<string, DownloadTaskProgress>>({});

  const refreshStorage = useCallback(async () => {
    const summary = await inspectOfflineStorage();
    setStorage(summary);
  }, []);

  useEffect(() => {
    void refreshStorage();
  }, [refreshStorage, offlinePackages]);

  const setTaskProgress = useCallback((progress: DownloadTaskProgress) => {
    setTasks((prev) => ({
      ...prev,
      [progress.id]: progress,
    }));
  }, []);

  const handleDownloadArtworkPack = async (packageId: string, titleKey: string) => {
    if (!isOnline) {
      onNotify(t('offline.needOnline'));
      return;
    }
    const res = await downloadArtworkPackageWithProgress(packageId, setTaskProgress);
    if (res.ok) {
      onRecordArtworkPackDownloaded(packageId, res.sizeBytes);
      setTasks((prev) => {
        const next = { ...prev };
        delete next[packageId];
        return next;
      });
      onNotify(t('offline.downloadDone', { name: t(titleKey) }));
    }
    void refreshStorage();
  };

  const handleRemoveArtworkPack = (packageId: string, titleKey: string) => {
    cancelOfflineDownload(packageId);
    setTasks((prev) => {
      const next = { ...prev };
      delete next[packageId];
      return next;
    });
    onRemoveArtworkPack(packageId);
    onNotify(t('offline.packRemovedKeepProgress', { name: t(titleKey) }));
    window.setTimeout(() => {
      void refreshStorage();
    }, 150);
  };

  const handleDownloadWorld = async (worldId: WorldId, nameKey: string) => {
    if (!isOnline) {
      onNotify(t('offline.needOnline'));
      return;
    }
    const taskId = `world:${worldId}`;
    const res = await downloadWorldPackageWithProgress(worldId, setTaskProgress);
    if (res.ok) {
      setTasks((prev) => {
        const next = { ...prev };
        delete next[taskId];
        return next;
      });
      onNotify(t('offline.worldDownloadDone', { name: t(nameKey) }));
    }
    void refreshStorage();
  };

  const handleRemoveWorld = async (worldId: WorldId, nameKey: string) => {
    const taskId = `world:${worldId}`;
    cancelOfflineDownload(taskId);
    setTasks((prev) => {
      const next = { ...prev };
      delete next[taskId];
      return next;
    });
    await removeWorldPackageOffline(worldId);
    onNotify(t('offline.worldRemoved', { name: t(nameKey) }));
    await refreshStorage();
  };

  const handleDownloadAllAudio = async () => {
    if (!isOnline) {
      onNotify(t('offline.needOnline'));
      return;
    }
    const res = await downloadAllAmbientAudioWithProgress(setTaskProgress);
    if (res.ok) {
      setTasks((prev) => {
        const next = { ...prev };
        delete next['ambient-audio-all'];
        return next;
      });
      onNotify(t('offline.audioDownloadDone'));
    }
    void refreshStorage();
  };

  const handleClearExtraAudio = async () => {
    cancelOfflineDownload('ambient-audio-all');
    setTasks((prev) => {
      const next = { ...prev };
      delete next['ambient-audio-all'];
      return next;
    });
    await removeAmbientAudioOffline(false);
    onNotify(t('offline.audioRemoved'));
    await refreshStorage();
  };

  const renderInterruptedMessage = (task: DownloadTaskProgress) => {
    const params = { done: task.completedItems, total: task.totalItems };
    if (task.errorReason === 'offline') return t('offline.interruptedOffline', params);
    if (task.errorReason === 'cancelled') return t('offline.interruptedCancelled', params);
    return t('offline.interruptedNetwork', params);
  };

  const audioTask = tasks['ambient-audio-all'];
  const allAudioCached =
    storage !== null && storage.cachedAudioCount >= storage.totalAudioCount && storage.totalAudioCount > 0;

  return (
    <div className="space-y-6">
      {/* 1. Starter Offline Sanctuary + Real Storage Breakdown */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
        <div className="rounded-[26px] bg-gradient-to-br from-[#FFFDF9] to-[#F3ECF9] border border-[#DFD4EC] p-4 sm:p-5 shadow-cozy-sm flex flex-col justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#EFEAF7] text-[#8C65B5] flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#6E4D96]">
                <CheckCircle2 className="w-3.5 h-3.5" />
                {t('offline.starterBadge')}
              </span>
              <h2 className="font-display font-bold text-base text-[#363B38] mt-0.5">
                {t('offline.starterTitle')}
              </h2>
              <p className="text-xs text-[#646B67] mt-1 leading-relaxed">
                {t('offline.starterDesc')}
              </p>
            </div>
          </div>

          <div className="pt-2.5 border-t border-[#E4DAEE] flex items-center justify-between gap-2 text-xs font-semibold text-[#5E8264]">
            <span>
              {storage?.starterWorldReady
                ? t('offline.starterStatusReady', {
                    artworks: storage.starterArtworksReadyCount,
                  })
                : t('offline.starterStatusPreparing')}
            </span>
          </div>
        </div>

        <div className="rounded-[26px] bg-[#FFFDF9] border border-[#EAE2D6] p-4 sm:p-5 shadow-cozy-sm flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-2xl bg-[#F3ECE1] text-[#8C65B5] flex items-center justify-center shrink-0">
                <HardDrive className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-display font-bold text-base text-[#363B38]">
                  {t('offline.storageTitle')}
                </h2>
                <p className="text-[11px] text-[#6C736F] tabular-nums">
                  {t('offline.storageTotal')}:{' '}
                  <strong className="text-[#363B38]">
                    {formatStorageBytes(storage?.totalCachedBytes ?? 0)}
                  </strong>
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-2xl bg-[#FAF6EF] border border-[#EAE2D6]/80 px-3 py-2">
              <div className="text-[11px] text-[#6C736F] truncate">
                {t('offline.storageArtworks')}
              </div>
              <div className="text-xs font-bold text-[#363B38] mt-0.5 tabular-nums">
                {formatStorageBytes(storage?.artworkBytes ?? 0)}
              </div>
            </div>
            <div className="rounded-2xl bg-[#FAF6EF] border border-[#EAE2D6]/80 px-3 py-2">
              <div className="text-[11px] text-[#6C736F] truncate">
                {t('offline.storageWorlds')}
              </div>
              <div className="text-xs font-bold text-[#363B38] mt-0.5 tabular-nums">
                {formatStorageBytes(storage?.worldBytes ?? 0)}
              </div>
            </div>
            <div className="rounded-2xl bg-[#FAF6EF] border border-[#EAE2D6]/80 px-3 py-2">
              <div className="text-[11px] text-[#6C736F] truncate">
                {t('offline.storageAudio')}
              </div>
              <div className="text-xs font-bold text-[#363B38] mt-0.5 tabular-nums">
                {formatStorageBytes(storage?.audioBytes ?? 0)}
              </div>
            </div>
          </div>

          <p className="text-[11px] text-[#6C736F] inline-flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-[#5E8264] shrink-0" />
            <span>{t('offline.storageSafeNote')}</span>
          </p>
        </div>
      </section>

      {/* 2. Offline Miniature Worlds (Cozy Village Starter + 5 Downloadable Worlds) */}
      <section className="space-y-3">
        <div>
          <h2 className="font-display font-bold text-lg text-[#363B38] inline-flex items-center gap-2">
            <Globe2 className="w-4 h-4 text-[#8C65B5]" />
            <span>{t('offline.worldsSectionTitle')}</span>
          </h2>
          <p className="text-xs text-[#6C736F] mt-0.5">{t('offline.worldsSectionSubtitle')}</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {WORLDS.map((world) => {
            const isStarter = world.id === STARTER_OFFLINE_WORLD_ID;
            const taskId = `world:${world.id}`;
            const task = tasks[taskId];
            const isDownloaded = storage?.downloadedWorldIds.includes(world.id) ?? false;
            const isDownloading = task?.status === 'downloading';
            const isInterrupted = task?.status === 'interrupted';

            return (
              <div
                key={world.id}
                className="rounded-[24px] bg-[#FFFDF9] border border-[#EAE2D6] p-3.5 shadow-cozy-sm space-y-2.5"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-14 h-12 rounded-2xl overflow-hidden bg-[#F3ECE1] shrink-0">
                      <img
                        src={world.dioramaImage}
                        alt={t(world.nameKey)}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-display font-bold text-[15px] text-[#363B38] truncate">
                        {t(world.nameKey)}
                      </h3>
                      <p className="text-[11px] font-medium text-[#6C736F] truncate">
                        {isStarter
                          ? t('offline.worldStarterReady')
                          : isDownloaded
                            ? t('offline.worldDownloaded', { count: world.objects.length })
                            : t('offline.worldObjectsCount', { count: world.objects.length })}
                      </p>
                    </div>
                  </div>

                  {isStarter ? (
                    <span className="min-h-[34px] px-3 rounded-xl bg-[#EAF4EC] text-[#4E7A56] text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{t('offline.starterBadge')}</span>
                    </span>
                  ) : isDownloading ? (
                    <button
                      type="button"
                      onClick={() => cancelOfflineDownload(taskId)}
                      className="min-h-[38px] px-3 rounded-xl bg-[#F3ECE1] hover:bg-[#EAE0D1] text-[#545B57] text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>{t('offline.cancel')}</span>
                    </button>
                  ) : isInterrupted ? (
                    <button
                      type="button"
                      onClick={() => void handleDownloadWorld(world.id, world.nameKey)}
                      className="min-h-[38px] px-3 rounded-xl bg-[#8C65B5] hover:bg-[#744E9D] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
                    >
                      <RotateCw className="w-3.5 h-3.5" />
                      <span>{t('offline.resume')}</span>
                    </button>
                  ) : isDownloaded ? (
                    <button
                      type="button"
                      onClick={() => void handleRemoveWorld(world.id, world.nameKey)}
                      className="min-h-[38px] px-3 rounded-xl bg-[#FBEAE6] hover:bg-[#F5D6CE] text-[#BD5A4F] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{t('offline.remove')}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void handleDownloadWorld(world.id, world.nameKey)}
                      className="min-h-[38px] px-3 rounded-xl bg-[#8C65B5] hover:bg-[#744E9D] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 shadow-cozy-sm transition-colors"
                    >
                      <CloudDownload className="w-3.5 h-3.5" />
                      <span>{t('offline.download')}</span>
                    </button>
                  )}
                </div>

                {isDownloading && task && (
                  <div className="space-y-1.5 pt-1">
                    <div className="flex items-center justify-between text-[11px] font-medium text-[#6C736F] tabular-nums">
                      <span>
                        {t('offline.downloadingProgress', {
                          done: task.completedItems,
                          total: task.totalItems,
                          percent: task.percent,
                        })}
                      </span>
                      <span>{formatStorageBytes(task.downloadedBytes)}</span>
                    </div>
                    <div className="h-2 rounded-full bg-[#EFEAF7] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#8C65B5] transition-all duration-200"
                        style={{ width: `${Math.max(5, task.percent)}%` }}
                      />
                    </div>
                  </div>
                )}

                {isInterrupted && task && (
                  <p className="text-[11px] font-medium text-[#A86B32] inline-flex items-center gap-1.5">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{renderInterruptedMessage(task)}</span>
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* 3. Offline Ambient Relaxation Audio */}
      <section className="rounded-[24px] bg-[#FFFDF9] border border-[#EAE2D6] p-4 shadow-cozy-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-[#EFEAF7] text-[#8C65B5] flex items-center justify-center shrink-0">
              <Headphones className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display font-bold text-[15px] text-[#363B38]">
                {t('offline.audioSectionTitle')}
              </h2>
              <p className="text-xs text-[#6C736F]">{t('offline.audioSectionSubtitle')}</p>
              <p className="text-[11px] font-semibold text-[#8C65B5] mt-0.5 tabular-nums">
                {t('offline.audioCachedStatus', {
                  cached: storage?.cachedAudioCount ?? 0,
                  total: storage?.totalAudioCount ?? 8,
                })}
                {storage && storage.audioBytes > 0
                  ? ` · ${formatStorageBytes(storage.audioBytes)}`
                  : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {audioTask?.status === 'downloading' ? (
              <button
                type="button"
                onClick={() => cancelOfflineDownload('ambient-audio-all')}
                className="min-h-[38px] px-3 rounded-xl bg-[#F3ECE1] hover:bg-[#EAE0D1] text-[#545B57] text-xs font-semibold inline-flex items-center gap-1"
              >
                <X className="w-3.5 h-3.5" />
                <span>{t('offline.cancel')}</span>
              </button>
            ) : audioTask?.status === 'interrupted' ? (
              <button
                type="button"
                onClick={() => void handleDownloadAllAudio()}
                className="min-h-[38px] px-3.5 rounded-xl bg-[#8C65B5] hover:bg-[#744E9D] text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <RotateCw className="w-3.5 h-3.5" />
                <span>{t('offline.resume')}</span>
              </button>
            ) : allAudioCached ? (
              <button
                type="button"
                onClick={() => void handleClearExtraAudio()}
                className="min-h-[38px] px-3.5 rounded-xl bg-[#FBEAE6] hover:bg-[#F5D6CE] text-[#BD5A4F] text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{t('offline.audioClearExtra')}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void handleDownloadAllAudio()}
                className="min-h-[38px] px-3.5 rounded-xl bg-[#8C65B5] hover:bg-[#744E9D] text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-cozy-sm"
              >
                <CloudDownload className="w-3.5 h-3.5" />
                <span>{t('offline.audioDownloadAll')}</span>
              </button>
            )}
          </div>
        </div>

        {audioTask?.status === 'downloading' && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-medium text-[#6C736F] tabular-nums">
              <span>
                {t('offline.downloadingProgress', {
                  done: audioTask.completedItems,
                  total: audioTask.totalItems,
                  percent: audioTask.percent,
                })}
              </span>
              <span>{formatStorageBytes(audioTask.downloadedBytes)}</span>
            </div>
            <div className="h-2 rounded-full bg-[#EFEAF7] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#8C65B5] transition-all duration-200"
                style={{ width: `${Math.max(5, audioTask.percent)}%` }}
              />
            </div>
          </div>
        )}

        {audioTask?.status === 'interrupted' && (
          <p className="text-[11px] font-medium text-[#A86B32] inline-flex items-center gap-1.5">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            <span>{renderInterruptedMessage(audioTask)}</span>
          </p>
        )}
      </section>

      {/* 4. Curated Artwork Packages (Classic, Pixel, Art, Living) */}
      <section className="space-y-3">
        <div>
          <h2 className="font-display font-bold text-lg text-[#363B38]">
            {t('offline.sectionTitle')}
          </h2>
          <p className="text-xs text-[#6C736F]">{t('offline.sectionSubtitle')}</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {OFFLINE_PACKAGES.map((pkg) => {
            const downloaded = offlinePackages[pkg.id];
            const task = tasks[pkg.id];
            const isDownloading = task?.status === 'downloading';
            const isInterrupted = task?.status === 'interrupted';

            return (
              <div
                key={pkg.id}
                className="rounded-[24px] bg-[#FFFDF9] border border-[#EAE2D6] p-4 shadow-cozy-sm space-y-2.5"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="font-display font-bold text-[15px] text-[#363B38] truncate">
                      {t(pkg.titleKey)}
                    </h3>
                    <p className="mt-0.5 text-xs text-[#6C736F] line-clamp-2">
                      {t(pkg.subtitleKey)}
                    </p>
                    <p className="mt-1.5 text-[11px] font-medium text-[#6C736F] tabular-nums">
                      {t(`mode.${pkg.mode}`)} ·{' '}
                      {t('discover.piecesCount', { count: pkg.artworkIds.length })}
                      {downloaded ? ` · ${formatStorageBytes(downloaded.sizeBytes)}` : ''}
                    </p>
                  </div>

                  {isDownloading ? (
                    <button
                      type="button"
                      onClick={() => cancelOfflineDownload(pkg.id)}
                      className="min-h-[40px] px-3 rounded-2xl bg-[#F3ECE1] hover:bg-[#EAE0D1] text-[#545B57] text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>{t('offline.cancel')}</span>
                    </button>
                  ) : isInterrupted ? (
                    <button
                      type="button"
                      onClick={() => void handleDownloadArtworkPack(pkg.id, pkg.titleKey)}
                      className="min-h-[40px] px-3.5 rounded-2xl bg-[#8C65B5] hover:bg-[#744E9D] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
                    >
                      <RotateCw className="w-3.5 h-3.5" />
                      <span>{t('offline.resume')}</span>
                    </button>
                  ) : downloaded ? (
                    <button
                      type="button"
                      onClick={() => handleRemoveArtworkPack(pkg.id, pkg.titleKey)}
                      className="min-h-[40px] px-3.5 rounded-2xl bg-[#FBEAE6] hover:bg-[#F5D6CE] text-[#BD5A4F] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 active:scale-95 transition-all"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{t('offline.remove')}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void handleDownloadArtworkPack(pkg.id, pkg.titleKey)}
                      className="min-h-[40px] px-3.5 rounded-2xl bg-[#8C65B5] hover:bg-[#744E9D] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 shadow-cozy-sm active:scale-95 transition-all"
                    >
                      <CloudDownload className="w-3.5 h-3.5" />
                      <span>{t('offline.download')}</span>
                    </button>
                  )}
                </div>

                {isDownloading && task && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] font-medium text-[#6C736F] tabular-nums">
                      <span>
                        {t('offline.downloadingProgress', {
                          done: task.completedItems,
                          total: task.totalItems,
                          percent: task.percent,
                        })}
                      </span>
                      <span>{formatStorageBytes(task.downloadedBytes)}</span>
                    </div>
                    <div className="h-2 rounded-full bg-[#EFEAF7] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#8C65B5] transition-all duration-200"
                        style={{ width: `${Math.max(5, task.percent)}%` }}
                      />
                    </div>
                  </div>
                )}

                {isInterrupted && task && (
                  <p className="text-[11px] font-medium text-[#A86B32] inline-flex items-center gap-1.5">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{renderInterruptedMessage(task)}</span>
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
