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
  pullFullSnapshotFromCloud,
  pushFullSnapshotToCloud,
  flushSyncQueue,
  getPendingSyncCount,
} from './lib/syncQueue';
import { useAppStore, runWithoutCloudSync, DEFAULT_WORK_DOMAINS, DEFAULT_DOMAIN_WRAPPERS } from './store';
import { safeAuthStorage } from './lib/safeStorage';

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
  pushLocalBackupToCloud: () => Promise<boolean>;
  updateDisplayName: (displayName: string) => Promise<{ ok: boolean; error?: string }>;
  refreshOnlineStatus: () => void;
}

const initialPrefs = readLocalPrefs();

export const useAuthStore = create<AuthState>((set, get) => ({
  status: isSupabaseConfigured() ? 'initializing' : 'unconfigured',
  profile: null,
  lastModule: initialPrefs.lastModule,
  theme: initialPrefs.theme,
  isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
  isSyncing: false,
  pendingSyncCount: getPendingSyncCount(),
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
        await get().syncNow();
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

      await get().syncNow();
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
      status: isSupabaseConfigured() ? 'unauthenticated' : 'unconfigured',
    });
  },

  pushLocalBackupToCloud: async () => {
    const prof = get().profile;
    if (!prof || !navigator.onLine) return false;
    const st = useAppStore.getState();
    set({ isSyncing: true });
    try {
      const ok = await pushFullSnapshotToCloud(prof.id, {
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
      });
      return ok;
    } finally {
      set({ isSyncing: false, pendingSyncCount: getPendingSyncCount() });
    }
  },

  syncNow: async () => {
    const prof = get().profile;
    if (!prof) return { ok: false, message: 'ابتدا وارد حساب کاربری شوید.' };
    if (!navigator.onLine) {
      set({ status: 'offline_authenticated' });
      return { ok: false, message: 'اینترنت قطع است؛ تغییرات در صف ذخیره شدند.' };
    }

    set({ isSyncing: true });
    try {
      // 1. Flush any pending offline changes first
      await flushSyncQueue();

      // 2. Pull latest snapshot from Supabase
      const cloud = await pullFullSnapshotFromCloud(prof.id);
      if (!cloud) {
        return { ok: false, message: 'خطا در ارتباط با سرور.' };
      }

      if (cloud.empty) {
        // First time cloud user: upload local data if any exists
        const st = useAppStore.getState();
        if (st.tasks.length > 0 || st.categories.length > 0 || Object.keys(st.dayPlans).length > 0) {
          await get().pushLocalBackupToCloud();
        }
        return { ok: true, message: 'داده‌های دستگاه با حساب ابری همگام شد.' };
      }

      // Apply cloud snapshot without echoing back
      runWithoutCloudSync(() => {
        useAppStore.setState({
          categories: cloud.categories,
          workDomains: cloud.workDomains.length > 0 ? cloud.workDomains : DEFAULT_WORK_DOMAINS,
          domainWrappers: cloud.domainWrappers.length > 0 ? cloud.domainWrappers : DEFAULT_DOMAIN_WRAPPERS,
          weeklyRoutines: cloud.weeklyRoutines,
          savedFilters: cloud.savedFilters,
          annualProjects: cloud.annualProjects,
          annualStartDate: cloud.annualStartDate,
          selectedYear: cloud.selectedYear,
          isEffectiveTimeMode: cloud.isEffectiveTimeMode,
          plannerColorMode: cloud.plannerColorMode,
          tasks: cloud.tasks,
          dayPlans: cloud.dayPlans,
          segments: cloud.segments,
        });
      });

      touchLastActive();
      set({ status: 'authenticated', pendingSyncCount: getPendingSyncCount() });
      return { ok: true, message: 'همگام‌سازی انجام شد.' };
    } finally {
      set({ isSyncing: false, pendingSyncCount: getPendingSyncCount() });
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
