import { createClient } from "@supabase/supabase-js";

const env = import.meta.env;

export const SUPABASE_URL = (env.VITE_SUPABASE_URL || "").replace(/\/$/, "");
export const SUPABASE_PUBLISHABLE_KEY = (
  env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  env.VITE_SUPABASE_ANON_KEY ||
  ""
).trim();
export const SUPABASE_AVATAR_BUCKET = env.VITE_SUPABASE_AVATAR_BUCKET || "avatars";
export const SUPABASE_PROFILES_TABLE = env.VITE_SUPABASE_PROFILES_TABLE || "profiles";
export const SUPABASE_AVATAR_PREFIX = env.VITE_SUPABASE_AVATAR_PREFIX || "users";

export const hasSupabaseClientConfig = Boolean(SUPABASE_URL && SUPABASE_PUBLISHABLE_KEY);

let supabaseClient: ReturnType<typeof createClient> | null = null;

export function getSupabaseClient() {
  if (!hasSupabaseClientConfig) return null;

  if (!supabaseClient) {
    supabaseClient = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
      auth: {
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: true,
      },
    });
  }

  return supabaseClient;
}
