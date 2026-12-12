const MS_PER_DAY = 86400000;

export function generateUuid(): string {
  // RFC 4122 v4 UUID using Math.random fallback compatible across RN runtimes
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function toYMD(timestampMs: number): string {
  const d = new Date(timestampMs);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * DST-safe calendar day addition preserving local wall-clock time.
 */
export function addDaysMs(timestampMs: number, deltaDays: number): number {
  const d = new Date(timestampMs);
  d.setDate(d.getDate() + deltaDays);
  return d.getTime();
}

/**
 * DST-safe start of day shifted by `deltaDays` local calendar days.
 */
export function addDaysToDayStartMs(timestampMs: number, deltaDays: number): number {
  const d = new Date(timestampMs);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + deltaDays, 0, 0, 0, 0).getTime();
}

/**
 * Exact whole local calendar days between two timestamps (laterMs - earlierMs),
 * immune to DST 23-hour/25-hour transitions.
 */
export function diffCalendarDays(laterMs: number, earlierMs: number): number {
  const a = new Date(earlierMs);
  const b = new Date(laterMs);
  const utcA = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
  const utcB = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());
  return Math.round((utcB - utcA) / MS_PER_DAY);
}

export function startOfDayMs(timestampMs: number): number {
  const d = new Date(timestampMs);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

export function endOfDayMs(timestampMs: number): number {
  const d = new Date(timestampMs);
  d.setHours(23, 59, 59, 999);
  return d.getTime();
}

export function startOfMonthMs(timestampMs: number): number {
  const d = new Date(timestampMs);
  return new Date(d.getFullYear(), d.getMonth(), 1, 0, 0, 0, 0).getTime();
}

export function endOfMonthMs(timestampMs: number): number {
  const d = new Date(timestampMs);
  return new Date(d.getFullYear(), d.getMonth() + 1, 0, 23, 59, 59, 999).getTime();
}

export function startOfYearMs(timestampMs: number): number {
  const d = new Date(timestampMs);
  return new Date(d.getFullYear(), 0, 1, 0, 0, 0, 0).getTime();
}

export function endOfYearMs(timestampMs: number): number {
  const d = new Date(timestampMs);
  return new Date(d.getFullYear(), 11, 31, 23, 59, 59, 999).getTime();
}

export function formatStopwatch(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function formatReadableDuration(ms: number): string {
  const totalMin = Math.round(ms / 60000);
  if (totalMin < 1) {
    const sec = Math.max(0, Math.round(ms / 1000));
    return `${sec}s`;
  }
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

export function formatShortDate(ms: number): string {
  return new Date(ms).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatLongDate(ms: number): string {
  return new Date(ms).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}
