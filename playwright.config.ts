import "dotenv/config";
import { defineConfig } from "@playwright/test";

// Dijalankan terhadap stack Docker yang sudah hidup (docker compose up).
export default defineConfig({
  testDir: "tests/e2e",
  workers: 1,
  timeout: 60_000,
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "https://localhost",
    ignoreHTTPSErrors: true,
    locale: "id-ID",
  },
});
