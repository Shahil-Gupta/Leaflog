import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';
import * as Print from 'expo-print';
import {
  BookRepo,
  CollectionRepo,
  GoalRepo,
  JournalRepo,
  SessionRepo,
} from '../db/repositories';
import {
  Book,
  BookReadRecord,
  BookStatus,
  Quote,
  Thought,
  WordDefinition,
  BookCharacter,
  ReadingSession,
} from '../types/models';
import { formatReadableDuration, formatShortDate, generateUuid } from '../utils/ids';
import { recomputeGoalsProgress } from './gamification';
import { enrichBookMetadata } from './bookSearchService';
import { cacheRemoteCoverAsync } from './mediaStorage';

export interface LeafLogBackupPayload {
  version: number;
  exportedAt: number;
  books: Book[];
  bookReads?: BookReadRecord[];
  sessions: ReadingSession[];
  collections: Awaited<ReturnType<typeof CollectionRepo.getAll>>;
  goals: Awaited<ReturnType<typeof GoalRepo.getAll>>;
  quotes: Quote[];
  thoughts: Thought[];
  definitions: WordDefinition[];
}

export async function exportFullJsonBackup(): Promise<void> {
  const [books, bookReads, sessions, collections, goals, quotes, thoughts, definitions] =
    await Promise.all([
      BookRepo.getAll(),
      BookRepo.getAllReadRecords(),
      SessionRepo.getAll(),
      CollectionRepo.getAll(),
      GoalRepo.getAll(),
      JournalRepo.getQuotes(),
      JournalRepo.getThoughts(),
      JournalRepo.getDefinitions(),
    ]);

  const payload: LeafLogBackupPayload = {
    version: 2,
    exportedAt: Date.now(),
    books,
    bookReads,
    sessions,
    collections,
    goals,
    quotes,
    thoughts,
    definitions,
  };

  const filename = `leaflog_backup_${new Date().toISOString().slice(0, 10)}.json`;
  const file = new File(Paths.cache, filename);
  await file.write(JSON.stringify(payload, null, 2));
  await Sharing.shareAsync(file.uri, {
    mimeType: 'application/json',
    dialogTitle: 'Export LeafLog Full Backup (JSON)',
  });
}

export async function exportLibraryCsv(): Promise<void> {
  const books = await BookRepo.getAll();
  const escape = (val: string | number | undefined) => {
    const s = val === undefined ? '' : String(val);
    return `"${s.replace(/"/g, '""')}"`;
  };
  const header = [
    'Title',
    'Author',
    'ISBN',
    'Format',
    'Status',
    'Current Page',
    'Total Pages',
    'Rating',
    'Publisher',
    'Published Date',
    'Review',
  ].join(',');

  const rows = books.map((b) =>
    [
      escape(b.title),
      escape(b.author),
      escape(b.isbn),
      escape(b.format),
      escape(b.status),
      escape(b.currentPage),
      escape(b.totalPages),
      escape(b.rating),
      escape(b.publisher),
      escape(b.publishedDate),
      escape(b.review),
    ].join(',')
  );

  const csv = [header, ...rows].join('\n');
  const file = new File(
    Paths.cache,
    `leaflog_library_${new Date().toISOString().slice(0, 10)}.csv`
  );
  await file.write(csv);
  await Sharing.shareAsync(file.uri, {
    mimeType: 'text/csv',
    dialogTitle: 'Export Library CSV',
  });
}

export async function importJsonBackupFromPicker(): Promise<{
  booksImported: number;
  sessionsImported: number;
} | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: ['application/json', 'text/plain', '*/*'],
    copyToCacheDirectory: true,
  });
  if (result.canceled || !result.assets?.[0]?.uri) return null;

  const file = new File(result.assets[0].uri);
  const raw = await file.text();
  const parsed = JSON.parse(raw) as Partial<LeafLogBackupPayload>;

  let booksImported = 0;
  let sessionsImported = 0;

  if (Array.isArray(parsed.books)) {
    const validBooks = parsed.books.filter((b) => Boolean(b?.title)).map((b) => ({
      ...b,
      localId: b.localId || generateUuid(),
      author: b.author || 'Unknown Author',
      startedAt: b.startedAt,
      finishedAt: b.finishedAt,
    }));
    await BookRepo.upsertBatch(validBooks);
    booksImported = validBooks.length;
  }

  if (Array.isArray(parsed.bookReads)) {
    const byBookId = new Map<string, Array<{ startedAt?: number; finishedAt?: number }>>();
    for (const r of parsed.bookReads) {
      if (!r?.bookId) continue;
      const list = byBookId.get(r.bookId) || [];
      list.push({ startedAt: r.startedAt, finishedAt: r.finishedAt });
      byBookId.set(r.bookId, list);
    }
    for (const [bookId, entries] of byBookId.entries()) {
      await BookRepo.replaceReadRecords(bookId, entries).catch(() => undefined);
    }
  }

  if (Array.isArray(parsed.sessions)) {
    for (const s of parsed.sessions) {
      if (!s.bookId) continue;
      await SessionRepo.add(s);
      sessionsImported++;
    }
  }

  const allSessions = await SessionRepo.getAll();
  const allBooks = await BookRepo.getAll();
  await recomputeGoalsProgress(allSessions, allBooks);

  return { booksImported, sessionsImported };
}

export function parseCsvRows(text: string): string[][] {
  if (!text) return [];
  const input = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  const rows: string[][] = [];
  let row: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (inQuotes) {
      if (ch === '"') {
        if (input[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        current += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(current.trim());
      current = '';
    } else if (ch === '\r' || ch === '\n') {
      if (ch === '\r' && input[i + 1] === '\n') {
        i++;
      }
      row.push(current.trim());
      current = '';
      if (row.length > 1 || row[0] !== '') {
        rows.push(row);
      }
      row = [];
    } else {
      current += ch;
    }
  }

  if (current.length > 0 || row.length > 0) {
    row.push(current.trim());
    if (row.length > 1 || row[0] !== '') {
      rows.push(row);
    }
  }

  return rows;
}

export function parseCsvLine(line: string): string[] {
  return parseCsvRows(line)[0] ?? [];
}

export function cleanGoodreadsIsbn(raw?: string): string | undefined {
  if (!raw) return undefined;
  const cleaned = raw.replace(/^="?/, '').replace(/"?$/, '').trim();
  return cleaned || undefined;
}

export interface ParsedGoodreadsRow {
  title: string;
  author: string;
  isbn?: string;
  totalPages: number;
  status: BookStatus;
  rating?: number;
  review?: string;
  publisher?: string;
  publishedDate?: string;
  startedAt?: number;
  finishedAt?: number;
  createdAt?: number;
  readTimes?: number;
  readEntries?: Array<{ startedAt?: number; finishedAt?: number }>;
  genres: string[];
  coverUrl?: string;
}

export function parseGoodreadsCsvText(text: string): ParsedGoodreadsRow[] {
  const parsedTable = parseCsvRows(text);
  if (parsedTable.length < 2) return [];

  const headers = parsedTable[0].map((h) => h.toLowerCase());
  const idx = (name: string) => headers.indexOf(name.toLowerCase());

  const iTitle = idx('Title');
  const iAuthor = idx('Author');
  const iIsbn13 = idx('ISBN13');
  const iIsbn = idx('ISBN');
  const iRating = idx('My Rating');
  const iPages = idx('Number of Pages');
  const iYear = idx('Year Published');
  const iShelf = idx('Exclusive Shelf');
  const iShelves = idx('Bookshelves');
  const iDateRead = idx('Date Read');
  const iDateStarted = idx('Date Started');
  const iDateAdded = idx('Date Added');
  const iReadCount = idx('Read Count');
  const iReview = idx('My Review');
  const iPublisher = idx('Publisher');

  if (iTitle === -1) return [];

  const rows: ParsedGoodreadsRow[] = [];
  for (let r = 1; r < parsedTable.length; r++) {
    const cols = parsedTable[r];
    const title = cols[iTitle];
    if (!title) continue;

    const shelf = (cols[iShelf] || '').toLowerCase();
    let status: BookStatus = 'TO_READ';
    if (shelf === 'read') status = 'FINISHED';
    else if (shelf === 'currently-reading') status = 'READING';

    const isbn = cleanGoodreadsIsbn(cols[iIsbn13]) || cleanGoodreadsIsbn(cols[iIsbn]);
    const totalPages = Math.max(0, parseInt(cols[iPages] || '0', 10) || 0);
    const ratingVal = parseFloat(cols[iRating] || '0');

    const dateReadMs = iDateRead !== -1 && cols[iDateRead] ? Date.parse(cols[iDateRead]) : NaN;
    const dateStartedMs =
      iDateStarted !== -1 && cols[iDateStarted] ? Date.parse(cols[iDateStarted]) : NaN;
    const dateAddedMs = iDateAdded !== -1 && cols[iDateAdded] ? Date.parse(cols[iDateAdded]) : NaN;
    const readCountVal = iReadCount !== -1 ? parseInt(cols[iReadCount] || '0', 10) : 0;

    const shelvesRaw = (cols[iShelves] || '')
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s && s !== 'to-read' && s !== 'currently-reading' && s !== 'read');

    const startedAt = !isNaN(dateStartedMs) ? dateStartedMs : undefined;
    const finishedAt = status === 'FINISHED' && !isNaN(dateReadMs) ? dateReadMs : undefined;
    const readEntries =
      startedAt || finishedAt ? [{ startedAt, finishedAt }] : undefined;

    rows.push({
      title,
      author: cols[iAuthor] || 'Unknown Author',
      isbn,
      totalPages,
      status,
      rating: ratingVal > 0 ? ratingVal : undefined,
      review: cols[iReview] || undefined,
      publisher: cols[iPublisher] || undefined,
      publishedDate: cols[iYear] || undefined,
      startedAt,
      finishedAt,
      createdAt: !isNaN(dateAddedMs) ? dateAddedMs : undefined,
      readTimes:
        Number.isFinite(readCountVal) && readCountVal > 0
          ? readCountVal
          : status === 'FINISHED'
            ? 1
            : 0,
      readEntries,
      genres: shelvesRaw.slice(0, 4),
    });
  }
  return rows;
}

export interface GoodreadsImportSummary {
  imported: number;
  skippedDuplicates: number;
  enriched: number;
  totalRows: number;
}

export async function importGoodreadsRows(
  parsedRows: ParsedGoodreadsRow[],
  onProgress?: (msg: string) => void
): Promise<GoodreadsImportSummary> {
  if (parsedRows.length === 0) {
    return { imported: 0, skippedDuplicates: 0, enriched: 0, totalRows: 0 };
  }

  onProgress?.('Checking existing library...');
  const existingBooks = await BookRepo.getAll();
  const existingIsbns = new Set<string>();
  const existingTitleAuthors = new Set<string>();
  const existingTitlesNoAuthor = new Set<string>();

  for (const b of existingBooks) {
    const normIsbn = b.isbn?.replace(/[-\s]/g, '').trim().toLowerCase();
    if (normIsbn) existingIsbns.add(normIsbn);
    const normTitle = b.title.trim().toLowerCase();
    const normAuthor = (b.author || '').trim().toLowerCase();
    existingTitlesNoAuthor.add(normTitle);
    existingTitleAuthors.add(`${normTitle}|${normAuthor}`);
  }

  let skippedDuplicates = 0;
  const toInsert: Array<Partial<Book> & { title: string; author: string }> = [];
  const pendingReadEntries: Array<{
    isbn?: string;
    title: string;
    author: string;
    entries: Array<{ startedAt?: number; finishedAt?: number }>;
  }> = [];

  for (const row of parsedRows) {
    const cleanIsbn = row.isbn?.replace(/[-\s]/g, '').trim().toLowerCase();
    const normTitle = row.title.trim().toLowerCase();
    const normAuthor = (row.author || '').trim().toLowerCase();

    const isDup =
      (cleanIsbn ? existingIsbns.has(cleanIsbn) : false) ||
      (normAuthor
        ? existingTitleAuthors.has(`${normTitle}|${normAuthor}`)
        : existingTitlesNoAuthor.has(normTitle));

    if (isDup) {
      skippedDuplicates++;
      continue;
    }

    if (cleanIsbn) existingIsbns.add(cleanIsbn);
    existingTitlesNoAuthor.add(normTitle);
    existingTitleAuthors.add(`${normTitle}|${normAuthor}`);

    const entries =
      row.readEntries && row.readEntries.length > 0
        ? row.readEntries
        : row.startedAt || row.finishedAt
          ? [{ startedAt: row.startedAt, finishedAt: row.finishedAt }]
          : [];
    if (entries.length > 0) {
      pendingReadEntries.push({
        isbn: cleanIsbn,
        title: normTitle,
        author: normAuthor,
        entries,
      });
    }

    toInsert.push({
      title: row.title,
      author: row.author,
      isbn: row.isbn,
      totalPages: row.totalPages,
      currentPage: row.status === 'FINISHED' ? row.totalPages : 0,
      status: row.status,
      rating: row.rating,
      review: row.review,
      publisher: row.publisher,
      publishedDate: row.publishedDate,
      startedAt: row.startedAt,
      finishedAt: row.finishedAt,
      createdAt: row.createdAt,
      readTimes: row.readTimes ?? (row.status === 'FINISHED' ? Math.max(1, entries.length) : 0),
      genres: row.genres,
      coverUrl:
        row.coverUrl ||
        (row.isbn
          ? `https://covers.openlibrary.org/b/isbn/${row.isbn}-L.jpg?default=false`
          : undefined),
    });
  }

  const newlyAdded: Book[] = [];
  const BATCH_SIZE = 100;
  for (let start = 0; start < toInsert.length; start += BATCH_SIZE) {
    const chunk = toInsert.slice(start, start + BATCH_SIZE);
    onProgress?.(
      `Saving books ${start + 1}–${Math.min(start + chunk.length, toInsert.length)} / ${toInsert.length}...`
    );
    const savedChunk = await BookRepo.upsertBatch(chunk);
    newlyAdded.push(...savedChunk);
  }

  if (newlyAdded.length > 0 && pendingReadEntries.length > 0) {
    const byKey = new Map<string, Book>();
    for (const b of newlyAdded) {
      const kIsbn = b.isbn?.replace(/[-\s]/g, '').trim().toLowerCase();
      if (kIsbn) byKey.set(`isbn:${kIsbn}`, b);
      byKey.set(`ta:${b.title.trim().toLowerCase()}|${b.author.trim().toLowerCase()}`, b);
    }
    for (const item of pendingReadEntries) {
      const target =
        (item.isbn ? byKey.get(`isbn:${item.isbn}`) : undefined) ||
        byKey.get(`ta:${item.title}|${item.author}`);
      if (target) {
        await BookRepo.replaceReadRecords(target.localId, item.entries);
      }
    }
  }

  const imported = newlyAdded.length;
  let enriched = 0;

  // Enrich & cache covers for up to 20 newly imported books
  const toEnrich = newlyAdded.slice(0, 20);
  for (let i = 0; i < toEnrich.length; i++) {
    const book = toEnrich[i];
    onProgress?.(`Fetching covers & metadata (${i + 1} / ${toEnrich.length})...`);
    let nextCoverUrl = book.coverUrl;
    let nextPages = book.totalPages;
    let nextDesc = book.description;

    if (!nextCoverUrl || nextPages === 0) {
      const meta = await enrichBookMetadata(book.title, book.author, book.isbn);
      if (meta) {
        if (!nextCoverUrl && meta.coverUrl) nextCoverUrl = meta.coverUrl;
        if (nextPages === 0 && meta.pageCount) nextPages = meta.pageCount;
        if (!nextDesc && meta.description) nextDesc = meta.description;
      }
    }

    const cachedCover = nextCoverUrl
      ? await cacheRemoteCoverAsync(nextCoverUrl, book.localId)
      : undefined;

    if (nextCoverUrl !== book.coverUrl || nextPages !== book.totalPages || cachedCover) {
      await BookRepo.upsert({
        ...book,
        coverUrl: nextCoverUrl,
        localCoverPath: cachedCover ?? book.localCoverPath,
        totalPages: nextPages,
        currentPage: book.status === 'FINISHED' && nextPages > 0 ? nextPages : book.currentPage,
        description: nextDesc,
      });
      enriched++;
    }
  }

  if (imported > 0) {
    const [allSessions, allBooks] = await Promise.all([
      SessionRepo.getAll(),
      BookRepo.getAll(),
    ]);
    await recomputeGoalsProgress(allSessions, allBooks);
  }

  return {
    imported,
    skippedDuplicates,
    enriched,
    totalRows: parsedRows.length,
  };
}

export async function importGoodreadsCsvFromPicker(
  onProgress?: (msg: string) => void
): Promise<GoodreadsImportSummary | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: ['text/csv', 'text/comma-separated-values', '*/*'],
    copyToCacheDirectory: true,
  });
  if (result.canceled || !result.assets?.[0]?.uri) return null;

  const file = new File(result.assets[0].uri);
  const text = await file.text();
  const parsedRows = parseGoodreadsCsvText(text);
  return importGoodreadsRows(parsedRows, onProgress);
}

export async function generateBookSummaryPdf(params: {
  book: Book;
  sessions: ReadingSession[];
  quotes: Quote[];
  thoughts: Thought[];
  definitions: WordDefinition[];
  characters: BookCharacter[];
}): Promise<void> {
  const { book, sessions, quotes, thoughts, definitions, characters } = params;
  const totalTimeMs = sessions.reduce((s, item) => s + item.readTimeMs, 0);
  const esc = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  const html = `
    <html>
      <head>
        <style>
          body { font-family: Helvetica, Arial, sans-serif; padding: 28px; color: #1E2328; }
          h1 { margin-bottom: 4px; color: #0F172A; }
          .sub { color: #5A636E; margin-bottom: 20px; }
          .stats { display: flex; gap: 16px; background: #F7F7F8; padding: 14px; border-radius: 10px; margin-bottom: 22px; }
          .stat { flex: 1; }
          .stat-val { font-size: 18px; font-weight: bold; color: #29B6F6; }
          h2 { border-bottom: 1px solid #E4E8EC; padding-bottom: 6px; margin-top: 24px; }
          .card { background: #FAFAFB; border-left: 3px solid #29B6F6; padding: 10px 14px; margin: 10px 0; border-radius: 6px; }
          .meta { font-size: 12px; color: #8B95A1; margin-top: 4px; }
        </style>
      </head>
      <body>
        <h1>${esc(book.title)}</h1>
        <div class="sub">by ${esc(book.author)} • ${book.status} • ${book.currentPage}/${book.totalPages} pages</div>
        <div class="stats">
          <div class="stat"><div class="stat-val">${sessions.length}</div><div>Sessions</div></div>
          <div class="stat"><div class="stat-val">${formatReadableDuration(totalTimeMs)}</div><div>Time Read</div></div>
          <div class="stat"><div class="stat-val">${book.rating ? book.rating.toFixed(1) + ' / 5' : '—'}</div><div>Rating</div></div>
        </div>
        ${book.review ? `<h2>Review</h2><div class="card">${esc(book.review)}</div>` : ''}
        <h2>Quotes (${quotes.length})</h2>
        ${quotes.length === 0 ? '<p>No quotes saved.</p>' : quotes.map((q) => `<div class="card">“${esc(q.text)}”<div class="meta">${q.pageNumber ? 'Page ' + esc(q.pageNumber) + ' • ' : ''}${formatShortDate(q.dateAdded)}</div></div>`).join('')}
        <h2>Thoughts (${thoughts.length})</h2>
        ${thoughts.length === 0 ? '<p>No thoughts saved.</p>' : thoughts.map((t) => `<div class="card">${esc(t.text)}<div class="meta">${t.pageNumber ? 'Page ' + esc(t.pageNumber) + ' • ' : ''}${formatShortDate(t.dateAdded)}</div></div>`).join('')}
        <h2>Vocabulary (${definitions.length})</h2>
        ${definitions.length === 0 ? '<p>No words saved.</p>' : definitions.map((d) => `<div class="card"><strong>${esc(d.word)}</strong>: ${esc(d.definition)}</div>`).join('')}
        <h2>Characters (${characters.length})</h2>
        ${characters.length === 0 ? '<p>No characters saved.</p>' : characters.map((c) => `<div class="card"><strong>${esc(c.name)}</strong> (${esc(c.role)})${c.notes ? ' — ' + esc(c.notes) : ''}</div>`).join('')}
      </body>
    </html>
  `;

  const { uri } = await Print.printToFileAsync({ html });
  await Sharing.shareAsync(uri, {
    mimeType: 'application/pdf',
    dialogTitle: `${book.title} — Reading Summary PDF`,
  });
}
