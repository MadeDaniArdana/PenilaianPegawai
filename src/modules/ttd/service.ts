// Gambar tanda tangan disimpan di volume berkas, satu per pegawai (bukan per jabatan): bila pejabat
// berganti, tanda tangan orang lama tidak pernah menempel pada nama orang baru.
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { catatAudit } from "@/lib/audit";
import { db } from "@/lib/db";
import { GalatBisnis } from "@/lib/hasil";
import { kenaliTipe } from "@/lib/tipe-berkas";
import { cariPejabat, SLOT } from "./pejabat";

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
  const judul = Object.fromEntries((await db.penandaTangan.findMany()).map((j) => [j.kunci, j.jabatan]));
  return cariPejabat(
    pegawai.map((p) => ({ id: p.id, nama: p.nama, jabatan: p.jabatan, unit: p.unitKerja.nama })),
    judul,
  );
}

export async function ubahJudul(kunci: string, jabatan: string, aktorId: string) {
  const slot = SLOT.find((s) => s.kunci === kunci);
  if (!slot) throw new GalatBisnis("Posisi tanda tangan tidak dikenal.");
  const rapi = jabatan.trim().replace(/\s+/g, " ");
  if (rapi.length < 3 || rapi.length > 100 || !/\p{L}/u.test(rapi)) {
    throw new GalatBisnis("Jabatan harus 3 sampai 100 karakter.");
  }
  await db.$transaction(async (tx) => {
    const lama = await tx.penandaTangan.findUnique({ where: { kunci } });
    await tx.penandaTangan.upsert({ where: { kunci }, create: { kunci, jabatan: rapi }, update: { jabatan: rapi } });
    await catatAudit(tx, {
      aktorId,
      aksi: "TTD_UBAH_JABATAN",
      entitas: "penanda_tangan",
      entitasId: kunci,
      sebelum: { jabatan: lama?.jabatan ?? slot.jabatan },
      sesudah: { jabatan: rapi },
    });
  });
}

/** Hanya untuk unduhan Kepegawaian. */
export async function penandaLaporan(): Promise<Penanda[]> {
  return Promise.all(
    (await slotPejabat()).map(async (s) => ({
      salam: s.salam,
      jabatan: s.jabatan,
      nama: s.pejabat?.nama ?? null,
      gambar: (s.pejabat && (await bacaTtd(s.pejabat.id))) || undefined,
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
