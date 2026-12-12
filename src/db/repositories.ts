import type * as SQLite from 'expo-sqlite';
import {
  Achievement,
  Book,
  BookCharacter,
  BookCollection,
  BookCriterionRating,
  BookFormat,
  BookReadRecord,
  BookStatus,
  DEFAULT_COLLECTION_IDS,
  Goal,
  GoalMetric,
  GoalPeriod,
  Quote,
  ReadingSession,
  ShelfPlacement,
  SpineStyleId,
  SyncStatus,
  Thought,
  UserProfile,
  WordDefinition,
} from '../types/models';
import { SPINE_PALETTE } from '../theme/tokens';
import { generateUuid } from '../utils/ids';
import { getDb, runInDbTransaction } from './database';
import {
  deleteLocalMediaIfExists,
  persistLocalImageAsync,
  resolveLocalImageUri,
  toRelativeMediaPath,
} from '../services/mediaStorage';

const SHELF_ITEMS_PER_ROW = 8;

function parseJsonArray<T>(raw: string | null | undefined): T[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function hasOwn<T extends object>(obj: T, key: PropertyKey): boolean {
  return Object.prototype.hasOwnProperty.call(obj, key);
}

function mapBookRow(row: any): Book {
  return {
    localId: row.localId,
    title: row.title,
    author: row.author,
    isbn: row.isbn ?? undefined,
    description: row.description ?? undefined,
    publisher: row.publisher ?? undefined,
    publishedDate: row.publishedDate ?? undefined,
    language: row.language ?? undefined,
    genres: parseJsonArray<string>(row.genresJson),
    format: (row.format as BookFormat) || 'PHYSICAL',
    status: (row.status as BookStatus) || 'TO_READ',
    collectionIds: parseJsonArray<string>(row.collectionIdsJson),
    orderInList: row.orderInList ?? 0,
    coverUrl: row.coverUrl ?? undefined,
    cloudCoverUrl: row.cloudCoverUrl ?? undefined,
    localCoverPath: resolveLocalImageUri(row.localCoverPath ?? undefined),
    localSpinePath: resolveLocalImageUri(row.localSpinePath ?? undefined),
    spineColorHex: row.spineColorHex ?? undefined,
    spineStyle: (row.spineStyle as SpineStyleId) ?? undefined,
    spineFoilHex: row.spineFoilHex ?? undefined,
    totalPages: row.totalPages ?? 0,
    basePages: row.basePages ?? 0,
    currentPage: row.currentPage ?? 0,
    isPercentageMode: Boolean(row.isPercentageMode),
    totalAudioMs: row.totalAudioMs ?? 0,
    currentAudioMs: row.currentAudioMs ?? 0,
    readTimes: row.readTimes ?? 0,
    createdAt: row.createdAt,
    startedAt: row.startedAt ?? undefined,
    finishedAt: row.finishedAt ?? undefined,
    lastSessionAt: row.lastSessionAt ?? undefined,
    targetEndDate: row.targetEndDate ?? undefined,
    rating: row.rating ?? undefined,
    review: row.review ?? undefined,
    borrowedFrom: row.borrowedFrom ?? undefined,
    lentTo: row.lentTo ?? undefined,
    syncDate: row.syncDate,
    isDeleted: Boolean(row.isDeleted),
    syncStatus: (row.syncStatus as SyncStatus) || 'PENDING_UPLOAD',
  };
}

function mapSessionRow(r: any): ReadingSession {
  return {
    localId: r.localId,
    bookId: r.bookId,
    startDate: r.startDate,
    endDate: r.endDate,
    readTimeMs: r.readTimeMs,
    startPage: r.startPage,
    endPage: r.endPage,
    pagesRead: r.pagesRead,
    isAudioBook: Boolean(r.isAudioBook),
    syncDate: r.syncDate,
    isDeleted: Boolean(r.isDeleted),
    syncStatus: r.syncStatus,
  };
}

function mapReadRecordRow(r: any): BookReadRecord {
  return {
    localId: r.localId,
    bookId: r.bookId,
    startedAt: r.startedAt ?? undefined,
    finishedAt: r.finishedAt ?? undefined,
    createdAt: r.createdAt,
    syncDate: r.syncDate,
    isDeleted: Boolean(r.isDeleted),
    syncStatus: (r.syncStatus as SyncStatus) || 'PENDING_UPLOAD',
  };
}

function mapGoalRow(r: any): Goal {
  return {
    localId: r.localId,
    period: r.period as GoalPeriod,
    metric: r.metric as GoalMetric,
    targetValue: r.targetValue,
    progressValue: r.progressValue,
    startDate: r.startDate,
    endDate: r.endDate,
    isActive: Boolean(r.isActive),
    isCompleted: Boolean(r.isCompleted),
    syncDate: r.syncDate,
    isDeleted: Boolean(r.isDeleted),
    syncStatus: r.syncStatus,
  };
}

function mapProfileRow(row: any): UserProfile {
  return {
    uid: row.uid,
    displayName: row.displayName,
    isAnonymous: Boolean(row.isAnonymous),
    onboardingCompleted: Boolean(row.onboardingCompleted),
    level: row.level,
    xp: row.xp,
    diamonds: row.diamonds,
    currentStreak: row.currentStreak,
    bestStreak: row.bestStreak,
    streakFreezes: row.streakFreezes,
    lastReadDateYMD: row.lastReadDateYMD ?? undefined,
    activeThemeId: row.activeThemeId,
    darkMode: row.darkMode,
    libraryView: row.libraryView,
    shelfStyle: (row.shelfStyle || 'bookly') as UserProfile['shelfStyle'],
    shelfEdgeDecor: (row.shelfEdgeDecor || 'none') as UserProfile['shelfEdgeDecor'],
    mascotCostume: (row.mascotCostume || 'none') as UserProfile['mascotCostume'],
    dailyReminderTime: row.dailyReminderTime,
    dailyReminderEnabled: Boolean(row.dailyReminderEnabled),
    showDetailedEndSession: Boolean(row.showDetailedEndSession),
    lastSyncedAt: row.lastSyncedAt ?? undefined,
    updatedAt: row.updatedAt,
  };
}

export function defaultCollectionForStatus(status: BookStatus): string {
  switch (status) {
    case 'READING':
      return DEFAULT_COLLECTION_IDS.READING;
    case 'TO_READ':
      return DEFAULT_COLLECTION_IDS.TO_READ;
    case 'FINISHED':
      return DEFAULT_COLLECTION_IDS.FINISHED;
    case 'DNF':
      return DEFAULT_COLLECTION_IDS.DNF;
  }
}

export function pickSpineColor(title: string): string {
  let hash = 0;
  for (let i = 0; i < title.length; i++) {
    hash = (hash * 31 + title.charCodeAt(i)) | 0;
  }
  return SPINE_PALETTE[Math.abs(hash) % SPINE_PALETTE.length];
}

// --- Internal DB-scoped helpers (safe inside runInDbTransaction) ---

export async function getAllBooksWithDb(db: SQLite.SQLiteDatabase): Promise<Book[]> {
  const rows = await db.getAllAsync(
    `SELECT * FROM books WHERE isDeleted = 0 ORDER BY COALESCE(lastSessionAt, createdAt) DESC`
  );
  return rows.map(mapBookRow);
}

export async function getBookByIdWithDb(
  db: SQLite.SQLiteDatabase,
  localId: string
): Promise<Book | null> {
  const row = await db.getFirstAsync(
    'SELECT * FROM books WHERE localId = ? AND isDeleted = 0',
    [localId]
  );
  return row ? mapBookRow(row) : null;
}

async function getAllPlacementsWithDb(
  db: SQLite.SQLiteDatabase
): Promise<ShelfPlacement[]> {
  const rows = await db.getAllAsync(
    `SELECT * FROM shelf_placements WHERE isDeleted = 0 ORDER BY rowIndex ASC, slotIndex ASC`
  );
  return rows.map((r: any) => ({
    localId: r.localId,
    rowIndex: r.rowIndex,
    slotIndex: r.slotIndex,
    itemType: r.itemType,
    bookId: r.bookId ?? undefined,
    decorationKey: r.decorationKey ?? undefined,
    orientation: r.orientation,
    syncDate: r.syncDate,
    isDeleted: Boolean(r.isDeleted),
    syncStatus: r.syncStatus,
  }));
}

async function appendBookIfMissingWithDb(
  db: SQLite.SQLiteDatabase,
  bookId: string
): Promise<void> {
  const existing = await db.getFirstAsync(
    `SELECT localId FROM shelf_placements WHERE bookId = ? AND isDeleted = 0`,
    [bookId]
  );
  if (existing) return;

  const all = await getAllPlacementsWithDb(db);
  const byRow = new Map<number, ShelfPlacement[]>();
  let maxRowIdx = -1;
  for (const p of all) {
    const list = byRow.get(p.rowIndex) || [];
    list.push(p);
    byRow.set(p.rowIndex, list);
    if (p.rowIndex > maxRowIdx) maxRowIdx = p.rowIndex;
  }

  let targetRow = 0;
  while ((byRow.get(targetRow)?.length ?? 0) >= SHELF_ITEMS_PER_ROW) {
    targetRow++;
  }
  const rowItems = byRow.get(targetRow) || [];
  const nextSlot =
    rowItems.length > 0
      ? Math.max(...rowItems.map((item) => item.slotIndex)) + 1
      : 0;

  const now = Date.now();
  await db.runAsync(
    `INSERT INTO shelf_placements (localId, rowIndex, slotIndex, itemType, bookId, orientation, syncDate, isDeleted, syncStatus)
     VALUES (?, ?, ?, 'BOOK', ?, 'VERTICAL', ?, 0, 'PENDING_UPLOAD')`,
    [generateUuid(), targetRow, nextSlot, bookId, now]
  );
}

export async function upsertBookWithDb(
  db: SQLite.SQLiteDatabase,
  input: Partial<Book> & { title: string; author: string },
  prePersisted?: {
    coverRelPath?: string;
    spineRelPath?: string;
    coverExplicit: boolean;
    spineExplicit: boolean;
  }
): Promise<{ book: Book; filesToDelete: string[] }> {
  const now = Date.now();
  const localId = input.localId || generateUuid();
  const existing = input.localId ? await getBookByIdWithDb(db, input.localId) : null;

  const status: BookStatus = input.status ?? existing?.status ?? 'TO_READ';
  const defaultCol = defaultCollectionForStatus(status);
  const customCols = (input.collectionIds ?? existing?.collectionIds ?? []).filter(
    (id) =>
      id !== DEFAULT_COLLECTION_IDS.READING &&
      id !== DEFAULT_COLLECTION_IDS.TO_READ &&
      id !== DEFAULT_COLLECTION_IDS.FINISHED &&
      id !== DEFAULT_COLLECTION_IDS.DNF
  );
  const collectionIds = Array.from(new Set([defaultCol, ...customCols]));

  const existingCoverRel = toRelativeMediaPath(existing?.localCoverPath);
  const existingSpineRel = toRelativeMediaPath(existing?.localSpinePath);

  const nextCoverRel = prePersisted?.coverExplicit
    ? prePersisted.coverRelPath
    : hasOwn(input, 'localCoverPath')
      ? toRelativeMediaPath(input.localCoverPath)
      : existingCoverRel;

  const nextSpineRel = prePersisted?.spineExplicit
    ? prePersisted.spineRelPath
    : hasOwn(input, 'localSpinePath')
      ? toRelativeMediaPath(input.localSpinePath)
      : existingSpineRel;

  const filesToDelete: string[] = [];
  if (existingCoverRel && existingCoverRel !== nextCoverRel) {
    filesToDelete.push(existingCoverRel);
  }
  if (existingSpineRel && existingSpineRel !== nextSpineRel) {
    filesToDelete.push(existingSpineRel);
  }

  const optionalField = <K extends keyof Book>(key: K): Book[K] | undefined =>
    hasOwn(input, key) ? (input[key] as Book[K] | undefined) : existing?.[key];

  const explicitFinishedAt = hasOwn(input, 'finishedAt')
    ? input.finishedAt
    : existing?.finishedAt;
  const finishedAt =
    status === 'FINISHED' &&
    explicitFinishedAt == null &&
    !hasOwn(input, 'finishedAt') &&
    existing?.status !== 'FINISHED'
      ? now
      : explicitFinishedAt;

  const explicitStartedAt = optionalField('startedAt');
  const startedAt =
    status === 'READING' &&
    explicitStartedAt == null &&
    !hasOwn(input, 'startedAt') &&
    existing?.status !== 'READING'
      ? now
      : explicitStartedAt;

  const bookToStore: Book = {
    localId,
    title: input.title.trim(),
    author: input.author.trim() || 'Unknown Author',
    isbn: optionalField('isbn'),
    description: optionalField('description'),
    publisher: optionalField('publisher'),
    publishedDate: optionalField('publishedDate'),
    language: optionalField('language'),
    genres: input.genres ?? existing?.genres ?? [],
    format: input.format ?? existing?.format ?? 'PHYSICAL',
    status,
    collectionIds,
    orderInList: input.orderInList ?? existing?.orderInList ?? 0,
    coverUrl: optionalField('coverUrl'),
    cloudCoverUrl: optionalField('cloudCoverUrl'),
    localCoverPath: nextCoverRel,
    localSpinePath: nextSpineRel,
    spineColorHex: input.spineColorHex ?? existing?.spineColorHex ?? pickSpineColor(input.title),
    spineStyle: optionalField('spineStyle') ?? existing?.spineStyle,
    spineFoilHex: optionalField('spineFoilHex') ?? existing?.spineFoilHex,
    totalPages: input.totalPages ?? existing?.totalPages ?? 0,
    basePages: input.basePages ?? existing?.basePages ?? 0,
    currentPage: input.currentPage ?? existing?.currentPage ?? 0,
    isPercentageMode: input.isPercentageMode ?? existing?.isPercentageMode ?? false,
    totalAudioMs: input.totalAudioMs ?? existing?.totalAudioMs ?? 0,
    currentAudioMs: input.currentAudioMs ?? existing?.currentAudioMs ?? 0,
    readTimes:
      input.readTimes ??
      existing?.readTimes ??
      (status === 'FINISHED' ? 1 : 0),
    createdAt: existing?.createdAt ?? input.createdAt ?? now,
    startedAt,
    finishedAt,
    lastSessionAt: optionalField('lastSessionAt'),
    targetEndDate: optionalField('targetEndDate'),
    rating: optionalField('rating'),
    review: optionalField('review'),
    borrowedFrom: optionalField('borrowedFrom'),
    lentTo: optionalField('lentTo'),
    syncDate: now,
    isDeleted: false,
    syncStatus: 'PENDING_UPLOAD',
  };

  await db.runAsync(
    `INSERT INTO books (
      localId, title, author, isbn, description, publisher, publishedDate, language,
      genresJson, format, status, collectionIdsJson, orderInList,
      coverUrl, cloudCoverUrl, localCoverPath, localSpinePath, spineColorHex, spineStyle, spineFoilHex,
      totalPages, basePages, currentPage, isPercentageMode, totalAudioMs, currentAudioMs, readTimes,
      createdAt, startedAt, finishedAt, lastSessionAt, targetEndDate,
      rating, review, borrowedFrom, lentTo, syncDate, isDeleted, syncStatus
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'PENDING_UPLOAD')
    ON CONFLICT(localId) DO UPDATE SET
      title = excluded.title,
      author = excluded.author,
      isbn = excluded.isbn,
      description = excluded.description,
      publisher = excluded.publisher,
      publishedDate = excluded.publishedDate,
      language = excluded.language,
      genresJson = excluded.genresJson,
      format = excluded.format,
      status = excluded.status,
      collectionIdsJson = excluded.collectionIdsJson,
      orderInList = excluded.orderInList,
      coverUrl = excluded.coverUrl,
      cloudCoverUrl = excluded.cloudCoverUrl,
      localCoverPath = excluded.localCoverPath,
      localSpinePath = excluded.localSpinePath,
      spineColorHex = excluded.spineColorHex,
      spineStyle = excluded.spineStyle,
      spineFoilHex = excluded.spineFoilHex,
      totalPages = excluded.totalPages,
      basePages = excluded.basePages,
      currentPage = excluded.currentPage,
      isPercentageMode = excluded.isPercentageMode,
      totalAudioMs = excluded.totalAudioMs,
      currentAudioMs = excluded.currentAudioMs,
      readTimes = excluded.readTimes,
      createdAt = excluded.createdAt,
      startedAt = excluded.startedAt,
      finishedAt = excluded.finishedAt,
      lastSessionAt = excluded.lastSessionAt,
      targetEndDate = excluded.targetEndDate,
      rating = excluded.rating,
      review = excluded.review,
      borrowedFrom = excluded.borrowedFrom,
      lentTo = excluded.lentTo,
      syncDate = excluded.syncDate,
      isDeleted = 0,
      syncStatus = 'PENDING_UPLOAD'`,
    [
      bookToStore.localId,
      bookToStore.title,
      bookToStore.author,
      bookToStore.isbn ?? null,
      bookToStore.description ?? null,
      bookToStore.publisher ?? null,
      bookToStore.publishedDate ?? null,
      bookToStore.language ?? null,
      JSON.stringify(bookToStore.genres),
      bookToStore.format,
      bookToStore.status,
      JSON.stringify(bookToStore.collectionIds),
      bookToStore.orderInList,
      bookToStore.coverUrl ?? null,
      bookToStore.cloudCoverUrl ?? null,
      bookToStore.localCoverPath ?? null,
      bookToStore.localSpinePath ?? null,
      bookToStore.spineColorHex ?? null,
      bookToStore.spineStyle ?? null,
      bookToStore.spineFoilHex ?? null,
      bookToStore.totalPages,
      bookToStore.basePages,
      bookToStore.currentPage,
      bookToStore.isPercentageMode ? 1 : 0,
      bookToStore.totalAudioMs,
      bookToStore.currentAudioMs,
      bookToStore.readTimes,
      bookToStore.createdAt,
      bookToStore.startedAt ?? null,
      bookToStore.finishedAt ?? null,
      bookToStore.lastSessionAt ?? null,
      bookToStore.targetEndDate ?? null,
      bookToStore.rating ?? null,
      bookToStore.review ?? null,
      bookToStore.borrowedFrom ?? null,
      bookToStore.lentTo ?? null,
      bookToStore.syncDate,
    ]
  );

  if (!existing) {
    await appendBookIfMissingWithDb(db, bookToStore.localId);
    if (
      bookToStore.startedAt != null ||
      bookToStore.finishedAt != null ||
      bookToStore.status === 'FINISHED' ||
      bookToStore.status === 'READING'
    ) {
      await db.runAsync(
        `INSERT INTO book_reads (localId, bookId, startedAt, finishedAt, createdAt, syncDate, isDeleted, syncStatus)
         VALUES (?, ?, ?, ?, ?, ?, 0, 'PENDING_UPLOAD')`,
        [
          generateUuid(),
          bookToStore.localId,
          bookToStore.startedAt ?? null,
          bookToStore.finishedAt ?? null,
          bookToStore.createdAt,
          now,
        ]
      );
    }
  } else if (
    bookToStore.startedAt != null ||
    bookToStore.finishedAt != null ||
    bookToStore.status === 'FINISHED' ||
    bookToStore.status === 'READING'
  ) {
    const anyReadRow = await db.getFirstAsync<{ localId: string }>(
      `SELECT localId FROM book_reads WHERE bookId = ? LIMIT 1`,
      [bookToStore.localId]
    );
    const activeReadRow = anyReadRow
      ? await db.getFirstAsync<{ localId: string }>(
          `SELECT localId FROM book_reads WHERE bookId = ? AND isDeleted = 0 LIMIT 1`,
          [bookToStore.localId]
        )
      : null;
    const transitionedIntoActiveStatus =
      existing.status !== bookToStore.status &&
      (bookToStore.status === 'FINISHED' || bookToStore.status === 'READING');

    if (!anyReadRow || (!activeReadRow && transitionedIntoActiveStatus)) {
      await db.runAsync(
        `INSERT INTO book_reads (localId, bookId, startedAt, finishedAt, createdAt, syncDate, isDeleted, syncStatus)
         VALUES (?, ?, ?, ?, ?, ?, 0, 'PENDING_UPLOAD')`,
        [
          generateUuid(),
          bookToStore.localId,
          bookToStore.startedAt ?? null,
          bookToStore.finishedAt ?? null,
          bookToStore.createdAt,
          now,
        ]
      );
    }
  }

  return {
    book: {
      ...bookToStore,
      localCoverPath: resolveLocalImageUri(bookToStore.localCoverPath),
      localSpinePath: resolveLocalImageUri(bookToStore.localSpinePath),
    },
    filesToDelete,
  };
}

export async function getReadRecordsWithDb(
  db: SQLite.SQLiteDatabase,
  bookId: string
): Promise<BookReadRecord[]> {
  const rows = await db.getAllAsync(
    `SELECT * FROM book_reads
     WHERE bookId = ? AND isDeleted = 0
     ORDER BY COALESCE(finishedAt, startedAt, createdAt) ASC, createdAt ASC`,
    [bookId]
  );
  return rows.map(mapReadRecordRow);
}

export async function insertReadRecordWithDb(
  db: SQLite.SQLiteDatabase,
  bookId: string,
  entry: { startedAt?: number; finishedAt?: number; createdAt?: number }
): Promise<BookReadRecord> {
  const now = Date.now();
  const record: BookReadRecord = {
    localId: generateUuid(),
    bookId,
    startedAt: entry.startedAt ?? undefined,
    finishedAt: entry.finishedAt ?? undefined,
    createdAt: entry.createdAt ?? now,
    syncDate: now,
    isDeleted: false,
    syncStatus: 'PENDING_UPLOAD',
  };
  await db.runAsync(
    `INSERT INTO book_reads (localId, bookId, startedAt, finishedAt, createdAt, syncDate, isDeleted, syncStatus)
     VALUES (?, ?, ?, ?, ?, ?, 0, 'PENDING_UPLOAD')`,
    [
      record.localId,
      record.bookId,
      record.startedAt ?? null,
      record.finishedAt ?? null,
      record.createdAt,
      record.syncDate,
    ]
  );
  return record;
}

export async function syncBookReadSummaryWithDb(
  db: SQLite.SQLiteDatabase,
  bookId: string,
  options?: { clearWhenEmpty?: boolean }
): Promise<Book | null> {
  const book = await getBookByIdWithDb(db, bookId);
  if (!book) return null;

  const records = await getReadRecordsWithDb(db, bookId);
  if (records.length === 0 && !options?.clearWhenEmpty) {
    return book;
  }

  const now = Date.now();

  let nextStartedAt: number | undefined;
  let nextFinishedAt: number | undefined;
  let nextReadTimes = 0;

  if (records.length > 0) {
    const finishedCount = records.filter((r) => r.finishedAt != null).length;
    nextReadTimes =
      finishedCount > 0 ? finishedCount : book.status === 'FINISHED' ? 1 : 0;

    const latest = records[records.length - 1];
    const latestWithStart = [...records].reverse().find((r) => r.startedAt != null);
    const latestWithFinish = [...records].reverse().find((r) => r.finishedAt != null);

    nextStartedAt = latest.startedAt ?? latestWithStart?.startedAt;
    nextFinishedAt = latest.finishedAt ?? latestWithFinish?.finishedAt;
  }

  await db.runAsync(
    `UPDATE books
     SET startedAt = ?, finishedAt = ?, readTimes = ?, syncDate = ?, syncStatus = 'PENDING_UPLOAD'
     WHERE localId = ?`,
    [
      nextStartedAt ?? null,
      nextFinishedAt ?? null,
      nextReadTimes,
      now,
      bookId,
    ]
  );

  return {
    ...book,
    startedAt: nextStartedAt,
    finishedAt: nextFinishedAt,
    readTimes: nextReadTimes,
    syncDate: now,
    syncStatus: 'PENDING_UPLOAD',
  };
}

export async function getAllSessionsWithDb(
  db: SQLite.SQLiteDatabase
): Promise<ReadingSession[]> {
  const rows = await db.getAllAsync(
    `SELECT * FROM reading_sessions WHERE isDeleted = 0 ORDER BY startDate DESC`
  );
  return rows.map(mapSessionRow);
}

export async function addSessionWithDb(
  db: SQLite.SQLiteDatabase,
  session: Omit<ReadingSession, 'localId' | 'syncDate' | 'isDeleted' | 'syncStatus'> & { localId?: string }
): Promise<ReadingSession> {
  const now = Date.now();
  const item: ReadingSession = {
    localId: session.localId || generateUuid(),
    bookId: session.bookId,
    startDate: session.startDate,
    endDate: session.endDate,
    readTimeMs: Math.max(0, session.readTimeMs),
    startPage: session.startPage,
    endPage: session.endPage,
    pagesRead: Math.max(0, session.pagesRead),
    isAudioBook: session.isAudioBook,
    syncDate: now,
    isDeleted: false,
    syncStatus: 'PENDING_UPLOAD',
  };
  await db.runAsync(
    `INSERT INTO reading_sessions (
      localId, bookId, startDate, endDate, readTimeMs, startPage, endPage, pagesRead, isAudioBook, syncDate, isDeleted, syncStatus
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'PENDING_UPLOAD')
    ON CONFLICT(localId) DO UPDATE SET
      bookId = excluded.bookId,
      startDate = excluded.startDate,
      endDate = excluded.endDate,
      readTimeMs = excluded.readTimeMs,
      startPage = excluded.startPage,
      endPage = excluded.endPage,
      pagesRead = excluded.pagesRead,
      isAudioBook = excluded.isAudioBook,
      syncDate = excluded.syncDate,
      isDeleted = 0,
      syncStatus = 'PENDING_UPLOAD'`,
    [
      item.localId,
      item.bookId,
      item.startDate,
      item.endDate,
      item.readTimeMs,
      item.startPage,
      item.endPage,
      item.pagesRead,
      item.isAudioBook ? 1 : 0,
      item.syncDate,
    ]
  );
  return item;
}

export async function getAllGoalsWithDb(db: SQLite.SQLiteDatabase): Promise<Goal[]> {
  const rows = await db.getAllAsync(`SELECT * FROM goals WHERE isDeleted = 0`);
  return rows.map(mapGoalRow);
}

export async function upsertGoalWithDb(
  db: SQLite.SQLiteDatabase,
  goal: Goal
): Promise<Goal> {
  const now = Date.now();
  const updated = { ...goal, syncDate: now, syncStatus: 'PENDING_UPLOAD' as SyncStatus };
  await db.runAsync(
    `INSERT INTO goals (
      localId, period, metric, targetValue, progressValue, startDate, endDate, isActive, isCompleted, syncDate, isDeleted, syncStatus
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'PENDING_UPLOAD')
    ON CONFLICT(localId) DO UPDATE SET
      period = excluded.period,
      metric = excluded.metric,
      targetValue = excluded.targetValue,
      progressValue = excluded.progressValue,
      startDate = excluded.startDate,
      endDate = excluded.endDate,
      isActive = excluded.isActive,
      isCompleted = excluded.isCompleted,
      syncDate = excluded.syncDate,
      isDeleted = 0,
      syncStatus = 'PENDING_UPLOAD'`,
    [
      updated.localId,
      updated.period,
      updated.metric,
      updated.targetValue,
      updated.progressValue,
      updated.startDate,
      updated.endDate,
      updated.isActive ? 1 : 0,
      updated.isCompleted ? 1 : 0,
      updated.syncDate,
    ]
  );
  return updated;
}

export async function getProfileWithDb(db: SQLite.SQLiteDatabase): Promise<UserProfile> {
  const row: any = await db.getFirstAsync(`SELECT * FROM user_profile LIMIT 1`);
  return mapProfileRow(row);
}

export async function updateProfileWithDb(
  db: SQLite.SQLiteDatabase,
  partial: Partial<UserProfile>
): Promise<UserProfile> {
  const current = await getProfileWithDb(db);
  const next: UserProfile = {
    ...current,
    ...partial,
    updatedAt: Date.now(),
  };
  await db.runAsync(
    `UPDATE user_profile SET
      displayName = ?, isAnonymous = ?, onboardingCompleted = ?,
      level = ?, xp = ?, diamonds = ?, currentStreak = ?, bestStreak = ?, streakFreezes = ?,
      lastReadDateYMD = ?, activeThemeId = ?, darkMode = ?, libraryView = ?,
      shelfStyle = ?, shelfEdgeDecor = ?, mascotCostume = ?,
      dailyReminderTime = ?, dailyReminderEnabled = ?, showDetailedEndSession = ?,
      lastSyncedAt = ?, updatedAt = ?
     WHERE uid = ?`,
    [
      next.displayName,
      next.isAnonymous ? 1 : 0,
      next.onboardingCompleted ? 1 : 0,
      next.level,
      next.xp,
      next.diamonds,
      next.currentStreak,
      next.bestStreak,
      next.streakFreezes,
      next.lastReadDateYMD ?? null,
      next.activeThemeId,
      next.darkMode,
      next.libraryView,
      next.shelfStyle,
      next.shelfEdgeDecor,
      next.mascotCostume,
      next.dailyReminderTime,
      next.dailyReminderEnabled ? 1 : 0,
      next.showDetailedEndSession ? 1 : 0,
      next.lastSyncedAt ?? null,
      next.updatedAt,
      next.uid,
    ]
  );
  return next;
}

export async function unlockAchievementWithDb(
  db: SQLite.SQLiteDatabase,
  id: string
): Promise<Achievement | null> {
  const row: any = await db.getFirstAsync(`SELECT * FROM achievements WHERE id = ?`, [id]);
  if (!row || row.unlockedAt) return null;
  const now = Date.now();
  await db.runAsync(`UPDATE achievements SET unlockedAt = ? WHERE id = ?`, [now, id]);
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    icon: row.icon,
    xpReward: row.xpReward,
    diamondReward: row.diamondReward,
    unlockedAt: now,
  };
}

export async function getJournalCountsWithDb(
  db: SQLite.SQLiteDatabase
): Promise<{ notesCount: number; defsCount: number }> {
  const q = await db.getFirstAsync<{ count: number }>(
    `SELECT COUNT(*) as count FROM quotes WHERE isDeleted = 0`
  );
  const t = await db.getFirstAsync<{ count: number }>(
    `SELECT COUNT(*) as count FROM thoughts WHERE isDeleted = 0`
  );
  const d = await db.getFirstAsync<{ count: number }>(
    `SELECT COUNT(*) as count FROM definitions WHERE isDeleted = 0`
  );
  return {
    notesCount: (q?.count ?? 0) + (t?.count ?? 0),
    defsCount: d?.count ?? 0,
  };
}

export async function getBookCountsWithDb(
  db: SQLite.SQLiteDatabase
): Promise<{ totalBooks: number; finishedBooks: number }> {
  const row = await db.getFirstAsync<{
    totalBooks: number | null;
    finishedBooks: number | null;
  }>(
    `SELECT
       COUNT(*) as totalBooks,
       SUM(CASE WHEN status = 'FINISHED' THEN 1 ELSE 0 END) as finishedBooks
     FROM books
     WHERE isDeleted = 0`
  );
  return {
    totalBooks: row?.totalBooks ?? 0,
    finishedBooks: row?.finishedBooks ?? 0,
  };
}

export async function getGoalProgressSqlWithDb(
  db: SQLite.SQLiteDatabase,
  metric: GoalMetric,
  rangeStart: number,
  rangeEnd: number
): Promise<number> {
  if (metric === 'BOOKS') {
    const row = await db.getFirstAsync<{ cnt: number | null }>(
      `SELECT COUNT(*) as cnt
       FROM books
       WHERE isDeleted = 0
         AND status = 'FINISHED'
         AND finishedAt IS NOT NULL
         AND finishedAt >= ?
         AND finishedAt <= ?`,
      [rangeStart, rangeEnd]
    );
    return row?.cnt ?? 0;
  }

  if (metric === 'TIME_MINUTES') {
    const row = await db.getFirstAsync<{ totalMs: number | null }>(
      `SELECT COALESCE(SUM(s.readTimeMs), 0) as totalMs
       FROM reading_sessions s
       INNER JOIN books b ON b.localId = s.bookId AND b.isDeleted = 0
       WHERE s.isDeleted = 0
         AND s.startDate >= ?
         AND s.startDate <= ?`,
      [rangeStart, rangeEnd]
    );
    return Math.round((row?.totalMs ?? 0) / 60000);
  }

  const row = await db.getFirstAsync<{ totalPages: number | null }>(
    `SELECT COALESCE(SUM(s.pagesRead), 0) as totalPages
     FROM reading_sessions s
     INNER JOIN books b ON b.localId = s.bookId AND b.isDeleted = 0
     WHERE s.isDeleted = 0
       AND b.isPercentageMode = 0
       AND s.startDate >= ?
       AND s.startDate <= ?`,
    [rangeStart, rangeEnd]
  );
  return row?.totalPages ?? 0;
}

// --- Public Repositories ---

export const BookRepo = {
  async getAll(): Promise<Book[]> {
    const db = await getDb();
    return getAllBooksWithDb(db);
  },

  async getById(localId: string): Promise<Book | null> {
    const db = await getDb();
    return getBookByIdWithDb(db, localId);
  },

  async findDuplicate(isbn?: string, title?: string, author?: string): Promise<Book | null> {
    const db = await getDb();
    const cleanIsbn = isbn?.replace(/[-\s]/g, '').trim();
    if (cleanIsbn) {
      const byIsbn = await db.getFirstAsync(
        `SELECT * FROM books WHERE isDeleted = 0 AND REPLACE(REPLACE(COALESCE(isbn, ''), '-', ''), ' ', '') = ? LIMIT 1`,
        [cleanIsbn]
      );
      if (byIsbn) return mapBookRow(byIsbn);
    }
    if (title?.trim()) {
      const normTitle = title.trim().toLowerCase();
      const normAuthor = (author || '').trim().toLowerCase();
      const rows = await db.getAllAsync(
        `SELECT * FROM books WHERE isDeleted = 0 AND LOWER(TRIM(title)) = ?`,
        [normTitle]
      );
      for (const r of rows as any[]) {
        if (!normAuthor || String(r.author || '').trim().toLowerCase() === normAuthor) {
          return mapBookRow(r);
        }
      }
    }
    return null;
  },

  async upsert(input: Partial<Book> & { title: string; author: string }): Promise<Book> {
    const localId = input.localId || generateUuid();
    const coverExplicit = hasOwn(input, 'localCoverPath');
    const spineExplicit = hasOwn(input, 'localSpinePath');

    const coverRelPath =
      coverExplicit && input.localCoverPath
        ? await persistLocalImageAsync(input.localCoverPath, 'covers', localId)
        : undefined;
    const spineRelPath =
      spineExplicit && input.localSpinePath
        ? await persistLocalImageAsync(input.localSpinePath, 'spines', localId)
        : undefined;

    const { book, filesToDelete } = await runInDbTransaction((txn) =>
      upsertBookWithDb(
        txn,
        { ...input, localId },
        { coverRelPath, spineRelPath, coverExplicit, spineExplicit }
      )
    );

    for (const filePath of filesToDelete) {
      deleteLocalMediaIfExists(filePath);
    }

    return book;
  },

  async upsertBatch(
    inputs: Array<Partial<Book> & { title: string; author: string }>
  ): Promise<Book[]> {
    if (inputs.length === 0) return [];
    const prepared = await Promise.all(
      inputs.map(async (input) => {
        const localId = input.localId || generateUuid();
        const coverExplicit = hasOwn(input, 'localCoverPath');
        const spineExplicit = hasOwn(input, 'localSpinePath');
        const coverRelPath =
          coverExplicit && input.localCoverPath
            ? await persistLocalImageAsync(input.localCoverPath, 'covers', localId)
            : undefined;
        const spineRelPath =
          spineExplicit && input.localSpinePath
            ? await persistLocalImageAsync(input.localSpinePath, 'spines', localId)
            : undefined;
        return {
          input: { ...input, localId },
          prePersisted: { coverRelPath, spineRelPath, coverExplicit, spineExplicit },
        };
      })
    );

    const { books, filesToDelete } = await runInDbTransaction(async (txn) => {
      const results: Book[] = [];
      const toDelete: string[] = [];
      for (const item of prepared) {
        const res = await upsertBookWithDb(txn, item.input, item.prePersisted);
        results.push(res.book);
        toDelete.push(...res.filesToDelete);
      }
      return { books: results, filesToDelete: toDelete };
    });

    for (const filePath of filesToDelete) {
      deleteLocalMediaIfExists(filePath);
    }

    return books;
  },

  async softDelete(localId: string): Promise<void> {
    const filesToDelete = await runInDbTransaction(async (txn) => {
      const now = Date.now();
      const bookRow: any = await txn.getFirstAsync(
        `SELECT localCoverPath, localSpinePath FROM books WHERE localId = ?`,
        [localId]
      );
      const quoteRows = await txn.getAllAsync<{ localPhotoPath: string | null }>(
        `SELECT localPhotoPath FROM quotes WHERE bookId = ? AND localPhotoPath IS NOT NULL`,
        [localId]
      );

      await txn.runAsync(
        `UPDATE books SET isDeleted = 1, syncDate = ?, syncStatus = 'PENDING_DELETE' WHERE localId = ?`,
        [now, localId]
      );
      await txn.runAsync(
        `UPDATE shelf_placements SET isDeleted = 1, syncDate = ?, syncStatus = 'PENDING_DELETE' WHERE bookId = ? AND isDeleted = 0`,
        [now, localId]
      );
      await txn.runAsync(
        `UPDATE reading_sessions SET isDeleted = 1, syncDate = ?, syncStatus = 'PENDING_DELETE' WHERE bookId = ? AND isDeleted = 0`,
        [now, localId]
      );
      await txn.runAsync(
        `UPDATE quotes SET isDeleted = 1, syncDate = ?, syncStatus = 'PENDING_DELETE' WHERE bookId = ? AND isDeleted = 0`,
        [now, localId]
      );
      await txn.runAsync(
        `UPDATE thoughts SET isDeleted = 1, syncDate = ?, syncStatus = 'PENDING_DELETE' WHERE bookId = ? AND isDeleted = 0`,
        [now, localId]
      );
      await txn.runAsync(
        `UPDATE definitions SET isDeleted = 1, syncDate = ?, syncStatus = 'PENDING_DELETE' WHERE bookId = ? AND isDeleted = 0`,
        [now, localId]
      );
      await txn.runAsync(
        `UPDATE characters SET isDeleted = 1, syncDate = ?, syncStatus = 'PENDING_DELETE' WHERE bookId = ? AND isDeleted = 0`,
        [now, localId]
      );
      await txn.runAsync(
        `UPDATE ratings SET isDeleted = 1, syncDate = ?, syncStatus = 'PENDING_DELETE' WHERE bookId = ? AND isDeleted = 0`,
        [now, localId]
      );
      await txn.runAsync(
        `UPDATE book_reads SET isDeleted = 1, syncDate = ?, syncStatus = 'PENDING_DELETE' WHERE bookId = ? AND isDeleted = 0`,
        [now, localId]
      );

      const media: string[] = [];
      if (bookRow?.localCoverPath) media.push(bookRow.localCoverPath);
      if (bookRow?.localSpinePath) media.push(bookRow.localSpinePath);
      for (const q of quoteRows) {
        if (q.localPhotoPath) media.push(q.localPhotoPath);
      }
      return media;
    });

    for (const filePath of filesToDelete) {
      deleteLocalMediaIfExists(filePath);
    }
  },

  async getAllReadRecords(): Promise<BookReadRecord[]> {
    const db = await getDb();
    const rows = await db.getAllAsync(
      `SELECT * FROM book_reads
       WHERE isDeleted = 0
       ORDER BY COALESCE(finishedAt, startedAt, createdAt) ASC, createdAt ASC`
    );
    return rows.map(mapReadRecordRow);
  },

  async getReadRecords(bookId: string): Promise<BookReadRecord[]> {
    const db = await getDb();
    return getReadRecordsWithDb(db, bookId);
  },

  async addReadRecord(
    bookId: string,
    entry: { startedAt?: number; finishedAt?: number }
  ): Promise<{ book: Book; records: BookReadRecord[] }> {
    return runInDbTransaction(async (txn) => {
      await insertReadRecordWithDb(txn, bookId, entry);
      const book = await syncBookReadSummaryWithDb(txn, bookId);
      if (!book) throw new Error('Book not found');
      const records = await getReadRecordsWithDb(txn, bookId);
      return { book, records };
    });
  },

  async updateReadRecord(
    localId: string,
    entry: { startedAt?: number | null; finishedAt?: number | null }
  ): Promise<{ book: Book; records: BookReadRecord[] }> {
    return runInDbTransaction(async (txn) => {
      const existing: any = await txn.getFirstAsync(
        `SELECT * FROM book_reads WHERE localId = ? AND isDeleted = 0`,
        [localId]
      );
      if (!existing) throw new Error('Read record not found');
      const now = Date.now();
      const nextStarted = hasOwn(entry, 'startedAt')
        ? entry.startedAt ?? null
        : existing.startedAt ?? null;
      const nextFinished = hasOwn(entry, 'finishedAt')
        ? entry.finishedAt ?? null
        : existing.finishedAt ?? null;

      await txn.runAsync(
        `UPDATE book_reads
         SET startedAt = ?, finishedAt = ?, syncDate = ?, syncStatus = 'PENDING_UPLOAD'
         WHERE localId = ?`,
        [nextStarted, nextFinished, now, localId]
      );

      const book = await syncBookReadSummaryWithDb(txn, existing.bookId);
      if (!book) throw new Error('Book not found');
      const records = await getReadRecordsWithDb(txn, existing.bookId);
      return { book, records };
    });
  },

  async deleteReadRecord(
    localId: string
  ): Promise<{ book: Book; records: BookReadRecord[] }> {
    return runInDbTransaction(async (txn) => {
      const existing: any = await txn.getFirstAsync(
        `SELECT bookId FROM book_reads WHERE localId = ? AND isDeleted = 0`,
        [localId]
      );
      if (!existing) throw new Error('Read record not found');
      const now = Date.now();
      await txn.runAsync(
        `UPDATE book_reads SET isDeleted = 1, syncDate = ?, syncStatus = 'PENDING_DELETE' WHERE localId = ?`,
        [now, localId]
      );
      const book = await syncBookReadSummaryWithDb(txn, existing.bookId, {
        clearWhenEmpty: true,
      });
      if (!book) throw new Error('Book not found');
      const records = await getReadRecordsWithDb(txn, existing.bookId);
      return { book, records };
    });
  },

  async replaceReadRecords(
    bookId: string,
    entries: Array<{ startedAt?: number; finishedAt?: number }>
  ): Promise<{ book: Book; records: BookReadRecord[] }> {
    return runInDbTransaction(async (txn) => {
      const now = Date.now();
      await txn.runAsync(
        `UPDATE book_reads SET isDeleted = 1, syncDate = ?, syncStatus = 'PENDING_DELETE' WHERE bookId = ? AND isDeleted = 0`,
        [now, bookId]
      );
      for (const entry of entries) {
        await insertReadRecordWithDb(txn, bookId, entry);
      }
      const book = await syncBookReadSummaryWithDb(txn, bookId, {
        clearWhenEmpty: true,
      });
      if (!book) throw new Error('Book not found');
      const records = await getReadRecordsWithDb(txn, bookId);
      return { book, records };
    });
  },

  async markFinished(
    bookId: string,
    finishedAt = Date.now()
  ): Promise<{ book: Book; records: BookReadRecord[] }> {
    return runInDbTransaction(async (txn) => {
      const existing = await getBookByIdWithDb(txn, bookId);
      if (!existing) throw new Error('Book not found');

      const records = await getReadRecordsWithDb(txn, bookId);
      const openRecord = [...records].reverse().find((r) => r.finishedAt == null);
      if (openRecord) {
        await txn.runAsync(
          `UPDATE book_reads
           SET startedAt = ?, finishedAt = ?, syncDate = ?, syncStatus = 'PENDING_UPLOAD'
           WHERE localId = ?`,
          [
            openRecord.startedAt ?? existing.startedAt ?? finishedAt,
            finishedAt,
            Date.now(),
            openRecord.localId,
          ]
        );
      } else {
        await insertReadRecordWithDb(txn, bookId, {
          startedAt: existing.startedAt ?? finishedAt,
          finishedAt,
        });
      }

      await upsertBookWithDb(txn, {
        ...existing,
        status: 'FINISHED',
        currentPage:
          existing.totalPages > 0 ? existing.totalPages : existing.currentPage,
        finishedAt,
      });

      const synced = await syncBookReadSummaryWithDb(txn, bookId);
      if (!synced) throw new Error('Book not found');
      const nextRecords = await getReadRecordsWithDb(txn, bookId);
      return { book: synced, records: nextRecords };
    });
  },

  async restartReading(
    bookId: string,
    startedAt = Date.now()
  ): Promise<{ book: Book; records: BookReadRecord[] }> {
    return runInDbTransaction(async (txn) => {
      const existing = await getBookByIdWithDb(txn, bookId);
      if (!existing) throw new Error('Book not found');

      const records = await getReadRecordsWithDb(txn, bookId);
      const hasOpenRecord = records.some((r) => r.finishedAt == null);
      if (!hasOpenRecord) {
        await insertReadRecordWithDb(txn, bookId, { startedAt });
      }

      await upsertBookWithDb(txn, {
        ...existing,
        status: 'READING',
        currentPage: 0,
        startedAt,
      });

      const synced = await syncBookReadSummaryWithDb(txn, bookId);
      if (!synced) throw new Error('Book not found');
      const nextRecords = await getReadRecordsWithDb(txn, bookId);
      return { book: synced, records: nextRecords };
    });
  },
};

export const SessionRepo = {
  async getAll(): Promise<ReadingSession[]> {
    const db = await getDb();
    return getAllSessionsWithDb(db);
  },

  async getByBook(bookId: string): Promise<ReadingSession[]> {
    const db = await getDb();
    const rows = await db.getAllAsync(
      `SELECT * FROM reading_sessions WHERE bookId = ? AND isDeleted = 0 ORDER BY startDate DESC`,
      [bookId]
    );
    return rows.map(mapSessionRow);
  },

  async add(
    session: Omit<ReadingSession, 'localId' | 'syncDate' | 'isDeleted' | 'syncStatus'> & { localId?: string }
  ): Promise<ReadingSession> {
    return runInDbTransaction((txn) => addSessionWithDb(txn, session));
  },

  async softDelete(localId: string): Promise<void> {
    const db = await getDb();
    await db.runAsync(
      `UPDATE reading_sessions SET isDeleted = 1, syncDate = ?, syncStatus = 'PENDING_DELETE' WHERE localId = ?`,
      [Date.now(), localId]
    );
  },
};

export const CollectionRepo = {
  async getAll(): Promise<BookCollection[]> {
    const db = await getDb();
    const rows = await db.getAllAsync(
      `SELECT * FROM collections WHERE isDeleted = 0 ORDER BY isDefault DESC, orderInList ASC`
    );
    return rows.map((r: any) => ({
      localId: r.localId,
      name: r.name,
      orderInList: r.orderInList,
      isDefault: Boolean(r.isDefault),
      syncDate: r.syncDate,
      isDeleted: Boolean(r.isDeleted),
      syncStatus: r.syncStatus,
    }));
  },

  async create(name: string): Promise<BookCollection> {
    const now = Date.now();
    return runInDbTransaction(async (txn) => {
      const countRow = await txn.getFirstAsync<{ count: number }>(
        `SELECT COUNT(*) as count FROM collections WHERE isDeleted = 0`
      );
      const item: BookCollection = {
        localId: generateUuid(),
        name: name.trim(),
        orderInList: countRow?.count ?? 0,
        isDefault: false,
        syncDate: now,
        isDeleted: false,
        syncStatus: 'PENDING_UPLOAD',
      };
      await txn.runAsync(
        `INSERT INTO collections (localId, name, orderInList, isDefault, syncDate, isDeleted, syncStatus)
         VALUES (?, ?, ?, 0, ?, 0, 'PENDING_UPLOAD')`,
        [item.localId, item.name, item.orderInList, item.syncDate]
      );
      return item;
    });
  },

  async softDelete(localId: string): Promise<void> {
    await runInDbTransaction(async (txn) => {
      const now = Date.now();
      const target: any = await txn.getFirstAsync(
        `SELECT isDefault FROM collections WHERE localId = ? AND isDeleted = 0`,
        [localId]
      );
      if (!target || target.isDefault) return;

      await txn.runAsync(
        `UPDATE collections SET isDeleted = 1, syncDate = ?, syncStatus = 'PENDING_DELETE' WHERE localId = ? AND isDefault = 0`,
        [now, localId]
      );

      const affectedBooks = await txn.getAllAsync<{
        localId: string;
        collectionIdsJson: string;
      }>(
        `SELECT localId, collectionIdsJson FROM books WHERE isDeleted = 0 AND collectionIdsJson LIKE ?`,
        [`%${localId}%`]
      );
      for (const row of affectedBooks) {
        const ids = parseJsonArray<string>(row.collectionIdsJson);
        const filtered = ids.filter((id) => id !== localId);
        if (filtered.length !== ids.length) {
          await txn.runAsync(
            `UPDATE books SET collectionIdsJson = ?, syncDate = ?, syncStatus = 'PENDING_UPLOAD' WHERE localId = ?`,
            [JSON.stringify(filtered), now, row.localId]
          );
        }
      }
    });
  },
};

export const GoalRepo = {
  async getAll(): Promise<Goal[]> {
    const db = await getDb();
    return getAllGoalsWithDb(db);
  },

  async upsert(goal: Goal): Promise<Goal> {
    return runInDbTransaction((txn) => upsertGoalWithDb(txn, goal));
  },
};

export const JournalRepo = {
  async getQuotes(bookId?: string): Promise<Quote[]> {
    const db = await getDb();
    const rows = bookId
      ? await db.getAllAsync(
          `SELECT * FROM quotes WHERE bookId = ? AND isDeleted = 0 ORDER BY dateAdded DESC`,
          [bookId]
        )
      : await db.getAllAsync(`SELECT * FROM quotes WHERE isDeleted = 0 ORDER BY dateAdded DESC`);
    return rows.map((r: any) => ({
      localId: r.localId,
      bookId: r.bookId,
      text: r.text,
      pageNumber: r.pageNumber ?? undefined,
      title: r.title ?? undefined,
      localPhotoPath: resolveLocalImageUri(r.localPhotoPath ?? undefined),
      dateAdded: r.dateAdded,
      syncDate: r.syncDate,
      isDeleted: Boolean(r.isDeleted),
      syncStatus: r.syncStatus,
    }));
  },

  async addQuote(
    q: Omit<Quote, 'localId' | 'syncDate' | 'isDeleted' | 'syncStatus' | 'dateAdded'>
  ): Promise<Quote> {
    const db = await getDb();
    const now = Date.now();
    const localId = generateUuid();
    const persistedRelPhoto = q.localPhotoPath
      ? await persistLocalImageAsync(q.localPhotoPath, 'quotes', localId)
      : undefined;
    const item: Quote = {
      ...q,
      localId,
      localPhotoPath: resolveLocalImageUri(persistedRelPhoto),
      dateAdded: now,
      syncDate: now,
      isDeleted: false,
      syncStatus: 'PENDING_UPLOAD',
    };
    await db.runAsync(
      `INSERT INTO quotes (localId, bookId, text, pageNumber, title, localPhotoPath, dateAdded, syncDate, isDeleted, syncStatus)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 'PENDING_UPLOAD')`,
      [
        item.localId,
        item.bookId,
        item.text,
        item.pageNumber ?? null,
        item.title ?? null,
        persistedRelPhoto ?? null,
        item.dateAdded,
        item.syncDate,
      ]
    );
    return item;
  },

  async deleteQuote(localId: string): Promise<void> {
    const db = await getDb();
    const existing: any = await db.getFirstAsync(
      `SELECT localPhotoPath FROM quotes WHERE localId = ?`,
      [localId]
    );
    await db.runAsync(
      `UPDATE quotes SET isDeleted = 1, syncDate = ?, syncStatus = 'PENDING_DELETE' WHERE localId = ?`,
      [Date.now(), localId]
    );
    if (existing?.localPhotoPath) {
      deleteLocalMediaIfExists(existing.localPhotoPath);
    }
  },

  async getThoughts(bookId?: string): Promise<Thought[]> {
    const db = await getDb();
    const rows = bookId
      ? await db.getAllAsync(
          `SELECT * FROM thoughts WHERE bookId = ? AND isDeleted = 0 ORDER BY dateAdded DESC`,
          [bookId]
        )
      : await db.getAllAsync(`SELECT * FROM thoughts WHERE isDeleted = 0 ORDER BY dateAdded DESC`);
    return rows.map((r: any) => ({
      localId: r.localId,
      bookId: r.bookId,
      text: r.text,
      pageNumber: r.pageNumber ?? undefined,
      title: r.title ?? undefined,
      dateAdded: r.dateAdded,
      syncDate: r.syncDate,
      isDeleted: Boolean(r.isDeleted),
      syncStatus: r.syncStatus,
    }));
  },

  async addThought(
    t: Omit<Thought, 'localId' | 'syncDate' | 'isDeleted' | 'syncStatus' | 'dateAdded'>
  ): Promise<Thought> {
    const db = await getDb();
    const now = Date.now();
    const item: Thought = {
      ...t,
      localId: generateUuid(),
      dateAdded: now,
      syncDate: now,
      isDeleted: false,
      syncStatus: 'PENDING_UPLOAD',
    };
    await db.runAsync(
      `INSERT INTO thoughts (localId, bookId, text, pageNumber, title, dateAdded, syncDate, isDeleted, syncStatus)
       VALUES (?, ?, ?, ?, ?, ?, ?, 0, 'PENDING_UPLOAD')`,
      [
        item.localId,
        item.bookId,
        item.text,
        item.pageNumber ?? null,
        item.title ?? null,
        item.dateAdded,
        item.syncDate,
      ]
    );
    return item;
  },

  async deleteThought(localId: string): Promise<void> {
    const db = await getDb();
    await db.runAsync(
      `UPDATE thoughts SET isDeleted = 1, syncDate = ?, syncStatus = 'PENDING_DELETE' WHERE localId = ?`,
      [Date.now(), localId]
    );
  },

  async getDefinitions(bookId?: string): Promise<WordDefinition[]> {
    const db = await getDb();
    const rows = bookId
      ? await db.getAllAsync(
          `SELECT * FROM definitions WHERE bookId = ? AND isDeleted = 0 ORDER BY dateAdded DESC`,
          [bookId]
        )
      : await db.getAllAsync(`SELECT * FROM definitions WHERE isDeleted = 0 ORDER BY dateAdded DESC`);
    return rows.map((r: any) => ({
      localId: r.localId,
      bookId: r.bookId,
      word: r.word,
      definition: r.definition,
      phonetic: r.phonetic ?? undefined,
      partOfSpeech: r.partOfSpeech ?? undefined,
      dateAdded: r.dateAdded,
      syncDate: r.syncDate,
      isDeleted: Boolean(r.isDeleted),
      syncStatus: r.syncStatus,
    }));
  },

  async addDefinition(
    d: Omit<WordDefinition, 'localId' | 'syncDate' | 'isDeleted' | 'syncStatus' | 'dateAdded'>
  ): Promise<WordDefinition> {
    const db = await getDb();
    const now = Date.now();
    const item: WordDefinition = {
      ...d,
      localId: generateUuid(),
      dateAdded: now,
      syncDate: now,
      isDeleted: false,
      syncStatus: 'PENDING_UPLOAD',
    };
    await db.runAsync(
      `INSERT INTO definitions (localId, bookId, word, definition, phonetic, partOfSpeech, dateAdded, syncDate, isDeleted, syncStatus)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 'PENDING_UPLOAD')`,
      [
        item.localId,
        item.bookId,
        item.word,
        item.definition,
        item.phonetic ?? null,
        item.partOfSpeech ?? null,
        item.dateAdded,
        item.syncDate,
      ]
    );
    return item;
  },

  async deleteDefinition(localId: string): Promise<void> {
    const db = await getDb();
    await db.runAsync(
      `UPDATE definitions SET isDeleted = 1, syncDate = ?, syncStatus = 'PENDING_DELETE' WHERE localId = ?`,
      [Date.now(), localId]
    );
  },

  async getCharacters(bookId: string): Promise<BookCharacter[]> {
    const db = await getDb();
    const rows = await db.getAllAsync(
      `SELECT * FROM characters WHERE bookId = ? AND isDeleted = 0 ORDER BY dateAdded DESC`,
      [bookId]
    );
    return rows.map((r: any) => ({
      localId: r.localId,
      bookId: r.bookId,
      name: r.name,
      role: r.role,
      gender: r.gender ?? undefined,
      notes: r.notes ?? undefined,
      dateAdded: r.dateAdded,
      syncDate: r.syncDate,
      isDeleted: Boolean(r.isDeleted),
      syncStatus: r.syncStatus,
    }));
  },

  async addCharacter(
    c: Omit<BookCharacter, 'localId' | 'syncDate' | 'isDeleted' | 'syncStatus' | 'dateAdded'>
  ): Promise<BookCharacter> {
    const db = await getDb();
    const now = Date.now();
    const item: BookCharacter = {
      ...c,
      localId: generateUuid(),
      dateAdded: now,
      syncDate: now,
      isDeleted: false,
      syncStatus: 'PENDING_UPLOAD',
    };
    await db.runAsync(
      `INSERT INTO characters (localId, bookId, name, role, gender, notes, dateAdded, syncDate, isDeleted, syncStatus)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 'PENDING_UPLOAD')`,
      [
        item.localId,
        item.bookId,
        item.name,
        item.role,
        item.gender ?? null,
        item.notes ?? null,
        item.dateAdded,
        item.syncDate,
      ]
    );
    return item;
  },

  async deleteCharacter(localId: string): Promise<void> {
    const db = await getDb();
    await db.runAsync(
      `UPDATE characters SET isDeleted = 1, syncDate = ?, syncStatus = 'PENDING_DELETE' WHERE localId = ?`,
      [Date.now(), localId]
    );
  },

  async getRatings(bookId: string): Promise<BookCriterionRating[]> {
    const db = await getDb();
    const rows = await db.getAllAsync(
      `SELECT * FROM ratings WHERE bookId = ? AND isDeleted = 0`,
      [bookId]
    );
    return rows.map((r: any) => ({
      localId: r.localId,
      bookId: r.bookId,
      criterion: r.criterion,
      score: r.score,
      syncDate: r.syncDate,
      isDeleted: Boolean(r.isDeleted),
      syncStatus: r.syncStatus,
    }));
  },

  async saveRatings(
    bookId: string,
    ratings: Array<{ criterion: BookCriterionRating['criterion']; score: number }>
  ): Promise<void> {
    await runInDbTransaction(async (txn) => {
      const now = Date.now();
      await txn.runAsync(
        `UPDATE ratings SET isDeleted = 1, syncDate = ?, syncStatus = 'PENDING_DELETE' WHERE bookId = ? AND isDeleted = 0`,
        [now, bookId]
      );
      for (const r of ratings) {
        await txn.runAsync(
          `INSERT INTO ratings (localId, bookId, criterion, score, syncDate, isDeleted, syncStatus)
           VALUES (?, ?, ?, ?, ?, 0, 'PENDING_UPLOAD')`,
          [generateUuid(), bookId, r.criterion, r.score, now]
        );
      }
    });
  },
};

export const ShelfRepo = {
  async getAll(): Promise<ShelfPlacement[]> {
    const db = await getDb();
    return getAllPlacementsWithDb(db);
  },

  async appendBookIfMissing(bookId: string): Promise<void> {
    await runInDbTransaction((txn) => appendBookIfMissingWithDb(txn, bookId));
  },

  async updateOrientation(bookId: string, orientation: ShelfPlacement['orientation']): Promise<void> {
    const db = await getDb();
    await db.runAsync(
      `UPDATE shelf_placements SET orientation = ?, syncDate = ?, syncStatus = 'PENDING_UPLOAD' WHERE bookId = ? AND isDeleted = 0`,
      [orientation, Date.now(), bookId]
    );
  },

  async movePlacement(localId: string, direction: 'LEFT' | 'RIGHT' | 'UP' | 'DOWN'): Promise<void> {
    await runInDbTransaction(async (txn) => {
      const all = await getAllPlacementsWithDb(txn);
      const target = all.find((p) => p.localId === localId);
      if (!target) return;
      const now = Date.now();

      if (direction === 'LEFT' || direction === 'RIGHT') {
        const rowItems = all
          .filter((p) => p.rowIndex === target.rowIndex)
          .sort((a, b) => a.slotIndex - b.slotIndex);
        const idx = rowItems.findIndex((p) => p.localId === localId);
        const swapIdx = direction === 'LEFT' ? idx - 1 : idx + 1;
        if (swapIdx < 0 || swapIdx >= rowItems.length) return;
        const copy = [...rowItems];
        const [moved] = copy.splice(idx, 1);
        copy.splice(swapIdx, 0, moved);
        for (let i = 0; i < copy.length; i++) {
          await txn.runAsync(
            `UPDATE shelf_placements SET slotIndex = ?, syncDate = ?, syncStatus = 'PENDING_UPLOAD' WHERE localId = ?`,
            [i, now, copy[i].localId]
          );
        }
        return;
      }

      const nextRow = direction === 'UP' ? Math.max(0, target.rowIndex - 1) : target.rowIndex + 1;
      if (nextRow === target.rowIndex) return;
      const nextRowItems = all.filter((p) => p.rowIndex === nextRow);
      const nextSlot =
        nextRowItems.length > 0
          ? Math.max(...nextRowItems.map((item) => item.slotIndex)) + 1
          : 0;
      await txn.runAsync(
        `UPDATE shelf_placements SET rowIndex = ?, slotIndex = ?, syncDate = ?, syncStatus = 'PENDING_UPLOAD' WHERE localId = ?`,
        [nextRow, nextSlot, now, target.localId]
      );
    });
  },

  async addDecoration(rowIndex: number, decorationKey: string): Promise<void> {
    await runInDbTransaction(async (txn) => {
      const existingRow = await txn.getAllAsync<{ slotIndex: number }>(
        `SELECT slotIndex FROM shelf_placements WHERE rowIndex = ? AND isDeleted = 0`,
        [rowIndex]
      );
      const nextSlot =
        existingRow.length > 0
          ? Math.max(...existingRow.map((r) => r.slotIndex)) + 1
          : 0;
      const now = Date.now();
      await txn.runAsync(
        `INSERT INTO shelf_placements (localId, rowIndex, slotIndex, itemType, decorationKey, orientation, syncDate, isDeleted, syncStatus)
         VALUES (?, ?, ?, 'DECORATION', ?, 'VERTICAL', ?, 0, 'PENDING_UPLOAD')`,
        [generateUuid(), rowIndex, nextSlot, decorationKey, now]
      );
    });
  },

  async removePlacement(localId: string): Promise<void> {
    const db = await getDb();
    await db.runAsync(
      `UPDATE shelf_placements SET isDeleted = 1, syncDate = ?, syncStatus = 'PENDING_DELETE' WHERE localId = ?`,
      [Date.now(), localId]
    );
  },
};

export const ProfileRepo = {
  async get(): Promise<UserProfile> {
    const db = await getDb();
    return getProfileWithDb(db);
  },

  async update(partial: Partial<UserProfile>): Promise<UserProfile> {
    return runInDbTransaction((txn) => updateProfileWithDb(txn, partial));
  },
};

export const AchievementRepo = {
  async getAll(): Promise<Achievement[]> {
    const db = await getDb();
    const rows = await db.getAllAsync(`SELECT * FROM achievements ORDER BY unlockedAt DESC, xpReward ASC`);
    return rows.map((r: any) => ({
      id: r.id,
      title: r.title,
      description: r.description,
      icon: r.icon,
      xpReward: r.xpReward,
      diamondReward: r.diamondReward,
      unlockedAt: r.unlockedAt ?? undefined,
    }));
  },

  async unlock(id: string): Promise<Achievement | null> {
    return runInDbTransaction((txn) => unlockAchievementWithDb(txn, id));
  },
};
