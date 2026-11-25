// Tes integrasi memakai database terpisah berakhiran _tes; database pengembangan tidak disentuh.
import "dotenv/config";

export function urlTes() {
  const url = new URL(process.env.DATABASE_URL ?? "");
  if (!url.pathname.endsWith("_tes")) url.pathname += "_tes";
  return url.toString();
}

process.env.DATABASE_URL = urlTes();
