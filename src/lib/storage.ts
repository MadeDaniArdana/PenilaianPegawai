// Penyimpan bukti di disk (volume Docker), di luar folder publik. Ganti isi berkas ini bila pindah ke S3/MinIO.
import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { MAKS_BYTE_BUKTI, pesanTerlaluBesar, PESAN_TIPE_DITOLAK } from "@/lib/batas-berkas";
import { GalatBisnis } from "@/lib/hasil";
import { hariIni } from "@/lib/tanggal";
import { kenaliTipe } from "@/lib/tipe-berkas";

const lokasi = (relatif: string) =>
  path.join(/*turbopackIgnore: true*/ process.env.UPLOAD_DIR || "./data/bukti", relatif);

export type BerkasSiap = { isi: Buffer; namaAsli: string; mime: string; ukuran: number; sha256: string };

/** Nama asli hanya untuk ditampilkan; ekstensinya diganti sesuai isi sebenarnya. */
function namaAman(nama: string, ext: string) {
  const dasar = nama
    .replace(/^.*[\\/]/, "")
    .replace(/\.[^.]*$/, "")
    .replace(/[\u0000-\u001f\u007f"<>|:*?‪-‮]/g, "")
    .trim()
    .slice(0, 150);
  return `${dasar || "bukti"}.${ext}`;
}

export async function periksaBerkas(file: File): Promise<BerkasSiap> {
  if (file.size > MAKS_BYTE_BUKTI) {
    throw new GalatBisnis(pesanTerlaluBesar(file.size), { berkas: pesanTerlaluBesar(file.size) });
  }
  const isi = Buffer.from(await file.arrayBuffer());
  const tipe = kenaliTipe(isi);
  if (!tipe) throw new GalatBisnis(PESAN_TIPE_DITOLAK, { berkas: PESAN_TIPE_DITOLAK });
  return {
    isi,
    namaAsli: namaAman(file.name, tipe.ext),
    mime: tipe.mime,
    ukuran: isi.length,
    sha256: createHash("sha256").update(isi).digest("hex"),
  };
}

/** Disimpan sebagai <tahun>/<uuid> tanpa ekstensi. */
export async function tulisBerkas(isi: Buffer): Promise<string> {
  const relatif = `${hariIni().getUTCFullYear()}/${randomUUID()}`;
  await mkdir(path.dirname(lokasi(relatif)), { recursive: true });
  await writeFile(lokasi(relatif), isi, { flag: "wx" });
  return relatif;
}

export const bacaBerkas = (relatif: string) => readFile(lokasi(relatif));
export const hapusDariDisk = (relatif: string) => rm(lokasi(relatif), { force: true });
