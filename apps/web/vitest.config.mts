import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const projectRoot = fileURLToPath(new URL(".", import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      "@": `${projectRoot}/src`,
      "server-only": `${projectRoot}/test/server-only.ts`,
    },
  },
  test: {
    environment: "node",
    exclude: [
      "**/node_modules/**",
      "**/.git/**",
      "**/dist/**",
      "**/*.integration.test.ts",
    ],
  },
});
