import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { getPublicConfig, isSupabaseConfigured } from './config';
import { safeAuthStorage } from './safeStorage';

export interface UserProfile {
  id: string;
  email: string;
  username: string;
  display_name: string;
  last_module: 'payesh' | 'finance';
  theme: 'light' | 'dark';
  updated_at?: string;
}

const OFFLINE_PROFILE_KEY = 'payesh-offline-profile-v1';
const LAST_ACTIVE_KEY = 'payesh-last-active-at-v1';

let client: SupabaseClient | null = null;

export function getSupabase(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  if (!client) {
    const cfg = getPublicConfig();
    client = createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
        storage: safeAuthStorage,
      },
    });
  }
  return client;
}

export function saveOfflineProfile(profile: UserProfile | null): void {
  if (profile) {
    safeAuthStorage.setItem(OFFLINE_PROFILE_KEY, JSON.stringify(profile));
    touchLastActive();
  } else {
    safeAuthStorage.removeItem(OFFLINE_PROFILE_KEY);
    safeAuthStorage.removeItem(LAST_ACTIVE_KEY);
  }
}

export function loadOfflineProfile(): UserProfile | null {
  try {
    const raw = safeAuthStorage.getItem(OFFLINE_PROFILE_KEY);
    if (!raw) return null;
    const lastActive = Number(safeAuthStorage.getItem(LAST_ACTIVE_KEY) || 0);
    const maxInactiveMs = getPublicConfig().OFFLINE_MAX_INACTIVE_DAYS * 24 * 60 * 60 * 1000;
    if (lastActive > 0 && Date.now() - lastActive > maxInactiveMs) {
      // Inactive longer than allowed offline window
      return null;
    }
    return JSON.parse(raw) as UserProfile;
  } catch {
    return null;
  }
}

export function touchLastActive(): void {
  safeAuthStorage.setItem(LAST_ACTIVE_KEY, String(Date.now()));
}

export function normalizeUsername(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '_')
    .replace(/[^a-z0-9_]/g, '');
}
