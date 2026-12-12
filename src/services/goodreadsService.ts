import AsyncStorage from '@react-native-async-storage/async-storage';
import { BookStatus } from '../types/models';
import {
  GoodreadsImportSummary,
  importGoodreadsRows,
  ParsedGoodreadsRow,
} from './backupService';

const GR_STORAGE_KEY = 'leaflog_goodreads_connection_v1';

export interface GoodreadsConnection {
  userId?: string;
  accountName?: string;
  rssUrl?: string;
  lastSyncedAt?: number;
  lastSyncSummary?: string;
}

export async function getGoodreadsConnection(): Promise<GoodreadsConnection> {
  try {
    const raw = await AsyncStorage.getItem(GR_STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as GoodreadsConnection;
  } catch {
    return {};
  }
}

export async function saveGoodreadsConnection(
  patch: Partial<GoodreadsConnection>
): Promise<GoodreadsConnection> {
  const current = await getGoodreadsConnection();
  const next: GoodreadsConnection = { ...current, ...patch };
  await AsyncStorage.setItem(GR_STORAGE_KEY, JSON.stringify(next));
  return next;
}

export async function clearGoodreadsConnection(): Promise<void> {
  await AsyncStorage.removeItem(GR_STORAGE_KEY);
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCharCode(parseInt(dec, 10)))
    .trim();
}

function stripHtmlTags(input: string): string {
  return input
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .trim();
}

function extractXmlTag(block: string, tagName: string): string | undefined {
  const re = new RegExp(`<${tagName}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tagName}>`, 'i');
  const match = block.match(re);
  if (!match) return undefined;
  const decoded = decodeHtmlEntities(match[1]);
  return decoded || undefined;
}

function upgradeGoodreadsCoverUrl(url?: string): string | undefined {
  if (!url) return undefined;
  const trimmed = url.trim();
  if (!trimmed || trimmed.includes('nophoto')) return undefined;
  return trimmed
    .replace(/\._S[XY]\d+_\./g, '.')
    .replace(/\._S[XY]\d+_/g, '');
}

function mapShelfToStatus(shelvesRaw?: string, fallbackShelf?: string): BookStatus {
  const tokens = `${shelvesRaw || ''} ${fallbackShelf || ''}`
    .toLowerCase()
    .split(/[,\s]+/)
    .filter(Boolean);
  if (tokens.includes('currently-reading')) return 'READING';
  if (tokens.includes('read')) return 'FINISHED';
  if (tokens.includes('to-read')) return 'TO_READ';
  return 'TO_READ';
}

export function parseGoodreadsDateText(raw?: string): number | undefined {
  if (!raw) return undefined;
  const cleaned = raw.replace(/\s+/g, ' ').trim();
  if (!cleaned || /^not set$/i.test(cleaned) || /^none$/i.test(cleaned) || cleaned === '-') {
    return undefined;
  }
  const ms = Date.parse(cleaned);
  return Number.isFinite(ms) ? ms : undefined;
}

export function parseGoodreadsRssXml(
  xml: string,
  fallbackShelf?: string
): ParsedGoodreadsRow[] {
  if (!xml || !xml.includes('<item')) return [];

  const items: ParsedGoodreadsRow[] = [];
  const itemMatches = xml.match(/<item>[\s\S]*?<\/item>/gi) || [];

  for (const itemXml of itemMatches) {
    const title = extractXmlTag(itemXml, 'title');
    if (!title) continue;

    const author = extractXmlTag(itemXml, 'author_name') || 'Unknown Author';
    const isbn = extractXmlTag(itemXml, 'isbn')?.replace(/[^0-9Xx]/g, '') || undefined;
    const pagesRaw = extractXmlTag(itemXml, 'num_pages');
    const totalPages = Math.max(0, parseInt(pagesRaw || '0', 10) || 0);

    const ratingRaw = extractXmlTag(itemXml, 'user_rating');
    const ratingVal = parseFloat(ratingRaw || '0');

    const reviewRaw = extractXmlTag(itemXml, 'user_review');
    const review = reviewRaw ? stripHtmlTags(reviewRaw) || undefined : undefined;

    const shelvesStr = extractXmlTag(itemXml, 'user_shelves') || '';
    const status = mapShelfToStatus(shelvesStr, fallbackShelf);

    const customGenres = shelvesStr
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s && s !== 'to-read' && s !== 'currently-reading' && s !== 'read')
      .slice(0, 4);

    const readAtStr = extractXmlTag(itemXml, 'user_read_at');
    const startedAtStr = extractXmlTag(itemXml, 'user_date_started');
    const addedAtStr = extractXmlTag(itemXml, 'user_date_added');
    const readCountStr = extractXmlTag(itemXml, 'read_count');

    const readAtMs = parseGoodreadsDateText(readAtStr);
    const startedAtMs = parseGoodreadsDateText(startedAtStr);
    const addedAtMs = parseGoodreadsDateText(addedAtStr);
    const parsedReadCount = readCountStr ? parseInt(readCountStr, 10) : NaN;

    const coverUrl = upgradeGoodreadsCoverUrl(
      extractXmlTag(itemXml, 'book_large_image_url') ||
        extractXmlTag(itemXml, 'book_medium_image_url') ||
        extractXmlTag(itemXml, 'book_image_url')
    );

    const publishedDate = extractXmlTag(itemXml, 'book_published');

    const readEntries =
      startedAtMs || (status === 'FINISHED' && readAtMs)
        ? [{ startedAt: startedAtMs, finishedAt: status === 'FINISHED' ? readAtMs : undefined }]
        : undefined;

    items.push({
      title,
      author,
      isbn,
      totalPages,
      status,
      rating: ratingVal > 0 ? ratingVal : undefined,
      review,
      publishedDate,
      startedAt: startedAtMs,
      finishedAt: status === 'FINISHED' ? readAtMs : undefined,
      createdAt: addedAtMs,
      readTimes:
        Number.isFinite(parsedReadCount) && parsedReadCount > 0
          ? parsedReadCount
          : status === 'FINISHED'
            ? 1
            : 0,
      readEntries,
      genres: customGenres,
      coverUrl,
    });
  }

  return items;
}

export function parseGoodreadsTarget(input: string): {
  userId?: string;
  rssKey?: string;
  directRssUrl?: string;
} {
  const trimmed = input.trim();
  if (!trimmed) return {};

  if (/^\d{4,}$/.test(trimmed)) {
    return { userId: trimmed };
  }

  const rssMatch = trimmed.match(/review\/list_rss\/(\d+)/i);
  if (rssMatch) {
    const keyMatch = trimmed.match(/[?&]key=([^&]+)/i);
    return {
      userId: rssMatch[1],
      rssKey: keyMatch ? decodeURIComponent(keyMatch[1]) : undefined,
      directRssUrl: trimmed,
    };
  }

  const showMatch = trimmed.match(/user\/show\/(\d+)/i) || trimmed.match(/review\/list\/(\d+)/i);
  if (showMatch) {
    return { userId: showMatch[1] };
  }

  const anyNum = trimmed.match(/(\d{5,})/);
  if (anyNum) {
    return { userId: anyNum[1] };
  }

  return {};
}

export async function syncGoodreadsFromInput(
  rawInput: string,
  onProgress?: (msg: string) => void
): Promise<GoodreadsImportSummary & { userId?: string; rssUrl?: string }> {
  const parsed = parseGoodreadsTarget(rawInput);
  if (!parsed.userId && !parsed.directRssUrl) {
    throw new Error(
      'Enter a valid Goodreads profile URL (goodreads.com/user/show/12345), RSS URL, or numeric User ID.'
    );
  }

  const shelves = ['currently-reading', 'read', 'to-read'] as const;
  const collected: ParsedGoodreadsRow[] = [];
  const seenKeys = new Set<string>();

  for (const shelf of shelves) {
    for (let page = 1; page <= 6; page++) {
      onProgress?.(`Fetching "${shelf}" shelf (page ${page})...`);
      const url = parsed.userId
        ? `https://www.goodreads.com/review/list_rss/${parsed.userId}?shelf=${shelf}&per_page=100&page=${page}${
            parsed.rssKey ? `&key=${encodeURIComponent(parsed.rssKey)}` : ''
          }`
        : parsed.directRssUrl!;

      const res = await fetch(url, {
        headers: {
          Accept: 'application/rss+xml, application/xml, text/xml;q=0.9, */*;q=0.8',
        },
      });

      if (res.status === 401 || res.status === 403 || res.status === 404) {
        if (collected.length === 0 && shelf === 'currently-reading' && page === 1) {
          throw new Error(
            'This Goodreads shelf appears private. Use the "Sign In & Auto-Sync" tab right here to import all your books automatically!'
          );
        }
        break;
      }

      if (!res.ok) break;
      const text = await res.text();
      if (!text.includes('<rss') && !text.includes('<item')) {
        if (collected.length === 0 && text.toLowerCase().includes('sign in')) {
          throw new Error(
            'Goodreads requires sign-in for this profile. Use the "Sign In & Auto-Sync" tab to bring all your books!'
          );
        }
        break;
      }

      const pageRows = parseGoodreadsRssXml(text, shelf);
      if (pageRows.length === 0) break;

      for (const row of pageRows) {
        const key = row.isbn || `${row.title.toLowerCase()}|${row.author.toLowerCase()}`;
        if (seenKeys.has(key)) continue;
        seenKeys.add(key);
        collected.push(row);
      }

      if (pageRows.length < 100 || !parsed.userId) break;
    }
  }

  const summary = await importGoodreadsRows(collected, onProgress);

  const canonicalRssUrl = parsed.userId
    ? `https://www.goodreads.com/review/list_rss/${parsed.userId}${
        parsed.rssKey ? `?key=${encodeURIComponent(parsed.rssKey)}` : ''
      }`
    : parsed.directRssUrl;

  await saveGoodreadsConnection({
    userId: parsed.userId,
    rssUrl: canonicalRssUrl,
    lastSyncedAt: Date.now(),
    lastSyncSummary: `${summary.imported} new • ${summary.skippedDuplicates} already in library`,
  });

  return {
    ...summary,
    userId: parsed.userId,
    rssUrl: canonicalRssUrl,
  };
}

/**
 * Injected on every page load inside Goodreads WebView to detect login state,
 * extract the logged-in Goodreads user ID, display name, and secret RSS URL.
 */
export const GOODREADS_DETECT_USER_JS = `
(function() {
  try {
    var href = window.location.href || '';
    var html = document.documentElement ? document.documentElement.innerHTML : '';
    var isLoginPage = href.indexOf('/user/sign_in') !== -1 || href.indexOf('/ap/signin') !== -1;

    var userId = null;
    var match = href.match(/(?:user\\/show|review\\/list)\\/(\\d+)/i);
    if (match) userId = match[1];
    if (!userId) {
      var links = document.querySelectorAll('a[href*="/user/show/"], a[href*="/review/list/"]');
      for (var i = 0; i < links.length; i++) {
        var m = (links[i].getAttribute('href') || '').match(/(?:user\\/show|review\\/list)\\/(\\d+)/i);
        if (m) { userId = m[1]; break; }
      }
    }
    if (!userId) {
      var htmlMatch = html.match(/review\\/list_rss\\/(\\d+)/i) || html.match(/user\\/show\\/(\\d+)/i);
      if (htmlMatch) userId = htmlMatch[1];
    }

    var rssUrl = null;
    var rssLink = document.querySelector('link[type="application/rss+xml"][href*="list_rss"]');
    if (rssLink) rssUrl = rssLink.getAttribute('href');
    if (!rssUrl) {
      var rssMatch = html.match(/https?:\\/\\/www\\.goodreads\\.com\\/review\\/list_rss\\/[^"'\\s<>]+/i);
      if (rssMatch) rssUrl = rssMatch[0];
    }

    var nameEl = document.querySelector('.siteHeader__profileLink img, .userName, h1.userProfileName, a.siteHeader__personalNavLink');
    var accountName = nameEl ? (nameEl.getAttribute('alt') || nameEl.textContent || '').trim() : null;

    var signedIn = !isLoginPage && (
      !!document.querySelector('a[href*="/user/sign_out"], .siteHeader__personalNav, .headerPersonalNav') ||
      !!userId
    );

    window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify({
      type: 'GR_STATE',
      url: href,
      signedIn: signedIn,
      userId: userId,
      rssUrl: rssUrl,
      accountName: accountName
    }));
  } catch (e) {
    if (typeof console !== 'undefined' && console.warn) {
      console.warn('[LeafLog:GoodreadsWebViewState]', e);
    }
  }
  true;
})();
`;

/**
 * Injected when user taps "Bring All Books" inside the signed-in Goodreads WebView.
 * Supports desktop shelf table (#booksBody), mobile shelf cards, and authenticated RSS XML
 * inside the WebView cookie jar so both public & private accounts sync reliably.
 */
export const GOODREADS_EXTRACT_ALL_BOOKS_JS = `
(async function() {
  function post(payload) {
    window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify(payload));
  }
  try {
    post({ type: 'GR_PROGRESS', message: 'Detecting your Goodreads shelves...' });

    var userId = null;
    var rssUrl = null;
    var accountName = null;

    async function fetchText(url) {
      var res = await fetch(url, { credentials: 'include' });
      return { status: res.status, url: res.url, text: await res.text() };
    }

    var hrefMatch = window.location.href.match(/(?:user\\/show|review\\/list)\\/(\\d+)/i);
    if (hrefMatch) userId = hrefMatch[1];

    if (!userId) {
      var reviewPage = await fetchText('https://www.goodreads.com/review/list');
      var m = reviewPage.url.match(/review\\/list\\/(\\d+)/i) ||
              reviewPage.text.match(/review\\/list\\/(\\d+)/i) ||
              reviewPage.text.match(/user\\/show\\/(\\d+)/i);
      if (m) userId = m[1];
      var rm = reviewPage.text.match(/https?:\\/\\/www\\.goodreads\\.com\\/review\\/list_rss\\/[^"'\\s<>]+/i);
      if (rm) rssUrl = rm[0];
    }

    if (!userId) {
      var homeLinks = document.querySelectorAll('a[href*="/user/show/"], a[href*="/review/list/"]');
      for (var hl = 0; hl < homeLinks.length; hl++) {
        var hm = (homeLinks[hl].getAttribute('href') || '').match(/(?:user\\/show|review\\/list)\\/(\\d+)/i);
        if (hm) { userId = hm[1]; break; }
      }
    }

    if (!userId) {
      post({ type: 'GR_ERROR', message: 'Please finish signing in to your Goodreads account first, then tap Bring All Books.' });
      return;
    }

    var shelves = [
      { key: 'currently-reading', status: 'READING' },
      { key: 'read', status: 'FINISHED' },
      { key: 'to-read', status: 'TO_READ' }
    ];

    var parser = new DOMParser();
    var allRows = [];
    var seen = {};

    function extractDateTexts(cell) {
      if (!cell) return [];
      var spans = cell.querySelectorAll('.date_started_value, .date_read_value, span, div');
      var list = [];
      if (spans && spans.length > 0) {
        for (var i = 0; i < spans.length; i++) {
          var t = (spans[i].textContent || '').replace(/\\s+/g, ' ').trim();
          if (t && t.length >= 4 && !/not set/i.test(t) && !/edit/i.test(t) && list.indexOf(t) === -1) {
            list.push(t);
          }
        }
      }
      if (list.length === 0) {
        var raw = (cell.textContent || '').replace(/\\s+/g, ' ').trim();
        if (raw && !/not set/i.test(raw)) list.push(raw);
      }
      return list;
    }

    function addRow(rowObj) {
      if (!rowObj || !rowObj.title) return;
      var uniqKey = rowObj.isbn || (rowObj.title.toLowerCase() + '|' + (rowObj.author || '').toLowerCase());
      if (seen[uniqKey]) return;
      seen[uniqKey] = true;
      allRows.push(rowObj);
    }

    for (var s = 0; s < shelves.length; s++) {
      var shelf = shelves[s];
      for (var page = 1; page <= 10; page++) {
        post({ type: 'GR_PROGRESS', message: 'Reading "' + shelf.key + '" shelf (page ' + page + ')...' });
        var listUrl = 'https://www.goodreads.com/review/list/' + userId + '?shelf=' + shelf.key + '&per_page=100&page=' + page + '&view=table&print=true';
        var resp = await fetchText(listUrl);
        if (!rssUrl) {
          var rm2 = resp.text.match(/https?:\\/\\/www\\.goodreads\\.com\\/review\\/list_rss\\/[^"'\\s<>]+/i);
          if (rm2) rssUrl = rm2[0];
        }
        var doc = parser.parseFromString(resp.text, 'text/html');
        if (!accountName) {
          var titleText = doc.title || '';
          var nameMatch = titleText.match(/^(.+?)'s books/i);
          if (nameMatch) accountName = nameMatch[1].trim();
        }

        // 1) Desktop Goodreads shelf table
        var trs = doc.querySelectorAll('#booksBody tr.bookalike, table#books tbody tr.review, table#books tr.bookalike');
        var pageCountFound = 0;

        if (trs && trs.length > 0) {
          pageCountFound = trs.length;
          for (var r = 0; r < trs.length; r++) {
            var tr = trs[r];
            var titleEl = tr.querySelector('td.field.title .value a, td.title a');
            var title = titleEl ? (titleEl.getAttribute('title') || titleEl.textContent || '').replace(/\\s+/g, ' ').trim() : '';
            if (!title) continue;

            var authorEl = tr.querySelector('td.field.author .value a, td.author a');
            var author = authorEl ? (authorEl.textContent || '').replace(/\\s+/g, ' ').trim() : 'Unknown Author';

            var isbn13El = tr.querySelector('td.field.isbn13 .value');
            var isbnEl = tr.querySelector('td.field.isbn .value');
            var isbnRaw = (isbn13El ? isbn13El.textContent : '') || (isbnEl ? isbnEl.textContent : '');
            var isbn = isbnRaw.replace(/[^0-9Xx]/g, '').trim() || undefined;

            var pagesEl = tr.querySelector('td.field.num_pages .value');
            var pagesText = pagesEl ? pagesEl.textContent : '';
            var numMatch = pagesText.match(/(\\d+)/);
            var totalPages = numMatch ? parseInt(numMatch[1], 10) : 0;

            var ratingEl = tr.querySelector('td.field.rating .staticStars, td.field.rating .value span[title]');
            var ratingTitle = ratingEl ? (ratingEl.getAttribute('title') || ratingEl.textContent || '') : '';
            var rating = undefined;
            if (/it was amazing/i.test(ratingTitle)) rating = 5;
            else if (/really liked it/i.test(ratingTitle)) rating = 4;
            else if (/liked it/i.test(ratingTitle)) rating = 3;
            else if (/it was ok/i.test(ratingTitle)) rating = 2;
            else if (/did not like it/i.test(ratingTitle)) rating = 1;
            else {
              var starsCount = tr.querySelectorAll('td.field.rating .staticStar.p10').length;
              if (starsCount > 0) rating = starsCount;
            }

            var imgEl = tr.querySelector('td.field.cover img');
            var imgSrc = imgEl ? (imgEl.getAttribute('src') || '') : '';
            if (imgSrc && imgSrc.indexOf('nophoto') !== -1) imgSrc = '';
            if (imgSrc) imgSrc = imgSrc.replace(/\\._S[XY]\\d+_\\./g, '.').replace(/\\._S[XY]\\d+_/g, '');

            var dateStartedCell = tr.querySelector('td.field.date_started .value');
            var dateReadCell = tr.querySelector('td.field.date_read .value');
            var dateAddedEl = tr.querySelector('td.field.date_added .value');
            var readCountEl = tr.querySelector('td.field.read_count .value');
            var reviewEl = tr.querySelector('td.field.review .value');

            var dateStartedList = extractDateTexts(dateStartedCell);
            var dateReadList = extractDateTexts(dateReadCell);
            var readCountMatch = readCountEl ? (readCountEl.textContent || '').match(/(\\d+)/) : null;
            var readCount = readCountMatch ? parseInt(readCountMatch[1], 10) : undefined;

            addRow({
              title: title,
              author: author,
              isbn: isbn,
              totalPages: totalPages || 0,
              status: shelf.status,
              rating: rating,
              review: reviewEl ? reviewEl.textContent.trim() || undefined : undefined,
              coverUrl: imgSrc || undefined,
              dateStartedText: dateStartedList[0],
              dateReadText: dateReadList[0],
              dateStartedList: dateStartedList,
              dateReadList: dateReadList,
              readCount: readCount,
              dateAddedText: dateAddedEl ? dateAddedEl.textContent.trim() : undefined,
              genres: []
            });
          }
        } else {
          // 2) Mobile Goodreads layout fallback
          var mobileCards = doc.querySelectorAll('li.bookListItem, .bookBox, article.bookListItem, .reviewList .bookalike');
          if (mobileCards && mobileCards.length > 0) {
            pageCountFound = mobileCards.length;
            for (var mc = 0; mc < mobileCards.length; mc++) {
              var card = mobileCards[mc];
              var mTitleEl = card.querySelector('a.bookTitle, .bookTitle, h3 a, h4 a');
              var mTitle = mTitleEl ? (mTitleEl.textContent || '').replace(/\\s+/g, ' ').trim() : '';
              if (!mTitle) continue;
              var mAuthorEl = card.querySelector('a.authorName, .authorName');
              var mAuthor = mAuthorEl ? (mAuthorEl.textContent || '').replace(/\\s+/g, ' ').trim() : 'Unknown Author';
              var mImgEl = card.querySelector('img');
              var mImg = mImgEl ? (mImgEl.getAttribute('src') || '') : '';
              if (mImg && mImg.indexOf('nophoto') !== -1) mImg = '';
              if (mImg) mImg = mImg.replace(/\\._S[XY]\\d+_\\./g, '.').replace(/\\._S[XY]\\d+_/g, '');
              addRow({
                title: mTitle,
                author: mAuthor,
                totalPages: 0,
                status: shelf.status,
                coverUrl: mImg || undefined,
                genres: []
              });
            }
          }
        }

        // 3) Authenticated RSS feed fallback inside WebView cookies
        if (pageCountFound === 0) {
          var keyMatch = rssUrl ? rssUrl.match(/[?&]key=([^&]+)/i) : null;
          var keyParam = keyMatch ? '&key=' + keyMatch[1] : '';
          var rssFetchUrl = 'https://www.goodreads.com/review/list_rss/' + userId + '?shelf=' + shelf.key + '&per_page=100&page=' + page + keyParam;
          var rssResp = await fetchText(rssFetchUrl);
          if (rssResp.text && rssResp.text.indexOf('<item') !== -1) {
            var xmlDoc = parser.parseFromString(rssResp.text, 'text/xml');
            var xmlItems = xmlDoc.querySelectorAll('item');
            pageCountFound = xmlItems ? xmlItems.length : 0;
            for (var xi = 0; xi < pageCountFound; xi++) {
              var it = xmlItems[xi];
              function tagVal(name) {
                var el = it.querySelector(name);
                return el && el.textContent ? el.textContent.trim() : '';
              }
              var xTitle = tagVal('title');
              if (!xTitle) continue;
              var xAuthor = tagVal('author_name') || 'Unknown Author';
              var xIsbn = (tagVal('isbn') || '').replace(/[^0-9Xx]/g, '') || undefined;
              var xPages = parseInt(tagVal('num_pages') || '0', 10) || 0;
              var xRating = parseFloat(tagVal('user_rating') || '0') || undefined;
              var xCover = tagVal('book_large_image_url') || tagVal('book_medium_image_url') || tagVal('book_image_url');
              if (xCover && xCover.indexOf('nophoto') !== -1) xCover = '';
              if (xCover) xCover = xCover.replace(/\\._S[XY]\\d+_\\./g, '.').replace(/\\._S[XY]\\d+_/g, '');
              var xStarted = tagVal('user_date_started') || undefined;
              var xReadAt = tagVal('user_read_at') || undefined;
              var xAdded = tagVal('user_date_added') || undefined;
              var xReadCount = parseInt(tagVal('read_count') || '0', 10) || undefined;
              addRow({
                title: xTitle,
                author: xAuthor,
                isbn: xIsbn,
                totalPages: xPages,
                status: shelf.status,
                rating: xRating,
                review: tagVal('user_review') || undefined,
                coverUrl: xCover || undefined,
                dateStartedText: xStarted,
                dateReadText: xReadAt,
                dateStartedList: xStarted ? [xStarted] : [],
                dateReadList: xReadAt ? [xReadAt] : [],
                readCount: xReadCount,
                dateAddedText: xAdded,
                genres: []
              });
            }
          }
        }

        if (pageCountFound < 90) break;
      }
    }

    post({
      type: 'GR_SYNC_RESULT',
      userId: userId,
      accountName: accountName,
      rssUrl: rssUrl,
      rows: allRows
    });
  } catch (err) {
    post({ type: 'GR_ERROR', message: err && err.message ? err.message : 'Could not read Goodreads shelves.' });
  }
})();
true;
`;
