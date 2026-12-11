"use client";

import { createSampadaClient, type SampadaClient } from "@sampada/api-client";
import { getBrowserSupabaseClient } from "@/lib/supabase/client";

let apiClient: SampadaClient | undefined;

export function getWebApiClient(): SampadaClient {
  if (apiClient) {
    return apiClient;
  }

  const supabase = getBrowserSupabaseClient();
  const baseUrl =
    process.env.NEXT_PUBLIC_API_URL ?? `${window.location.origin}/api/v1`;

  apiClient = createSampadaClient({
    baseUrl,
    getAccessToken: async () => {
      const { data } = await supabase.auth.getSession();
      return data.session?.access_token ?? null;
    },
  });

  return apiClient;
}
