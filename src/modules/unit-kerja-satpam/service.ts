import type { z } from "zod";
import { catatAudit } from "@/lib/audit";
import { db } from "@/lib/db";
import { GalatBisnis } from "@/lib/hasil";
import type { unitSatpamSchema } from "./schema";

export async function simpanUnitSatpam(id: string | null, d: z.output<typeof unitSatpamSchema>, aktorId: string) {
  await db.$transaction(async (tx) => {
    const kembar = await tx.unitKerjaSatpam.findFirst({ where: { nama: { equals: d.nama, mode: "insensitive" }, id: id ? { not: id } : undefined } });
    if (kembar) throw new GalatBisnis("Nama unit kerja sudah ada.", { nama: "Nama unit kerja sudah ada." });
    const sebelum = id ? await tx.unitKerjaSatpam.findUnique({ where: { id } }) : null;
    if (id && !sebelum) throw new GalatBisnis("Unit kerja tidak ditemukan.");
    // Satpam yang ditempatkan di unit ini tidak boleh tertinggal di tim lama.
    if (id && sebelum && sebelum.tim !== d.tim && (await tx.satpam.count({ where: { unitKerjaId: id } }))) {
      throw new GalatBisnis("Unit ini masih dipakai satpam di tim lama. Pindahkan satpamnya dulu.", { tim: "Masih dipakai satpam di tim lama." });
    }
    const sesudah = id ? await tx.unitKerjaSatpam.update({ where: { id }, data: d }) : await tx.unitKerjaSatpam.create({ data: d });
    await catatAudit(tx, { aktorId, aksi: id ? "UNIT_SATPAM_UBAH" : "UNIT_SATPAM_TAMBAH", entitas: "unit_kerja_satpam", entitasId: sesudah.id, sebelum, sesudah });
  });
}

export async function hapusUnitSatpam(id: string, aktorId: string) {
  await db.$transaction(async (tx) => {
    const unit = await tx.unitKerjaSatpam.findUnique({ where: { id }, include: { _count: { select: { satpam: true } } } });
    if (!unit) throw new GalatBisnis("Unit kerja tidak ditemukan.");
    const { _count, ...sebelum } = unit;
    if (_count.satpam) throw new GalatBisnis(`Unit ${unit.nama} masih dipakai ${_count.satpam} satpam. Pindahkan dulu satpamnya.`);
    await tx.unitKerjaSatpam.delete({ where: { id } });
    await catatAudit(tx, { aktorId, aksi: "UNIT_SATPAM_HAPUS", entitas: "unit_kerja_satpam", entitasId: id, sebelum });
  });
}
