// Public configuration for Supabase connection.
// ONLY put your public Project URL and anon/publishable key here.
// NEVER put service_role key or GEMINI_API_KEY in frontend files!
window.__PAYESH_CONFIG__ = window.__PAYESH_CONFIG__ || {
  SUPABASE_URL: 'https://gmfqceiljmhmebfowdro.supabase.co',
  SUPABASE_ANON_KEY: 'sb_publishable_pmjuZKzLApvh4JJIImd65A_xlxOFd1S',
  // Name of the deployed Supabase Edge Function for voice/text AI parsing
  AI_FUNCTION_NAME: 'voice-assistant',
  // Days of inactivity before requiring online re-authentication
  OFFLINE_MAX_INACTIVE_DAYS: 7,
};
