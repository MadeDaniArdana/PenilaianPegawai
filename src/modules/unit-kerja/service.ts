import { catatAudit } from "@/lib/audit";
import { db } from "@/lib/db";
import { GalatBisnis } from "@/lib/hasil";
import type { z } from "zod";
import type { unitKerjaSchema } from "./schema";

export async function simpanUnit(id: string | null, d: z.output<typeof unitKerjaSchema>, aktorId: string) {
  await db.$transaction(async (tx) => {
    const kembar = await tx.unitKerja.findFirst({
      where: { nama: { equals: d.nama, mode: "insensitive" }, id: id ? { not: id } : undefined },
    });
    if (kembar) throw new GalatBisnis("Nama unit kerja sudah ada.", { nama: "Nama unit kerja sudah ada." });
    const sebelum = id ? await tx.unitKerja.findUnique({ where: { id } }) : null;
    if (id && !sebelum) throw new GalatBisnis("Unit kerja tidak ditemukan.");
    const sesudah = id ? await tx.unitKerja.update({ where: { id }, data: d }) : await tx.unitKerja.create({ data: d });
    await catatAudit(tx, {
      aktorId,
      aksi: id ? "UNIT_UBAH" : "UNIT_TAMBAH",
      entitas: "unit_kerja",
      entitasId: sesudah.id,
      sebelum,
      sesudah,
    });
  });
}

/** Hanya unit yang tidak pernah dipakai pegawai; riwayat penempatan tidak boleh hilang. */
export async function hapusUnit(id: string, aktorId: string) {
  await db.$transaction(async (tx) => {
    const unit = await tx.unitKerja.findUnique({ where: { id }, include: { _count: { select: { pegawai: true, riwayat: true } } } });
    if (!unit) throw new GalatBisnis("Unit kerja tidak ditemukan.");
    const { _count, ...sebelum } = unit;
    if (_count.pegawai) {
      throw new GalatBisnis(
        `Unit ${unit.nama} masih dipakai ${_count.pegawai} pegawai (termasuk yang nonaktif atau sudah dihapus). Pindahkan dulu pegawainya.`,
      );
    }
    if (_count.riwayat) throw new GalatBisnis(`Unit ${unit.nama} tercatat di riwayat penempatan pegawai, jadi tidak bisa dihapus.`);
    await tx.unitKerja.delete({ where: { id } });
    await catatAudit(tx, { aktorId, aksi: "UNIT_HAPUS", entitas: "unit_kerja", entitasId: id, sebelum });
  });
}

export const daftarUnit = () => db.unitKerja.findMany({ orderBy: { nama: "asc" } });
