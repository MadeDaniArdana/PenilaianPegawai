import { catatAudit } from "@/lib/audit";
import { db, type Tx } from "@/lib/db";
import { GalatBisnis } from "@/lib/hasil";
import { LABEL_SEMESTER, type PeriodeData } from "./schema";

async function ambilTerbuka(tx: Tx, id: string) {
  const p = await tx.periode.findUnique({ where: { id } });
  if (!p) throw new GalatBisnis("Periode tidak ditemukan.");
  if (p.ditutup) throw new GalatBisnis("Periode yang sudah ditutup tidak dapat diubah.");
  return p;
}

async function pastikanBelumAda(tx: Tx, d: PeriodeData, kecualiId?: string) {
  const ada = await tx.periode.findFirst({
    where: { tahunAkademik: d.tahunAkademik, semester: d.semester, id: kecualiId ? { not: kecualiId } : undefined },
  });
  if (ada) throw new GalatBisnis("Periode dengan tahun akademik dan semester ini sudah ada.");
  const tindih = await tx.periode.findFirst({
    where: { mulai: { lte: d.selesai }, selesai: { gte: d.mulai }, id: kecualiId ? { not: kecualiId } : undefined },
  });
  if (tindih) {
    throw new GalatBisnis(`Tanggalnya tumpang tindih dengan periode ${tindih.tahunAkademik} ${LABEL_SEMESTER[tindih.semester]}.`);
  }
}

export async function buatPeriode(d: PeriodeData, aktorId: string) {
  return db.$transaction(async (tx) => {
    await pastikanBelumAda(tx, d);
    const p = await tx.periode.create({ data: d });
    await catatAudit(tx, { aktorId, aksi: "PERIODE_BUAT", entitas: "periode", entitasId: p.id, sesudah: p });
    return p;
  });
}

export async function ubahPeriode(id: string, d: PeriodeData, aktorId: string) {
  await db.$transaction(async (tx) => {
    const sebelum = await ambilTerbuka(tx, id);
    await pastikanBelumAda(tx, d, id);
    const sesudah = await tx.periode.update({ where: { id }, data: d });
    await catatAudit(tx, { aktorId, aksi: "PERIODE_UBAH", entitas: "periode", entitasId: id, sebelum, sesudah });
  });
}

/** Hanya satu periode aktif (dijaga juga oleh partial unique index). */
export async function aktifkanPeriode(id: string, aktorId: string) {
  await db.$transaction(async (tx) => {
    await ambilTerbuka(tx, id);
    const sebelum = await tx.periode.findFirst({ where: { aktif: true } });
    await tx.periode.updateMany({ where: { aktif: true }, data: { aktif: false } });
    await tx.periode.update({ where: { id }, data: { aktif: true } });
    await catatAudit(tx, {
      aktorId,
      aksi: "PERIODE_AKTIFKAN",
      entitas: "periode",
      entitasId: id,
      sebelum: { periodeAktif: sebelum?.id ?? null },
      sesudah: { periodeAktif: id },
    });
  });
}

/** Hanya periode yang belum ditutup dan belum berisi apa pun. */
export async function hapusPeriode(id: string, aktorId: string) {
  await db.$transaction(
    async (tx) => {
      const sebelum = await ambilTerbuka(tx, id);
      const where = { periodeId: id };
      const kinerja = await tx.kinerja.count({ where });
      if (kinerja) throw new GalatBisnis(`Periode ini sudah berisi nilai kinerja ${kinerja} pegawai, jadi tidak bisa dihapus.`);
      if ((await tx.kesenjangan.count({ where })) || (await tx.rencanaPengembangan.count({ where }))) {
        throw new GalatBisnis("Periode ini sudah berisi data, jadi tidak bisa dihapus.");
      }
      await tx.periode.delete({ where: { id } });
      await catatAudit(tx, { aktorId, aksi: "PERIODE_HAPUS", entitas: "periode", entitasId: id, sebelum });
    },
    { isolationLevel: "Serializable" },
  );
}
