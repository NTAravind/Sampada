import { defineConfig } from "eslint/config";
import expoConfig from "eslint-config-expo/flat.js";

export default defineConfig([
  expoConfig,
  {
    settings: {
      react: {
        version: "19.3",
      },
    },
  },
  {
    ignores: [".expo/**", "dist/**", "coverage/**"],
  },
]);
