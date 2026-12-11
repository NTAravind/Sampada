import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const projectRoot = fileURLToPath(new URL(".", import.meta.url));

try {
  process.loadEnvFile(`${projectRoot}.env.local`);
} catch {
  // Environment variables may be supplied by CI instead.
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
