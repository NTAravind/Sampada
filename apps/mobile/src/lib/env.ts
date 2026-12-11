export interface MobileEnv {
  apiUrl: string;
  supabaseUrl: string;
  supabasePublishableKey: string;
}

let cachedEnv: MobileEnv | undefined;

function requireEnv(
  name:
    | "EXPO_PUBLIC_API_URL"
    | "EXPO_PUBLIC_SUPABASE_URL"
    | "EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
  value: string | undefined,
): string {
  const trimmedValue = value?.trim();

  if (!trimmedValue) {
    throw new Error(`${name} is required.`);
  }

  return trimmedValue;
}

export function getMobileEnv(): MobileEnv {
  if (!cachedEnv) {
    cachedEnv = {
      apiUrl: requireEnv(
        "EXPO_PUBLIC_API_URL",
        process.env.EXPO_PUBLIC_API_URL,
      ),
      supabaseUrl: requireEnv(
        "EXPO_PUBLIC_SUPABASE_URL",
        process.env.EXPO_PUBLIC_SUPABASE_URL,
      ),
      supabasePublishableKey: requireEnv(
        "EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
        process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
      ),
    };
  }

  return cachedEnv;
}
