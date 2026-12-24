// Offline queue & tombstones dedicated EXCLUSIVELY to the shared Finance wallet (خرج‌ها).
// Payesh (personal planner) is 100% local-first with manual versioned cloud snapshots
// (see src/lib/snapshotSync.ts) so personal planner data never suffers background sync conflicts.

import { getSupabase } from './supabase';
import { idbGet, idbSet, idbRemove } from './safeStorage';

const TOMBSTONES_IDB_KEY = 'payesh-tombstones-idb-v1';
const FINANCE_QUEUE_IDB_KEY = 'payesh-finance-queue-idb-v1';
const LEGACY_SYNC_QUEUE_KEY = 'payesh-sync-queue-idb-v2';
const LEGACY_CURSOR_KEY = 'payesh-sync-cursor-idb-v1';
const LEGACY_LOCAL_QUEUE_KEY = 'payesh-sync-queue-v1';

export type FinanceSyncOp =
  | { op: 'expense_upsert'; localId: string; payload: Record<string, unknown>; ts: number }
  | { op: 'expense_delete'; id: string; ts: number }
  | { op: 'rate_upsert'; walletId: string; jy: number; jm: number; rate: number; ts: number };

interface Tombstones {
  expenses: Record<string, number>;
}

let financeQueue: FinanceSyncOp[] = [];
let tombstones: Tombstones = { expenses: {} };
let flushTimer: number | null = null;
let persistTimer: number | null = null;
let activeUserId: string | null = null;
let initPromise: Promise<void> | null = null;
const TOMBSTONE_TTL_MS = 90 * 24 * 60 * 60 * 1000;
const pendingListeners = new Set<(count: number) => void>();

function notifyPendingCount() {
  const count = financeQueue.length;
  pendingListeners.forEach((cb) => {
    try {
      cb(count);
    } catch {
      // ignore
    }
  });
}

export function subscribePendingSyncCount(cb: (count: number) => void): () => void {
  pendingListeners.add(cb);
  cb(financeQueue.length);
  return () => {
    pendingListeners.delete(cb);
  };
}

function pruneOldTombstones() {
  const cutoff = Date.now() - TOMBSTONE_TTL_MS;
  for (const key of Object.keys(tombstones.expenses)) {
    if (tombstones.expenses[key] < cutoff) delete tombstones.expenses[key];
  }
}

export function initSyncStorage(): Promise<void> {
  if (initPromise) return initPromise;
  initPromise = (async () => {
    try {
      // Clean up legacy Payesh incremental queue keys
      try {
        localStorage.removeItem(LEGACY_LOCAL_QUEUE_KEY);
      } catch {
        // ignore
      }
      void idbRemove(LEGACY_SYNC_QUEUE_KEY);
      void idbRemove(LEGACY_CURSOR_KEY);

      const [rawT, rawF] = await Promise.all([
        idbGet(TOMBSTONES_IDB_KEY),
        idbGet(FINANCE_QUEUE_IDB_KEY),
      ]);
      if (rawT) {
        const t = JSON.parse(rawT);
        tombstones = {
          expenses: t?.expenses || {},
        };
      }
      if (rawF) {
        const parsedF = JSON.parse(rawF);
        if (Array.isArray(parsedF)) financeQueue = parsedF;
      }
      notifyPendingCount();
    } catch {
      // ignore corrupted queue data
    }
  })();
  return initPromise;
}

void initSyncStorage();

function schedulePersist() {
  notifyPendingCount();
  if (persistTimer !== null) return;
  persistTimer = window.setTimeout(() => {
    persistTimer = null;
    pruneOldTombstones();
    void idbSet(TOMBSTONES_IDB_KEY, JSON.stringify(tombstones));
    void idbSet(FINANCE_QUEUE_IDB_KEY, JSON.stringify(financeQueue));
  }, 100);
}

export async function clearSyncQueues(): Promise<void> {
  financeQueue = [];
  tombstones = { expenses: {} };
  await Promise.all([
    idbRemove(LEGACY_SYNC_QUEUE_KEY),
    idbRemove(LEGACY_CURSOR_KEY),
    idbRemove(TOMBSTONES_IDB_KEY),
    idbRemove(FINANCE_QUEUE_IDB_KEY),
  ]);
  notifyPendingCount();
}

export function getSyncQueueStats() {
  return {
    payeshPending: 0,
    financePending: financeQueue.length,
    tombstonesCount: Object.keys(tombstones.expenses).length,
    approxBytes: JSON.stringify(financeQueue).length + JSON.stringify(tombstones).length,
  };
}

export function getTombstones(): Tombstones {
  return tombstones;
}

export function recordExpenseDeleted(id: string) {
  tombstones.expenses[id] = Date.now();
  schedulePersist();
}

export function setSyncUserId(userId: string | null) {
  activeUserId = userId;
  if (userId && financeQueue.length > 0) {
    scheduleFlush(900);
  }
}

export function getPendingSyncCount(): number {
  return financeQueue.length;
}

export function enqueueFinanceOp(op: FinanceSyncOp) {
  if (!activeUserId) return;
  if (op.op === 'expense_delete') {
    tombstones.expenses[op.id] = op.ts;
    financeQueue = financeQueue.filter(
      (f) => !(f.op === 'expense_upsert' && f.localId === op.id)
    );
  }
  financeQueue.push(op);
  schedulePersist();
  scheduleFlush(1000);
}

function scheduleFlush(delayMs: number) {
  if (flushTimer !== null) {
    window.clearTimeout(flushTimer);
  }
  flushTimer = window.setTimeout(() => {
    flushTimer = null;
    void flushFinanceQueue();
  }, delayMs);
}

export async function flushFinanceQueue(): Promise<void> {
  await initSyncStorage();
  if (!activeUserId || financeQueue.length === 0) return;
  if (typeof navigator !== 'undefined' && !navigator.onLine) return;
  const sb = getSupabase();
  if (!sb) return;

  const batch = [...financeQueue];
  const remaining: FinanceSyncOp[] = [];

  for (const op of batch) {
    try {
      if (op.op === 'expense_upsert') {
        const { error } = await sb.from('expenses').insert(op.payload);
        if (error) remaining.push(op);
      } else if (op.op === 'expense_delete') {
        const { error } = await sb.from('expenses').delete().eq('id', op.id);
        if (error) remaining.push(op);
      } else if (op.op === 'rate_upsert') {
        const { error } = await sb.from('monthly_rates').upsert(
          {
            wallet_id: op.walletId,
            jalali_year: op.jy,
            jalali_month: op.jm,
            dollar_rate: op.rate,
            updated_at: new Date(op.ts).toISOString(),
          },
          { onConflict: 'wallet_id,jalali_year,jalali_month' }
        );
        if (error) remaining.push(op);
      }
    } catch {
      remaining.push(op);
    }
  }

  const batchSet = new Set(batch);
  const addedDuringFlush = financeQueue.filter((x) => !batchSet.has(x));
  financeQueue = [...remaining, ...addedDuringFlush];
  schedulePersist();
}

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => {
    void flushFinanceQueue();
  });
  window.addEventListener('pagehide', () => {
    void flushFinanceQueue();
  });
}
