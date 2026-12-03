import type { z } from "zod";
import { catatAudit } from "@/lib/audit";
import { db } from "@/lib/db";
import { GalatBisnis } from "@/lib/hasil";
import { ambilPresensi } from "./presensi";
import type { kedisiplinanSchema } from "./schema";

type Data = z.output<typeof kedisiplinanSchema>;

export async function periodeTerbuka(periodeId: string) {
  const periode = await db.periode.findUnique({ where: { id: periodeId } });
  if (!periode) throw new GalatBisnis("Periode tidak ditemukan.");
  if (periode.ditutup) throw new GalatBisnis("Periode sudah ditutup; nilainya tidak dapat diubah.");
  if (periode.semester === "GANJIL_GENAP") throw new GalatBisnis("Pilih periode semester, bukan periode Ganjil/Genap.");
  return periode;
}

export async function simpanKedisiplinan(periodeId: string, pegawaiId: string, d: Data, aktorId: string) {
  await periodeTerbuka(periodeId);
  const pegawai = await db.pegawai.findFirst({ where: { id: pegawaiId, status: "AKTIF", dihapusPada: null } });
  if (!pegawai) throw new GalatBisnis("Pegawai tidak aktif atau tidak ditemukan.");
  await db.$transaction(async (tx) => {
    const kunci = { pegawaiId_periodeId: { pegawaiId, periodeId } };
    const sebelum = await tx.kedisiplinan.findUnique({ where: kunci });
    const sesudah = await tx.kedisiplinan.upsert({
      where: kunci,
      create: { pegawaiId, periodeId, ...d, sumber: "MANUAL" },
      update: { ...d, sumber: "MANUAL" },
    });
    await catatAudit(tx, { aktorId, aksi: "KEDISIPLINAN_SIMPAN", entitas: "kedisiplinan", entitasId: sesudah.id, sebelum, sesudah });
  });
}

/** Ambil data presensi periode ini untuk semua pegawai aktif (dicocokkan lewat NIK); menimpa isian sebelumnya. */
export async function sinkronPresensi(periodeId: string, aktorId: string, untuk: "pegawai" | "satpam" = "pegawai") {
  const periode = await periodeTerbuka(periodeId);
  const data = await ambilPresensi(periode.mulai, periode.selesai);
  const where = { status: "AKTIF" as const, dihapusPada: null };
  const pegawai = untuk === "satpam" ? await db.satpam.findMany({ where, select: { id: true, nik: true } }) : await db.pegawai.findMany({ where, select: { id: true, nik: true } });
  const idMenurutNik = new Map(pegawai.map((p) => [p.nik, p.id]));
  let diperbarui = 0;
  let tanpaPegawai = 0;
  await db.$transaction(async (tx) => {
    for (const b of data) {
      const pegawaiId = idMenurutNik.get(b.nik);
      if (!pegawaiId) {
        tanpaPegawai++;
        continue;
      }
      const isi = {
        hariKerja: b.hari_kerja,
        hadirTepatWaktu: Math.min(b.hadir_tepat_waktu, b.hari_kerja),
        terlambat: b.terlambat,
        tidakHadir: b.tidak_hadir,
        sumber: "PRESENSI",
      };
      if (untuk === "satpam") {
        await tx.kedisiplinanSatpam.upsert({ where: { satpamId_periodeId: { satpamId: pegawaiId, periodeId } }, create: { satpamId: pegawaiId, periodeId, ...isi }, update: isi });
      } else {
        await tx.kedisiplinan.upsert({ where: { pegawaiId_periodeId: { pegawaiId, periodeId } }, create: { pegawaiId, periodeId, ...isi }, update: isi });
      }
      diperbarui++;
    }
    await catatAudit(tx, { aktorId, aksi: untuk === "satpam" ? "KEDISIPLINAN_SATPAM_SINKRON" : "KEDISIPLINAN_SINKRON", entitas: "periode", entitasId: periodeId, sesudah: { diperbarui, tanpaPegawai } });
  });
  return { diperbarui, tanpaPegawai };
}
