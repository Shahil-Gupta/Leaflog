import * as SQLite from 'expo-sqlite';
import { DEFAULT_COLLECTION_IDS } from '../types/models';
import { generateUuid, startOfDayMs, endOfDayMs, startOfMonthMs, endOfMonthMs, startOfYearMs, endOfYearMs } from '../utils/ids';

let dbInstance: SQLite.SQLiteDatabase | null = null;
let initPromise: Promise<SQLite.SQLiteDatabase> | null = null;
let writeQueue: Promise<unknown> = Promise.resolve();

export async function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (dbInstance) return dbInstance;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    try {
      const db = await SQLite.openDatabaseAsync('leaflog.db');
      await db.execAsync(`
        PRAGMA journal_mode = WAL;
        PRAGMA foreign_keys = ON;

        CREATE TABLE IF NOT EXISTS books (
          localId TEXT PRIMARY KEY NOT NULL,
          title TEXT NOT NULL,
          author TEXT NOT NULL,
          isbn TEXT,
          description TEXT,
          publisher TEXT,
          publishedDate TEXT,
          language TEXT,
          genresJson TEXT NOT NULL DEFAULT '[]',
          format TEXT NOT NULL DEFAULT 'PHYSICAL',
          status TEXT NOT NULL DEFAULT 'TO_READ',
          collectionIdsJson TEXT NOT NULL DEFAULT '[]',
          orderInList INTEGER NOT NULL DEFAULT 0,
          coverUrl TEXT,
          cloudCoverUrl TEXT,
          localCoverPath TEXT,
          localSpinePath TEXT,
          spineColorHex TEXT,
          spineStyle TEXT,
          spineFoilHex TEXT,
          totalPages INTEGER NOT NULL DEFAULT 0,
          basePages INTEGER NOT NULL DEFAULT 0,
          currentPage INTEGER NOT NULL DEFAULT 0,
          isPercentageMode INTEGER NOT NULL DEFAULT 0,
          totalAudioMs INTEGER NOT NULL DEFAULT 0,
          currentAudioMs INTEGER NOT NULL DEFAULT 0,
          readTimes INTEGER NOT NULL DEFAULT 0,
          createdAt INTEGER NOT NULL,
          startedAt INTEGER,
          finishedAt INTEGER,
          lastSessionAt INTEGER,
          targetEndDate INTEGER,
          rating REAL,
          review TEXT,
          borrowedFrom TEXT,
          lentTo TEXT,
          syncDate INTEGER NOT NULL,
          isDeleted INTEGER NOT NULL DEFAULT 0,
          syncStatus TEXT NOT NULL DEFAULT 'PENDING_UPLOAD'
        );

        CREATE INDEX IF NOT EXISTS idx_books_status ON books(status);
        CREATE INDEX IF NOT EXISTS idx_books_sync ON books(syncStatus);
        CREATE INDEX IF NOT EXISTS idx_books_last_session ON books(lastSessionAt);

        CREATE TABLE IF NOT EXISTS reading_sessions (
          localId TEXT PRIMARY KEY NOT NULL,
          bookId TEXT NOT NULL,
          startDate INTEGER NOT NULL,
          endDate INTEGER NOT NULL,
          readTimeMs INTEGER NOT NULL,
          startPage INTEGER NOT NULL,
          endPage INTEGER NOT NULL,
          pagesRead INTEGER NOT NULL,
          isAudioBook INTEGER NOT NULL DEFAULT 0,
          syncDate INTEGER NOT NULL,
          isDeleted INTEGER NOT NULL DEFAULT 0,
          syncStatus TEXT NOT NULL DEFAULT 'PENDING_UPLOAD',
          FOREIGN KEY (bookId) REFERENCES books(localId) ON DELETE CASCADE
        );

        CREATE INDEX IF NOT EXISTS idx_sessions_book ON reading_sessions(bookId);
        CREATE INDEX IF NOT EXISTS idx_sessions_date ON reading_sessions(startDate);

        CREATE TABLE IF NOT EXISTS goals (
          localId TEXT PRIMARY KEY NOT NULL,
          period TEXT NOT NULL,
          metric TEXT NOT NULL,
          targetValue INTEGER NOT NULL,
          progressValue INTEGER NOT NULL DEFAULT 0,
          startDate INTEGER NOT NULL,
          endDate INTEGER NOT NULL,
          isActive INTEGER NOT NULL DEFAULT 1,
          isCompleted INTEGER NOT NULL DEFAULT 0,
          syncDate INTEGER NOT NULL,
          isDeleted INTEGER NOT NULL DEFAULT 0,
          syncStatus TEXT NOT NULL DEFAULT 'PENDING_UPLOAD'
        );

        CREATE TABLE IF NOT EXISTS collections (
          localId TEXT PRIMARY KEY NOT NULL,
          name TEXT NOT NULL,
          orderInList INTEGER NOT NULL DEFAULT 0,
          isDefault INTEGER NOT NULL DEFAULT 0,
          syncDate INTEGER NOT NULL,
          isDeleted INTEGER NOT NULL DEFAULT 0,
          syncStatus TEXT NOT NULL DEFAULT 'PENDING_UPLOAD'
        );

        CREATE TABLE IF NOT EXISTS quotes (
          localId TEXT PRIMARY KEY NOT NULL,
          bookId TEXT NOT NULL,
          text TEXT NOT NULL,
          pageNumber TEXT,
          title TEXT,
          localPhotoPath TEXT,
          dateAdded INTEGER NOT NULL,
          syncDate INTEGER NOT NULL,
          isDeleted INTEGER NOT NULL DEFAULT 0,
          syncStatus TEXT NOT NULL DEFAULT 'PENDING_UPLOAD',
          FOREIGN KEY (bookId) REFERENCES books(localId) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS thoughts (
          localId TEXT PRIMARY KEY NOT NULL,
          bookId TEXT NOT NULL,
          text TEXT NOT NULL,
          pageNumber TEXT,
          title TEXT,
          dateAdded INTEGER NOT NULL,
          syncDate INTEGER NOT NULL,
          isDeleted INTEGER NOT NULL DEFAULT 0,
          syncStatus TEXT NOT NULL DEFAULT 'PENDING_UPLOAD',
          FOREIGN KEY (bookId) REFERENCES books(localId) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS definitions (
          localId TEXT PRIMARY KEY NOT NULL,
          bookId TEXT NOT NULL,
          word TEXT NOT NULL,
          definition TEXT NOT NULL,
          phonetic TEXT,
          partOfSpeech TEXT,
          dateAdded INTEGER NOT NULL,
          syncDate INTEGER NOT NULL,
          isDeleted INTEGER NOT NULL DEFAULT 0,
          syncStatus TEXT NOT NULL DEFAULT 'PENDING_UPLOAD',
          FOREIGN KEY (bookId) REFERENCES books(localId) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS characters (
          localId TEXT PRIMARY KEY NOT NULL,
          bookId TEXT NOT NULL,
          name TEXT NOT NULL,
          role TEXT NOT NULL DEFAULT 'SUPPORTING',
          gender TEXT,
          notes TEXT,
          dateAdded INTEGER NOT NULL,
          syncDate INTEGER NOT NULL,
          isDeleted INTEGER NOT NULL DEFAULT 0,
          syncStatus TEXT NOT NULL DEFAULT 'PENDING_UPLOAD',
          FOREIGN KEY (bookId) REFERENCES books(localId) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS ratings (
          localId TEXT PRIMARY KEY NOT NULL,
          bookId TEXT NOT NULL,
          criterion TEXT NOT NULL,
          score REAL NOT NULL,
          syncDate INTEGER NOT NULL,
          isDeleted INTEGER NOT NULL DEFAULT 0,
          syncStatus TEXT NOT NULL DEFAULT 'PENDING_UPLOAD',
          FOREIGN KEY (bookId) REFERENCES books(localId) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS shelf_placements (
          localId TEXT PRIMARY KEY NOT NULL,
          rowIndex INTEGER NOT NULL,
          slotIndex INTEGER NOT NULL,
          itemType TEXT NOT NULL,
          bookId TEXT,
          decorationKey TEXT,
          orientation TEXT NOT NULL DEFAULT 'VERTICAL',
          syncDate INTEGER NOT NULL,
          isDeleted INTEGER NOT NULL DEFAULT 0,
          syncStatus TEXT NOT NULL DEFAULT 'PENDING_UPLOAD'
        );

        CREATE TABLE IF NOT EXISTS achievements (
          id TEXT PRIMARY KEY NOT NULL,
          title TEXT NOT NULL,
          description TEXT NOT NULL,
          icon TEXT NOT NULL,
          xpReward INTEGER NOT NULL,
          diamondReward INTEGER NOT NULL,
          unlockedAt INTEGER
        );

        CREATE TABLE IF NOT EXISTS user_profile (
          uid TEXT PRIMARY KEY NOT NULL,
          displayName TEXT NOT NULL,
          isAnonymous INTEGER NOT NULL DEFAULT 1,
          onboardingCompleted INTEGER NOT NULL DEFAULT 0,
          level INTEGER NOT NULL DEFAULT 1,
          xp INTEGER NOT NULL DEFAULT 0,
          diamonds INTEGER NOT NULL DEFAULT 50,
          currentStreak INTEGER NOT NULL DEFAULT 0,
          bestStreak INTEGER NOT NULL DEFAULT 0,
          streakFreezes INTEGER NOT NULL DEFAULT 1,
          lastReadDateYMD TEXT,
          activeThemeId TEXT NOT NULL DEFAULT 'sky_blue',
          darkMode TEXT NOT NULL DEFAULT 'SYSTEM',
          libraryView TEXT NOT NULL DEFAULT 'BOOKSHELF',
          shelfStyle TEXT NOT NULL DEFAULT 'bookly',
          shelfEdgeDecor TEXT NOT NULL DEFAULT 'none',
          mascotCostume TEXT NOT NULL DEFAULT 'none',
          dailyReminderTime TEXT NOT NULL DEFAULT '20:00',
          dailyReminderEnabled INTEGER NOT NULL DEFAULT 0,
          showDetailedEndSession INTEGER NOT NULL DEFAULT 1,
          lastSyncedAt INTEGER,
          updatedAt INTEGER NOT NULL
        );

        CREATE TABLE IF NOT EXISTS book_reads (
          localId TEXT PRIMARY KEY NOT NULL,
          bookId TEXT NOT NULL,
          startedAt INTEGER,
          finishedAt INTEGER,
          createdAt INTEGER NOT NULL,
          syncDate INTEGER NOT NULL,
          isDeleted INTEGER NOT NULL DEFAULT 0,
          syncStatus TEXT NOT NULL DEFAULT 'PENDING_UPLOAD',
          FOREIGN KEY (bookId) REFERENCES books(localId) ON DELETE CASCADE
        );

        CREATE INDEX IF NOT EXISTS idx_book_reads_book ON book_reads(bookId);
      `);

      // Safe additive column migrations for existing installs
      const bookCols = await db.getAllAsync<{ name: string }>(`PRAGMA table_info(books)`);
      if (!bookCols.some((c) => c.name === 'localSpinePath')) {
        await db.execAsync(`ALTER TABLE books ADD COLUMN localSpinePath TEXT`);
      }
      if (!bookCols.some((c) => c.name === 'spineStyle')) {
        await db.execAsync(`ALTER TABLE books ADD COLUMN spineStyle TEXT`);
      }
      if (!bookCols.some((c) => c.name === 'spineFoilHex')) {
        await db.execAsync(`ALTER TABLE books ADD COLUMN spineFoilHex TEXT`);
      }

      const profileCols = await db.getAllAsync<{ name: string }>(`PRAGMA table_info(user_profile)`);
      let ranShelfStyleMigration = false;
      if (!profileCols.some((c) => c.name === 'shelfStyle')) {
        await db.execAsync(`ALTER TABLE user_profile ADD COLUMN shelfStyle TEXT NOT NULL DEFAULT 'bookly'`);
        ranShelfStyleMigration = true;
      }
      if (!profileCols.some((c) => c.name === 'shelfEdgeDecor')) {
        await db.execAsync(`ALTER TABLE user_profile ADD COLUMN shelfEdgeDecor TEXT NOT NULL DEFAULT 'none'`);
      }
      if (!profileCols.some((c) => c.name === 'mascotCostume')) {
        await db.execAsync(`ALTER TABLE user_profile ADD COLUMN mascotCostume TEXT NOT NULL DEFAULT 'none'`);
      }

      if (ranShelfStyleMigration) {
        const existingDecors = await db.getFirstAsync<{ count: number }>(
          `SELECT COUNT(*) as count FROM shelf_placements WHERE itemType = 'DECORATION' AND isDeleted = 0`
        );
        if (!existingDecors || existingDecors.count === 0) {
          const now = Date.now();
          await db.runAsync(
            `INSERT INTO shelf_placements (localId, rowIndex, slotIndex, itemType, decorationKey, orientation, syncDate, isDeleted, syncStatus)
             VALUES (?, 0, 99, 'DECORATION', 'bloo', 'VERTICAL', ?, 0, 'PENDING_UPLOAD')`,
            [generateUuid(), now]
          );
        }
      }

      // Backfill book_reads for any active books that have never had a book_reads row
      const legacyBooks = await db.getAllAsync<{
        localId: string;
        status: string;
        startedAt: number | null;
        finishedAt: number | null;
        createdAt: number;
        readTimes: number;
      }>(
        `SELECT b.localId, b.status, b.startedAt, b.finishedAt, b.createdAt, b.readTimes
         FROM books b
         WHERE b.isDeleted = 0
           AND (b.startedAt IS NOT NULL OR b.finishedAt IS NOT NULL OR b.status IN ('FINISHED', 'READING'))
           AND NOT EXISTS (
             SELECT 1 FROM book_reads br WHERE br.bookId = b.localId
           )`
      );
      if (legacyBooks.length > 0) {
        const now = Date.now();
        for (const b of legacyBooks) {
          const fin = b.finishedAt ?? null;
          const strt = b.startedAt ?? null;
          await db.runAsync(
            `INSERT INTO book_reads (localId, bookId, startedAt, finishedAt, createdAt, syncDate, isDeleted, syncStatus)
             VALUES (?, ?, ?, ?, ?, ?, 0, 'PENDING_UPLOAD')`,
            [generateUuid(), b.localId, strt, fin, b.createdAt || now, now]
          );
          if (b.status === 'FINISHED' && (b.readTimes ?? 0) < 1) {
            await db.runAsync(
              `UPDATE books SET readTimes = 1 WHERE localId = ?`,
              [b.localId]
            );
          }
        }
      }

      await seedInitialData(db);
      dbInstance = db;
      return db;
    } catch (err) {
      initPromise = null;
      dbInstance = null;
      throw err;
    }
  })();

  return initPromise;
}

/**
 * Serializes multi-statement write transactions on SQLite so concurrent flows
 * (e.g. ProfileRepo updates, session saving, deletions) never interleave or race.
 */
export function runInDbTransaction<T>(
  task: (txn: SQLite.SQLiteDatabase) => Promise<T>
): Promise<T> {
  const run = async (): Promise<T> => {
    const db = await getDb();
    let result!: T;
    await db.withExclusiveTransactionAsync(async (txn) => {
      result = await task(txn);
    });
    return result;
  };

  const next = writeQueue.then(run, run);
  writeQueue = next.then(
    () => undefined,
    () => undefined
  );
  return next;
}

async function seedInitialData(db: SQLite.SQLiteDatabase): Promise<void> {
  const now = Date.now();

  const existingCollections = await db.getFirstAsync<{ count: number }>(
    'SELECT COUNT(*) as count FROM collections'
  );
  if (!existingCollections || existingCollections.count === 0) {
    const defaults = [
      { id: DEFAULT_COLLECTION_IDS.READING, name: 'Currently Reading', order: 0 },
      { id: DEFAULT_COLLECTION_IDS.TO_READ, name: 'To Read', order: 1 },
      { id: DEFAULT_COLLECTION_IDS.FINISHED, name: 'Finished', order: 2 },
      { id: DEFAULT_COLLECTION_IDS.DNF, name: 'Did Not Finish', order: 3 },
    ];
    for (const c of defaults) {
      await db.runAsync(
        `INSERT OR IGNORE INTO collections (localId, name, orderInList, isDefault, syncDate, isDeleted, syncStatus)
         VALUES (?, ?, ?, 1, ?, 0, 'PENDING_UPLOAD')`,
        [c.id, c.name, c.order, now]
      );
    }
  }

  const existingProfile = await db.getFirstAsync<{ count: number }>(
    'SELECT COUNT(*) as count FROM user_profile'
  );
  if (!existingProfile || existingProfile.count === 0) {
    await db.runAsync(
      `INSERT INTO user_profile (
        uid, displayName, isAnonymous, onboardingCompleted,
        level, xp, diamonds, currentStreak, bestStreak, streakFreezes,
        activeThemeId, darkMode, libraryView, shelfStyle, shelfEdgeDecor, mascotCostume,
        dailyReminderTime, dailyReminderEnabled, showDetailedEndSession, updatedAt
      ) VALUES (?, ?, 1, 0, 1, 0, 50, 0, 0, 1, 'sky_blue', 'SYSTEM', 'BOOKSHELF', 'bookly', 'none', 'none', '20:00', 0, 1, ?)`,
      [generateUuid(), 'Reader', now]
    );
  }

  const existingGoals = await db.getFirstAsync<{ count: number }>(
    'SELECT COUNT(*) as count FROM goals WHERE isDeleted = 0'
  );
  if (!existingGoals || existingGoals.count === 0) {
    const defaultGoals = [
      {
        period: 'DAILY',
        metric: 'TIME_MINUTES',
        target: 30,
        start: startOfDayMs(now),
        end: endOfDayMs(now),
      },
      {
        period: 'MONTHLY',
        metric: 'PAGES',
        target: 300,
        start: startOfMonthMs(now),
        end: endOfMonthMs(now),
      },
      {
        period: 'YEARLY',
        metric: 'BOOKS',
        target: 12,
        start: startOfYearMs(now),
        end: endOfYearMs(now),
      },
    ];
    for (const g of defaultGoals) {
      await db.runAsync(
        `INSERT INTO goals (localId, period, metric, targetValue, progressValue, startDate, endDate, isActive, isCompleted, syncDate, isDeleted, syncStatus)
         VALUES (?, ?, ?, ?, 0, ?, ?, 1, 0, ?, 0, 'PENDING_UPLOAD')`,
        [generateUuid(), g.period, g.metric, g.target, g.start, g.end, now]
      );
    }
  }

  const seedAchievements = [
    ['first_session', 'First Chapter', 'Complete your very first reading session', 'book-open-variant', 50, 10],
    ['streak_3', 'Spark of Habit', 'Maintain a 3-day reading streak', 'fire', 75, 15],
    ['streak_7', 'Week Warrior', 'Maintain a 7-day reading streak', 'fire-circle', 150, 30],
    ['streak_30', 'Unstoppable Reader', 'Maintain a 30-day reading streak', 'trophy', 400, 75],
    ['marathon_60', 'Deep Focus', 'Read for 60+ minutes in a single session', 'timer-sand', 120, 20],
    ['night_owl', 'Night Owl', 'Log a reading session after 11:00 PM', 'owl', 80, 15],
    ['early_bird', 'Early Bird', 'Log a reading session before 7:00 AM', 'weather-sunset-up', 80, 15],
    ['collector_5', 'Growing Shelf', 'Add 5 books to your library', 'bookshelf', 70, 15],
    ['collector_25', 'Home Library', 'Add 25 books to your library', 'library', 200, 40],
    ['finisher_1', 'Cover to Cover', 'Finish your first complete book', 'check-decagram', 150, 25],
    ['note_taker_5', 'Thoughtful Reader', 'Save 5 quotes or thoughts across your books', 'format-quote-close', 90, 15],
    ['wordsmith_5', 'Wordsmith', 'Save 5 vocabulary definitions', 'alphabetical', 90, 15],
  ] as const;

  for (const [id, title, description, icon, xp, diamonds] of seedAchievements) {
    await db.runAsync(
      `INSERT OR IGNORE INTO achievements (id, title, description, icon, xpReward, diamondReward, unlockedAt)
       VALUES (?, ?, ?, ?, ?, ?, NULL)`,
      [id, title, description, icon, xp, diamonds]
    );
  }
  await db.runAsync(`UPDATE achievements SET icon = 'fire-circle' WHERE id = 'streak_7' AND icon = 'flame'`);
}
