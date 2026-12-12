import { getDb } from './database';

export interface PendingSyncSummary {
  pendingCount: number;
  byTable: Record<string, number>;
}

export interface CloudSyncAdapter {
  readonly isCloudConfigured: boolean;
  getPendingSummary(): Promise<PendingSyncSummary>;
  syncNow(): Promise<{ synced: number; message: string }>;
}

const SYNC_TABLES = [
  'books',
  'book_reads',
  'reading_sessions',
  'goals',
  'collections',
  'quotes',
  'thoughts',
  'definitions',
  'characters',
  'ratings',
  'shelf_placements',
] as const;

/**
 * Default Offline-First adapter.
 * Tracks dirty local records (`PENDING_UPLOAD` / `PENDING_DELETE`) in SQLite.
 * When you create your free Firebase project later, swap in a FirestoreSyncAdapter
 * that pushes dirty rows under `users/{uid}/{collection}/{localId}` and pulls
 * changes where `syncDate > lastSyncedAt`.
 */
export const LocalSyncAdapter: CloudSyncAdapter = {
  isCloudConfigured: false,

  async getPendingSummary(): Promise<PendingSyncSummary> {
    const db = await getDb();
    const byTable: Record<string, number> = {};
    let pendingCount = 0;

    for (const table of SYNC_TABLES) {
      const row = await db.getFirstAsync<{ count: number }>(
        `SELECT COUNT(*) as count FROM ${table} WHERE syncStatus != 'SYNCED'`
      );
      const count = row?.count ?? 0;
      byTable[table] = count;
      pendingCount += count;
    }

    return { pendingCount, byTable };
  },

  async syncNow(): Promise<{ synced: number; message: string }> {
    const summary = await this.getPendingSummary();
    return {
      synced: 0,
      message: `Offline mode active (${summary.pendingCount} local changes queued). Connect Firebase Auth & Firestore in Settings when ready.`,
    };
  },
};
