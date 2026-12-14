import "server-only";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { getPublicSupabaseEnv } from "@/lib/env";
import type { Database } from "@/lib/supabase/database.types";

/**
 * The administrative Supabase client.
 *
 * The push dispatcher has to read the push tokens and the preferences of the
 * recipients of a notification, which the row-level security of the member
 * sessions deliberately hides. The dispatcher therefore uses the server-only
 * service role, which never leaves the server.
 *
 * The client is created lazily and only when the service role key is
 * configured, so a deployment without push delivery keeps working.
 */
export function getSupabaseAdminClient(): SupabaseClient<Database> | null {
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!serviceRoleKey) {
    return null;
  }

  const { url } = getPublicSupabaseEnv();

  return createClient<Database>(url, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      detectSessionInUrl: false,
      persistSession: false,
    },
  });
}

/** The Expo access token, when the deployment configured one. */
export function getExpoAccessToken(): string | undefined {
  const token = process.env.EXPO_ACCESS_TOKEN;
  return token && token.trim().length > 0 ? token.trim() : undefined;
}
