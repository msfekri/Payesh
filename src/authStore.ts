import { create } from 'zustand';
import {
  getSupabase,
  loadOfflineProfile,
  saveOfflineProfile,
  touchLastActive,
  normalizeUsername,
  UserProfile,
} from './lib/supabase';
import { isSupabaseConfigured } from './lib/config';
import {
  setSyncUserId,
  initSyncStorage,
  pullFullSnapshotFromCloud,
  pushFullSnapshotToCloud,
  flushSyncQueue,
  flushFinanceQueue,
  getPendingSyncCount,
  mergeSnapshots,
  enqueueSync,
  clearSyncQueues,
  subscribePendingSyncCount,
  pullEventsSinceRev,
  advanceCursorToLatestRev,
  startRealtimeSync,
  stopRealtimeSync,
  subscribeRealtimeStatus,
  type PulledCloudResult,
  type SyncEventRow,
  type RealtimeStatus,
} from './lib/syncQueue';
import {
  useAppStore,
  runWithoutCloudSync,
  waitForStoreHydration,
  DEFAULT_WORK_DOMAINS,
  DEFAULT_DOMAIN_WRAPPERS,
  type Task,
  type DayPlan,
  type TimeSegment,
} from './store';
import { applySlotDelta, mergeDayPlanSlots, type SlotDelta } from './lib/slotMerge';
import { safeAuthStorage, idbRemove } from './lib/safeStorage';

const LOCAL_PREFS_KEY = 'payesh-local-prefs-v1';

interface LocalPrefs {
  lastModule: 'payesh' | 'finance';
  theme: 'light' | 'dark';
}

function readLocalPrefs(): LocalPrefs {
  try {
    const raw = safeAuthStorage.getItem(LOCAL_PREFS_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      return {
        lastModule: p.lastModule === 'finance' ? 'finance' : 'payesh',
        theme: p.theme === 'dark' ? 'dark' : 'light',
      };
    }
  } catch {
    // ignore
  }
  return { lastModule: 'payesh', theme: 'light' };
}

function writeLocalPrefs(prefs: LocalPrefs) {
  safeAuthStorage.setItem(LOCAL_PREFS_KEY, JSON.stringify(prefs));
}

export type AuthStatus = 'initializing' | 'authenticated' | 'offline_authenticated' | 'unauthenticated' | 'unconfigured';

interface AuthState {
  status: AuthStatus;
  profile: UserProfile | null;
  lastModule: 'payesh' | 'finance';
  theme: 'light' | 'dark';
  isOnline: boolean;
  isSyncing: boolean;
  pendingSyncCount: number;
  realtimeStatus: RealtimeStatus;
  authModalOpen: boolean;
  error: string | null;

  initialize: () => Promise<void>;
  openAuthModal: () => void;
  closeAuthModal: () => void;
  setLastModule: (mod: 'payesh' | 'finance') => void;
  setTheme: (theme: 'light' | 'dark') => void;
  toggleTheme: () => void;
  signIn: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  signUp: (email: string, password: string, username: string, displayName: string) => Promise<{ ok: boolean; error?: string }>;
  signOut: () => Promise<void>;
  syncNow: () => Promise<{ ok: boolean; message: string }>;
  syncCatchUp: () => Promise<void>;
  pushLocalBackupToCloud: () => Promise<boolean>;
  forcePushLocalToCloud: () => Promise<{ ok: boolean; message: string }>;
  forcePullCloudToLocal: () => Promise<{ ok: boolean; message: string }>;
  clearOfflineCacheAndRefetch: () => Promise<{ ok: boolean; message: string }>;
  updateDisplayName: (displayName: string) => Promise<{ ok: boolean; error?: string }>;
  refreshOnlineStatus: () => void;
}

const initialPrefs = readLocalPrefs();
let fallbackSyncTimer: number | null = null;

function applyRemoteSyncEvent(ev: SyncEventRow) {
  runWithoutCloudSync(() => {
    useAppStore.setState((cur) => {
      if (ev.entity_type === 'task') {
        if (ev.op === 'delete') {
          return { tasks: cur.tasks.filter((t) => t.id !== ev.entity_id) };
        }
        const incoming = ev.payload as Task | undefined;
        if (!incoming || !incoming.id || (incoming as { _deleted?: boolean })._deleted) {
          return { tasks: cur.tasks.filter((t) => t.id !== ev.entity_id) };
        }
        const idx = cur.tasks.findIndex((t) => t.id === incoming.id);
        if (idx === -1) {
          return { tasks: [...cur.tasks, incoming] };
        }
        const next = [...cur.tasks];
        next[idx] = incoming;
        return { tasks: next };
      }

      if (ev.entity_type === 'slot') {
        const delta = ev.payload as SlotDelta | undefined;
        if (!delta || !delta.date || !delta.sectionId || !delta.slotId) return cur;
        const nextPlan = applySlotDelta(cur.dayPlans[delta.date], delta);
        return {
          dayPlans: {
            ...cur.dayPlans,
            [delta.date]: nextPlan,
          },
        };
      }

      if (ev.entity_type === 'day') {
        const incoming = ev.payload as DayPlan | undefined;
        if (!incoming || !incoming.date) return cur;
        const existing = cur.dayPlans[incoming.date];
        const mergedPlan = existing
          ? mergeDayPlanSlots(existing, incoming).merged
          : incoming;
        return {
          dayPlans: {
            ...cur.dayPlans,
            [incoming.date]: mergedPlan,
          },
        };
      }

      if (ev.entity_type === 'segment') {
        if (ev.op === 'delete') {
          return { segments: (cur.segments || []).filter((s) => s.id !== ev.entity_id) };
        }
        const incoming = ev.payload as TimeSegment | undefined;
        if (!incoming || !incoming.id || (incoming as { _deleted?: boolean })._deleted) {
          return { segments: (cur.segments || []).filter((s) => s.id !== ev.entity_id) };
        }
        const existingList = cur.segments || [];
        const idx = existingList.findIndex((s) => s.id === incoming.id);
        if (idx === -1) {
          return { segments: [...existingList, incoming] };
        }
        const next = [...existingList];
        next[idx] = incoming;
        return { segments: next };
      }

      if (ev.entity_type === 'settings' && ev.payload && typeof ev.payload === 'object') {
        const p = ev.payload as Record<string, any>;
        const patch: Record<string, unknown> = {};
        if (Array.isArray(p.categories)) patch.categories = p.categories;
        if (Array.isArray(p.work_domains || p.workDomains)) {
          patch.workDomains = p.work_domains || p.workDomains;
        }
        if (Array.isArray(p.domain_wrappers || p.domainWrappers)) {
          patch.domainWrappers = p.domain_wrappers || p.domainWrappers;
        }
        if (Array.isArray(p.weekly_routines || p.weeklyRoutines)) {
          patch.weeklyRoutines = p.weekly_routines || p.weeklyRoutines;
        }
        if (Array.isArray(p.saved_filters || p.savedFilters)) {
          patch.savedFilters = p.saved_filters || p.savedFilters;
        }
        if (Array.isArray(p.annual_projects || p.annualProjects)) {
          patch.annualProjects = p.annual_projects || p.annualProjects;
        }
        if ('annual_start_date' in p || 'annualStartDate' in p) {
          patch.annualStartDate = p.annual_start_date ?? p.annualStartDate ?? null;
        }
        if (typeof (p.selected_year ?? p.selectedYear) === 'number') {
          patch.selectedYear = p.selected_year ?? p.selectedYear;
        }
        if (typeof (p.is_effective_time_mode ?? p.isEffectiveTimeMode) === 'boolean') {
          patch.isEffectiveTimeMode = p.is_effective_time_mode ?? p.isEffectiveTimeMode;
        }
        const colorMode = p.planner_color_mode ?? p.plannerColorMode;
        if (colorMode === 'category' || colorMode === 'domain' || colorMode === 'wrapper') {
          patch.plannerColorMode = colorMode;
        }
        return patch;
      }

      return cur;
    });
  });
}

function bindRealtime(userId: string) {
  startRealtimeSync(userId, {
    onSyncEvent: (ev) => {
      applyRemoteSyncEvent(ev);
    },
    onFallbackTableChange: () => {
      if (fallbackSyncTimer !== null) {
        window.clearTimeout(fallbackSyncTimer);
      }
      fallbackSyncTimer = window.setTimeout(() => {
        fallbackSyncTimer = null;
        void useAuthStore.getState().syncNow();
      }, 800);
    },
    onReconnect: () => {
      void useAuthStore.getState().syncCatchUp();
    },
  });
}

export const useAuthStore = create<AuthState>((set, get) => ({
  status: isSupabaseConfigured() ? 'initializing' : 'unconfigured',
  profile: null,
  lastModule: initialPrefs.lastModule,
  theme: initialPrefs.theme,
  isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
  isSyncing: false,
  pendingSyncCount: getPendingSyncCount(),
  realtimeStatus: 'offline',
  authModalOpen: false,
  error: null,

  openAuthModal: () => set({ authModalOpen: true, error: null }),
  closeAuthModal: () => set({ authModalOpen: false, error: null }),

  refreshOnlineStatus: () => {
    const online = typeof navigator !== 'undefined' ? navigator.onLine : true;
    set({ isOnline: online, pendingSyncCount: getPendingSyncCount() });
    if (online && get().profile) {
      void flushSyncQueue().then(() => {
        set({ pendingSyncCount: getPendingSyncCount() });
      });
    }
  },

  setLastModule: (mod) => {
    const theme = get().theme;
    writeLocalPrefs({ lastModule: mod, theme });
    set({ lastModule: mod });

    const prof = get().profile;
    if (prof) {
      const updated: UserProfile = { ...prof, last_module: mod };
      saveOfflineProfile(updated);
      set({ profile: updated });
      const sb = getSupabase();
      if (sb && navigator.onLine) {
        sb.from('profiles').update({ last_module: mod, updated_at: new Date().toISOString() }).eq('id', prof.id).then(() => {});
      }
    }
  },

  setTheme: (theme) => {
    const lastModule = get().lastModule;
    writeLocalPrefs({ lastModule, theme });
    set({ theme });
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('dark', theme === 'dark');
    }
    const prof = get().profile;
    if (prof) {
      const updated: UserProfile = { ...prof, theme };
      saveOfflineProfile(updated);
      set({ profile: updated });
      const sb = getSupabase();
      if (sb && navigator.onLine) {
        sb.from('profiles').update({ theme, updated_at: new Date().toISOString() }).eq('id', prof.id).then(() => {});
      }
    }
  },

  toggleTheme: () => {
    get().setTheme(get().theme === 'dark' ? 'light' : 'dark');
  },

  initialize: async () => {
    // Apply theme right away
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('dark', get().theme === 'dark');
    }

    if (!isSupabaseConfigured()) {
      set({ status: 'unconfigured' });
      return;
    }

    const offlineProfile = loadOfflineProfile();
    if (offlineProfile) {
      // Offline-first: immediately let previously authenticated user in without blocking on network
      touchLastActive();
      setSyncUserId(offlineProfile.id);
      set({
        profile: offlineProfile,
        lastModule: offlineProfile.last_module || get().lastModule,
        theme: offlineProfile.theme || get().theme,
        status: navigator.onLine ? 'authenticated' : 'offline_authenticated',
      });
      if (typeof document !== 'undefined') {
        document.documentElement.classList.toggle('dark', (offlineProfile.theme || get().theme) === 'dark');
      }
    }

    if (!navigator.onLine) {
      if (!offlineProfile) set({ status: 'unauthenticated' });
      return;
    }

    const sb = getSupabase();
    if (!sb) return;

    try {
      const { data: sessionData } = await sb.auth.getSession();
      const user = sessionData?.session?.user;
      if (!user) {
        if (!offlineProfile) {
          set({ status: 'unauthenticated', profile: null });
          setSyncUserId(null);
        }
        return;
      }

      const { data: profData } = await sb
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .maybeSingle();

      if (profData) {
        const profile: UserProfile = {
          id: profData.id,
          email: profData.email || user.email || '',
          username: profData.username,
          display_name: profData.display_name || profData.username,
          last_module: profData.last_module === 'finance' ? 'finance' : 'payesh',
          theme: profData.theme === 'dark' ? 'dark' : 'light',
        };
        saveOfflineProfile(profile);
        writeLocalPrefs({ lastModule: profile.last_module, theme: profile.theme });
        if (typeof document !== 'undefined') {
          document.documentElement.classList.toggle('dark', profile.theme === 'dark');
        }
        setSyncUserId(profile.id);
        set({
          profile,
          status: 'authenticated',
          lastModule: profile.last_module,
          theme: profile.theme,
        });
        await Promise.all([waitForStoreHydration(), initSyncStorage()]);
        await get().syncNow();
        bindRealtime(profile.id);
      } else {
        // Create fallback profile if missing
        const fallbackUsername = normalizeUsername((user.email || 'user').split('@')[0]) || `user_${user.id.slice(0, 6)}`;
        const { data: inserted } = await sb
          .from('profiles')
          .upsert({
            id: user.id,
            email: user.email || '',
            username: fallbackUsername,
            display_name: fallbackUsername,
            last_module: get().lastModule,
            theme: get().theme,
          })
          .select()
          .maybeSingle();

        if (inserted) {
          const profile: UserProfile = {
            id: inserted.id,
            email: inserted.email,
            username: inserted.username,
            display_name: inserted.display_name,
            last_module: inserted.last_module,
            theme: inserted.theme,
          };
          saveOfflineProfile(profile);
          setSyncUserId(profile.id);
          set({ profile, status: 'authenticated' });
          await Promise.all([waitForStoreHydration(), initSyncStorage()]);
          await get().syncNow();
          bindRealtime(profile.id);
        }
      }
    } catch (err) {
      console.warn('Auth init offline fallback:', err);
      if (!offlineProfile) {
        set({ status: 'unauthenticated' });
      } else {
        set({ status: 'offline_authenticated' });
      }
    }
  },

  signIn: async (email, password) => {
    const sb = getSupabase();
    if (!sb) return { ok: false, error: 'تنظیمات Supabase در فایل config.js وارد نشده است.' };

    set({ error: null });
    try {
      const { data, error } = await sb.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) {
        const msg = error.message.includes('Invalid login')
          ? 'ایمیل یا رمز عبور اشتباه است.'
          : error.message;
        set({ error: msg });
        return { ok: false, error: msg };
      }
      const user = data.user;
      if (!user) return { ok: false, error: 'خطا در دریافت اطلاعات کاربر.' };

      const { data: profData } = await sb
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .maybeSingle();

      const profile: UserProfile = profData
        ? {
            id: profData.id,
            email: profData.email || user.email || '',
            username: profData.username,
            display_name: profData.display_name || profData.username,
            last_module: profData.last_module === 'finance' ? 'finance' : 'payesh',
            theme: profData.theme === 'dark' ? 'dark' : 'light',
          }
        : {
            id: user.id,
            email: user.email || '',
            username: normalizeUsername((user.email || 'user').split('@')[0]) || `u_${user.id.slice(0, 6)}`,
            display_name: (user.email || 'کاربر').split('@')[0],
            last_module: get().lastModule,
            theme: get().theme,
          };

      saveOfflineProfile(profile);
      writeLocalPrefs({ lastModule: profile.last_module, theme: profile.theme });
      if (typeof document !== 'undefined') {
        document.documentElement.classList.toggle('dark', profile.theme === 'dark');
      }
      setSyncUserId(profile.id);
      set({
        profile,
        status: 'authenticated',
        lastModule: profile.last_module,
        theme: profile.theme,
        authModalOpen: false,
      });

      await Promise.all([waitForStoreHydration(), initSyncStorage()]);
      await get().syncNow();
      bindRealtime(profile.id);
      return { ok: true };
    } catch (err) {
      const msg = String((err as Error)?.message || 'خطا در اتصال به سرور.');
      set({ error: msg });
      return { ok: false, error: msg };
    }
  },

  signUp: async (email, password, username, displayName) => {
    const sb = getSupabase();
    if (!sb) return { ok: false, error: 'تنظیمات Supabase در فایل config.js وارد نشده است.' };

    const cleanUsername = normalizeUsername(username);
    if (cleanUsername.length < 3) {
      const msg = 'یوزرنیم باید حداقل ۳ حرف انگلیسی یا عدد باشد (مثلاً sadegh یا zeynab).';
      set({ error: msg });
      return { ok: false, error: msg };
    }

    set({ error: null });
    try {
      const { data, error } = await sb.auth.signUp({
        email: email.trim(),
        password,
      });
      if (error) {
        set({ error: error.message });
        return { ok: false, error: error.message };
      }

      const user = data.user;
      if (!user) return { ok: false, error: 'حساب ساخته شد، اما نیاز به تایید ایمیل است.' };

      const profile: UserProfile = {
        id: user.id,
        email: email.trim(),
        username: cleanUsername,
        display_name: displayName.trim() || cleanUsername,
        last_module: get().lastModule,
        theme: get().theme,
      };

      const { error: profErr } = await sb.from('profiles').upsert({
        id: profile.id,
        email: profile.email,
        username: profile.username,
        display_name: profile.display_name,
        last_module: profile.last_module,
        theme: profile.theme,
      });

      if (profErr) {
        const msg = profErr.message.includes('duplicate')
          ? 'این یوزرنیم قبلاً ثبت شده است. یوزرنیم دیگری انتخاب کنید.'
          : profErr.message;
        set({ error: msg });
        return { ok: false, error: msg };
      }

      saveOfflineProfile(profile);
      setSyncUserId(profile.id);
      set({
        profile,
        status: 'authenticated',
        authModalOpen: false,
      });

      // Push any existing local Payesh data to the newly created cloud account
      await get().pushLocalBackupToCloud();
      bindRealtime(profile.id);
      return { ok: true };
    } catch (err) {
      const msg = String((err as Error)?.message || 'خطا در ساخت حساب کاربری.');
      set({ error: msg });
      return { ok: false, error: msg };
    }
  },

  signOut: async () => {
    stopRealtimeSync();
    if (fallbackSyncTimer !== null) {
      window.clearTimeout(fallbackSyncTimer);
      fallbackSyncTimer = null;
    }
    const sb = getSupabase();
    try {
      if (sb && navigator.onLine) {
        await sb.auth.signOut();
      }
    } catch {
      // ignore
    }
    saveOfflineProfile(null);
    setSyncUserId(null);
    set({
      profile: null,
      status: isSupabaseConfigured() ? 'unauthenticated' : 'unconfigured',
    });
  },

  pushLocalBackupToCloud: async () => {
    const res = await get().forcePushLocalToCloud();
    return res.ok;
  },

  forcePushLocalToCloud: async () => {
    const prof = get().profile;
    if (!prof) return { ok: false, message: 'ابتدا وارد حساب کاربری شوید.' };
    if (!navigator.onLine) return { ok: false, message: 'اینترنت قطع است؛ امکان ارسال اجباری وجود ندارد.' };
    const st = useAppStore.getState();
    set({ isSyncing: true });
    try {
      const res = await pushFullSnapshotToCloud(
        prof.id,
        {
          categories: st.categories,
          workDomains: st.workDomains || DEFAULT_WORK_DOMAINS,
          domainWrappers: st.domainWrappers || DEFAULT_DOMAIN_WRAPPERS,
          weeklyRoutines: st.weeklyRoutines,
          savedFilters: st.savedFilters,
          annualProjects: st.annualProjects,
          annualStartDate: st.annualStartDate,
          selectedYear: st.selectedYear || 1405,
          isEffectiveTimeMode: st.isEffectiveTimeMode,
          plannerColorMode: st.plannerColorMode,
          tasks: st.tasks,
          dayPlans: st.dayPlans,
          segments: st.segments || [],
        },
        { forceFreshTimestamps: true, markMissingAsDeleted: true }
      );
      if (!res.ok) {
        return { ok: false, message: `خطا در ارسال کامل به سرور: ${res.error || 'نامشخص'}` };
      }
      // Stamp the pushed timestamp onto local records so future merges stay consistent
      if (res.pushedIso) {
        const ts = res.pushedIso;
        runWithoutCloudSync(() => {
          useAppStore.setState((cur) => {
            const nextDays: typeof cur.dayPlans = {};
            Object.entries(cur.dayPlans || {}).forEach(([d, p]) => {
              nextDays[d] = { ...p, updatedAt: ts };
            });
            return {
              tasks: cur.tasks.map((t) => ({ ...t, updatedAt: ts })),
              dayPlans: nextDays,
              segments: (cur.segments || []).map((s) => ({ ...s, updatedAt: ts })),
            };
          });
        });
      }
      await advanceCursorToLatestRev(prof.id);
      touchLastActive();
      return { ok: true, message: 'نسخه همین دستگاه به‌عنوان آخرین نسخه در ابر ثبت شد.' };
    } finally {
      set({ isSyncing: false, pendingSyncCount: getPendingSyncCount() });
    }
  },

  forcePullCloudToLocal: async () => {
    const prof = get().profile;
    if (!prof) return { ok: false, message: 'ابتدا وارد حساب کاربری شوید.' };
    if (!navigator.onLine) return { ok: false, message: 'اینترنت قطع است.' };
    set({ isSyncing: true });
    try {
      const cloud = await pullFullSnapshotFromCloud(prof.id);
      if (!cloud) return { ok: false, message: 'خطا در دریافت اطلاعات از سرور.' };
      if (cloud.empty) return { ok: false, message: 'هیچ داده‌ای روی سرور ذخیره نشده است.' };
      const cloudData = cloud as PulledCloudResult;
      await clearSyncQueues();
      runWithoutCloudSync(() => {
        useAppStore.setState({
          categories: cloudData.categories,
          workDomains: cloudData.workDomains.length > 0 ? cloudData.workDomains : DEFAULT_WORK_DOMAINS,
          domainWrappers: cloudData.domainWrappers.length > 0 ? cloudData.domainWrappers : DEFAULT_DOMAIN_WRAPPERS,
          weeklyRoutines: cloudData.weeklyRoutines,
          savedFilters: cloudData.savedFilters,
          annualProjects: cloudData.annualProjects,
          annualStartDate: cloudData.annualStartDate,
          selectedYear: cloudData.selectedYear,
          isEffectiveTimeMode: cloudData.isEffectiveTimeMode,
          plannerColorMode: cloudData.plannerColorMode,
          tasks: cloudData.tasks,
          dayPlans: cloudData.dayPlans,
          segments: cloudData.segments,
        });
      });
      await advanceCursorToLatestRev(prof.id);
      touchLastActive();
      return { ok: true, message: 'نسخه ابری جایگزین اطلاعات این دستگاه شد.' };
    } finally {
      set({ isSyncing: false, pendingSyncCount: getPendingSyncCount() });
    }
  },

  syncCatchUp: async () => {
    const prof = get().profile;
    if (!prof || !navigator.onLine || get().isSyncing) return;
    await Promise.all([waitForStoreHydration(), initSyncStorage()]);
    await flushSyncQueue();
    const res = await pullEventsSinceRev(prof.id, applyRemoteSyncEvent);
    if (!res.supported) {
      await get().syncNow();
    } else if (res.appliedCount > 0) {
      touchLastActive();
    }
  },

  syncNow: async () => {
    const prof = get().profile;
    if (!prof) return { ok: false, message: 'ابتدا وارد حساب کاربری شوید.' };
    if (!navigator.onLine) {
      set({ status: 'offline_authenticated' });
      return { ok: false, message: 'اینترنت قطع است؛ تغییرات در صف ذخیره شدند.' };
    }

    await Promise.all([waitForStoreHydration(), initSyncStorage()]);
    set({ isSyncing: true });
    try {
      // 1. Flush pending Payesh & Finance offline changes first
      const [flushRes] = await Promise.all([flushSyncQueue(), flushFinanceQueue()]);

      // 2. Pull cloud snapshot with updated_at metadata & tombstones
      const cloud = await pullFullSnapshotFromCloud(prof.id);
      if (!cloud) {
        return {
          ok: false,
          message: flushRes.lastError
            ? `خطا در ارتباط با سرور: ${flushRes.lastError}`
            : 'خطا در ارتباط با سرور.',
        };
      }

      const st = useAppStore.getState();

      if (cloud.empty) {
        if (st.tasks.length > 0 || st.categories.length > 0 || Object.keys(st.dayPlans).length > 0) {
          const pushed = await get().forcePushLocalToCloud();
          return pushed;
        }
        return { ok: true, message: 'داده‌های دستگاه با حساب ابری همگام شد.' };
      }

      const cloudData = cloud as PulledCloudResult;

      // 3. True two-way record-level merge (prevents one device wiping another & propagates deletes!)
      const { merged, tasksToPush, daysToPush, segmentsToPush, stats } = mergeSnapshots(
        {
          categories: st.categories,
          workDomains: st.workDomains || DEFAULT_WORK_DOMAINS,
          domainWrappers: st.domainWrappers || DEFAULT_DOMAIN_WRAPPERS,
          weeklyRoutines: st.weeklyRoutines,
          savedFilters: st.savedFilters,
          annualProjects: st.annualProjects,
          annualStartDate: st.annualStartDate,
          selectedYear: st.selectedYear || 1405,
          isEffectiveTimeMode: st.isEffectiveTimeMode,
          plannerColorMode: st.plannerColorMode,
          tasks: st.tasks,
          dayPlans: st.dayPlans,
          segments: st.segments || [],
        },
        cloudData
      );

      // 4. Apply merged result without echoing everything back
      runWithoutCloudSync(() => {
        useAppStore.setState({
          categories: merged.categories,
          workDomains: merged.workDomains.length > 0 ? merged.workDomains : DEFAULT_WORK_DOMAINS,
          domainWrappers: merged.domainWrappers.length > 0 ? merged.domainWrappers : DEFAULT_DOMAIN_WRAPPERS,
          weeklyRoutines: merged.weeklyRoutines,
          savedFilters: merged.savedFilters,
          annualProjects: merged.annualProjects,
          annualStartDate: merged.annualStartDate,
          selectedYear: merged.selectedYear,
          isEffectiveTimeMode: merged.isEffectiveTimeMode,
          plannerColorMode: merged.plannerColorMode,
          tasks: merged.tasks,
          dayPlans: merged.dayPlans,
          segments: merged.segments,
        });
      });

      // 5. Push ONLY locally newer / cloud-missing records back up
      let pushError: string | undefined = flushRes.lastError;
      if (tasksToPush.length > 0 || daysToPush.length > 0 || segmentsToPush.length > 0) {
        tasksToPush.forEach((t) => enqueueSync({ type: 'task_upsert', id: t.id, data: t }));
        daysToPush.forEach((d) => enqueueSync({ type: 'day_upsert', date: d.date, data: d.data }));
        segmentsToPush.forEach((s) => enqueueSync({ type: 'segment_upsert', id: s.id, data: s }));
        const postFlush = await flushSyncQueue();
        if (!postFlush.ok) pushError = postFlush.lastError;
      }

      await advanceCursorToLatestRev(prof.id);
      touchLastActive();
      set({ status: 'authenticated', pendingSyncCount: getPendingSyncCount() });
      if (pushError) {
        return { ok: false, message: `بخشی از تغییرات ارسال نشد: ${pushError}` };
      }
      const msg =
        stats.pushedLocalTasks > 0 || stats.pushedLocalDays > 0
          ? `ادغام دوطرفه انجام شد (${stats.pushedLocalTasks} تسک و ${stats.pushedLocalDays} روز محلی حفظ و ارسال شد).`
          : 'همگام‌سازی دوطرفه با موفقیت انجام شد.';
      return { ok: true, message: msg };
    } finally {
      set({ isSyncing: false, pendingSyncCount: getPendingSyncCount() });
    }
  },

  clearOfflineCacheAndRefetch: async () => {
    const prof = get().profile;
    await clearSyncQueues();
    await idbRemove('daily-planner-storage-v2');
    await idbRemove('payesh-finance-storage-v1');
    try {
      localStorage.removeItem('daily-planner-storage-v2');
    } catch {
      // ignore
    }

    if (prof && navigator.onLine) {
      set({ isSyncing: true });
      try {
        const cloud = await pullFullSnapshotFromCloud(prof.id);
        if (cloud && !cloud.empty) {
          const cloudData = cloud as PulledCloudResult;
          runWithoutCloudSync(() => {
            useAppStore.setState({
              categories: cloudData.categories,
              workDomains: cloudData.workDomains.length > 0 ? cloudData.workDomains : DEFAULT_WORK_DOMAINS,
              domainWrappers: cloudData.domainWrappers.length > 0 ? cloudData.domainWrappers : DEFAULT_DOMAIN_WRAPPERS,
              weeklyRoutines: cloudData.weeklyRoutines,
              savedFilters: cloudData.savedFilters,
              annualProjects: cloudData.annualProjects,
              annualStartDate: cloudData.annualStartDate,
              selectedYear: cloudData.selectedYear,
              isEffectiveTimeMode: cloudData.isEffectiveTimeMode,
              plannerColorMode: cloudData.plannerColorMode,
              tasks: cloudData.tasks,
              dayPlans: cloudData.dayPlans,
              segments: cloudData.segments,
            });
          });
        }
        return { ok: true, message: 'حافظه آفلاین پاک شد و آخرین نسخه از ابر دریافت شد.' };
      } finally {
        set({ isSyncing: false, pendingSyncCount: getPendingSyncCount() });
      }
    }
    return { ok: true, message: 'حافظه آفلاین دستگاه پاک‌سازی شد.' };
  },

  updateDisplayName: async (displayName) => {
    const prof = get().profile;
    if (!prof) return { ok: false, error: 'وارد حساب نشده‌اید.' };
    const clean = displayName.trim();
    if (!clean) return { ok: false, error: 'نام نمایشی نمی‌تواند خالی باشد.' };

    const updated: UserProfile = { ...prof, display_name: clean };
    saveOfflineProfile(updated);
    set({ profile: updated });

    const sb = getSupabase();
    if (sb && navigator.onLine) {
      const { error } = await sb.from('profiles').update({ display_name: clean }).eq('id', prof.id);
      if (error) return { ok: false, error: error.message };
    }
    return { ok: true };
  },
}));

// Keep pendingSyncCount and realtimeStatus reactive in store
if (typeof window !== 'undefined') {
  subscribePendingSyncCount((count) => {
    useAuthStore.setState({ pendingSyncCount: count });
  });
  subscribeRealtimeStatus((realtimeStatus) => {
    useAuthStore.setState({ realtimeStatus });
  });
}
