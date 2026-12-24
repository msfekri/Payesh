// Manual Versioned Full-Database Snapshot Sync for Payesh (پایش).
// - Zero automatic background pushes, zero silent merges, zero Realtime conflicts.
// - Shared Finance wallet stays completely separate and continues normal record-by-record sync.
// - Stores each Payesh snapshot as ONE versioned row inside existing `public.day_plans` table
//   with reserved key prefix `__snap__:<timestamp>-<rand>`, so it works IMMEDIATELY without
//   requiring any new SQL migration.

import * as jalaali from 'jalaali-js';
import { getSupabase } from './supabase';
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

export const SNAPSHOT_PREFIX = '__snap__:';
export const LEGACY_SNAPSHOT_ID = '__legacy__';
const MAX_SNAPSHOTS_TO_KEEP = 25;

export interface PayeshSnapshotData {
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
}

export interface CloudSnapshotMeta {
  id: string; // e.g. __snap__:1766564700000-ab12 or __legacy__
  createdAt: string; // ISO
  device: string;
  note: string;
  tasksCount: number;
  daysCount: number;
  segmentsCount: number;
  sizeBytes: number;
  isLegacy?: boolean;
}

export function detectDeviceLabel(): string {
  if (typeof navigator === 'undefined') return 'دستگاه ناشناس';
  const ua = navigator.userAgent || '';
  const isAndroid = /Android/i.test(ua);
  const isIPhone = /iPhone/i.test(ua);
  const isIPad = /iPad/i.test(ua);
  const isWin = /Windows/i.test(ua);
  const isMac = /Macintosh|Mac OS/i.test(ua);
  const isLinux = /Linux/i.test(ua);

  const browser = /Edg/i.test(ua)
    ? 'Edge'
    : /Chrome/i.test(ua)
    ? 'Chrome'
    : /Firefox/i.test(ua)
    ? 'Firefox'
    : /Safari/i.test(ua)
    ? 'Safari'
    : '';

  if (isAndroid) return browser ? `اندروید (${browser})` : 'موبایل اندروید';
  if (isIPhone) return 'آیفون';
  if (isIPad) return 'آیپد';
  if (isWin) return browser ? `ویندوز (${browser})` : 'ویندوز';
  if (isMac) return browser ? `مک (${browser})` : 'مک';
  if (isLinux) return browser ? `لینوکس (${browser})` : 'لینوکس';
  return browser || 'مرورگر وب';
}

export function formatJalaliDateTime(iso: string): string {
  try {
    const dt = new Date(iso);
    if (!Number.isFinite(dt.getTime())) return iso;
    const tehranStr = dt.toLocaleString('en-US', { timeZone: 'Asia/Tehran' });
    const d = new Date(tehranStr);
    const j = jalaali.toJalaali(d.getFullYear(), d.getMonth() + 1, d.getDate());
    const datePart = `${j.jy}/${String(j.jm).padStart(2, '0')}/${String(j.jd).padStart(2, '0')}`;
    const timePart = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`;
    return `${datePart} — ${timePart}`;
  } catch {
    return iso;
  }
}

export function formatBytesCompact(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '۰ KB';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}

/**
 * Lists all saved cloud snapshots (metadata only — super fast) newest first.
 * Also reports if legacy record-by-record cloud data exists so user never loses prior backups.
 */
export async function listCloudSnapshots(
  userId: string
): Promise<{ ok: boolean; snapshots: CloudSnapshotMeta[]; hasLegacy: boolean; error?: string }> {
  const sb = getSupabase();
  if (!sb) return { ok: false, snapshots: [], hasLegacy: false, error: 'کلاینت Supabase آماده نیست.' };

  try {
    // Query only metadata JSON path so listing stays tiny and instant
    const [snapRes, legacyCheckRes] = await Promise.all([
      sb
        .from('day_plans')
        .select('date, updated_at, meta:data->meta')
        .eq('user_id', userId)
        .like('date', `${SNAPSHOT_PREFIX}%`)
        .order('updated_at', { ascending: false })
        .limit(50),
      sb
        .from('payesh_settings')
        .select('updated_at')
        .eq('user_id', userId)
        .maybeSingle(),
    ]);

    if (snapRes.error) {
      return { ok: false, snapshots: [], hasLegacy: false, error: snapRes.error.message };
    }

    const snapshots: CloudSnapshotMeta[] = [];
    for (const row of snapRes.data || []) {
      const m = (row as { date: string; updated_at?: string; meta?: Partial<CloudSnapshotMeta> }).meta;
      snapshots.push({
        id: row.date,
        createdAt: m?.createdAt || row.updated_at || new Date().toISOString(),
        device: m?.device || 'دستگاه نامشخص',
        note: m?.note || '',
        tasksCount: Number(m?.tasksCount || 0),
        daysCount: Number(m?.daysCount || 0),
        segmentsCount: Number(m?.segmentsCount || 0),
        sizeBytes: Number(m?.sizeBytes || 0),
      });
    }

    // Sort strictly newest first by createdAt
    snapshots.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));

    const hasLegacy = Boolean(legacyCheckRes.data?.updated_at);
    return { ok: true, snapshots, hasLegacy };
  } catch (err) {
    return {
      ok: false,
      snapshots: [],
      hasLegacy: false,
      error: String((err as Error)?.message || err),
    };
  }
}

/**
 * Saves one complete Payesh database snapshot to Supabase with exact timestamp & device metadata.
 * Keeps up to MAX_SNAPSHOTS_TO_KEEP newest snapshots to keep cloud storage tidy.
 */
export async function saveCloudSnapshot(
  userId: string,
  snapshot: PayeshSnapshotData,
  note = ''
): Promise<{ ok: boolean; meta?: CloudSnapshotMeta; error?: string }> {
  const sb = getSupabase();
  if (!sb) return { ok: false, error: 'کلاینت Supabase آماده نیست.' };
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return { ok: false, error: 'اینترنت قطع است؛ برای ذخیره در ابر به اینترنت نیاز است.' };
  }

  try {
    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const id = `${SNAPSHOT_PREFIX}${nowMs}-${Math.random().toString(36).slice(2, 6)}`;
    const cleanJson = JSON.stringify(snapshot);
    const sizeBytes = new Blob([cleanJson]).size;

    const meta: CloudSnapshotMeta = {
      id,
      createdAt: nowIso,
      device: detectDeviceLabel(),
      note: note.trim().slice(0, 120),
      tasksCount: Array.isArray(snapshot.tasks) ? snapshot.tasks.length : 0,
      daysCount: snapshot.dayPlans ? Object.keys(snapshot.dayPlans).length : 0,
      segmentsCount: Array.isArray(snapshot.segments) ? snapshot.segments.length : 0,
      sizeBytes,
    };

    const { error } = await sb.from('day_plans').insert({
      user_id: userId,
      date: id,
      data: {
        __isSnapshot: true,
        meta,
        snapshot,
      },
      updated_at: nowIso,
    });

    if (error) {
      return { ok: false, error: error.message };
    }

    // Best-effort prune oldest snapshots past MAX_SNAPSHOTS_TO_KEEP
    try {
      const { data: allIds } = await sb
        .from('day_plans')
        .select('date, updated_at')
        .eq('user_id', userId)
        .like('date', `${SNAPSHOT_PREFIX}%`)
        .order('updated_at', { ascending: false });
      if (Array.isArray(allIds) && allIds.length > MAX_SNAPSHOTS_TO_KEEP) {
        const toDelete = allIds.slice(MAX_SNAPSHOTS_TO_KEEP).map((r) => r.date);
        if (toDelete.length > 0) {
          await sb.from('day_plans').delete().eq('user_id', userId).in('date', toDelete);
        }
      }
    } catch {
      // pruning failure should never break save
    }

    return { ok: true, meta };
  } catch (err) {
    return { ok: false, error: String((err as Error)?.message || err) };
  }
}

/**
 * Downloads a specific full snapshot by ID (or legacy tables if id === LEGACY_SNAPSHOT_ID).
 */
export async function downloadCloudSnapshot(
  userId: string,
  snapshotId: string
): Promise<{ ok: boolean; snapshot?: PayeshSnapshotData; meta?: CloudSnapshotMeta; error?: string }> {
  const sb = getSupabase();
  if (!sb) return { ok: false, error: 'کلاینت Supabase آماده نیست.' };
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return { ok: false, error: 'اینترنت قطع است.' };
  }

  try {
    if (snapshotId === LEGACY_SNAPSHOT_ID) {
      const [settingsRes, tasksRes, daysRes, segsRes] = await Promise.all([
        sb.from('payesh_settings').select('*').eq('user_id', userId).maybeSingle(),
        sb.from('tasks').select('id, data').eq('user_id', userId),
        sb
          .from('day_plans')
          .select('date, data')
          .eq('user_id', userId)
          .not('date', 'like', `${SNAPSHOT_PREFIX}%`),
        sb.from('segments').select('id, data').eq('user_id', userId),
      ]);
      if (settingsRes.error && settingsRes.error.code !== 'PGRST116') throw settingsRes.error;
      if (tasksRes.error) throw tasksRes.error;
      if (daysRes.error) throw daysRes.error;
      if (segsRes.error) throw segsRes.error;

      const tasks: Task[] = [];
      for (const r of tasksRes.data || []) {
        if (r.data && !r.data._deleted) tasks.push(r.data as Task);
      }
      const dayPlans: Record<string, DayPlan> = {};
      for (const r of daysRes.data || []) {
        if (r.date && r.data && !r.data.__isSnapshot) {
          dayPlans[r.date] = r.data as DayPlan;
        }
      }
      const segments: TimeSegment[] = [];
      for (const r of segsRes.data || []) {
        if (r.data && !r.data._deleted) segments.push(r.data as TimeSegment);
      }

      const snapshot: PayeshSnapshotData = {
        categories: (settingsRes.data?.categories as Category[]) || [],
        workDomains: (settingsRes.data?.work_domains as WorkDomain[]) || [],
        domainWrappers: (settingsRes.data?.domain_wrappers as DomainWrapper[]) || [],
        weeklyRoutines: (settingsRes.data?.weekly_routines as WeeklyRoutine[]) || [],
        savedFilters: (settingsRes.data?.saved_filters as SavedFilter[]) || [],
        annualProjects: (settingsRes.data?.annual_projects as AnnualProject[]) || [],
        annualStartDate: (settingsRes.data?.annual_start_date as string | null) || null,
        selectedYear: (settingsRes.data?.selected_year as number) || 1405,
        isEffectiveTimeMode: Boolean(settingsRes.data?.is_effective_time_mode),
        plannerColorMode:
          (settingsRes.data?.planner_color_mode as 'category' | 'domain' | 'wrapper') || 'category',
        tasks,
        dayPlans,
        segments,
      };
      return {
        ok: true,
        snapshot,
        meta: {
          id: LEGACY_SNAPSHOT_ID,
          createdAt: settingsRes.data?.updated_at || new Date().toISOString(),
          device: 'سیستم قبلی',
          note: 'داده‌های قبلی ذخیره‌شده در ابر',
          tasksCount: tasks.length,
          daysCount: Object.keys(dayPlans).length,
          segmentsCount: segments.length,
          sizeBytes: new Blob([JSON.stringify(snapshot)]).size,
          isLegacy: true,
        },
      };
    }

    const { data, error } = await sb
      .from('day_plans')
      .select('date, data, updated_at')
      .eq('user_id', userId)
      .eq('date', snapshotId)
      .maybeSingle();

    if (error) return { ok: false, error: error.message };
    if (!data?.data?.snapshot) {
      return { ok: false, error: 'فایل نسخه انتخاب‌شده پیدا نشد یا معتبر نیست.' };
    }

    const rawSnap = data.data.snapshot as PayeshSnapshotData;
    const rawMeta = data.data.meta as CloudSnapshotMeta | undefined;
    return {
      ok: true,
      snapshot: rawSnap,
      meta: rawMeta,
    };
  } catch (err) {
    return { ok: false, error: String((err as Error)?.message || err) };
  }
}

/**
 * Deletes a single saved snapshot from Supabase.
 */
export async function deleteCloudSnapshot(
  userId: string,
  snapshotId: string
): Promise<{ ok: boolean; error?: string }> {
  if (snapshotId === LEGACY_SNAPSHOT_ID) {
    return { ok: false, error: 'نسخه قدیمی سیستمی از اینجا قابل حذف نیست.' };
  }
  const sb = getSupabase();
  if (!sb) return { ok: false, error: 'کلاینت Supabase آماده نیست.' };
  try {
    const { error } = await sb
      .from('day_plans')
      .delete()
      .eq('user_id', userId)
      .eq('date', snapshotId);
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  } catch (err) {
    return { ok: false, error: String((err as Error)?.message || err) };
  }
}
