// Gambar tanda tangan disimpan di volume berkas, satu per pegawai (bukan per jabatan): bila pejabat
// berganti, tanda tangan orang lama tidak pernah menempel pada nama orang baru.
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { catatAudit } from "@/lib/audit";
import { db } from "@/lib/db";
import { GalatBisnis } from "@/lib/hasil";
import { kenaliTipe } from "@/lib/tipe-berkas";
import { cariPejabat } from "./pejabat";

export const MAKS_BYTE_TTD = 1024 * 1024;

export type GambarTtd = { isi: Buffer; ext: "png" | "jpg" };
export type Penanda = { salam: string; jabatan: string; nama: string | null; gambar?: GambarTtd };

const lokasi = (pegawaiId: string) =>
  path.join(/*turbopackIgnore: true*/ process.env.UPLOAD_DIR || "./data/bukti", "ttd", pegawaiId);

function gambar(isi: Buffer): GambarTtd | null {
  const ext = kenaliTipe(isi)?.ext;
  return ext === "png" || ext === "jpg" ? { isi, ext } : null;
}

export async function bacaTtd(pegawaiId: string) {
  const isi = await readFile(lokasi(pegawaiId)).catch(() => null);
  return isi ? gambar(isi) : null;
}

export async function slotPejabat() {
  const pegawai = await db.pegawai.findMany({
    where: { status: "AKTIF", dihapusPada: null },
    select: { id: true, nama: true, jabatan: true, unitKerja: { select: { nama: true } } },
    orderBy: { nama: "asc" },
  });
  return cariPejabat(pegawai.map((p) => ({ id: p.id, nama: p.nama, jabatan: p.jabatan, unit: p.unitKerja.nama })));
}

/** `denganGambar` hanya untuk unduhan Kepegawaian; unduhan pegawai cukup nama, tanpa tanda tangan. */
export async function penandaLaporan(denganGambar: boolean): Promise<Penanda[]> {
  return Promise.all(
    (await slotPejabat()).map(async (s) => ({
      salam: s.salam,
      jabatan: s.jabatan,
      nama: s.pejabat?.nama ?? null,
      gambar: (denganGambar && s.pejabat && (await bacaTtd(s.pejabat.id))) || undefined,
    })),
  );
}

async function pastikanPejabat(pegawaiId: string) {
  if (!(await slotPejabat()).some((s) => s.pejabat?.id === pegawaiId)) {
    throw new GalatBisnis("Pegawai ini bukan penanda tangan saat ini.");
  }
}

export async function simpanTtd(pegawaiId: string, isi: Buffer, aktorId: string) {
  await pastikanPejabat(pegawaiId);
  if (isi.length > MAKS_BYTE_TTD) throw new GalatBisnis("Gambar tanda tangan maksimal 1 MB.");
  if (!gambar(isi)) throw new GalatBisnis("Gambar tanda tangan harus PNG atau JPG.");
  await mkdir(path.dirname(lokasi(pegawaiId)), { recursive: true });
  await writeFile(lokasi(pegawaiId), isi);
  await catatAudit(db, { aktorId, aksi: "TTD_SIMPAN", entitas: "pegawai", entitasId: pegawaiId });
}

export async function hapusTtd(pegawaiId: string, aktorId: string) {
  await pastikanPejabat(pegawaiId);
  await rm(lokasi(pegawaiId), { force: true });
  await catatAudit(db, { aktorId, aksi: "TTD_HAPUS", entitas: "pegawai", entitasId: pegawaiId });
}
