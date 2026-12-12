export interface BookSearchResult {
  externalId: string;
  source: 'GOOGLE_BOOKS' | 'OPEN_LIBRARY' | 'CURATED';
  title: string;
  authors: string[];
  isbn13?: string;
  isbn10?: string;
  pageCount?: number;
  coverUrl?: string;
  description?: string;
  publisher?: string;
  publishedDate?: string;
  genres: string[];
  language?: string;
}

export interface SearchBooksOutcome {
  results: BookSearchResult[];
  googleRateLimited: boolean;
  timedOut: boolean;
}

const APP_USER_AGENT = 'LeafLogApp/1.0';
const DEFAULT_TIMEOUT_MS = 8000;

function upgradeToHttps(url?: string): string | undefined {
  if (!url) return undefined;
  return url.replace(/^http:\/\//i, 'https://');
}

export async function fetchWithTimeout(
  url: string,
  init: RequestInit = {},
  timeoutMs = DEFAULT_TIMEOUT_MS
): Promise<Response> {
  const controller = new AbortController();
  const callerSignal = init.signal;

  const onCallerAbort = () => controller.abort();
  if (callerSignal) {
    if (callerSignal.aborted) {
      controller.abort();
    } else {
      callerSignal.addEventListener('abort', onCallerAbort, { once: true });
    }
  }

  let didTimeout = false;
  const timer = setTimeout(() => {
    didTimeout = true;
    controller.abort();
  }, timeoutMs);

  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } catch (err: any) {
    if (didTimeout) {
      const timeoutErr = new Error('Request timed out');
      timeoutErr.name = 'TimeoutError';
      throw timeoutErr;
    }
    throw err;
  } finally {
    clearTimeout(timer);
    if (callerSignal) {
      callerSignal.removeEventListener('abort', onCallerAbort);
    }
  }
}

export async function searchBooksDetailed(
  rawQuery: string,
  options?: { googleBooksApiKey?: string; signal?: AbortSignal }
): Promise<SearchBooksOutcome> {
  const query = rawQuery.trim();
  if (!query) {
    return { results: [], googleRateLimited: false, timedOut: false };
  }

  const signal = options?.signal;
  const cleanIsbn = query.replace(/[-\s]/g, '');
  const isIsbn = /^(97[89])?\d{9}[\dX]$/i.test(cleanIsbn);

  let googleRateLimited = false;
  let timedOut = false;

  // Tier 1: Google Books API
  const googleOutcome = await searchGoogleBooks(
    isIsbn ? `isbn:${cleanIsbn}` : query,
    options?.googleBooksApiKey,
    signal
  );
  if (googleOutcome.rateLimited) googleRateLimited = true;
  if (googleOutcome.timedOut) timedOut = true;

  if (signal?.aborted) {
    return { results: [], googleRateLimited, timedOut };
  }

  const enriched = googleOutcome.results.map((item) => ({
    ...item,
    coverUrl:
      item.coverUrl ||
      (item.isbn13
        ? `https://covers.openlibrary.org/b/isbn/${item.isbn13}-L.jpg?default=false`
        : item.isbn10
          ? `https://covers.openlibrary.org/b/isbn/${item.isbn10}-L.jpg?default=false`
          : undefined),
  }));

  if (enriched.length > 0) {
    return { results: enriched, googleRateLimited, timedOut };
  }

  // Tier 2: Open Library Search API
  const olOutcome = await searchOpenLibrary(
    isIsbn ? cleanIsbn : query,
    isIsbn,
    signal
  );
  if (olOutcome.timedOut) timedOut = true;
  if (olOutcome.results.length > 0) {
    return { results: olOutcome.results, googleRateLimited, timedOut };
  }

  if (signal?.aborted) {
    return { results: [], googleRateLimited, timedOut };
  }

  // Tier 3: Direct Open Library ISBN edition lookup
  if (isIsbn) {
    const edition = await fetchOpenLibraryEditionByIsbn(cleanIsbn, signal);
    if (edition) {
      return { results: [edition], googleRateLimited, timedOut };
    }
  }

  return { results: [], googleRateLimited, timedOut };
}

export async function searchBooks(
  rawQuery: string,
  googleBooksApiKey?: string,
  signal?: AbortSignal
): Promise<BookSearchResult[]> {
  const outcome = await searchBooksDetailed(rawQuery, { googleBooksApiKey, signal });
  return outcome.results;
}

export const DISCOVER_TOPICS: Array<{ id: string; label: string; query: string }> = [
  { id: 'trending', label: 'Trending', query: 'subject:fiction bestseller' },
  { id: 'scifi', label: 'Sci-Fi & Fantasy', query: 'subject:science fiction fantasy' },
  { id: 'growth', label: 'Self-Growth', query: 'subject:self-help productivity habits' },
  { id: 'mystery', label: 'Mystery', query: 'subject:mystery thriller' },
  { id: 'classics', label: 'Classics', query: 'subject:classics literature' },
];

const OFFLINE_DISCOVER_FALLBACK: BookSearchResult[] = [
  {
    externalId: 'curated_atomic_habits',
    source: 'CURATED',
    title: 'Atomic Habits',
    authors: ['James Clear'],
    isbn13: '9780735211292',
    pageCount: 320,
    publishedDate: '2018',
    genres: ['Self-Growth', 'Habits'],
    description: 'An easy & proven way to build good habits & break bad ones.',
    coverUrl: 'https://covers.openlibrary.org/b/isbn/9780735211292-L.jpg',
  },
  {
    externalId: 'curated_dune',
    source: 'CURATED',
    title: 'Dune',
    authors: ['Frank Herbert'],
    isbn13: '9780441172719',
    pageCount: 688,
    publishedDate: '1965',
    genres: ['Science Fiction', 'Classic'],
    description: 'Set on the desert planet Arrakis, Dune is the story of the boy Paul Atreides.',
    coverUrl: 'https://covers.openlibrary.org/b/isbn/9780441172719-L.jpg',
  },
  {
    externalId: 'curated_project_hail_mary',
    source: 'CURATED',
    title: 'Project Hail Mary',
    authors: ['Andy Weir'],
    isbn13: '9780593135204',
    pageCount: 496,
    publishedDate: '2021',
    genres: ['Science Fiction', 'Thriller'],
    description: 'A lone astronaut must save the earth from disaster in this cinematic sci-fi adventure.',
    coverUrl: 'https://covers.openlibrary.org/b/isbn/9780593135204-L.jpg',
  },
  {
    externalId: 'curated_deep_work',
    source: 'CURATED',
    title: 'Deep Work',
    authors: ['Cal Newport'],
    isbn13: '9781455586691',
    pageCount: 304,
    publishedDate: '2016',
    genres: ['Productivity', 'Nonfiction'],
    description: 'Rules for focused success in a distracted world.',
    coverUrl: 'https://covers.openlibrary.org/b/isbn/9781455586691-L.jpg',
  },
  {
    externalId: 'curated_silent_patient',
    source: 'CURATED',
    title: 'The Silent Patient',
    authors: ['Alex Michaelides'],
    isbn13: '9781250301697',
    pageCount: 336,
    publishedDate: '2019',
    genres: ['Mystery', 'Psychological Thriller'],
    description: 'A shocking psychological thriller of a woman’s act of violence against her husband.',
    coverUrl: 'https://covers.openlibrary.org/b/isbn/9781250301697-L.jpg',
  },
];

const DISCOVER_CACHE_TTL_MS = 15 * 60 * 1000;
const discoverDeckCache = new Map<string, { items: BookSearchResult[]; cachedAt: number }>();

export function toFastPreviewCoverUrl(url?: string): string | undefined {
  if (!url) return undefined;
  let next = upgradeToHttps(url);
  if (!next) return undefined;
  if (next.includes('covers.openlibrary.org/') && next.includes('-L.jpg')) {
    next = next.replace('-L.jpg', '-M.jpg');
  }
  return next;
}

export function toHighResCoverUrl(url?: string): string | undefined {
  if (!url) return undefined;
  let next = upgradeToHttps(url);
  if (!next) return undefined;
  if (next.includes('covers.openlibrary.org/') && next.includes('-M.jpg')) {
    next = next.replace('-M.jpg', '-L.jpg');
  }
  return next;
}

export function getCachedDiscoverBooks(topicId: string): BookSearchResult[] | null {
  const entry = discoverDeckCache.get(topicId);
  if (!entry) return null;
  if (Date.now() - entry.cachedAt > DISCOVER_CACHE_TTL_MS) {
    discoverDeckCache.delete(topicId);
    return null;
  }
  return entry.items;
}

export async function fetchDiscoverBooks(
  topicId: string,
  signal?: AbortSignal
): Promise<BookSearchResult[]> {
  const cached = getCachedDiscoverBooks(topicId);
  if (cached && cached.length > 0) {
    return cached;
  }

  const topic = DISCOVER_TOPICS.find((t) => t.id === topicId) || DISCOVER_TOPICS[0];
  const googleOutcome = await searchGoogleBooks(topic.query, undefined, signal, 4500);
  if (signal?.aborted) return [];

  const withCovers = googleOutcome.results
    .filter((r) => Boolean(r.coverUrl || r.isbn13))
    .map((r) => ({
      ...r,
      coverUrl: toFastPreviewCoverUrl(
        r.coverUrl ||
          (r.isbn13
            ? `https://covers.openlibrary.org/b/isbn/${r.isbn13}-M.jpg?default=false`
            : undefined)
      ),
    }));

  if (withCovers.length >= 4) {
    discoverDeckCache.set(topicId, { items: withCovers, cachedAt: Date.now() });
    return withCovers;
  }

  const ol = await searchOpenLibrary(topic.label, false, signal, 4500);
  if (signal?.aborted) return [];
  const olFast = ol.results
    .filter((r) => Boolean(r.coverUrl))
    .map((r) => ({ ...r, coverUrl: toFastPreviewCoverUrl(r.coverUrl) }));
  if (olFast.length > 0) {
    discoverDeckCache.set(topicId, { items: olFast, cachedAt: Date.now() });
    return olFast;
  }

  const curated = OFFLINE_DISCOVER_FALLBACK.map((r) => ({
    ...r,
    coverUrl: toFastPreviewCoverUrl(r.coverUrl),
  }));
  return curated;
}

export async function enrichBookMetadata(
  title: string,
  author: string,
  isbn?: string,
  signal?: AbortSignal
): Promise<Partial<BookSearchResult> | null> {
  try {
    const query = isbn ? isbn : `${title} ${author}`.trim();
    const results = await searchBooks(query, undefined, signal);
    return results[0] || null;
  } catch {
    return null;
  }
}

async function searchGoogleBooks(
  query: string,
  apiKey?: string,
  signal?: AbortSignal,
  timeoutMs = DEFAULT_TIMEOUT_MS
): Promise<{ results: BookSearchResult[]; rateLimited: boolean; timedOut: boolean }> {
  try {
    const params = new URLSearchParams({
      q: query,
      maxResults: '20',
      printType: 'books',
    });
    if (apiKey) params.set('key', apiKey);

    const res = await fetchWithTimeout(
      `https://www.googleapis.com/books/v1/volumes?${params.toString()}`,
      { signal },
      timeoutMs
    );
    if (res.status === 429 || res.status === 403) {
      return { results: [], rateLimited: true, timedOut: false };
    }
    if (!res.ok) {
      return { results: [], rateLimited: false, timedOut: false };
    }
    const data = await res.json();
    if (!Array.isArray(data.items)) {
      return { results: [], rateLimited: false, timedOut: false };
    }

    const results = data.items.map((item: any): BookSearchResult => {
      const info = item.volumeInfo || {};
      const identifiers: Array<{ type: string; identifier: string }> =
        info.industryIdentifiers || [];
      const isbn13 = identifiers.find((i) => i.type === 'ISBN_13')?.identifier;
      const isbn10 = identifiers.find((i) => i.type === 'ISBN_10')?.identifier;

      const rawThumb =
        info.imageLinks?.large ||
        info.imageLinks?.medium ||
        info.imageLinks?.thumbnail ||
        info.imageLinks?.smallThumbnail;

      return {
        externalId: String(item.id),
        source: 'GOOGLE_BOOKS',
        title: info.title || 'Untitled',
        authors: Array.isArray(info.authors) ? info.authors : [],
        isbn13,
        isbn10,
        pageCount: typeof info.pageCount === 'number' ? info.pageCount : undefined,
        coverUrl: upgradeToHttps(rawThumb),
        description: info.description,
        publisher: info.publisher,
        publishedDate: info.publishedDate,
        genres: Array.isArray(info.categories) ? info.categories : [],
        language: info.language,
      };
    });

    return { results, rateLimited: false, timedOut: false };
  } catch (err: any) {
    return {
      results: [],
      rateLimited: false,
      timedOut: err?.name === 'TimeoutError',
    };
  }
}

async function searchOpenLibrary(
  query: string,
  isIsbn: boolean,
  signal?: AbortSignal,
  timeoutMs = DEFAULT_TIMEOUT_MS
): Promise<{ results: BookSearchResult[]; timedOut: boolean }> {
  try {
    const params = new URLSearchParams({ limit: '20' });
    if (isIsbn) {
      params.set('isbn', query);
    } else {
      params.set('q', query);
    }

    const res = await fetchWithTimeout(
      `https://openlibrary.org/search.json?${params.toString()}`,
      { headers: { 'User-Agent': APP_USER_AGENT }, signal },
      timeoutMs
    );
    if (!res.ok) return { results: [], timedOut: false };
    const data = await res.json();
    if (!Array.isArray(data.docs)) return { results: [], timedOut: false };

    const results = data.docs.map((doc: any): BookSearchResult => {
      const isbns: string[] = Array.isArray(doc.isbn) ? doc.isbn : [];
      const isbn13 = isbns.find((x) => x.length === 13);
      const isbn10 = isbns.find((x) => x.length === 10);
      const coverUrl = doc.cover_i
        ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-L.jpg`
        : isbn13
          ? `https://covers.openlibrary.org/b/isbn/${isbn13}-L.jpg?default=false`
          : undefined;

      return {
        externalId: String(doc.key || doc.cover_edition_key || doc.title),
        source: 'OPEN_LIBRARY',
        title: doc.title || 'Untitled',
        authors: Array.isArray(doc.author_name) ? doc.author_name : [],
        isbn13,
        isbn10,
        pageCount:
          typeof doc.number_of_pages_median === 'number'
            ? doc.number_of_pages_median
            : undefined,
        coverUrl,
        publisher: Array.isArray(doc.publisher) ? doc.publisher[0] : undefined,
        publishedDate: doc.first_publish_year
          ? String(doc.first_publish_year)
          : undefined,
        genres: Array.isArray(doc.subject) ? doc.subject.slice(0, 5) : [],
        language: Array.isArray(doc.language) ? doc.language[0] : undefined,
      };
    });
    return { results, timedOut: false };
  } catch (err: any) {
    return { results: [], timedOut: err?.name === 'TimeoutError' };
  }
}

async function fetchOpenLibraryEditionByIsbn(
  isbn: string,
  signal?: AbortSignal
): Promise<BookSearchResult | null> {
  try {
    const res = await fetchWithTimeout(`https://openlibrary.org/isbn/${isbn}.json`, {
      headers: { 'User-Agent': APP_USER_AGENT },
      signal,
    });
    if (!res.ok) return null;
    const data = await res.json();
    const coverId = Array.isArray(data.covers) ? data.covers[0] : undefined;
    return {
      externalId: String(data.key || isbn),
      source: 'OPEN_LIBRARY',
      title: data.title || 'Untitled',
      authors: [],
      isbn13: isbn.length === 13 ? isbn : undefined,
      isbn10: isbn.length === 10 ? isbn : undefined,
      pageCount: typeof data.number_of_pages === 'number' ? data.number_of_pages : undefined,
      coverUrl: coverId
        ? `https://covers.openlibrary.org/b/id/${coverId}-L.jpg`
        : `https://covers.openlibrary.org/b/isbn/${isbn}-L.jpg?default=false`,
      publisher: Array.isArray(data.publishers) ? data.publishers[0] : undefined,
      publishedDate: data.publish_date,
      genres: [],
    };
  } catch {
    return null;
  }
}
