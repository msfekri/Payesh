// Record-level incremental sync & offline queue between Zustand store and Supabase.
// Ensures only modified records (task, day_plan, segment, settings) are synced,
// avoiding slow full-state uploads and preserving offline work seamlessly.

import { getSupabase } from './supabase';
import { safeAuthStorage } from './safeStorage';
import type { Task, DayPlan, TimeSegment, Category, WorkDomain, DomainWrapper, WeeklyRoutine, SavedFilter, AnnualProject } from '../store';

const SYNC_QUEUE_KEY = 'payesh-sync-queue-v1';

export type SyncItem =
  | { type: 'task_upsert'; id: string; data: Task }
  | { type: 'task_delete'; id: string }
  | { type: 'day_upsert'; date: string; data: DayPlan }
  | { type: 'segment_upsert'; id: string; data: TimeSegment }
  | { type: 'segment_delete'; id: string }
  | { type: 'settings_upsert'; data: Record<string, unknown> };

let queue: SyncItem[] = [];
let flushTimer: number | null = null;
let isFlushing = false;
let activeUserId: string | null = null;

function loadQueue(): SyncItem[] {
  try {
    const raw = safeAuthStorage.getItem(SYNC_QUEUE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function persistQueue() {
  try {
    // Deduplicate identical keys so queue stays tiny
    const deduped = new Map<string, SyncItem>();
    for (const item of queue) {
      const k =
        item.type === 'task_upsert' || item.type === 'task_delete'
          ? `task:${item.id}`
          : item.type === 'day_upsert'
          ? `day:${item.date}`
          : item.type === 'segment_upsert' || item.type === 'segment_delete'
          ? `seg:${item.id}`
          : 'settings';
      deduped.set(k, item);
    }
    queue = Array.from(deduped.values());
    safeAuthStorage.setItem(SYNC_QUEUE_KEY, JSON.stringify(queue));
  } catch {
    // ignore storage quota errors
  }
}

queue = loadQueue();

export function setSyncUserId(userId: string | null) {
  activeUserId = userId;
  if (userId && queue.length > 0) {
    scheduleFlush(800);
  }
}

export function getPendingSyncCount(): number {
  return queue.length;
}

export function enqueueSync(item: SyncItem) {
  if (!activeUserId) return;
  queue.push(item);
  persistQueue();
  scheduleFlush(900);
}

function scheduleFlush(delayMs: number) {
  if (flushTimer !== null) {
    window.clearTimeout(flushTimer);
  }
  flushTimer = window.setTimeout(() => {
    flushTimer = null;
    void flushSyncQueue();
  }, delayMs);
}

export async function flushSyncQueue(): Promise<void> {
  if (isFlushing || !activeUserId || queue.length === 0) return;
  if (typeof navigator !== 'undefined' && !navigator.onLine) return;

  const sb = getSupabase();
  if (!sb) return;

  isFlushing = true;
  const userId = activeUserId;
  const batch = [...queue];

  try {
    const taskUpserts: { id: string; user_id: string; data: Task; updated_at: string }[] = [];
    const taskDeletes: string[] = [];
    const dayUpserts: { date: string; user_id: string; data: DayPlan; updated_at: string }[] = [];
    const segUpserts: { id: string; user_id: string; data: TimeSegment; updated_at: string }[] = [];
    const segDeletes: string[] = [];
    let settingsPayload: Record<string, unknown> | null = null;
    const nowIso = new Date().toISOString();

    for (const item of batch) {
      if (item.type === 'task_upsert') {
        taskUpserts.push({ id: item.id, user_id: userId, data: item.data, updated_at: nowIso });
      } else if (item.type === 'task_delete') {
        taskDeletes.push(item.id);
      } else if (item.type === 'day_upsert') {
        dayUpserts.push({ date: item.date, user_id: userId, data: item.data, updated_at: nowIso });
      } else if (item.type === 'segment_upsert') {
        segUpserts.push({ id: item.id, user_id: userId, data: item.data, updated_at: nowIso });
      } else if (item.type === 'segment_delete') {
        segDeletes.push(item.id);
      } else if (item.type === 'settings_upsert') {
        settingsPayload = item.data;
      }
    }

    const errors: unknown[] = [];

    if (taskUpserts.length > 0) {
      const { error } = await sb.from('tasks').upsert(taskUpserts, { onConflict: 'user_id,id' });
      if (error) errors.push(error);
    }
    if (taskDeletes.length > 0) {
      const { error } = await sb.from('tasks').delete().eq('user_id', userId).in('id', taskDeletes);
      if (error) errors.push(error);
    }
    if (dayUpserts.length > 0) {
      const { error } = await sb.from('day_plans').upsert(dayUpserts, { onConflict: 'user_id,date' });
      if (error) errors.push(error);
    }
    if (segUpserts.length > 0) {
      const { error } = await sb.from('segments').upsert(segUpserts, { onConflict: 'user_id,id' });
      if (error) errors.push(error);
    }
    if (segDeletes.length > 0) {
      const { error } = await sb.from('segments').delete().eq('user_id', userId).in('id', segDeletes);
      if (error) errors.push(error);
    }
    if (settingsPayload) {
      const { error } = await sb.from('payesh_settings').upsert(
        { user_id: userId, ...settingsPayload, updated_at: nowIso },
        { onConflict: 'user_id' }
      );
      if (error) errors.push(error);
    }

    if (errors.length === 0) {
      // Remove flushed items from queue
      queue = queue.slice(batch.length);
      persistQueue();
    } else {
      console.warn('Sync batch had errors, will retry later:', errors);
    }
  } catch (err) {
    console.warn('Offline or failed sync flush:', err);
  } finally {
    isFlushing = false;
  }
}

export async function pushFullSnapshotToCloud(
  userId: string,
  snapshot: {
    categories: Category[];
    workDomains: WorkDomain[];
    domainWrappers: DomainWrapper[];
    weeklyRoutines: WeeklyRoutine[];
    savedFilters: SavedFilter[];
    annualProjects: AnnualProject[];
    annualStartDate: string | null;
    selectedYear: number;
    isEffectiveTimeMode: boolean;
    plannerColorMode: string;
    tasks: Task[];
    dayPlans: Record<string, DayPlan>;
    segments: TimeSegment[];
  }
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

    // Upload tasks in chunks of 100
    const tasksList = snapshot.tasks || [];
    for (let i = 0; i < tasksList.length; i += 100) {
      const chunk = tasksList.slice(i, i + 100).map((t) => ({
        id: t.id,
        user_id: userId,
        data: t,
        updated_at: nowIso,
      }));
      const { error } = await sb.from('tasks').upsert(chunk, { onConflict: 'user_id,id' });
      if (error) throw error;
    }

    // Upload day plans in chunks of 50
    const dayEntries = Object.entries(snapshot.dayPlans || {});
    for (let i = 0; i < dayEntries.length; i += 50) {
      const chunk = dayEntries.slice(i, i + 50).map(([date, plan]) => ({
        date,
        user_id: userId,
        data: plan,
        updated_at: nowIso,
      }));
      const { error } = await sb.from('day_plans').upsert(chunk, { onConflict: 'user_id,date' });
      if (error) throw error;
    }

    // Upload segments in chunks of 100
    const segList = snapshot.segments || [];
    for (let i = 0; i < segList.length; i += 100) {
      const chunk = segList.slice(i, i + 100).map((s) => ({
        id: s.id,
        user_id: userId,
        data: s,
        updated_at: nowIso,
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

export async function pullFullSnapshotFromCloud(userId: string) {
  const sb = getSupabase();
  if (!sb) return null;

  try {
    const [settingsRes, tasksRes, daysRes, segsRes] = await Promise.all([
      sb.from('payesh_settings').select('*').eq('user_id', userId).maybeSingle(),
      sb.from('tasks').select('data').eq('user_id', userId),
      sb.from('day_plans').select('date, data').eq('user_id', userId),
      sb.from('segments').select('data').eq('user_id', userId),
    ]);

    if (settingsRes.error && settingsRes.error.code !== 'PGRST116') {
      throw settingsRes.error;
    }

    const hasCloudData =
      Boolean(settingsRes.data) ||
      (tasksRes.data && tasksRes.data.length > 0) ||
      (daysRes.data && daysRes.data.length > 0);

    if (!hasCloudData) return { empty: true as const };

    const dayPlans: Record<string, DayPlan> = {};
    (daysRes.data || []).forEach((row: { date: string; data: DayPlan }) => {
      if (row.date && row.data) dayPlans[row.date] = row.data;
    });

    return {
      empty: false as const,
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
      tasks: (tasksRes.data || []).map((r: { data: Task }) => r.data).filter(Boolean),
      dayPlans,
      segments: (segsRes.data || []).map((r: { data: TimeSegment }) => r.data).filter(Boolean),
    };
  } catch (err) {
    console.warn('pullFullSnapshotFromCloud failed:', err);
    return null;
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => {
    void flushSyncQueue();
  });
}
