import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

// Identitas kop. Alamat diisi lewat variabel lingkungan; nama penanda tangan diambil dari Data Pegawai.
export const kop = () => ({
  universitas: "Universitas Teknokrat Indonesia",
  unit: "Kepegawaian",
  alamat: process.env.KOP_ALAMAT || "",
});

export function logo() {
  const berkas = path.join(/*turbopackIgnore: true*/ process.cwd(), "public", "logo-uti.png");
  return existsSync(berkas) ? readFileSync(berkas) : null;
}
