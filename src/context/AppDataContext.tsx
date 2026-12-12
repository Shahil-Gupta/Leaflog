import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Alert } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  Achievement,
  Book,
  BookCollection,
  Goal,
  ReadingSession,
  ShelfPlacement,
  UserProfile,
} from '../types/models';
import {
  AchievementRepo,
  BookRepo,
  CollectionRepo,
  ProfileRepo,
  SessionRepo,
  ShelfRepo,
} from '../db/repositories';
import {
  getEffectiveStreak,
  getLevelInfo,
  recomputeGoalsProgressFromDb,
  SaveSessionResult,
} from '../services/gamification';
import {
  clearLiveTimerNotification,
  syncLiveTimerNotification,
  syncStreakProtectionReminder,
} from '../services/notificationsService';
import { syncWidgetsFromAppState } from '../services/widgetsService';
import { logDevWarning } from '../utils/devLog';

export interface ActiveTimerSnapshot {
  bookId: string;
  startedAtMs: number;
  accumulatedMs: number;
  lastResumedAtMs: number | null;
  isPaused: boolean;
  startPage: number;
}

export type RefreshScope =
  | 'books'
  | 'sessions'
  | 'goals'
  | 'collections'
  | 'shelf'
  | 'achievements'
  | 'profile';

const ALL_REFRESH_SCOPES: RefreshScope[] = [
  'books',
  'sessions',
  'goals',
  'collections',
  'shelf',
  'achievements',
  'profile',
];

const ACTIVE_TIMER_KEY = 'leaflog_active_timer_v1';

interface AppDataContextValue {
  isReady: boolean;
  books: Book[];
  sessions: ReadingSession[];
  goals: Goal[];
  collections: BookCollection[];
  shelfPlacements: ShelfPlacement[];
  achievements: Achievement[];
  profile: UserProfile | null;
  activeTimer: ActiveTimerSnapshot | null;
  refreshAll: (scopes?: RefreshScope[]) => Promise<void>;
  patchBookInState: (book: Book) => void;
  applySessionResult: (result: SaveSessionResult) => void;
  updateProfile: (partial: Partial<UserProfile>) => Promise<UserProfile>;
  persistActiveTimer: (snapshot: ActiveTimerSnapshot | null) => Promise<void>;
}

const AppDataContext = createContext<AppDataContextValue>({
  isReady: false,
  books: [],
  sessions: [],
  goals: [],
  collections: [],
  shelfPlacements: [],
  achievements: [],
  profile: null,
  activeTimer: null,
  refreshAll: async () => {},
  patchBookInState: () => {},
  applySessionResult: () => {},
  updateProfile: async () => {
    throw new Error('AppDataProvider not mounted');
  },
  persistActiveTimer: async () => {},
});

function sameStringArray(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

function isBookEqual(a: Book, b: Book): boolean {
  return (
    a.localId === b.localId &&
    a.syncDate === b.syncDate &&
    a.syncStatus === b.syncStatus &&
    a.title === b.title &&
    a.author === b.author &&
    a.isbn === b.isbn &&
    a.description === b.description &&
    a.publisher === b.publisher &&
    a.publishedDate === b.publishedDate &&
    a.language === b.language &&
    a.format === b.format &&
    a.status === b.status &&
    a.orderInList === b.orderInList &&
    a.coverUrl === b.coverUrl &&
    a.cloudCoverUrl === b.cloudCoverUrl &&
    a.localCoverPath === b.localCoverPath &&
    a.localSpinePath === b.localSpinePath &&
    a.spineColorHex === b.spineColorHex &&
    a.spineStyle === b.spineStyle &&
    a.spineFoilHex === b.spineFoilHex &&
    a.totalPages === b.totalPages &&
    a.basePages === b.basePages &&
    a.currentPage === b.currentPage &&
    a.isPercentageMode === b.isPercentageMode &&
    a.totalAudioMs === b.totalAudioMs &&
    a.currentAudioMs === b.currentAudioMs &&
    a.readTimes === b.readTimes &&
    a.createdAt === b.createdAt &&
    a.startedAt === b.startedAt &&
    a.finishedAt === b.finishedAt &&
    a.lastSessionAt === b.lastSessionAt &&
    a.targetEndDate === b.targetEndDate &&
    a.rating === b.rating &&
    a.review === b.review &&
    a.borrowedFrom === b.borrowedFrom &&
    a.lentTo === b.lentTo &&
    a.isDeleted === b.isDeleted &&
    sameStringArray(a.genres, b.genres) &&
    sameStringArray(a.collectionIds, b.collectionIds)
  );
}

function isSessionEqual(a: ReadingSession, b: ReadingSession): boolean {
  return (
    a.localId === b.localId &&
    a.syncDate === b.syncDate &&
    a.bookId === b.bookId &&
    a.startDate === b.startDate &&
    a.endDate === b.endDate &&
    a.readTimeMs === b.readTimeMs &&
    a.startPage === b.startPage &&
    a.endPage === b.endPage &&
    a.pagesRead === b.pagesRead &&
    a.isAudioBook === b.isAudioBook
  );
}

function isGoalEqual(a: Goal, b: Goal): boolean {
  return (
    a.localId === b.localId &&
    a.syncDate === b.syncDate &&
    a.period === b.period &&
    a.metric === b.metric &&
    a.targetValue === b.targetValue &&
    a.progressValue === b.progressValue &&
    a.startDate === b.startDate &&
    a.endDate === b.endDate &&
    a.isActive === b.isActive &&
    a.isCompleted === b.isCompleted
  );
}

function isCollectionEqual(a: BookCollection, b: BookCollection): boolean {
  return (
    a.localId === b.localId &&
    a.syncDate === b.syncDate &&
    a.name === b.name &&
    a.orderInList === b.orderInList
  );
}

function isPlacementEqual(a: ShelfPlacement, b: ShelfPlacement): boolean {
  return (
    a.localId === b.localId &&
    a.syncDate === b.syncDate &&
    a.rowIndex === b.rowIndex &&
    a.slotIndex === b.slotIndex &&
    a.orientation === b.orientation &&
    a.bookId === b.bookId &&
    a.decorationKey === b.decorationKey
  );
}

function isAchievementEqual(a: Achievement, b: Achievement): boolean {
  return a.id === b.id && a.unlockedAt === b.unlockedAt;
}

function isProfileEqual(a: UserProfile | null, b: UserProfile | null): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return (
    a.uid === b.uid &&
    a.updatedAt === b.updatedAt &&
    a.displayName === b.displayName &&
    a.level === b.level &&
    a.xp === b.xp &&
    a.diamonds === b.diamonds &&
    a.currentStreak === b.currentStreak &&
    a.bestStreak === b.bestStreak &&
    a.streakFreezes === b.streakFreezes &&
    a.lastReadDateYMD === b.lastReadDateYMD &&
    a.activeThemeId === b.activeThemeId &&
    a.darkMode === b.darkMode &&
    a.libraryView === b.libraryView &&
    a.shelfStyle === b.shelfStyle &&
    a.shelfEdgeDecor === b.shelfEdgeDecor &&
    a.mascotCostume === b.mascotCostume &&
    a.dailyReminderTime === b.dailyReminderTime &&
    a.dailyReminderEnabled === b.dailyReminderEnabled &&
    a.showDetailedEndSession === b.showDetailedEndSession &&
    a.onboardingCompleted === b.onboardingCompleted
  );
}

function reconcileArray<T>(
  prev: T[],
  next: T[],
  getKey: (item: T) => string,
  isEqual: (a: T, b: T) => boolean
): T[] {
  if (prev.length === 0 && next.length === 0) return prev;
  const prevMap = new Map<string, T>();
  for (const item of prev) {
    prevMap.set(getKey(item), item);
  }
  let sameOrderAndRefs = prev.length === next.length;
  const result = next.map((item, idx) => {
    const existing = prevMap.get(getKey(item));
    const stabilized = existing && isEqual(existing, item) ? existing : item;
    if (sameOrderAndRefs && prev[idx] !== stabilized) {
      sameOrderAndRefs = false;
    }
    return stabilized;
  });
  return sameOrderAndRefs ? prev : result;
}

export function AppDataProvider({ children }: { children: React.ReactNode }) {
  const [isReady, setIsReady] = useState(false);
  const [books, setBooks] = useState<Book[]>([]);
  const [sessions, setSessions] = useState<ReadingSession[]>([]);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [collections, setCollections] = useState<BookCollection[]>([]);
  const [shelfPlacements, setShelfPlacements] = useState<ShelfPlacement[]>([]);
  const [achievements, setAchievements] = useState<Achievement[]>([]);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [activeTimer, setActiveTimer] = useState<ActiveTimerSnapshot | null>(null);

  const booksRef = useRef(books);
  booksRef.current = books;

  const refreshAll = useCallback(async (scopes?: RefreshScope[]) => {
    const scopeSet = new Set<RefreshScope>(
      scopes && scopes.length > 0 ? scopes : ALL_REFRESH_SCOPES
    );

    const needBooks = scopeSet.has('books');
    const needSessions = scopeSet.has('sessions');
    const needGoals = scopeSet.has('goals') || needBooks || needSessions;
    const needCollections = scopeSet.has('collections');
    const needShelf = scopeSet.has('shelf');
    const needAchievements = scopeSet.has('achievements');
    const needProfile = scopeSet.has('profile');

    const [
      fetchedBooks,
      fetchedSessions,
      fetchedCollections,
      fetchedShelf,
      fetchedAchievements,
      fetchedProfile,
      fetchedGoals,
    ] = await Promise.all([
      needBooks ? BookRepo.getAll() : Promise.resolve(null),
      needSessions ? SessionRepo.getAll() : Promise.resolve(null),
      needCollections ? CollectionRepo.getAll() : Promise.resolve(null),
      needShelf ? ShelfRepo.getAll() : Promise.resolve(null),
      needAchievements ? AchievementRepo.getAll() : Promise.resolve(null),
      needProfile ? ProfileRepo.get() : Promise.resolve(null),
      needGoals ? recomputeGoalsProgressFromDb() : Promise.resolve(null),
    ]);

    const currentBooks = fetchedBooks ?? booksRef.current;

    if (fetchedBooks) {
      setBooks((prev) =>
        reconcileArray(prev, fetchedBooks, (item) => item.localId, isBookEqual)
      );
    }

    if (fetchedSessions) {
      const validBookIds = new Set(currentBooks.map((item) => item.localId));
      const filteredSessions = fetchedSessions.filter((item) => validBookIds.has(item.bookId));
      setSessions((prev) =>
        reconcileArray(prev, filteredSessions, (item) => item.localId, isSessionEqual)
      );
    } else if (fetchedBooks) {
      const validBookIds = new Set(fetchedBooks.map((item) => item.localId));
      setSessions((prev) => {
        const filtered = prev.filter((item) => validBookIds.has(item.bookId));
        return filtered.length === prev.length ? prev : filtered;
      });
    }

    if (fetchedGoals) {
      setGoals((prev) =>
        reconcileArray(prev, fetchedGoals, (item) => item.localId, isGoalEqual)
      );
    }

    if (fetchedCollections) {
      setCollections((prev) =>
        reconcileArray(prev, fetchedCollections, (item) => item.localId, isCollectionEqual)
      );
    }

    if (fetchedShelf) {
      setShelfPlacements((prev) =>
        reconcileArray(prev, fetchedShelf, (item) => item.localId, isPlacementEqual)
      );
    }

    if (fetchedAchievements) {
      setAchievements((prev) =>
        reconcileArray(prev, fetchedAchievements, (item) => item.id, isAchievementEqual)
      );
    }

    if (fetchedProfile) {
      setProfile((prev) => (isProfileEqual(prev, fetchedProfile) ? prev : fetchedProfile));
    }
  }, []);

  const patchBookInState = useCallback((updatedBook: Book) => {
    setBooks((prev) => {
      const idx = prev.findIndex((b) => b.localId === updatedBook.localId);
      if (idx === -1) {
        return [updatedBook, ...prev];
      }
      if (isBookEqual(prev[idx], updatedBook)) {
        return prev;
      }
      const next = [...prev];
      next[idx] = updatedBook;
      return next;
    });
  }, []);

  const applySessionResult = useCallback((result: SaveSessionResult) => {
    setBooks((prev) => {
      const idx = prev.findIndex((b) => b.localId === result.updatedBook.localId);
      const next = idx === -1 ? [result.updatedBook, ...prev] : [...prev];
      if (idx !== -1) {
        next[idx] = result.updatedBook;
      }
      next.sort(
        (a, b) => (b.lastSessionAt ?? b.createdAt) - (a.lastSessionAt ?? a.createdAt)
      );
      return next;
    });

    setSessions((prev) => {
      if (prev.some((s) => s.localId === result.session.localId)) return prev;
      return [result.session, ...prev].sort((a, b) => b.startDate - a.startDate);
    });

    setGoals((prev) =>
      reconcileArray(prev, result.updatedGoals, (item) => item.localId, isGoalEqual)
    );

    setProfile((prev) =>
      isProfileEqual(prev, result.updatedProfile) ? prev : result.updatedProfile
    );

    if (result.unlockedAchievements.length > 0) {
      const unlockedMap = new Map(
        result.unlockedAchievements.map((a) => [a.id, a])
      );
      setAchievements((prev) =>
        prev.map((item) => unlockedMap.get(item.id) ?? item)
      );
    }
  }, []);

  useEffect(() => {
    (async () => {
      try {
        await refreshAll();
        const rawTimer = await AsyncStorage.getItem(ACTIVE_TIMER_KEY);
        if (rawTimer) {
          setActiveTimer(JSON.parse(rawTimer));
        }
      } catch (err: any) {
        Alert.alert(
          'Storage Error',
          err?.message || 'Could not initialize your library database. Please try again.'
        );
      } finally {
        setIsReady(true);
      }
    })();
  }, [refreshAll]);

  const updateProfile = useCallback(async (partial: Partial<UserProfile>) => {
    const next = await ProfileRepo.update(partial);
    setProfile((prev) => (isProfileEqual(prev, next) ? prev : next));
    return next;
  }, []);

  const persistActiveTimer = useCallback(async (snapshot: ActiveTimerSnapshot | null) => {
    setActiveTimer(snapshot);
    if (snapshot) {
      await AsyncStorage.setItem(ACTIVE_TIMER_KEY, JSON.stringify(snapshot));
    } else {
      await AsyncStorage.removeItem(ACTIVE_TIMER_KEY);
    }
  }, []);

  // Narrow widget sync dependencies to only the featured book and fields the widgets display
  const widgetSyncSummary = useMemo(() => {
    const activeTimerBook = activeTimer
      ? books.find((b) => b.localId === activeTimer.bookId)
      : undefined;

    let featuredBook = activeTimerBook ?? null;
    if (!featuredBook) {
      let bestTs = -1;
      for (const b of books) {
        if (b.status !== 'READING') continue;
        const ts = b.lastSessionAt ?? b.startedAt ?? b.createdAt;
        if (ts > bestTs) {
          bestTs = ts;
          featuredBook = b;
        }
      }
    }

    let booksFinished = 0;
    for (const b of books) {
      if (b.status === 'FINISHED') booksFinished++;
    }

    const dailyGoal =
      goals.find((g) => g.period === 'DAILY' && g.isActive) ||
      goals.find((g) => g.period === 'DAILY') ||
      null;

    const levelInfo = getLevelInfo(profile?.xp ?? 0);

    const payload = {
      bookId: featuredBook?.localId ?? '',
      bookTitle: featuredBook?.title ?? '',
      bookAuthor: featuredBook?.author ?? '',
      currentPage: featuredBook?.currentPage ?? 0,
      totalPages: featuredBook?.totalPages ?? 0,
      isPercentageMode: Boolean(featuredBook?.isPercentageMode),
      coverUri: featuredBook?.localCoverPath || featuredBook?.coverUrl || '',
      spineColorHex: featuredBook?.spineColorHex || '#29B6F6',
      timerActive: Boolean(activeTimerBook),
      timerPaused: Boolean(activeTimer?.isPaused),
      streakDays: profile?.currentStreak ?? 0,
      streakFreezes: profile?.streakFreezes ?? 0,
      lastReadYMD: profile?.lastReadDateYMD ?? '',
      goalProgress: dailyGoal?.progressValue ?? 0,
      goalTarget: dailyGoal?.targetValue ?? 30,
      goalMetric: dailyGoal?.metric ?? 'TIME_MINUTES',
      booksFinished,
      level: levelInfo.level,
      levelTitle: levelInfo.title,
    };

    const sig = JSON.stringify(payload);
    return { sig, featuredBook };
  }, [books, goals, profile?.xp, profile?.currentStreak, profile?.streakFreezes, profile?.lastReadDateYMD, activeTimer?.bookId, activeTimer?.isPaused]);

  const lastWidgetSigRef = useRef<string>('');
  useEffect(() => {
    if (!isReady) return;
    if (lastWidgetSigRef.current === widgetSyncSummary.sig) return;
    lastWidgetSigRef.current = widgetSyncSummary.sig;

    syncWidgetsFromAppState({
      books,
      goals,
      profile,
      activeTimer: activeTimer
        ? { bookId: activeTimer.bookId, isPaused: activeTimer.isPaused }
        : null,
    });
  }, [isReady, widgetSyncSummary, books, goals, profile, activeTimer]);

  // Narrow live timer notification dependencies to only the active timer and its specific book
  const timerBook = useMemo(
    () => (activeTimer ? books.find((b) => b.localId === activeTimer.bookId) ?? null : null),
    [books, activeTimer?.bookId]
  );
  const timerBookId = timerBook?.localId ?? null;
  const timerBookTitle = timerBook?.title ?? '';
  const timerBookLocalCover = timerBook?.localCoverPath;
  const timerBookRemoteCover = timerBook?.coverUrl;

  useEffect(() => {
    if (!isReady) return;
    if (!activeTimer || !timerBookId) {
      clearLiveTimerNotification();
      return;
    }
    const unpausedGap =
      !activeTimer.isPaused && activeTimer.lastResumedAtMs
        ? Math.max(0, Date.now() - activeTimer.lastResumedAtMs)
        : 0;
    if (unpausedGap > 4 * 60 * 60 * 1000) {
      clearLiveTimerNotification();
      return;
    }
    syncLiveTimerNotification({
      book: {
        localId: timerBookId,
        title: timerBookTitle,
        localCoverPath: timerBookLocalCover,
        coverUrl: timerBookRemoteCover,
      },
      elapsedMs: activeTimer.accumulatedMs + unpausedGap,
      isPaused: activeTimer.isPaused,
      askPermission: !activeTimer.isPaused,
    }).catch((err) => logDevWarning('syncLiveTimerNotification', err));
  }, [
    isReady,
    activeTimer,
    timerBookId,
    timerBookTitle,
    timerBookLocalCover,
    timerBookRemoteCover,
  ]);

  const effectiveStreak = useMemo(
    () => getEffectiveStreak(profile),
    [profile?.currentStreak, profile?.streakFreezes, profile?.lastReadDateYMD]
  );
  const lastReadDateYMD = profile?.lastReadDateYMD;

  useEffect(() => {
    if (!isReady || !profile) return;
    syncStreakProtectionReminder(effectiveStreak, lastReadDateYMD).catch((err) =>
      logDevWarning('syncStreakProtectionReminder', err)
    );
  }, [isReady, Boolean(profile), effectiveStreak, lastReadDateYMD]);

  const contextValue = useMemo<AppDataContextValue>(
    () => ({
      isReady,
      books,
      sessions,
      goals,
      collections,
      shelfPlacements,
      achievements,
      profile,
      activeTimer,
      refreshAll,
      patchBookInState,
      applySessionResult,
      updateProfile,
      persistActiveTimer,
    }),
    [
      isReady,
      books,
      sessions,
      goals,
      collections,
      shelfPlacements,
      achievements,
      profile,
      activeTimer,
      refreshAll,
      patchBookInState,
      applySessionResult,
      updateProfile,
      persistActiveTimer,
    ]
  );

  return (
    <AppDataContext.Provider value={contextValue}>
      {children}
    </AppDataContext.Provider>
  );
}

export function useAppData() {
  return useContext(AppDataContext);
}
