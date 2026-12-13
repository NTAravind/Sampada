import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { defineConfig, devices } from "@playwright/test";

/**
 * Browser end-to-end tests for the SAMPADA web app.
 *
 * The suite runs against the local Supabase stack (`pnpm db:start`) and a
 * production build of `apps/web` started by Playwright. The build and the
 * server both receive the local Supabase URL and publishable key, because
 * `NEXT_PUBLIC_*` variables are inlined at build time.
 *
 * Override the defaults with:
 *   E2E_BASE_URL, E2E_SUPABASE_URL, E2E_SUPABASE_PUBLISHABLE_KEY
 */
/** Walks up from the working directory to the monorepo root. */
function findRepoRoot(): string {
  let current = resolve(process.cwd());
  for (;;) {
    if (existsSync(join(current, "supabase", "config.toml"))) {
      return current;
    }
    const parent = dirname(current);
    if (parent === current) {
      return resolve(process.cwd());
    }
    current = parent;
  }
}

const repoRoot = findRepoRoot();

/**
 * Reads the local stack's API URL and publishable key from the Supabase CLI,
 * so no key material is stored in the repository.
 */
function readLocalSupabaseEnv(): { url: string; publishableKey: string } {
  const fallback = {
    url: "http://127.0.0.1:54331",
    publishableKey: "",
  };

  try {
    const output = execFileSync("supabase", ["status", "-o", "env"], {
      cwd: repoRoot,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    });
    const values = new Map<string, string>();
    for (const line of output.split("\n")) {
      const match = /^([A-Z0-9_]+)="(.*)"$/.exec(line.trim());
      if (match?.[1] && match[2]) {
        values.set(match[1], match[2]);
      }
    }
    return {
      url: values.get("API_URL") ?? fallback.url,
      publishableKey: values.get("PUBLISHABLE_KEY") ?? fallback.publishableKey,
    };
  } catch {
    return fallback;
  }
}

const localSupabase = readLocalSupabaseEnv();
const baseURL = process.env.E2E_BASE_URL ?? "http://127.0.0.1:3100";
const supabaseUrl = process.env.E2E_SUPABASE_URL ?? localSupabase.url;
const supabasePublishableKey =
  process.env.E2E_SUPABASE_PUBLISHABLE_KEY ?? localSupabase.publishableKey;

if (!supabasePublishableKey) {
  throw new Error(
    "A Supabase publishable key is required. Start the local stack with `pnpm db:start` or set E2E_SUPABASE_PUBLISHABLE_KEY.",
  );
}

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  timeout: 90_000,
  expect: { timeout: 15_000 },
  reporter: process.env.CI ? [["github"], ["list"]] : [["list"]],
  use: {
    baseURL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "off",
    actionTimeout: 20_000,
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: {
    command:
      "pnpm --filter @sampada/web build && pnpm --filter @sampada/web exec next start --port 3100",
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 300_000,
    stdout: "pipe",
    stderr: "pipe",
    env: {
      NEXT_PUBLIC_SUPABASE_URL: supabaseUrl,
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: supabasePublishableKey,
      NEXT_PUBLIC_API_URL: `${baseURL}/api/v1`,
      NEXT_PUBLIC_APP_URL: baseURL,
    },
  },
});
