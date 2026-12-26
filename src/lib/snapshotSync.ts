// Two-Category Manual & Automatic Versioned Cloud Backups for Payesh (پایش).
// - Manual backups (`kind: 'manual'`): user-named backups, keeps up to 20, user can delete anytime.
// - Auto backups (`kind: 'auto'`): automatic hourly backup taken ONLY when the app is opened/resumed
//   and at least 1 hour has passed since the last auto backup (keeps last 5, never touches manual backups!).
// - Shared Finance wallet remains completely separate and continues normal record-by-record sync.
// - Stored as versioned rows in existing `public.day_plans` table using reserved key prefix `__snap__:`
//   so it works immediately with zero extra SQL migrations.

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
export const MAX_MANUAL_SNAPSHOTS = 20;
export const MAX_AUTO_SNAPSHOTS = 5;
export const AUTO_BACKUP_INTERVAL_MS = 60 * 60 * 1000; // 1 hour

export type SnapshotKind = 'manual' | 'auto';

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
  id: string;
  kind: SnapshotKind;
  name: string; // Custom user name for manual backups, or auto label for auto backups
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
 * Existing older snapshots without a `kind` field default safely to `'manual'`.
 */
export async function listCloudSnapshots(
  userId: string
): Promise<{ ok: boolean; snapshots: CloudSnapshotMeta[]; hasLegacy: boolean; error?: string }> {
  const sb = getSupabase();
  if (!sb) return { ok: false, snapshots: [], hasLegacy: false, error: 'کلاینت Supabase آماده نیست.' };

  try {
    const [snapRes, legacyCheckRes] = await Promise.all([
      sb
        .from('day_plans')
        .select('date, updated_at, meta:data->meta')
        .eq('user_id', userId)
        .like('date', `${SNAPSHOT_PREFIX}%`)
        .order('updated_at', { ascending: false })
        .limit(60),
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
      const inferredKind: SnapshotKind =
        m?.kind === 'auto' || row.date.startsWith(`${SNAPSHOT_PREFIX}auto-`) ? 'auto' : 'manual';
      const fallbackName =
        inferredKind === 'auto' ? 'بک‌آپ خودکار ساعتی' : (m?.note || 'بک‌آپ دستی');
      snapshots.push({
        id: row.date,
        kind: inferredKind,
        name: (m?.name || fallbackName).trim(),
        createdAt: m?.createdAt || row.updated_at || new Date().toISOString(),
        device: m?.device || 'دستگاه نامشخص',
        note: m?.note || '',
        tasksCount: Number(m?.tasksCount || 0),
        daysCount: Number(m?.daysCount || 0),
        segmentsCount: Number(m?.segmentsCount || 0),
        sizeBytes: Number(m?.sizeBytes || 0),
      });
    }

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
 * Saves one complete Payesh database snapshot to Supabase in its own category:
 * - `'manual'` keeps up to 20 snapshots (never pruned by auto backups!)
 * - `'auto'` keeps only the 5 newest automatic snapshots
 */
export async function saveCloudSnapshot(
  userId: string,
  snapshot: PayeshSnapshotData,
  options?: { kind?: SnapshotKind; name?: string; note?: string }
): Promise<{ ok: boolean; meta?: CloudSnapshotMeta; error?: string }> {
  const sb = getSupabase();
  if (!sb) return { ok: false, error: 'کلاینت Supabase آماده نیست.' };
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return { ok: false, error: 'اینترنت قطع است؛ برای ذخیره در ابر به اینترنت نیاز است.' };
  }

  const kind: SnapshotKind = options?.kind === 'auto' ? 'auto' : 'manual';
  const rawName = (options?.name || '').trim().slice(0, 80);
  const rawNote = (options?.note || '').trim().slice(0, 120);

  // Never allow an empty auto backup to pollute history!
  const tasksCount = Array.isArray(snapshot.tasks) ? snapshot.tasks.length : 0;
  const daysCount = snapshot.dayPlans ? Object.keys(snapshot.dayPlans).length : 0;
  const segmentsCount = Array.isArray(snapshot.segments) ? snapshot.segments.length : 0;
  if (kind === 'auto' && tasksCount === 0 && daysCount === 0) {
    return { ok: false, error: 'اطلاعات محلی خالی است؛ بک‌آپ خودکار انجام نشد.' };
  }

  try {
    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const prefix = kind === 'auto' ? `${SNAPSHOT_PREFIX}auto-` : `${SNAPSHOT_PREFIX}manual-`;
    const id = `${prefix}${nowMs}-${Math.random().toString(36).slice(2, 6)}`;
    const cleanJson = JSON.stringify(snapshot);
    const sizeBytes = new Blob([cleanJson]).size;

    const meta: CloudSnapshotMeta = {
      id,
      kind,
      name:
        rawName ||
        (kind === 'auto'
          ? `خودکار ${formatJalaliDateTime(nowIso)}`
          : `بک‌آپ دستی ${formatJalaliDateTime(nowIso).slice(0, 10)}`),
      createdAt: nowIso,
      device: detectDeviceLabel(),
      note: rawNote,
      tasksCount,
      daysCount,
      segmentsCount,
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

    // Category-isolated pruning: auto backups NEVER delete manual backups and vice versa!
    try {
      const limit = kind === 'auto' ? MAX_AUTO_SNAPSHOTS : MAX_MANUAL_SNAPSHOTS;
      const { data: allRows } = await sb
        .from('day_plans')
        .select('date, updated_at, kind:data->meta->kind')
        .eq('user_id', userId)
        .like('date', `${SNAPSHOT_PREFIX}%`)
        .order('updated_at', { ascending: false });

      if (Array.isArray(allRows)) {
        const sameKindRows = allRows.filter((r: any) => {
          const rKind: SnapshotKind =
            r.kind === 'auto' || String(r.date).startsWith(`${SNAPSHOT_PREFIX}auto-`)
              ? 'auto'
              : 'manual';
          return rKind === kind;
        });
        if (sameKindRows.length > limit) {
          const toDelete = sameKindRows.slice(limit).map((r: any) => r.date);
          if (toDelete.length > 0) {
            await sb.from('day_plans').delete().eq('user_id', userId).in('date', toDelete);
          }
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
          kind: 'manual',
          name: 'نسخه قدیمی ابری',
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

    return {
      ok: true,
      snapshot: data.data.snapshot as PayeshSnapshotData,
      meta: data.data.meta as CloudSnapshotMeta | undefined,
    };
  } catch (err) {
    return { ok: false, error: String((err as Error)?.message || err) };
  }
}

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
