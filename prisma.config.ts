import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations", seed: "tsx prisma/seed.ts" },
  // process.env, bukan env(): `prisma generate` saat build image tidak punya DATABASE_URL
  datasource: { url: process.env.DATABASE_URL ?? "" },
});
