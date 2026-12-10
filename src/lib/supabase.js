import { createClient } from '@supabase/supabase-js';

// Vercel environment variables can contain accidental whitespace or a trailing slash.
// Normalize the public project URL before initializing the Supabase client.
const rawUrl = import.meta.env.VITE_SUPABASE_URL ?? '';
const rawKey = import.meta.env.VITE_SUPABASE_ANON_KEY ?? '';
const url = rawUrl.trim().replace(/\/+$/, '');
const anonKey = rawKey.trim();

export const isSupabaseConfigured = Boolean(
  url && anonKey && /^https:\/\/[^/]+\.supabase\.co$/i.test(url)
);

export const supabase = isSupabaseConfigured
  ? createClient(url, anonKey, {
      auth: {
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: true,
      },
    })
  : null;
