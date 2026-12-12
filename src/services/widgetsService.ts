import { DeviceEventEmitter, NativeModules, Platform } from 'react-native';
import { Book, Goal, UserProfile } from '../types/models';
import { getLevelInfo } from './gamification';
import { resolveLocalImageUri } from './mediaStorage';
import { toYMD } from '../utils/ids';
import { logDevWarning } from '../utils/devLog';

export interface ActiveTimerWidgetHint {
  bookId: string;
  isPaused: boolean;
}

export interface WidgetLaunchAction {
  action: 'OPEN_TIMER' | 'OPEN_BOOK' | 'OPEN_GOALS' | 'OPEN_LIBRARY';
  bookId?: string;
}

interface LeafLogNativeBridge {
  syncWidgetState(payload: Record<string, unknown>): Promise<boolean>;
  showLiveTimerNotification(
    bookId: string,
    bookTitle: string,
    coverPath: string | null,
    elapsedMs: number,
    isPaused: boolean
  ): void;
  dismissLiveTimerNotification(): void;
  consumeInitialLaunchAction(): Promise<WidgetLaunchAction | null>;
}

const nativeBridge: LeafLogNativeBridge | undefined =
  Platform.OS === 'android' ? NativeModules.LeafLogNative : undefined;

export async function syncWidgetsFromAppState(params: {
  books: Book[];
  goals: Goal[];
  profile: UserProfile | null;
  activeTimer: ActiveTimerWidgetHint | null;
}): Promise<void> {
  if (!nativeBridge?.syncWidgetState) return;
  try {
    const { books, goals, profile, activeTimer } = params;

    const activeTimerBook = activeTimer
      ? books.find((b) => b.localId === activeTimer.bookId)
      : undefined;

    const readingBooks = books
      .filter((b) => b.status === 'READING')
      .sort(
        (a, b) =>
          (b.lastSessionAt ?? b.startedAt ?? b.createdAt) -
          (a.lastSessionAt ?? a.startedAt ?? a.createdAt)
      );

    const featuredBook = activeTimerBook || readingBooks[0] || null;
    const resolvedCover = featuredBook
      ? resolveLocalImageUri(featuredBook.localCoverPath || featuredBook.coverUrl) || ''
      : '';

    const dailyGoal =
      goals.find((g) => g.period === 'DAILY' && g.isActive) ||
      goals.find((g) => g.period === 'DAILY') ||
      null;

    const levelInfo = getLevelInfo(profile?.xp ?? 0);
    const booksFinished = books.filter((b) => b.status === 'FINISHED').length;

    await nativeBridge.syncWidgetState({
      bookId: featuredBook?.localId ?? '',
      bookTitle: featuredBook?.title ?? '',
      bookAuthor: featuredBook?.author ?? '',
      currentPage: featuredBook?.currentPage ?? 0,
      totalPages: featuredBook?.totalPages ?? 0,
      isPercentageMode: Boolean(featuredBook?.isPercentageMode),
      coverPath: resolvedCover,
      spineColorHex: featuredBook?.spineColorHex || '#29B6F6',
      timerActive: Boolean(activeTimerBook),
      timerPaused: Boolean(activeTimer?.isPaused),
      streakDays: profile?.currentStreak ?? 0,
      streakFreezes: profile?.streakFreezes ?? 0,
      lastReadYMD: profile?.lastReadDateYMD ?? '',
      goalProgress: dailyGoal?.progressValue ?? 0,
      goalTarget: dailyGoal?.targetValue ?? 30,
      goalMetric: dailyGoal?.metric ?? 'TIME_MINUTES',
      goalUpdatedYMD: toYMD(Date.now()),
      booksFinished,
      level: levelInfo.level,
      levelTitle: levelInfo.title,
    });
  } catch (err) {
    logDevWarning('syncWidgetState', err);
  }
}

export function showNativeLiveTimerNotification(params: {
  bookId: string;
  bookTitle: string;
  coverPath?: string;
  elapsedMs: number;
  isPaused: boolean;
}): void {
  if (!nativeBridge?.showLiveTimerNotification) return;
  try {
    const resolved = resolveLocalImageUri(params.coverPath) ?? null;
    nativeBridge.showLiveTimerNotification(
      params.bookId,
      params.bookTitle,
      resolved,
      Math.max(0, params.elapsedMs),
      params.isPaused
    );
  } catch (err) {
    logDevWarning('showNativeLiveTimerNotification', err);
  }
}

export function dismissNativeLiveTimerNotification(): void {
  if (!nativeBridge?.dismissLiveTimerNotification) return;
  try {
    nativeBridge.dismissLiveTimerNotification();
  } catch (err) {
    logDevWarning('dismissNativeLiveTimerNotification', err);
  }
}

export async function consumeInitialWidgetLaunchAction(): Promise<WidgetLaunchAction | null> {
  if (!nativeBridge?.consumeInitialLaunchAction) return null;
  try {
    return await nativeBridge.consumeInitialLaunchAction();
  } catch (err) {
    logDevWarning('consumeInitialWidgetLaunchAction', err);
    return null;
  }
}

export function subscribeToWidgetLaunchActions(
  listener: (action: WidgetLaunchAction) => void
): () => void {
  if (Platform.OS !== 'android') return () => {};
  const sub = DeviceEventEmitter.addListener('LeafLogLaunchAction', listener);
  return () => sub.remove();
}
