import { execSync } from "node:child_process";
import { urlTes } from "./env-tes";

export default function siapkanDatabaseTes() {
  // migrate deploy membuat database bila belum ada.
  execSync("npx prisma migrate deploy", { env: { ...process.env, DATABASE_URL: urlTes() }, stdio: "pipe" });
}
