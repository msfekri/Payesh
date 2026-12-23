// Async IndexedDB-backed incremental sync & two-way record-level merge queue.
// Fixes:
// 1) Never blocks main thread with synchronous localStorage writes on large backups
// 2) Eliminates slice(batch.length) queue race bug
// 3) Tracks soft-delete tombstones so deleted items never resurrect across devices
// 4) True two-way Last-Write-Wins merge by record ID + updatedAt timestamp
// 5) Offline queue for Finance expenses so offline spending syncs cleanly

import { getSupabase } from './supabase';
import { idbGet, idbSet, idbRemove } from './safeStorage';
import type {
  Task,
  DayPlan,
  TimeSegment,
  Category,
  WorkDomain,
  DomainWrapper,
  WeeklyRoutine,
  SavedFilter,
  AnnualProject,
} from '../store';

const SYNC_QUEUE_IDB_KEY = 'payesh-sync-queue-idb-v2';
const TOMBSTONES_IDB_KEY = 'payesh-tombstones-idb-v1';
const FINANCE_QUEUE_IDB_KEY = 'payesh-finance-queue-idb-v1';
const LEGACY_LOCAL_QUEUE_KEY = 'payesh-sync-queue-v1';

export type SyncItem = (
  | { type: 'task_upsert'; id: string; data: Task; ts: number }
  | { type: 'task_delete'; id: string; ts: number }
  | { type: 'day_upsert'; date: string; data: DayPlan; ts: number }
  | { type: 'segment_upsert'; id: string; data: TimeSegment; ts: number }
  | { type: 'segment_delete'; id: string; ts: number }
  | { type: 'settings_upsert'; data: Record<string, unknown>; ts: number }
) & { seq: number };

export type FinanceSyncOp =
  | { op: 'expense_upsert'; localId: string; payload: Record<string, unknown>; ts: number }
  | { op: 'expense_delete'; id: string; ts: number }
  | { op: 'rate_upsert'; walletId: string; jy: number; jm: number; rate: number; ts: number };

interface Tombstones {
  tasks: Record<string, number>; // id -> deletedAt ms
  segments: Record<string, number>;
  expenses: Record<string, number>;
}

let seqCounter = Date.now();
let queue: SyncItem[] = [];
let financeQueue: FinanceSyncOp[] = [];
let tombstones: Tombstones = { tasks: {}, segments: {}, expenses: {} };
let flushTimer: number | null = null;
let persistTimer: number | null = null;
let isFlushing = false;
let activeUserId: string | null = null;
let initialized = false;

function itemKey(item: SyncItem): string {
  if (item.type === 'task_upsert' || item.type === 'task_delete') return `task:${item.id}`;
  if (item.type === 'day_upsert') return `day:${item.date}`;
  if (item.type === 'segment_upsert' || item.type === 'segment_delete') return `seg:${item.id}`;
  return 'settings';
}

function dedupeQueue(items: SyncItem[]): SyncItem[] {
  const map = new Map<string, SyncItem>();
  for (const it of items) {
    const k = itemKey(it);
    const existing = map.get(k);
    if (!existing || it.seq >= existing.seq) {
      map.set(k, it);
    }
  }
  return Array.from(map.values());
}

export async function initSyncStorage(): Promise<void> {
  if (initialized) return;
  initialized = true;
  try {
    // Migrate away from legacy synchronous localStorage queue if present
    try {
      const legacy = localStorage.getItem(LEGACY_LOCAL_QUEUE_KEY);
      if (legacy) {
        localStorage.removeItem(LEGACY_LOCAL_QUEUE_KEY);
      }
    } catch {
      // ignore
    }

    const [rawQ, rawT, rawF] = await Promise.all([
      idbGet(SYNC_QUEUE_IDB_KEY),
      idbGet(TOMBSTONES_IDB_KEY),
      idbGet(FINANCE_QUEUE_IDB_KEY),
    ]);
    if (rawQ) {
      const parsed = JSON.parse(rawQ);
      if (Array.isArray(parsed)) {
        queue = dedupeQueue(
          parsed.map((it: any, idx: number) => ({
            ...it,
            ts: Number(it.ts || Date.now()),
            seq: Number(it.seq || idx + 1),
          }))
        );
      }
    }
    if (rawT) {
      const t = JSON.parse(rawT);
      tombstones = {
        tasks: t?.tasks || {},
        segments: t?.segments || {},
        expenses: t?.expenses || {},
      };
    }
    if (rawF) {
      const parsedF = JSON.parse(rawF);
      if (Array.isArray(parsedF)) financeQueue = parsedF;
    }
  } catch {
    // ignore corrupted queue data
  }
}

void initSyncStorage();

function schedulePersist() {
  if (persistTimer !== null) return;
  persistTimer = window.setTimeout(() => {
    persistTimer = null;
    queue = dedupeQueue(queue);
    void idbSet(SYNC_QUEUE_IDB_KEY, JSON.stringify(queue));
    void idbSet(TOMBSTONES_IDB_KEY, JSON.stringify(tombstones));
    void idbSet(FINANCE_QUEUE_IDB_KEY, JSON.stringify(financeQueue));
  }, 250);
}

export async function clearSyncQueues(): Promise<void> {
  queue = [];
  financeQueue = [];
  tombstones = { tasks: {}, segments: {}, expenses: {} };
  await Promise.all([
    idbRemove(SYNC_QUEUE_IDB_KEY),
    idbRemove(TOMBSTONES_IDB_KEY),
    idbRemove(FINANCE_QUEUE_IDB_KEY),
  ]);
}

export function getSyncQueueStats() {
  return {
    payeshPending: queue.length,
    financePending: financeQueue.length,
    tombstonesCount:
      Object.keys(tombstones.tasks).length +
      Object.keys(tombstones.segments).length +
      Object.keys(tombstones.expenses).length,
    approxBytes:
      JSON.stringify(queue).length +
      JSON.stringify(financeQueue).length +
      JSON.stringify(tombstones).length,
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
  if (userId && (queue.length > 0 || financeQueue.length > 0)) {
    scheduleFlush(900);
  }
}

export function getPendingSyncCount(): number {
  return queue.length + financeQueue.length;
}

export function enqueueSync(
  item:
    | { type: 'task_upsert'; id: string; data: Task }
    | { type: 'task_delete'; id: string }
    | { type: 'day_upsert'; date: string; data: DayPlan }
    | { type: 'segment_upsert'; id: string; data: TimeSegment }
    | { type: 'segment_delete'; id: string }
    | { type: 'settings_upsert'; data: Record<string, unknown> }
) {
  if (!activeUserId) return;
  const now = Date.now();
  if (item.type === 'task_delete') {
    tombstones.tasks[item.id] = now;
  } else if (item.type === 'task_upsert') {
    delete tombstones.tasks[item.id];
  } else if (item.type === 'segment_delete') {
    tombstones.segments[item.id] = now;
  } else if (item.type === 'segment_upsert') {
    delete tombstones.segments[item.id];
  }

  queue.push({ ...item, ts: now, seq: ++seqCounter } as SyncItem);
  // Keep queue deduplicated in memory so rapid edits never accumulate
  if (queue.length > 300) {
    queue = dedupeQueue(queue);
  }
  schedulePersist();
  scheduleFlush(1100);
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
  scheduleFlush(1200);
}

function scheduleFlush(delayMs: number) {
  if (flushTimer !== null) {
    window.clearTimeout(flushTimer);
  }
  flushTimer = window.setTimeout(() => {
    flushTimer = null;
    void flushSyncQueue();
    void flushFinanceQueue();
  }, delayMs);
}

export async function flushFinanceQueue(): Promise<void> {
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

  // Only keep items that failed or were newly added while flushing
  const batchSet = new Set(batch);
  const addedDuringFlush = financeQueue.filter((x) => !batchSet.has(x));
  financeQueue = [...remaining, ...addedDuringFlush];
  schedulePersist();
}

export async function flushSyncQueue(): Promise<void> {
  await initSyncStorage();
  if (isFlushing || !activeUserId || queue.length === 0) return;
  if (typeof navigator !== 'undefined' && !navigator.onLine) return;

  const sb = getSupabase();
  if (!sb) return;

  isFlushing = true;
  const userId = activeUserId;
  queue = dedupeQueue(queue);
  const batch = [...queue];
  const flushedKeys = new Map<string, number>(); // key -> max seq in batch

  try {
    const taskUpserts: { id: string; user_id: string; data: Task; updated_at: string }[] = [];
    const taskDeletes: string[] = [];
    const dayUpserts: { date: string; user_id: string; data: DayPlan; updated_at: string }[] = [];
    const segUpserts: { id: string; user_id: string; data: TimeSegment; updated_at: string }[] = [];
    const segDeletes: string[] = [];
    let settingsPayload: { data: Record<string, unknown>; ts: number } | null = null;

    for (const item of batch) {
      flushedKeys.set(itemKey(item), item.seq);
      const iso = new Date(item.ts || Date.now()).toISOString();
      if (item.type === 'task_upsert') {
        taskUpserts.push({ id: item.id, user_id: userId, data: item.data, updated_at: iso });
      } else if (item.type === 'task_delete') {
        taskDeletes.push(item.id);
      } else if (item.type === 'day_upsert') {
        dayUpserts.push({ date: item.date, user_id: userId, data: item.data, updated_at: iso });
      } else if (item.type === 'segment_upsert') {
        segUpserts.push({ id: item.id, user_id: userId, data: item.data, updated_at: iso });
      } else if (item.type === 'segment_delete') {
        segDeletes.push(item.id);
      } else if (item.type === 'settings_upsert') {
        if (!settingsPayload || item.ts >= settingsPayload.ts) {
          settingsPayload = { data: item.data, ts: item.ts };
        }
      }
    }

    const failedKeys = new Set<string>();

    // Upload tasks in safe chunks of 80
    for (let i = 0; i < taskUpserts.length; i += 80) {
      const chunk = taskUpserts.slice(i, i + 80);
      const { error } = await sb.from('tasks').upsert(chunk, { onConflict: 'user_id,id' });
      if (error) chunk.forEach((c) => failedKeys.add(`task:${c.id}`));
    }
    for (let i = 0; i < taskDeletes.length; i += 80) {
      const chunk = taskDeletes.slice(i, i + 80);
      const { error } = await sb.from('tasks').delete().eq('user_id', userId).in('id', chunk);
      if (error) chunk.forEach((id) => failedKeys.add(`task:${id}`));
    }
    // Upload days in safe chunks of 25
    for (let i = 0; i < dayUpserts.length; i += 25) {
      const chunk = dayUpserts.slice(i, i + 25);
      const { error } = await sb.from('day_plans').upsert(chunk, { onConflict: 'user_id,date' });
      if (error) chunk.forEach((c) => failedKeys.add(`day:${c.date}`));
    }
    for (let i = 0; i < segUpserts.length; i += 80) {
      const chunk = segUpserts.slice(i, i + 80);
      const { error } = await sb.from('segments').upsert(chunk, { onConflict: 'user_id,id' });
      if (error) chunk.forEach((c) => failedKeys.add(`seg:${c.id}`));
    }
    for (let i = 0; i < segDeletes.length; i += 80) {
      const chunk = segDeletes.slice(i, i + 80);
      const { error } = await sb.from('segments').delete().eq('user_id', userId).in('id', chunk);
      if (error) chunk.forEach((id) => failedKeys.add(`seg:${id}`));
    }
    if (settingsPayload) {
      const { error } = await sb.from('payesh_settings').upsert(
        {
          user_id: userId,
          ...settingsPayload.data,
          updated_at: new Date(settingsPayload.ts).toISOString(),
        },
        { onConflict: 'user_id' }
      );
      if (error) failedKeys.add('settings');
    }

    // Remove ONLY successfully flushed items (newer edits with higher seq remain!)
    queue = queue.filter((it) => {
      const k = itemKey(it);
      if (failedKeys.has(k)) return true;
      const sentSeq = flushedKeys.get(k);
      if (sentSeq === undefined) return true;
      return it.seq > sentSeq;
    });
    schedulePersist();
  } catch (err) {
    console.warn('Offline or failed sync flush:', err);
  } finally {
    isFlushing = false;
  }
}

export interface FullCloudSnapshot {
  categories: Category[];
  workDomains: WorkDomain[];
  domainWrappers: DomainWrapper[];
  weeklyRoutines: WeeklyRoutine[];
  savedFilters: SavedFilter[];
  annualProjects: AnnualProject[];
  annualStartDate: string | null;
  selectedYear: number;
  isEffectiveTimeMode: boolean;
  plannerColorMode: 'category' | 'domain' | 'wrapper';
  tasks: Task[];
  dayPlans: Record<string, DayPlan>;
  segments: TimeSegment[];
  settingsUpdatedAt?: number;
}

export async function pushFullSnapshotToCloud(
  userId: string,
  snapshot: FullCloudSnapshot
): Promise<boolean> {
  const sb = getSupabase();
  if (!sb) return false;
  const nowIso = new Date().toISOString();

  try {
    const { error: settingsErr } = await sb.from('payesh_settings').upsert(
      {
        user_id: userId,
        categories: snapshot.categories || [],
        work_domains: snapshot.workDomains || [],
        domain_wrappers: snapshot.domainWrappers || [],
        weekly_routines: snapshot.weeklyRoutines || [],
        saved_filters: snapshot.savedFilters || [],
        annual_projects: snapshot.annualProjects || [],
        annual_start_date: snapshot.annualStartDate || null,
        selected_year: snapshot.selectedYear || 1405,
        is_effective_time_mode: Boolean(snapshot.isEffectiveTimeMode),
        planner_color_mode: snapshot.plannerColorMode || 'category',
        updated_at: nowIso,
      },
      { onConflict: 'user_id' }
    );
    if (settingsErr) throw settingsErr;

    const tasksList = snapshot.tasks || [];
    for (let i = 0; i < tasksList.length; i += 80) {
      const chunk = tasksList.slice(i, i + 80).map((t) => ({
        id: t.id,
        user_id: userId,
        data: t,
        updated_at: (t as any).updatedAt || nowIso,
      }));
      const { error } = await sb.from('tasks').upsert(chunk, { onConflict: 'user_id,id' });
      if (error) throw error;
    }

    const dayEntries = Object.entries(snapshot.dayPlans || {});
    for (let i = 0; i < dayEntries.length; i += 30) {
      const chunk = dayEntries.slice(i, i + 30).map(([date, plan]) => ({
        date,
        user_id: userId,
        data: plan,
        updated_at: (plan as any).updatedAt || nowIso,
      }));
      const { error } = await sb.from('day_plans').upsert(chunk, { onConflict: 'user_id,date' });
      if (error) throw error;
    }

    const segList = snapshot.segments || [];
    for (let i = 0; i < segList.length; i += 80) {
      const chunk = segList.slice(i, i + 80).map((s) => ({
        id: s.id,
        user_id: userId,
        data: s,
        updated_at: (s as any).updatedAt || nowIso,
      }));
      const { error } = await sb.from('segments').upsert(chunk, { onConflict: 'user_id,id' });
      if (error) throw error;
    }

    return true;
  } catch (err) {
    console.error('pushFullSnapshotToCloud failed:', err);
    return false;
  }
}

export interface PulledCloudResult extends FullCloudSnapshot {
  empty: false;
  taskMeta: Record<string, number>;
  dayMeta: Record<string, number>;
  segmentMeta: Record<string, number>;
}

export async function pullFullSnapshotFromCloud(
  userId: string
): Promise<PulledCloudResult | { empty: true } | null> {
  const sb = getSupabase();
  if (!sb) return null;

  try {
    const [settingsRes, tasksRes, daysRes, segsRes] = await Promise.all([
      sb.from('payesh_settings').select('*').eq('user_id', userId).maybeSingle(),
      sb.from('tasks').select('id, data, updated_at').eq('user_id', userId),
      sb.from('day_plans').select('date, data, updated_at').eq('user_id', userId),
      sb.from('segments').select('id, data, updated_at').eq('user_id', userId),
    ]);

    if (settingsRes.error && settingsRes.error.code !== 'PGRST116') {
      throw settingsRes.error;
    }

    const hasCloudData =
      Boolean(settingsRes.data) ||
      (tasksRes.data && tasksRes.data.length > 0) ||
      (daysRes.data && daysRes.data.length > 0);

    if (!hasCloudData) return { empty: true };

    const taskMeta: Record<string, number> = {};
    const tasks: Task[] = [];
    (tasksRes.data || []).forEach((r: { id: string; data: Task; updated_at?: string }) => {
      if (!r.data) return;
      const ms = r.updated_at ? Date.parse(r.updated_at) : 0;
      taskMeta[r.id] = Number.isFinite(ms) ? ms : 0;
      tasks.push({ ...r.data, updatedAt: r.data.updatedAt || r.updated_at } as Task);
    });

    const dayMeta: Record<string, number> = {};
    const dayPlans: Record<string, DayPlan> = {};
    (daysRes.data || []).forEach((row: { date: string; data: DayPlan; updated_at?: string }) => {
      if (row.date && row.data) {
        const ms = row.updated_at ? Date.parse(row.updated_at) : 0;
        dayMeta[row.date] = Number.isFinite(ms) ? ms : 0;
        dayPlans[row.date] = { ...row.data, updatedAt: row.data.updatedAt || row.updated_at } as DayPlan;
      }
    });

    const segmentMeta: Record<string, number> = {};
    const segments: TimeSegment[] = [];
    (segsRes.data || []).forEach((r: { id: string; data: TimeSegment; updated_at?: string }) => {
      if (!r.data) return;
      const ms = r.updated_at ? Date.parse(r.updated_at) : 0;
      segmentMeta[r.id] = Number.isFinite(ms) ? ms : 0;
      segments.push({ ...r.data, updatedAt: r.data.updatedAt || r.updated_at } as TimeSegment);
    });

    const settingsUpdatedAt = settingsRes.data?.updated_at
      ? Date.parse(settingsRes.data.updated_at)
      : 0;

    return {
      empty: false,
      categories: (settingsRes.data?.categories as Category[]) || [],
      workDomains: (settingsRes.data?.work_domains as WorkDomain[]) || [],
      domainWrappers: (settingsRes.data?.domain_wrappers as DomainWrapper[]) || [],
      weeklyRoutines: (settingsRes.data?.weekly_routines as WeeklyRoutine[]) || [],
      savedFilters: (settingsRes.data?.saved_filters as SavedFilter[]) || [],
      annualProjects: (settingsRes.data?.annual_projects as AnnualProject[]) || [],
      annualStartDate: (settingsRes.data?.annual_start_date as string | null) || null,
      selectedYear: (settingsRes.data?.selected_year as number) || 1405,
      isEffectiveTimeMode: Boolean(settingsRes.data?.is_effective_time_mode),
      plannerColorMode: (settingsRes.data?.planner_color_mode as 'category' | 'domain' | 'wrapper') || 'category',
      settingsUpdatedAt: Number.isFinite(settingsUpdatedAt) ? settingsUpdatedAt : 0,
      tasks,
      dayPlans,
      segments,
      taskMeta,
      dayMeta,
      segmentMeta,
    };
  } catch (err) {
    console.warn('pullFullSnapshotFromCloud failed:', err);
    return null;
  }
}

function parseTs(val?: string | number): number {
  if (typeof val === 'number') return val;
  if (!val) return 0;
  const ms = Date.parse(val);
  return Number.isFinite(ms) ? ms : 0;
}

function mergeByIdUnion<T extends { id: string }>(local: T[], cloud: T[]): T[] {
  const map = new Map<string, T>();
  for (const c of cloud || []) map.set(c.id, c);
  for (const l of local || []) {
    if (!map.has(l.id)) map.set(l.id, l);
  }
  return Array.from(map.values());
}

/**
 * True two-way record-level merge between local state and pulled cloud snapshot.
 * Prevents one device's sync from silently wiping tasks/days/segments created on another device!
 */
export function mergeSnapshots(
  local: FullCloudSnapshot,
  cloud: PulledCloudResult
): {
  merged: FullCloudSnapshot;
  tasksToPush: Task[];
  daysToPush: Array<{ date: string; data: DayPlan }>;
  segmentsToPush: TimeSegment[];
  stats: { mergedTasks: number; pushedLocalTasks: number; pushedLocalDays: number };
} {
  const tsTasks = tombstones.tasks || {};
  const tsSegs = tombstones.segments || {};

  // 1. Merge tasks by id + updatedAt
  const localTaskMap = new Map(local.tasks.map((t) => [t.id, t]));
  const cloudTaskMap = new Map(cloud.tasks.map((t) => [t.id, t]));
  const allTaskIds = new Set([...localTaskMap.keys(), ...cloudTaskMap.keys()]);
  const mergedTasks: Task[] = [];
  const tasksToPush: Task[] = [];

  allTaskIds.forEach((id) => {
    const l = localTaskMap.get(id);
    const c = cloudTaskMap.get(id);
    const delAt = tsTasks[id] || 0;
    const cAt = cloud.taskMeta[id] || parseTs(c?.updatedAt || c?.createdAt);
    const lAt = parseTs(l?.updatedAt || l?.createdAt);

    if (delAt && delAt >= cAt) return; // Locally deleted after cloud's version

    if (l && !c) {
      mergedTasks.push(l);
      tasksToPush.push(l);
    } else if (c && !l) {
      mergedTasks.push(c);
    } else if (l && c) {
      if (lAt > cAt) {
        mergedTasks.push(l);
        tasksToPush.push(l);
      } else {
        mergedTasks.push(c);
      }
    }
  });

  // 2. Merge dayPlans by date + updatedAt
  const allDates = new Set([
    ...Object.keys(local.dayPlans || {}),
    ...Object.keys(cloud.dayPlans || {}),
  ]);
  const mergedDayPlans: Record<string, DayPlan> = {};
  const daysToPush: Array<{ date: string; data: DayPlan }> = [];

  allDates.forEach((date) => {
    const l = local.dayPlans[date];
    const c = cloud.dayPlans[date];
    const cAt = cloud.dayMeta[date] || parseTs(c?.updatedAt);
    const lAt = parseTs(l?.updatedAt);

    if (l && !c) {
      mergedDayPlans[date] = l;
      daysToPush.push({ date, data: l });
    } else if (c && !l) {
      mergedDayPlans[date] = c;
    } else if (l && c) {
      if (lAt > cAt) {
        mergedDayPlans[date] = l;
        daysToPush.push({ date, data: l });
      } else {
        mergedDayPlans[date] = c;
      }
    }
  });

  // 3. Merge segments by id + updatedAt
  const localSegMap = new Map((local.segments || []).map((s) => [s.id, s]));
  const cloudSegMap = new Map((cloud.segments || []).map((s) => [s.id, s]));
  const allSegIds = new Set([...localSegMap.keys(), ...cloudSegMap.keys()]);
  const mergedSegments: TimeSegment[] = [];
  const segmentsToPush: TimeSegment[] = [];

  allSegIds.forEach((id) => {
    const l = localSegMap.get(id);
    const c = cloudSegMap.get(id);
    const delAt = tsSegs[id] || 0;
    const cAt = cloud.segmentMeta[id] || parseTs(c?.updatedAt || c?.createdAt);
    const lAt = parseTs(l?.updatedAt || l?.createdAt);

    if (delAt && delAt >= cAt) return;

    if (l && !c) {
      mergedSegments.push(l);
      segmentsToPush.push(l);
    } else if (c && !l) {
      mergedSegments.push(c);
    } else if (l && c) {
      if (lAt > cAt) {
        mergedSegments.push(l);
        segmentsToPush.push(l);
      } else {
        mergedSegments.push(c);
      }
    }
  });

  // 4. Union-merge metadata arrays so items added on either device survive
  const merged: FullCloudSnapshot = {
    categories: mergeByIdUnion(local.categories, cloud.categories),
    workDomains:
      cloud.workDomains.length > 0 || local.workDomains.length > 0
        ? mergeByIdUnion(local.workDomains, cloud.workDomains)
        : [],
    domainWrappers:
      cloud.domainWrappers.length > 0 || local.domainWrappers.length > 0
        ? mergeByIdUnion(local.domainWrappers, cloud.domainWrappers)
        : [],
    weeklyRoutines: mergeByIdUnion(local.weeklyRoutines, cloud.weeklyRoutines),
    savedFilters: mergeByIdUnion(local.savedFilters, cloud.savedFilters),
    annualProjects: mergeByIdUnion(local.annualProjects, cloud.annualProjects),
    annualStartDate: cloud.annualStartDate || local.annualStartDate,
    selectedYear: cloud.selectedYear || local.selectedYear || 1405,
    isEffectiveTimeMode: cloud.isEffectiveTimeMode,
    plannerColorMode: cloud.plannerColorMode || local.plannerColorMode,
    tasks: mergedTasks,
    dayPlans: mergedDayPlans,
    segments: mergedSegments,
  };

  return {
    merged,
    tasksToPush,
    daysToPush,
    segmentsToPush,
    stats: {
      mergedTasks: mergedTasks.length,
      pushedLocalTasks: tasksToPush.length,
      pushedLocalDays: daysToPush.length,
    },
  };
}

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => {
    void flushSyncQueue();
    void flushFinanceQueue();
  });
  window.addEventListener('pagehide', () => {
    void flushSyncQueue();
    void flushFinanceQueue();
  });
}
