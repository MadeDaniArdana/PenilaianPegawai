import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { SALAM_TENGAH } from "@/modules/ttd/pejabat";

// Identitas kop. Alamat diisi lewat variabel lingkungan; nama penanda tangan diambil dari Data Pegawai.
export const kop = () => ({
  universitas: "Universitas Teknokrat Indonesia",
  unit: "Kepegawaian",
  alamat: process.env.KOP_ALAMAT || "",
});

/** Lebar : tinggi gambar PNG, dibaca dari header IHDR. */
export const rasioLogo = (png: Buffer) => (png.length > 24 ? png.readUInt32BE(16) / png.readUInt32BE(20) : 1);

export function logo() {
  const berkas = path.join(/*turbopackIgnore: true*/ process.cwd(), "public", "logo-uti.png");
  return existsSync(berkas) ? readFileSync(berkas) : null;
}

/** Tiga baris tanda tangan: kolom kiri, "Disetujui," di tengah baris kedua, kolom kanan (contoh layout). */
export const barisTtd = <T,>(penanda: T[]) =>
  [0, 1, 2].map((i) => ({ kiri: penanda[i + 3], kanan: penanda[i], tengah: i === 1 ? SALAM_TENGAH : "" }));
