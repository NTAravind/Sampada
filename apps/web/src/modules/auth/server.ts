import "server-only";

import { createClient, type User } from "@supabase/supabase-js";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getPublicSupabaseEnv } from "@/lib/env";
import type { Database } from "@/lib/supabase/database.types";
import { ApiError } from "@/modules/api/core/errors";

export interface ApiAuthContext {
  user: User;
  supabase: SupabaseClient<Database>;
}

function readBearerToken(request: Request): string {
  const authorization = request.headers.get("authorization");
  if (!authorization?.startsWith("Bearer ")) {
    throw new ApiError({
      code: "UNAUTHENTICATED",
      message: "A valid access token is required.",
      status: 401,
    });
  }

  const token = authorization.slice("Bearer ".length).trim();
  if (!token) {
    throw new ApiError({
      code: "UNAUTHENTICATED",
      message: "A valid access token is required.",
      status: 401,
    });
  }

  return token;
}

export async function requireApiAuth(
  request: Request,
): Promise<ApiAuthContext> {
  const accessToken = readBearerToken(request);
  const { url, publishableKey } = getPublicSupabaseEnv();
  const supabase = createClient<Database>(url, publishableKey, {
    global: {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
    auth: {
      autoRefreshToken: false,
      detectSessionInUrl: false,
      persistSession: false,
    },
  });

  const { data, error } = await supabase.auth.getUser(accessToken);
  if (error || !data.user) {
    throw new ApiError({
      code: "UNAUTHENTICATED",
      message: "The access token is invalid or expired.",
      status: 401,
    });
  }

  return { user: data.user, supabase };
}
