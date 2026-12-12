import { LocalNotifications } from '@capacitor/local-notifications';
import { DailyReminderSettings } from '../types';
import { isCapacitorPluginAvailable, isNativeApp } from './capacitorRuntime';

const DAILY_REMINDER_NOTIFICATION_ID = 7001;

export interface NativeReminderSyncResult {
  nativeHandled: boolean;
  scheduled: boolean;
  permissionStatus: 'granted' | 'denied' | 'prompt' | 'web';
}

function parseTimeParts(timeStr: string): { hour: number; minute: number } {
  const match = /^(\d{1,2}):(\d{2})$/.exec((timeStr || '').trim());
  if (!match) return { hour: 19, minute: 30 };
  const hour = Math.max(0, Math.min(23, Number(match[1])));
  const minute = Math.max(0, Math.min(59, Number(match[2])));
  return { hour, minute };
}

/**
 * Syncs Colorlune's opt-in Daily Coloring Reminder with native iOS UserNotifications
 * and Android NotificationManager via @capacitor/local-notifications.
 * Never requests permissions unless the user explicitly enables daily reminders.
 */
export async function syncNativeDailyReminderNotification(
  reminder: DailyReminderSettings,
  title: string,
  body: string
): Promise<NativeReminderSyncResult> {
  if (!isNativeApp() || !isCapacitorPluginAvailable('LocalNotifications')) {
    return {
      nativeHandled: false,
      scheduled: false,
      permissionStatus: 'web',
    };
  }

  try {
    // Always cancel prior scheduled reminder before re-scheduling or disabling
    await LocalNotifications.cancel({
      notifications: [{ id: DAILY_REMINDER_NOTIFICATION_ID }],
    }).catch(() => {});

    if (!reminder.enabled) {
      return {
        nativeHandled: true,
        scheduled: false,
        permissionStatus: 'granted',
      };
    }

    let perm = await LocalNotifications.checkPermissions();
    if (perm.display !== 'granted') {
      perm = await LocalNotifications.requestPermissions();
    }

    if (perm.display !== 'granted') {
      return {
        nativeHandled: true,
        scheduled: false,
        permissionStatus: perm.display === 'denied' ? 'denied' : 'prompt',
      };
    }

    const { hour, minute } = parseTimeParts(reminder.time);
    await LocalNotifications.schedule({
      notifications: [
        {
          id: DAILY_REMINDER_NOTIFICATION_ID,
          title,
          body,
          schedule: {
            on: { hour, minute },
            repeats: true,
            allowWhileIdle: false,
          },
          smallIcon: 'ic_stat_colorlune',
          iconColor: '#8C65B5',
        },
      ],
    });

    return {
      nativeHandled: true,
      scheduled: true,
      permissionStatus: 'granted',
    };
  } catch {
    return {
      nativeHandled: true,
      scheduled: false,
      permissionStatus: 'denied',
    };
  }
}
