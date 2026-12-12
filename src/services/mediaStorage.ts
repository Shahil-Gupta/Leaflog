import { Directory, File, Paths } from 'expo-file-system';
import { logDevWarning } from '../utils/devLog';

const MANAGED_FOLDERS = new Set(['covers', 'spines', 'quotes']);

function ensureDir(subDir: string): Directory {
  const dir = new Directory(Paths.document, subDir);
  if (!dir.exists) {
    dir.create({ idempotent: true, intermediates: true });
  }
  return dir;
}

function sanitizeExt(uri: string, fallback = 'jpg'): string {
  const clean = uri.split('?')[0];
  const match = clean.match(/\.([a-zA-Z0-9]{2,5})$/);
  return match ? match[1].toLowerCase() : fallback;
}

/**
 * Normalizes a persisted media URI (absolute or relative) to a container-safe
 * relative path such as `covers/abc.jpg` for SQLite storage.
 */
export function toRelativeMediaPath(pathOrUri: string | undefined): string | undefined {
  if (!pathOrUri) return undefined;
  const trimmed = pathOrUri.trim();
  if (!trimmed) return undefined;

  const firstSeg = trimmed.split('/')[0];
  if (MANAGED_FOLDERS.has(firstSeg) && !trimmed.includes('://')) {
    return trimmed;
  }

  const docUri = Paths.document.uri.replace(/\/+$/, '');
  if (trimmed.startsWith(`${docUri}/`)) {
    return trimmed.slice(docUri.length + 1);
  }

  // Handle legacy absolute file:// paths whose container UUID changed across updates/reinstalls
  if (trimmed.startsWith('file://')) {
    const match = trimmed.match(/\/(covers|spines|quotes)\/([^/?#]+)$/);
    if (match) {
      return `${match[1]}/${match[2]}`;
    }
  }

  return trimmed;
}

/**
 * Rebuilds a full `file://` URI at runtime from a stored relative media path.
 * Backward-compatible with existing absolute `file://`, `http(s)://`, or `content://` URIs.
 */
export function resolveLocalImageUri(storedPath: string | undefined): string | undefined {
  if (!storedPath) return undefined;
  const trimmed = storedPath.trim();
  if (!trimmed) return undefined;
  if (/^(https?:|content:|data:|asset:)/i.test(trimmed)) {
    return trimmed;
  }

  const rel = toRelativeMediaPath(trimmed);
  if (rel && MANAGED_FOLDERS.has(rel.split('/')[0]) && !rel.includes('://')) {
    try {
      return new File(Paths.document, rel).uri;
    } catch {
      return trimmed;
    }
  }
  return trimmed;
}

/**
 * Copies a local image into the app's persistent document directory and returns
 * a container-independent relative path (e.g. `covers/<key>_<ts>.jpg`).
 */
export async function persistLocalImageAsync(
  sourceUri: string | undefined,
  folder: 'covers' | 'spines' | 'quotes',
  key: string
): Promise<string | undefined> {
  if (!sourceUri) return undefined;
  try {
    const relExisting = toRelativeMediaPath(sourceUri);
    if (relExisting && relExisting.startsWith(`${folder}/`) && !relExisting.includes('://')) {
      return relExisting;
    }

    const dir = ensureDir(folder);
    const ext = sanitizeExt(sourceUri);
    const filename = `${key}_${Date.now()}.${ext}`;
    const dest = new File(dir, filename);
    const src = new File(sourceUri);
    await src.copy(dest);
    return `${folder}/${filename}`;
  } catch {
    return toRelativeMediaPath(sourceUri);
  }
}

export async function cacheRemoteCoverAsync(
  remoteUrl: string | undefined,
  bookId: string
): Promise<string | undefined> {
  if (!remoteUrl || !remoteUrl.startsWith('http')) return undefined;
  try {
    const dir = ensureDir('covers');
    const filename = `cover_${bookId}.jpg`;
    const dest = new File(dir, filename);
    if (dest.exists) return `covers/${filename}`;
    await File.downloadFileAsync(remoteUrl, dest, {
      idempotent: true,
    });
    return `covers/${filename}`;
  } catch {
    return undefined;
  }
}

/**
 * Safely deletes a managed local media file (covers, spines, or quotes) from disk.
 */
export function deleteLocalMediaIfExists(pathOrUri: string | undefined): void {
  if (!pathOrUri) return;
  try {
    const rel = toRelativeMediaPath(pathOrUri);
    if (!rel || !MANAGED_FOLDERS.has(rel.split('/')[0]) || rel.includes('://')) {
      return;
    }
    const file = new File(Paths.document, rel);
    if (file.exists) {
      file.delete();
    }
  } catch (err) {
    logDevWarning('deleteLocalMediaIfExists', err);
  }
}
