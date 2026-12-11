import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { getMobileEnv } from "@/lib/env";
import { sessionStorage } from "@/lib/session-storage";

const AUTH_STORAGE_KEY = "sampada.auth.session";

let supabaseClient: SupabaseClient | undefined;

export function getSupabaseClient(): SupabaseClient {
  if (!supabaseClient) {
    const env = getMobileEnv();

    supabaseClient = createClient(env.supabaseUrl, env.supabasePublishableKey, {
      auth: {
        storage: sessionStorage,
        storageKey: AUTH_STORAGE_KEY,
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false,
      },
    });
  }

  return supabaseClient;
}
