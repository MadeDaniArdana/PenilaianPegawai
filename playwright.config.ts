import "dotenv/config";
import { defineConfig } from "@playwright/test";

// Dijalankan terhadap stack uji terpisah, lihat docker-compose.e2e.yml.
export default defineConfig({
  testDir: "tests/e2e",
  workers: 1,
  timeout: 60_000,
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "https://localhost:8443",
    ignoreHTTPSErrors: true,
    locale: "id-ID",
  },
});
