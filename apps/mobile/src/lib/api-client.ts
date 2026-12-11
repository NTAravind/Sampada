import { createSampadaClient, type SampadaClient } from "@sampada/api-client";
import { getMobileEnv } from "@/lib/env";
import { getSupabaseClient } from "@/lib/supabase";

let apiClient: SampadaClient | undefined;

export function getMobileApiClient(): SampadaClient {
  if (!apiClient) {
    const env = getMobileEnv();

    apiClient = createSampadaClient({
      baseUrl: env.apiUrl,
      getAccessToken: async () => {
        const { data, error } = await getSupabaseClient().auth.getSession();

        if (error) {
          throw error;
        }

        return data.session?.access_token ?? null;
      },
    });
  }

  return apiClient;
}
