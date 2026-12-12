import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { Book, Goal, UserProfile } from '../types/models';
import { addDaysMs, toYMD } from '../utils/ids';
import { logDevWarning } from '../utils/devLog';
import {
  dismissNativeLiveTimerNotification,
  showNativeLiveTimerNotification,
} from './widgetsService';

const NOTIF_PREFS_KEY = 'leaflog_notification_prefs_v1';
const DAILY_REMINDER_ID = 'leaflog_daily_reminder';
const STREAK_REMINDER_ID = 'leaflog_streak_protection';

export interface NotificationPreferences {
  liveTimerEnabled: boolean;
  goalAlertsEnabled: boolean;
  streakAlertsEnabled: boolean;
}

const DEFAULT_PREFS: NotificationPreferences = {
  liveTimerEnabled: true,
  goalAlertsEnabled: true,
  streakAlertsEnabled: true,
};

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export async function getNotificationPreferences(): Promise<NotificationPreferences> {
  try {
    const raw = await AsyncStorage.getItem(NOTIF_PREFS_KEY);
    if (!raw) return DEFAULT_PREFS;
    return { ...DEFAULT_PREFS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_PREFS;
  }
}

export async function updateNotificationPreferences(
  partial: Partial<NotificationPreferences>
): Promise<NotificationPreferences> {
  const next = { ...(await getNotificationPreferences()), ...partial };
  await AsyncStorage.setItem(NOTIF_PREFS_KEY, JSON.stringify(next));
  if (!next.liveTimerEnabled) {
    dismissNativeLiveTimerNotification();
  }
  if (!next.streakAlertsEnabled) {
    await Notifications.cancelScheduledNotificationAsync(STREAK_REMINDER_ID).catch((err) =>
      logDevWarning('cancelStreakReminder', err)
    );
  }
  return next;
}

export async function ensureNotificationChannels(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync('reading_reminders', {
    name: 'Reading Reminders',
    importance: Notifications.AndroidImportance.DEFAULT,
    description: 'Cozy daily reading reminders from Bloo',
  });
  await Notifications.setNotificationChannelAsync('goal_milestones', {
    name: 'Goals & Streak Alerts',
    importance: Notifications.AndroidImportance.HIGH,
    description: 'Celebrates finished daily goals and keeps your streak safe',
  });
}

export async function requestNotificationPermissionIfNeeded(): Promise<boolean> {
  try {
    const existing = await Notifications.getPermissionsAsync();
    if (existing.status === 'granted') return true;
    const req = await Notifications.requestPermissionsAsync();
    return req.status === 'granted';
  } catch {
    return false;
  }
}

export async function scheduleDailyReadingReminder(
  enabled: boolean,
  timeHHmm: string
): Promise<boolean> {
  await Notifications.cancelScheduledNotificationAsync(DAILY_REMINDER_ID).catch((err) =>
    logDevWarning('cancelDailyReminder', err)
  );
  if (!enabled) return true;

  const granted = await requestNotificationPermissionIfNeeded();
  if (!granted) return false;

  await ensureNotificationChannels();

  const [hStr, mStr] = timeHHmm.split(':');
  const hour = Math.min(23, Math.max(0, parseInt(hStr || '20', 10) || 20));
  const minute = Math.min(59, Math.max(0, parseInt(mStr || '0', 10) || 0));

  await Notifications.scheduleNotificationAsync({
    identifier: DAILY_REMINDER_ID,
    content: {
      title: 'Cozy Reading Time 💙📖',
      body: 'Bloo saved your spot! Open LeafLog for a few calm pages today.',
      sound: true,
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour,
      minute,
      channelId: Platform.OS === 'android' ? 'reading_reminders' : undefined,
    },
  });

  return true;
}

export async function sendTestCuteNotification(): Promise<boolean> {
  const granted = await requestNotificationPermissionIfNeeded();
  if (!granted) return false;
  await ensureNotificationChannels();
  await Notifications.scheduleNotificationAsync({
    content: {
      title: 'Bloo says hi! 🌱📚',
      body: 'Notifications are all set — ready to cheer on every page you read.',
      sound: true,
    },
    trigger:
      Platform.OS === 'android'
        ? {
            type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
            seconds: 1,
            repeats: false,
            channelId: 'reading_reminders',
          }
        : null,
  });
  return true;
}

export async function syncLiveTimerNotification(params: {
  book: Pick<Book, 'localId' | 'title' | 'localCoverPath' | 'coverUrl'>;
  elapsedMs: number;
  isPaused: boolean;
  askPermission?: boolean;
}): Promise<void> {
  const prefs = await getNotificationPreferences();
  if (!prefs.liveTimerEnabled) {
    dismissNativeLiveTimerNotification();
    return;
  }

  if (params.askPermission) {
    const granted = await requestNotificationPermissionIfNeeded();
    if (!granted) return;
  }

  showNativeLiveTimerNotification({
    bookId: params.book.localId,
    bookTitle: params.book.title,
    coverPath: params.book.localCoverPath || params.book.coverUrl,
    elapsedMs: params.elapsedMs,
    isPaused: params.isPaused,
  });
}

export function clearLiveTimerNotification(): void {
  dismissNativeLiveTimerNotification();
}

export async function syncStreakProtectionReminder(
  currentStreak: number,
  lastReadDateYMD?: string
): Promise<void> {
  await Notifications.cancelScheduledNotificationAsync(STREAK_REMINDER_ID).catch((err) =>
    logDevWarning('cancelStreakReminderBeforeReschedule', err)
  );

  const prefs = await getNotificationPreferences();
  if (!prefs.streakAlertsEnabled || currentStreak <= 0) return;

  const perm = await Notifications.getPermissionsAsync().catch((err) => {
    logDevWarning('getNotificationPermissions', err);
    return null;
  });
  if (perm?.status !== 'granted') return;

  await ensureNotificationChannels();

  const now = new Date();
  const todayYMD = toYMD(now.getTime());
  const readToday = lastReadDateYMD === todayYMD;

  // If the user already read today, schedule tomorrow's evening reminder at 21:00;
  // otherwise schedule tonight at 20:30 if it hasn't passed yet.
  const target = new Date(readToday ? addDaysMs(now.getTime(), 1) : now.getTime());
  target.setHours(readToday ? 21 : 20, readToday ? 0 : 30, 0, 0);

  if (target.getTime() <= Date.now() + 60_000) {
    return;
  }

  await Notifications.scheduleNotificationAsync({
    identifier: STREAK_REMINDER_ID,
    content: {
      title: `Keep your ${currentStreak}-day streak glowing! 🔥`,
      body: 'Log even a few minutes today so Bloo keeps your streak safe 💙',
      sound: true,
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: target,
      channelId: Platform.OS === 'android' ? 'goal_milestones' : undefined,
    },
  });
}

export async function handlePostSessionNotifications(params: {
  completedDailyGoal: Goal | null;
  updatedProfile: UserProfile;
}): Promise<void> {
  const { completedDailyGoal, updatedProfile } = params;
  const prefs = await getNotificationPreferences();

  try {
    const perm = await Notifications.getPermissionsAsync();
    if (perm.status !== 'granted') return;
    await ensureNotificationChannels();

    if (completedDailyGoal && prefs.goalAlertsEnabled) {
      const unit = completedDailyGoal.metric === 'PAGES' ? 'pages' : 'min';
      await Notifications.scheduleNotificationAsync({
        content: {
          title: 'Daily Reading Goal Complete! 🎉',
          body: `You hit ${completedDailyGoal.targetValue} ${unit} today! Bloo is cheering for you 💙`,
          sound: true,
        },
        trigger:
          Platform.OS === 'android'
            ? {
                type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
                seconds: 1,
                repeats: false,
                channelId: 'goal_milestones',
              }
            : null,
      });
    }

    await syncStreakProtectionReminder(
      updatedProfile.currentStreak,
      updatedProfile.lastReadDateYMD
    );
  } catch (err) {
    logDevWarning('handlePostSessionNotifications', err);
  }
}
