import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const projectRoot = fileURLToPath(new URL(".", import.meta.url));

// `.env.integration.local` (optional, git-ignored) is loaded first so its
// values win: Node's loadEnvFile never overrides variables that are already
// set. Use it to point the integration suite at the local Supabase stack
// while `.env.local` targets another project.
for (const file of [".env.integration.local", ".env.local"]) {
  try {
    process.loadEnvFile(`${projectRoot}${file}`);
  } catch {
    // Environment variables may be supplied by CI instead.
  }
}

export default defineConfig({
  resolve: {
    alias: {
      "@": `${projectRoot}/src`,
      "server-only": `${projectRoot}/test/server-only.ts`,
    },
  },
  test: {
    environment: "node",
    include: ["src/**/*.integration.test.ts"],
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 30_000,
  },
});
