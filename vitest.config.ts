import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: {
    include: ["src/**/*.test.ts", "tests/integrasi/**/*.test.ts"],
    globalSetup: ["tests/db-tes.global.ts"],
    setupFiles: ["tests/env-tes.ts"],
    fileParallelism: false,
    testTimeout: 30_000,
  },
});
