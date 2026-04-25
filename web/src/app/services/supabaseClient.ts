import { createClient } from "@supabase/supabase-js";

export const SUPABASE_URL = (process.env.NEXT_PUBLIC_SUPABASE_URL || "").replace(/\/$/, "");
export const SUPABASE_PUBLISHABLE_KEY = (
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  ""
).trim();
export const SUPABASE_AVATAR_BUCKET = process.env.NEXT_PUBLIC_SUPABASE_AVATAR_BUCKET || "avatars";
export const SUPABASE_PROFILES_TABLE = process.env.NEXT_PUBLIC_SUPABASE_PROFILES_TABLE || "profiles";
export const SUPABASE_AVATAR_PREFIX = process.env.NEXT_PUBLIC_SUPABASE_AVATAR_PREFIX || "users";

export const hasSupabaseClientConfig = Boolean(SUPABASE_URL && SUPABASE_PUBLISHABLE_KEY);

let supabaseClient: ReturnType<typeof createClient<any>> | null = null;

export function getSupabaseClient() {
  if (!hasSupabaseClientConfig) return null;

  if (!supabaseClient) {
    supabaseClient = createClient<any>(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
      auth: {
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: true,
      },
    });
  }

  return supabaseClient;
}
