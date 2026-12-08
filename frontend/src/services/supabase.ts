import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const rawUrl = (import.meta.env.VITE_SUPABASE_URL ?? "").trim();
const rawAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY ?? "").trim();

function normalizeSupabaseUrl(url: string): string {
  return url.replace(/\/rest\/v1\/?$/i, "").replace(/\/+$/, "");
}

const normalizedUrl = normalizeSupabaseUrl(rawUrl);

function validateConfig(): string | null {
  if (!normalizedUrl || !rawAnonKey) {
    return "Supabase authentication is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in your environment.";
  }
  if (!/^https?:\/\/.+/i.test(normalizedUrl)) {
    return "Invalid VITE_SUPABASE_URL. Expected an http(s):// Supabase project URL.";
  }
  return null;
}

export const supabaseConfigError: string | null = validateConfig();

export const supabase: SupabaseClient | null =
  supabaseConfigError === null
    ? createClient(normalizedUrl, rawAnonKey, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
        },
      })
    : null;

export const isSupabaseConfigured: boolean = supabase !== null;
