export interface PayeshPublicConfig {
  SUPABASE_URL: string;
  SUPABASE_ANON_KEY: string;
  AI_FUNCTION_NAME: string;
  OFFLINE_MAX_INACTIVE_DAYS: number;
}

declare global {
  interface Window {
    __PAYESH_CONFIG__?: Partial<PayeshPublicConfig>;
  }
}

export function getPublicConfig(): PayeshPublicConfig {
  const runtime = typeof window !== 'undefined' ? window.__PAYESH_CONFIG__ || {} : {};
  return {
    SUPABASE_URL: (runtime.SUPABASE_URL || import.meta.env.VITE_SUPABASE_URL || '').trim(),
    SUPABASE_ANON_KEY: (runtime.SUPABASE_ANON_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim(),
    AI_FUNCTION_NAME: (runtime.AI_FUNCTION_NAME || 'voice-assistant').trim(),
    OFFLINE_MAX_INACTIVE_DAYS: Number(runtime.OFFLINE_MAX_INACTIVE_DAYS || 7),
  };
}

export function isSupabaseConfigured(): boolean {
  const cfg = getPublicConfig();
  return Boolean(cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY && cfg.SUPABASE_URL.startsWith('http'));
}
