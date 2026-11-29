export const ENV = {
  SUPABASE_URL:
    import.meta.env.VITE_SUPABASE_URL ||
    'https://ppxtscpxagsvhasuzbmt.supabase.co',
  SUPABASE_ANON_KEY:
    import.meta.env.VITE_SUPABASE_ANON_KEY ||
    'sb_publishable_BtR0rs-MjYWAXvhjm9vF-g_9qevMmCv',
  API_BASE_URL:
    import.meta.env.VITE_API_BASE_URL || 'http://localhost:3001/api',
  USE_BACKEND_API: import.meta.env.VITE_USE_BACKEND_API === 'true',
} as const;
