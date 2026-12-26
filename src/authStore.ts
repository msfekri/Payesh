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
  flushFinanceQueue,
  getPendingSyncCount,
  clearSyncQueues,
  subscribePendingSyncCount,
} from './lib/syncQueue';
import {
  listCloudSnapshots,
  saveCloudSnapshot,
  downloadCloudSnapshot,
  deleteCloudSnapshot,
  AUTO_BACKUP_INTERVAL_MS,
  type CloudSnapshotMeta,
  type PayeshSnapshotData,
  type SnapshotKind,
} from './lib/snapshotSync';
import {
  useAppStore,
  waitForStoreHydration,
  DEFAULT_WORK_DOMAINS,
  DEFAULT_DOMAIN_WRAPPERS,
} from './store';
import {
  safeAuthStorage,
  idbRemove,
  ensurePersistentStorage,
  allowNextEmptyStorageOverwrite,
} from './lib/safeStorage';

const LOCAL_PREFS_KEY = 'payesh-local-prefs-v1';

interface LocalPrefs {
  lastModule: 'payesh' | 'finance';
  theme: 'light' | 'dark';
  lastSavedSnapshotAt?: string | null;
  lastAutoSnapshotAt?: string | null;
  lastRestoredSnapshotAt?: string | null;
}

function readLocalPrefs(): LocalPrefs {
  try {
    const raw = safeAuthStorage.getItem(LOCAL_PREFS_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      return {
        lastModule: p.lastModule === 'finance' ? 'finance' : 'payesh',
        theme: p.theme === 'dark' ? 'dark' : 'light',
        lastSavedSnapshotAt: p.lastSavedSnapshotAt || null,
        lastAutoSnapshotAt: p.lastAutoSnapshotAt || null,
        lastRestoredSnapshotAt: p.lastRestoredSnapshotAt || null,
      };
    }
  } catch {
    // ignore
  }
  return {
    lastModule: 'payesh',
    theme: 'light',
    lastSavedSnapshotAt: null,
    lastAutoSnapshotAt: null,
    lastRestoredSnapshotAt: null,
  };
}

function writeLocalPrefs(prefs: LocalPrefs) {
  safeAuthStorage.setItem(LOCAL_PREFS_KEY, JSON.stringify(prefs));
}

function getCurrentPayeshSnapshot(): PayeshSnapshotData {
  const st = useAppStore.getState();
  return {
    categories: st.categories || [],
    workDomains: st.workDomains || DEFAULT_WORK_DOMAINS,
    domainWrappers: st.domainWrappers || DEFAULT_DOMAIN_WRAPPERS,
    weeklyRoutines: st.weeklyRoutines || [],
    savedFilters: st.savedFilters || [],
    annualProjects: st.annualProjects || [],
    annualStartDate: st.annualStartDate || null,
    selectedYear: st.selectedYear || 1405,
    isEffectiveTimeMode: Boolean(st.isEffectiveTimeMode),
    plannerColorMode: st.plannerColorMode || 'category',
    tasks: st.tasks || [],
    dayPlans: st.dayPlans || {},
    segments: st.segments || [],
  };
}

let autoBackupInFlight = false;

export type AuthStatus =
  | 'initializing'
  | 'authenticated'
  | 'offline_authenticated'
  | 'unauthenticated'
  | 'unconfigured';

interface AuthState {
  status: AuthStatus;
  profile: UserProfile | null;
  lastModule: 'payesh' | 'finance';
  theme: 'light' | 'dark';
  isOnline: boolean;
  isStoragePersistent: boolean;
  pendingSyncCount: number; // Shared Finance wallet offline ops only
  authModalOpen: boolean;
  authModalTab: SnapshotKind;
  authModalQuickMode: boolean;
  error: string | null;

  // Two-category cloud backups for Payesh (manual up to 20, auto last 5)
  snapshots: CloudSnapshotMeta[];
  hasLegacySnapshot: boolean;
  isLoadingSnapshots: boolean;
  isSavingSnapshot: boolean;
  isRestoringSnapshot: boolean;
  lastSavedSnapshotAt: string | null;
  lastAutoSnapshotAt: string | null;
  lastRestoredSnapshotAt: string | null;

  initialize: () => Promise<void>;
  openAuthModal: (options?: { tab?: SnapshotKind; quick?: boolean }) => void;
  closeAuthModal: () => void;
  setAuthModalTab: (tab: SnapshotKind) => void;
  setLastModule: (mod: 'payesh' | 'finance') => void;
  setTheme: (theme: 'light' | 'dark') => void;
  toggleTheme: () => void;
  signIn: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  signUp: (
    email: string,
    password: string,
    username: string,
    displayName: string
  ) => Promise<{ ok: boolean; error?: string }>;
  signOut: () => Promise<void>;
  updateDisplayName: (displayName: string) => Promise<{ ok: boolean; error?: string }>;
  refreshOnlineStatus: () => void;

  // Manual & Auto backup operations
  fetchSnapshots: () => Promise<{ ok: boolean; error?: string }>;
  saveSnapshotToCloud: (
    name?: string,
    note?: string
  ) => Promise<{ ok: boolean; message: string; meta?: CloudSnapshotMeta }>;
  maybeRunHourlyAutoBackup: () => Promise<boolean>;
  restoreSnapshotFromCloud: (snapshotId: string) => Promise<{ ok: boolean; message: string }>;
  downloadSnapshotJson: (snapshotId: string) => Promise<{ ok: boolean; message: string }>;
  removeSnapshotFromCloud: (snapshotId: string) => Promise<{ ok: boolean; message: string }>;
  clearOfflineCacheAndRefetch: () => Promise<{ ok: boolean; message: string }>;
}

const initialPrefs = readLocalPrefs();

export const useAuthStore = create<AuthState>((set, get) => ({
  status: isSupabaseConfigured() ? 'initializing' : 'unconfigured',
  profile: null,
  lastModule: initialPrefs.lastModule,
  theme: initialPrefs.theme,
  isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
  isStoragePersistent: false,
  pendingSyncCount: getPendingSyncCount(),
  authModalOpen: false,
  authModalTab: 'manual',
  authModalQuickMode: false,
  error: null,

  snapshots: [],
  hasLegacySnapshot: false,
  isLoadingSnapshots: false,
  isSavingSnapshot: false,
  isRestoringSnapshot: false,
  lastSavedSnapshotAt: initialPrefs.lastSavedSnapshotAt || null,
  lastAutoSnapshotAt: initialPrefs.lastAutoSnapshotAt || null,
  lastRestoredSnapshotAt: initialPrefs.lastRestoredSnapshotAt || null,

  openAuthModal: (options) => {
    set({
      authModalOpen: true,
      authModalTab: options?.tab || 'manual',
      authModalQuickMode: Boolean(options?.quick),
      error: null,
    });
    if (get().profile && navigator.onLine) {
      void get().fetchSnapshots();
    }
  },
  closeAuthModal: () => set({ authModalOpen: false, authModalQuickMode: false, error: null }),
  setAuthModalTab: (tab) => set({ authModalTab: tab }),

  refreshOnlineStatus: () => {
    const online = typeof navigator !== 'undefined' ? navigator.onLine : true;
    set({ isOnline: online, pendingSyncCount: getPendingSyncCount() });
    if (online && get().profile) {
      void flushFinanceQueue().then(() => {
        set({ pendingSyncCount: getPendingSyncCount() });
      });
    }
  },

  setLastModule: (mod) => {
    const s = get();
    writeLocalPrefs({
      lastModule: mod,
      theme: s.theme,
      lastSavedSnapshotAt: s.lastSavedSnapshotAt,
      lastAutoSnapshotAt: s.lastAutoSnapshotAt,
      lastRestoredSnapshotAt: s.lastRestoredSnapshotAt,
    });
    set({ lastModule: mod });

    const prof = s.profile;
    if (prof) {
      const updated: UserProfile = { ...prof, last_module: mod };
      saveOfflineProfile(updated);
      set({ profile: updated });
      const sb = getSupabase();
      if (sb && navigator.onLine) {
        sb.from('profiles')
          .update({ last_module: mod, updated_at: new Date().toISOString() })
          .eq('id', prof.id)
          .then(() => {});
      }
    }
  },

  setTheme: (theme) => {
    const s = get();
    writeLocalPrefs({
      lastModule: s.lastModule,
      theme,
      lastSavedSnapshotAt: s.lastSavedSnapshotAt,
      lastAutoSnapshotAt: s.lastAutoSnapshotAt,
      lastRestoredSnapshotAt: s.lastRestoredSnapshotAt,
    });
    set({ theme });
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('dark', theme === 'dark');
    }
    const prof = s.profile;
    if (prof) {
      const updated: UserProfile = { ...prof, theme };
      saveOfflineProfile(updated);
      set({ profile: updated });
      const sb = getSupabase();
      if (sb && navigator.onLine) {
        sb.from('profiles')
          .update({ theme, updated_at: new Date().toISOString() })
          .eq('id', prof.id)
          .then(() => {});
      }
    }
  },

  toggleTheme: () => {
    get().setTheme(get().theme === 'dark' ? 'light' : 'dark');
  },

  initialize: async () => {
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('dark', get().theme === 'dark');
    }

    // Request persistent storage immediately so Android Chrome protects IndexedDB & TinyASR models!
    void ensurePersistentStorage().then((isStoragePersistent) => {
      set({ isStoragePersistent });
    });

    if (!isSupabaseConfigured()) {
      set({ status: 'unconfigured' });
      return;
    }

    await initSyncStorage();

    const offlineProfile = loadOfflineProfile();
    if (offlineProfile) {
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
        writeLocalPrefs({
          lastModule: profile.last_module,
          theme: profile.theme,
          lastSavedSnapshotAt: get().lastSavedSnapshotAt,
          lastAutoSnapshotAt: get().lastAutoSnapshotAt,
          lastRestoredSnapshotAt: get().lastRestoredSnapshotAt,
        });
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
        void flushFinanceQueue();
        void get().maybeRunHourlyAutoBackup();
      } else {
        const fallbackUsername =
          normalizeUsername((user.email || 'user').split('@')[0]) || `user_${user.id.slice(0, 6)}`;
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
          void flushFinanceQueue();
          void get().maybeRunHourlyAutoBackup();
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
      writeLocalPrefs({
        lastModule: profile.last_module,
        theme: profile.theme,
        lastSavedSnapshotAt: get().lastSavedSnapshotAt,
        lastAutoSnapshotAt: get().lastAutoSnapshotAt,
        lastRestoredSnapshotAt: get().lastRestoredSnapshotAt,
      });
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

      await get().fetchSnapshots();
      void flushFinanceQueue();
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
      });

      await waitForStoreHydration();
      const st = useAppStore.getState();
      if (st.tasks.length > 0 || Object.keys(st.dayPlans || {}).length > 0) {
        await get().saveSnapshotToCloud('نسخه اولیه هنگام ثبت‌نام');
      } else {
        await get().fetchSnapshots();
      }
      return { ok: true };
    } catch (err) {
      const msg = String((err as Error)?.message || 'خطا در ساخت حساب کاربری.');
      set({ error: msg });
      return { ok: false, error: msg };
    }
  },

  signOut: async () => {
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
      snapshots: [],
      hasLegacySnapshot: false,
      status: isSupabaseConfigured() ? 'unauthenticated' : 'unconfigured',
    });
  },

  fetchSnapshots: async () => {
    const prof = get().profile;
    if (!prof) return { ok: false, error: 'ابتدا وارد حساب کاربری شوید.' };
    if (!navigator.onLine) return { ok: false, error: 'اینترنت قطع است.' };

    set({ isLoadingSnapshots: true });
    try {
      const res = await listCloudSnapshots(prof.id);
      if (res.ok) {
        set({ snapshots: res.snapshots, hasLegacySnapshot: res.hasLegacy });
        return { ok: true };
      }
      return { ok: false, error: res.error };
    } finally {
      set({ isLoadingSnapshots: false });
    }
  },

  saveSnapshotToCloud: async (name = '', note = '') => {
    const prof = get().profile;
    if (!prof) return { ok: false, message: 'ابتدا وارد حساب کاربری شوید.' };
    if (!navigator.onLine) {
      return { ok: false, message: 'اینترنت قطع است؛ برای ذخیره نسخه در ابر آنلاین شوید.' };
    }

    await waitForStoreHydration();
    set({ isSavingSnapshot: true });
    try {
      const snapshot = getCurrentPayeshSnapshot();
      const res = await saveCloudSnapshot(prof.id, snapshot, {
        kind: 'manual',
        name,
        note,
      });
      if (!res.ok || !res.meta) {
        return { ok: false, message: `خطا در ذخیره نسخه: ${res.error || 'نامشخص'}` };
      }
      const savedAt = res.meta.createdAt;
      writeLocalPrefs({
        lastModule: get().lastModule,
        theme: get().theme,
        lastSavedSnapshotAt: savedAt,
        lastAutoSnapshotAt: get().lastAutoSnapshotAt,
        lastRestoredSnapshotAt: get().lastRestoredSnapshotAt,
      });
      set((cur) => {
        const manuals = [res.meta!, ...cur.snapshots.filter((x) => x.kind === 'manual' && x.id !== res.meta!.id)].slice(0, 20);
        const autos = cur.snapshots.filter((x) => x.kind === 'auto');
        return {
          lastSavedSnapshotAt: savedAt,
          snapshots: [...manuals, ...autos].sort(
            (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)
          ),
        };
      });
      void ensurePersistentStorage();
      touchLastActive();
      return { ok: true, message: 'بک‌آپ دستی با موفقیت در ابر ذخیره شد.', meta: res.meta };
    } finally {
      set({ isSavingSnapshot: false });
    }
  },

  /**
   * Automatic hourly backup: ONLY runs when the user opens or returns to the app,
   * at least 1 hour has passed since the last auto backup, AND local Payesh data is non-empty!
   * Keeps only the 5 latest automatic backups — NEVER touches manual backups.
   */
  maybeRunHourlyAutoBackup: async () => {
    if (autoBackupInFlight) return false;
    const prof = get().profile;
    if (!prof || typeof navigator === 'undefined' || !navigator.onLine) return false;

    const lastAutoIso = get().lastAutoSnapshotAt;
    const lastAutoMs = lastAutoIso ? Date.parse(lastAutoIso) : 0;
    if (lastAutoMs && Date.now() - lastAutoMs < AUTO_BACKUP_INTERVAL_MS) {
      return false;
    }

    autoBackupInFlight = true;
    try {
      await waitForStoreHydration();
      const snapshot = getCurrentPayeshSnapshot();
      const hasRealData =
        (Array.isArray(snapshot.tasks) && snapshot.tasks.length > 0) ||
        Object.keys(snapshot.dayPlans || {}).length > 0;
      if (!hasRealData) {
        return false; // Safety guard: never auto-backup an empty state!
      }

      const res = await saveCloudSnapshot(prof.id, snapshot, { kind: 'auto' });
      if (!res.ok || !res.meta) return false;

      const savedAt = res.meta.createdAt;
      writeLocalPrefs({
        lastModule: get().lastModule,
        theme: get().theme,
        lastSavedSnapshotAt: get().lastSavedSnapshotAt,
        lastAutoSnapshotAt: savedAt,
        lastRestoredSnapshotAt: get().lastRestoredSnapshotAt,
      });
      set((cur) => {
        const autos = [res.meta!, ...cur.snapshots.filter((x) => x.kind === 'auto' && x.id !== res.meta!.id)].slice(0, 5);
        const manuals = cur.snapshots.filter((x) => x.kind === 'manual');
        return {
          lastAutoSnapshotAt: savedAt,
          snapshots: [...manuals, ...autos].sort(
            (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)
          ),
        };
      });
      return true;
    } catch {
      return false;
    } finally {
      autoBackupInFlight = false;
    }
  },

  restoreSnapshotFromCloud: async (snapshotId: string) => {
    const prof = get().profile;
    if (!prof) return { ok: false, message: 'ابتدا وارد حساب کاربری شوید.' };
    if (!navigator.onLine) return { ok: false, message: 'اینترنت قطع است.' };

    await waitForStoreHydration();
    set({ isRestoringSnapshot: true });
    try {
      const res = await downloadCloudSnapshot(prof.id, snapshotId);
      if (!res.ok || !res.snapshot) {
        return { ok: false, message: res.error || 'خطا در دریافت نسخه از ابر.' };
      }
      const snap = res.snapshot;
      useAppStore.setState({
        categories: snap.categories || [],
        workDomains:
          Array.isArray(snap.workDomains) && snap.workDomains.length > 0
            ? snap.workDomains
            : DEFAULT_WORK_DOMAINS,
        domainWrappers:
          Array.isArray(snap.domainWrappers) && snap.domainWrappers.length > 0
            ? snap.domainWrappers
            : DEFAULT_DOMAIN_WRAPPERS,
        weeklyRoutines: snap.weeklyRoutines || [],
        savedFilters: snap.savedFilters || [],
        annualProjects: snap.annualProjects || [],
        annualStartDate: snap.annualStartDate || null,
        selectedYear: snap.selectedYear || 1405,
        isEffectiveTimeMode: Boolean(snap.isEffectiveTimeMode),
        plannerColorMode: snap.plannerColorMode || 'category',
        tasks: snap.tasks || [],
        dayPlans: snap.dayPlans || {},
        segments: snap.segments || [],
      });

      const restoredAt = res.meta?.createdAt || new Date().toISOString();
      writeLocalPrefs({
        lastModule: get().lastModule,
        theme: get().theme,
        lastSavedSnapshotAt: get().lastSavedSnapshotAt,
        lastAutoSnapshotAt: get().lastAutoSnapshotAt,
        lastRestoredSnapshotAt: restoredAt,
      });
      set({ lastRestoredSnapshotAt: restoredAt });
      void ensurePersistentStorage();
      touchLastActive();
      return { ok: true, message: 'نسخه انتخاب‌شده با موفقیت جایگزین اطلاعات این دستگاه شد.' };
    } finally {
      set({ isRestoringSnapshot: false });
    }
  },

  downloadSnapshotJson: async (snapshotId: string) => {
    const prof = get().profile;
    if (!prof) return { ok: false, message: 'ابتدا وارد حساب کاربری شوید.' };
    if (!navigator.onLine) return { ok: false, message: 'اینترنت قطع است.' };

    const res = await downloadCloudSnapshot(prof.id, snapshotId);
    if (!res.ok || !res.snapshot) {
      return { ok: false, message: res.error || 'خطا در دانلود نسخه.' };
    }
    try {
      const jsonStr = JSON.stringify(res.snapshot, null, 2);
      const blob = new Blob([jsonStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const stamp = (res.meta?.createdAt || new Date().toISOString()).slice(0, 16).replace(/[:T]/g, '-');
      a.href = url;
      a.download = `payesh_${res.meta?.kind || 'manual'}_${stamp}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      return { ok: true, message: 'فایل JSON این نسخه دانلود شد.' };
    } catch {
      return { ok: false, message: 'خطا در ایجاد فایل دانلود.' };
    }
  },

  removeSnapshotFromCloud: async (snapshotId: string) => {
    const prof = get().profile;
    if (!prof) return { ok: false, message: 'ابتدا وارد حساب کاربری شوید.' };
    if (!navigator.onLine) return { ok: false, message: 'اینترنت قطع است.' };

    const res = await deleteCloudSnapshot(prof.id, snapshotId);
    if (!res.ok) {
      return { ok: false, message: `خطا در حذف نسخه: ${res.error || 'نامشخص'}` };
    }
    set((cur) => ({
      snapshots: cur.snapshots.filter((s) => s.id !== snapshotId),
    }));
    return { ok: true, message: 'نسخه از ابر حذف شد.' };
  },

  clearOfflineCacheAndRefetch: async () => {
    allowNextEmptyStorageOverwrite(true);
    try {
      await clearSyncQueues();
      await idbRemove('daily-planner-storage-v2');
      await idbRemove('payesh-finance-storage-v1');
      try {
        localStorage.removeItem('daily-planner-storage-v2');
      } catch {
        // ignore
      }
      set({ pendingSyncCount: getPendingSyncCount() });
      return {
        ok: true,
        message: 'حافظه آفلاین دستگاه پاک شد. برای بازگردانی پایش، یکی از نسخه‌های ابری را بازیابی کنید.',
      };
    } finally {
      window.setTimeout(() => allowNextEmptyStorageOverwrite(false), 1000);
    }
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

if (typeof window !== 'undefined') {
  subscribePendingSyncCount((count) => {
    useAuthStore.setState({ pendingSyncCount: count });
  });
}
