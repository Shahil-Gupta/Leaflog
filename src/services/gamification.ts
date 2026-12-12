import type * as SQLite from 'expo-sqlite';
import {
  Achievement,
  Book,
  Goal,
  ReadingSession,
  UserProfile,
} from '../types/models';
import { getDb, runInDbTransaction } from '../db/database';
import {
  addSessionWithDb,
  getAllGoalsWithDb,
  getBookCountsWithDb,
  getGoalProgressSqlWithDb,
  getJournalCountsWithDb,
  getProfileWithDb,
  getReadRecordsWithDb,
  GoalRepo,
  insertReadRecordWithDb,
  syncBookReadSummaryWithDb,
  unlockAchievementWithDb,
  updateProfileWithDb,
  upsertBookWithDb,
  upsertGoalWithDb,
} from '../db/repositories';
import { logDevWarning } from '../utils/devLog';
import {
  addDaysMs,
  diffCalendarDays,
  endOfDayMs,
  endOfMonthMs,
  endOfYearMs,
  startOfDayMs,
  startOfMonthMs,
  startOfYearMs,
  toYMD,
} from '../utils/ids';
import { handlePostSessionNotifications } from './notificationsService';

export interface LevelInfo {
  level: number;
  title: string;
  currentLevelXp: number;
  nextLevelXp: number;
  progressFraction: number;
}

const LEVEL_TITLES = [
  'Bookworm',
  'Page Turner',
  'Chapter Chaser',
  'Story Seeker',
  'Ink Explorer',
  'Volume Voyager',
  'Literary Sage',
  'Grand Archivist',
];

export function xpRequiredForLevel(level: number): number {
  return Math.round(150 * Math.pow(level, 1.35));
}

export function getLevelInfo(totalXp: number): LevelInfo {
  let level = 1;
  let remaining = Math.max(0, totalXp);
  while (remaining >= xpRequiredForLevel(level)) {
    remaining -= xpRequiredForLevel(level);
    level++;
  }
  const next = xpRequiredForLevel(level);
  const title = LEVEL_TITLES[Math.min(level - 1, LEVEL_TITLES.length - 1)];
  return {
    level,
    title,
    currentLevelXp: remaining,
    nextLevelXp: next,
    progressFraction: next > 0 ? Math.min(1, remaining / next) : 0,
  };
}

/**
 * Computes the user's current active streak at display time so stale multi-day
 * streaks reset to 0 after missed days instead of waiting for the next session.
 */
export function getEffectiveStreak(
  profile: Pick<UserProfile, 'currentStreak' | 'streakFreezes' | 'lastReadDateYMD'> | null | undefined,
  nowMs = Date.now()
): number {
  if (!profile || profile.currentStreak <= 0 || !profile.lastReadDateYMD) {
    return 0;
  }
  const todayYMD = toYMD(nowMs);
  const yesterdayYMD = toYMD(addDaysMs(nowMs, -1));
  const twoDaysAgoYMD = toYMD(addDaysMs(nowMs, -2));

  if (
    profile.lastReadDateYMD === todayYMD ||
    profile.lastReadDateYMD === yesterdayYMD
  ) {
    return profile.currentStreak;
  }
  if (
    profile.lastReadDateYMD === twoDaysAgoYMD &&
    profile.streakFreezes > 0
  ) {
    return profile.currentStreak;
  }
  return 0;
}

/**
 * Calculates reading speed in real pages/hour, excluding percentage-mode books
 * whose `pagesRead` tracks percentage points rather than physical pages.
 */
export function calculateReadingSpeedPagesPerHour(
  sessions: ReadingSession[],
  percentageBookIds?: Set<string>
): number {
  const validSessions = percentageBookIds
    ? sessions.filter((s) => !percentageBookIds.has(s.bookId))
    : sessions;
  const totalPages = validSessions.reduce((sum, s) => sum + Math.max(0, s.pagesRead), 0);
  const totalHours = validSessions.reduce((sum, s) => sum + s.readTimeMs, 0) / 3600000;
  if (totalHours <= 0.01 || totalPages <= 0) return 0;
  return Math.round(totalPages / totalHours);
}

export function estimateFinishEtaMs(
  book: Book,
  bookSessions: ReadingSession[],
  allSessions: ReadingSession[],
  percentageBookIds?: Set<string>
): number | null {
  const unitsLeft = Math.max(0, book.totalPages - book.currentPage);
  if (unitsLeft === 0 || book.totalPages <= 0) return null;

  if (book.isPercentageMode) {
    const pctPerHour = calculateReadingSpeedPagesPerHour(bookSessions);
    if (pctPerHour <= 0) return null;
    return Math.round((unitsLeft / pctPerHour) * 3600000);
  }

  let speed = calculateReadingSpeedPagesPerHour(bookSessions);
  if (speed <= 0) speed = calculateReadingSpeedPagesPerHour(allSessions, percentageBookIds);
  if (speed <= 0) speed = 25; // sensible default 25 pages/hr

  return Math.round((unitsLeft / speed) * 3600000);
}

export function calculateDailyPaceForEndDate(
  book: Book,
  targetEndDateMs: number,
  speedPagesPerHour: number
): { daysLeft: number; pagesPerDay: number; minutesPerDay: number } | null {
  const pagesLeft = Math.max(0, book.totalPages - book.currentPage);
  if (pagesLeft <= 0) return null;
  const daysLeft = Math.max(1, diffCalendarDays(targetEndDateMs, Date.now()));
  const pagesPerDay = Math.ceil(pagesLeft / daysLeft);
  if (book.isPercentageMode) {
    const minutesPerDay =
      speedPagesPerHour > 0
        ? Math.max(1, Math.round((pagesPerDay / speedPagesPerHour) * 60))
        : 0;
    return { daysLeft, pagesPerDay, minutesPerDay };
  }
  const effectiveSpeed = speedPagesPerHour > 0 ? speedPagesPerHour : 25;
  const minutesPerDay = Math.max(1, Math.round((pagesPerDay / effectiveSpeed) * 60));
  return { daysLeft, pagesPerDay, minutesPerDay };
}

export interface SaveSessionResult {
  session: ReadingSession;
  updatedBook: Book;
  updatedProfile: UserProfile;
  updatedGoals: Goal[];
  xpEarned: number;
  diamondsEarned: number;
  leveledUp: boolean;
  unlockedAchievements: Achievement[];
}

function getGoalWindow(goal: Goal, nowMs: number): { rangeStart: number; rangeEnd: number } {
  if (goal.period === 'DAILY') {
    return { rangeStart: startOfDayMs(nowMs), rangeEnd: endOfDayMs(nowMs) };
  }
  if (goal.period === 'MONTHLY') {
    return { rangeStart: startOfMonthMs(nowMs), rangeEnd: endOfMonthMs(nowMs) };
  }
  if (goal.period === 'YEARLY') {
    return { rangeStart: startOfYearMs(nowMs), rangeEnd: endOfYearMs(nowMs) };
  }
  return { rangeStart: goal.startDate, rangeEnd: goal.endDate };
}

export async function recomputeGoalsProgressFromDb(
  db?: SQLite.SQLiteDatabase
): Promise<Goal[]> {
  const conn = db ?? (await getDb());
  const goals = await getAllGoalsWithDb(conn);
  const now = Date.now();
  const dirtyGoals: Goal[] = [];
  const nextGoals: Goal[] = [];

  for (const goal of goals) {
    const { rangeStart, rangeEnd } = getGoalWindow(goal, now);
    const progress = await getGoalProgressSqlWithDb(conn, goal.metric, rangeStart, rangeEnd);
    const nextCompleted = progress >= goal.targetValue;
    const isDirty =
      goal.startDate !== rangeStart ||
      goal.endDate !== rangeEnd ||
      goal.progressValue !== progress ||
      goal.isCompleted !== nextCompleted;

    if (isDirty) {
      const updatedGoal: Goal = {
        ...goal,
        startDate: rangeStart,
        endDate: rangeEnd,
        progressValue: progress,
        isCompleted: nextCompleted,
      };
      dirtyGoals.push(updatedGoal);
      nextGoals.push(updatedGoal);
    } else {
      nextGoals.push(goal);
    }
  }

  if (dirtyGoals.length === 0) {
    return nextGoals;
  }

  const persistAll = async (txn: SQLite.SQLiteDatabase): Promise<Goal[]> => {
    const savedMap = new Map<string, Goal>();
    for (const g of dirtyGoals) {
      const saved = await upsertGoalWithDb(txn, g);
      savedMap.set(saved.localId, saved);
    }
    return nextGoals.map((g) => savedMap.get(g.localId) ?? g);
  };

  if (db) {
    return persistAll(db);
  }
  return runInDbTransaction(persistAll);
}

async function recomputeGoalsProgressInternal(
  goals: Goal[],
  sessions: ReadingSession[],
  books: Book[],
  persistGoal: (goal: Goal) => Promise<Goal>
): Promise<Goal[]> {
  const now = Date.now();
  const bookMap = new Map(books.map((b) => [b.localId, b]));
  const updated: Goal[] = [];

  for (const goal of goals) {
    const { rangeStart, rangeEnd } = getGoalWindow(goal, now);

    let progress = 0;
    if (goal.metric === 'BOOKS') {
      progress = books.filter(
        (b) =>
          b.status === 'FINISHED' &&
          b.finishedAt &&
          b.finishedAt >= rangeStart &&
          b.finishedAt <= rangeEnd
      ).length;
    } else {
      const inRange = sessions.filter(
        (s) => s.startDate >= rangeStart && s.startDate <= rangeEnd && bookMap.has(s.bookId)
      );
      if (goal.metric === 'TIME_MINUTES') {
        progress = Math.round(
          inRange.reduce((sum, s) => sum + s.readTimeMs, 0) / 60000
        );
      } else {
        // Exclude percentage-mode books from page count goals
        progress = inRange.reduce((sum, s) => {
          const b = bookMap.get(s.bookId);
          return b?.isPercentageMode ? sum : sum + s.pagesRead;
        }, 0);
      }
    }

    const nextCompleted = progress >= goal.targetValue;
    const isDirty =
      goal.startDate !== rangeStart ||
      goal.endDate !== rangeEnd ||
      goal.progressValue !== progress ||
      goal.isCompleted !== nextCompleted;

    if (isDirty) {
      const saved = await persistGoal({
        ...goal,
        startDate: rangeStart,
        endDate: rangeEnd,
        progressValue: progress,
        isCompleted: nextCompleted,
      });
      updated.push(saved);
    } else {
      updated.push(goal);
    }
  }

  return updated;
}

export async function recomputeGoalsProgress(
  sessions?: ReadingSession[],
  books?: Book[]
): Promise<Goal[]> {
  if (!sessions || !books) {
    return recomputeGoalsProgressFromDb();
  }
  const goals = await GoalRepo.getAll();
  return recomputeGoalsProgressInternal(goals, sessions, books, (g) => GoalRepo.upsert(g));
}

export async function saveReadingSessionFlow(params: {
  book: Book;
  startDate: number;
  endDate: number;
  readTimeMs: number;
  startPage: number;
  endPage: number;
  markFinished?: boolean;
  isManual?: boolean;
}): Promise<SaveSessionResult> {
  const { book, startDate, endDate, readTimeMs, startPage, endPage, markFinished, isManual } = params;
  const pagesRead = Math.max(0, endPage - startPage);

  const result = await runInDbTransaction(async (txn) => {
    const session = await addSessionWithDb(txn, {
      bookId: book.localId,
      startDate,
      endDate,
      readTimeMs,
      startPage,
      endPage,
      pagesRead,
      isAudioBook: book.format === 'AUDIOBOOK',
    });

    const nextCurrentPage = isManual
      ? Math.max(book.currentPage, endPage)
      : endPage;

    const alreadyFinished = book.status === 'FINISHED';
    const reachedEnd =
      Boolean(markFinished) ||
      alreadyFinished ||
      (book.totalPages > 0 && nextCurrentPage >= book.totalPages);
    const nextStatus = reachedEnd ? 'FINISHED' : 'READING';

    const { book: baseUpdatedBook } = await upsertBookWithDb(txn, {
      ...book,
      currentPage: nextCurrentPage,
      status: nextStatus,
      startedAt: book.startedAt ?? startDate,
      finishedAt: reachedEnd ? (alreadyFinished ? book.finishedAt ?? endDate : endDate) : book.finishedAt,
      lastSessionAt: Math.max(book.lastSessionAt ?? 0, endDate),
      readTimes: reachedEnd && !alreadyFinished ? book.readTimes + 1 : book.readTimes,
    });

    const existingReadRecords = await getReadRecordsWithDb(txn, book.localId);
    const latestOpenRead = [...existingReadRecords].reverse().find((r) => r.finishedAt == null);

    if (reachedEnd && !alreadyFinished) {
      if (latestOpenRead) {
        await txn.runAsync(
          `UPDATE book_reads
           SET startedAt = ?, finishedAt = ?, syncDate = ?, syncStatus = 'PENDING_UPLOAD'
           WHERE localId = ?`,
          [
            latestOpenRead.startedAt ?? book.startedAt ?? startDate,
            endDate,
            Date.now(),
            latestOpenRead.localId,
          ]
        );
      } else {
        await insertReadRecordWithDb(txn, book.localId, {
          startedAt: book.startedAt ?? startDate,
          finishedAt: endDate,
        });
      }
    } else if (!reachedEnd && !alreadyFinished && !latestOpenRead) {
      await insertReadRecordWithDb(txn, book.localId, {
        startedAt: book.startedAt ?? startDate,
      });
    } else if (alreadyFinished && existingReadRecords.length === 0) {
      await insertReadRecordWithDb(txn, book.localId, {
        startedAt: book.startedAt ?? startDate,
        finishedAt: book.finishedAt,
      });
    }

    const updatedBook = (await syncBookReadSummaryWithDb(txn, book.localId)) ?? baseUpdatedBook;

    const prevDailyGoal = (await getAllGoalsWithDb(txn)).find(
      (g) => g.period === 'DAILY' && g.isActive
    );
    const prevDailyCompleted = Boolean(prevDailyGoal?.isCompleted);
    const updatedGoals = await recomputeGoalsProgressFromDb(txn);
    const nextDailyGoal = updatedGoals.find((g) => g.period === 'DAILY' && g.isActive);
    const completedDailyGoal =
      nextDailyGoal && !prevDailyCompleted && nextDailyGoal.isCompleted
        ? nextDailyGoal
        : null;

    // XP & Streak calculation (exclude percentage points from page-based XP)
    const profile = await getProfileWithDb(txn);
    const minutesRead = Math.max(1, Math.round(readTimeMs / 60000));
    const pageXp = book.isPercentageMode ? 0 : pagesRead;
    let xpEarned = minutesRead * 2 + pageXp;
    let diamondsEarned = 2;
    if (reachedEnd && !alreadyFinished) {
      xpEarned += 150;
      diamondsEarned += 15;
    }

    // DST-safe Streak update — only advance streak/lastReadDateYMD if session date is today or >= stored date
    const sessionYMD = toYMD(endDate);
    const actualTodayYMD = toYMD(Date.now());
    const yesterdayYMD = toYMD(addDaysMs(endDate, -1));
    const twoDaysAgoYMD = toYMD(addDaysMs(endDate, -2));

    const shouldUpdateStreak =
      sessionYMD >= actualTodayYMD ||
      (Boolean(profile.lastReadDateYMD) && sessionYMD >= profile.lastReadDateYMD!);

    let currentStreak = profile.currentStreak;
    let streakFreezes = profile.streakFreezes;
    let nextLastReadDateYMD = profile.lastReadDateYMD;

    if (shouldUpdateStreak) {
      if (profile.lastReadDateYMD === sessionYMD) {
        // already counted on this date
      } else if (profile.lastReadDateYMD === yesterdayYMD) {
        currentStreak += 1;
        diamondsEarned += 5;
      } else if (profile.lastReadDateYMD === twoDaysAgoYMD && streakFreezes > 0) {
        // Automatically use a Streak Freeze if missed exactly 1 day
        streakFreezes -= 1;
        currentStreak += 1;
      } else {
        currentStreak = 1;
      }
      nextLastReadDateYMD = sessionYMD;
    }
    const bestStreak = Math.max(profile.bestStreak, currentStreak);

    // Evaluate achievements using lightweight SQL aggregates
    const unlockedAchievements: Achievement[] = [];
    const tryUnlock = async (id: string) => {
      const unlocked = await unlockAchievementWithDb(txn, id);
      if (unlocked) {
        unlockedAchievements.push(unlocked);
        xpEarned += unlocked.xpReward;
        diamondsEarned += unlocked.diamondReward;
      }
    };

    await tryUnlock('first_session');
    if (currentStreak >= 3) await tryUnlock('streak_3');
    if (currentStreak >= 7) await tryUnlock('streak_7');
    if (currentStreak >= 30) await tryUnlock('streak_30');
    if (readTimeMs >= 60 * 60 * 1000) await tryUnlock('marathon_60');
    const endHour = new Date(endDate).getHours();
    if (endHour >= 23 || endHour < 4) await tryUnlock('night_owl');
    if (endHour >= 4 && endHour < 7) await tryUnlock('early_bird');

    const { totalBooks, finishedBooks } = await getBookCountsWithDb(txn);
    if (totalBooks >= 5) await tryUnlock('collector_5');
    if (totalBooks >= 25) await tryUnlock('collector_25');
    if (finishedBooks > 0) await tryUnlock('finisher_1');

    const { notesCount, defsCount } = await getJournalCountsWithDb(txn);
    if (notesCount >= 5) await tryUnlock('note_taker_5');
    if (defsCount >= 5) await tryUnlock('wordsmith_5');

    const prevLevel = getLevelInfo(profile.xp).level;
    const nextXp = profile.xp + xpEarned;
    const nextLevel = getLevelInfo(nextXp).level;

    const updatedProfile = await updateProfileWithDb(txn, {
      xp: nextXp,
      level: nextLevel,
      diamonds: profile.diamonds + diamondsEarned,
      currentStreak,
      bestStreak,
      streakFreezes,
      lastReadDateYMD: nextLastReadDateYMD,
    });

    return {
      result: {
        session,
        updatedBook,
        updatedProfile,
        updatedGoals,
        xpEarned,
        diamondsEarned,
        leveledUp: nextLevel > prevLevel,
        unlockedAchievements,
      },
      completedDailyGoal,
    };
  });

  handlePostSessionNotifications({
    completedDailyGoal: result.completedDailyGoal,
    updatedProfile: result.result.updatedProfile,
  }).catch((err) => logDevWarning('postSessionNotifications', err));

  return result.result;
}
